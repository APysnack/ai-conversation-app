require "json"

module Mutations
  class TestGemini < GraphQL::Schema::Mutation
    field :success, Boolean, null: false
    field :questions, [GraphQL::Types::JSON], null: false

    argument :participation_id, ID, required: true

    def resolve(participation_id:)
      user = context[:current_user]

      participation = user&.game_participations&.find_by(
        id: participation_id
      )

      return failure unless participation

      session = participation.game_session

      return failure unless session.condition == "ai_mediated"

      participation.with_lock do
        existing_data = participation.preparation_data || {}
        questions = existing_data["questions"]

        # Return existing questions without another API request.
        if valid_questions?(questions)
          return {
            success: true,
            questions: questions
          }
        end

        return failure if participation.conversation_completed_at.present? ||
                          session.reload.status == "completed"

        partner =
          if session.user_one_id == user.id
            session.user_two
          else
            session.user_one
          end

        return failure unless partner

        current_user_survey =
          user.reload.settings&.dig("preGameSurvey") || {}

        partner_survey =
          partner.reload.settings&.dig("preGameSurvey") || {}

        return failure unless survey_completed?(current_user_survey)
        return failure unless survey_completed?(partner_survey)

        system_settings =
          session.system_settings.presence ||
          GameConfiguration::SYSTEM_SETTINGS

        Rails.logger.info(
          "Generating questions for participation #{participation.id}. " \
          "Current participant: #{user.id}. " \
          "Partner: #{partner.id}. " \
          "Both surveys present."
        )

        response = GeminiService.test(
          current_user_survey,
          partner_survey,
          system_settings
        )

        parsed_response = JSON.parse(response)
        questions = parsed_response["questions"]

        return failure unless valid_questions?(questions)

        fact_audit = audit_questions(
          questions,
          current_user_survey,
          partner_survey
        )

        generation_context = {
          "currentParticipantId" => user.id,
          "partnerParticipantId" => partner.id,
          "currentParticipantSurvey" => current_user_survey.deep_dup,
          "partnerSurvey" => partner_survey.deep_dup,
          "systemSettings" => system_settings.deep_dup,
          "model" => GeminiService::MODEL,
          "promptVersion" => GeminiService::PROMPT_VERSION,
          "generatedAt" => Time.current.iso8601
        }

        participation.update!(
          preparation_data: existing_data.merge(
            "questions" => questions,
            "questionGenerationContext" => generation_context,
            "questionFactAudit" => fact_audit
          )
        )

        Rails.logger.info(
          "Question generation completed for participation " \
          "#{participation.id}. " \
          "Fact attribution valid: #{fact_audit["allFactsValid"]}"
        )

        if GeminiService.research_debug?
          puts "\n=== QUESTION FACT AUDIT ==="
          puts JSON.pretty_generate(fact_audit)
          puts "===========================\n"
        end

        {
          success: true,
          questions: questions
        }
      end
    rescue StandardError => e
      Rails.logger.error(
        "Question generation failed: #{e.class}"
      )

      if GeminiService.research_debug?
        puts e.message
      end

      failure
    end

    private

    def survey_completed?(survey)
      survey.is_a?(Hash) && survey.any?
    end

    def valid_questions?(questions)
      questions.is_a?(Array) &&
        questions.length == 3 &&
        questions.all? do |question|
          text =
            if question.is_a?(Hash)
              question["question"]
            else
              question
            end

          text.is_a?(String) && text.strip.present?
        end
    end

    # Extract actual survey values without treating
    # field names as participant facts.
    def extract_survey_values(value)
      case value
      when Hash
        value.values.flat_map do |item|
          extract_survey_values(item)
        end
      when Array
        value.flat_map do |item|
          extract_survey_values(item)
        end
      when String, Numeric, TrueClass, FalseClass
        [value]
      else
        []
      end
    end

    def audit_questions(
      questions,
      current_user_survey,
      partner_survey
    )
      current_values = extract_survey_values(current_user_survey)
      partner_values = extract_survey_values(partner_survey)

      results = questions.each_with_index.map do |question, index|
        metadata = question.is_a?(Hash) ? question : {}

        current_facts = metadata["currentFactsUsed"]
        partner_facts = metadata["partnerFactsUsed"]

        current_metadata_valid = current_facts.is_a?(Array)
        partner_metadata_valid = partner_facts.is_a?(Array)

        current_facts = [] unless current_metadata_valid
        partner_facts = [] unless partner_metadata_valid

        invalid_current_facts = current_facts.reject do |fact|
          current_values.include?(fact)
        end

        invalid_partner_facts = partner_facts.reject do |fact|
          partner_values.include?(fact)
        end

        {
          "questionNumber" => index + 1,
          "currentFactsUsed" => current_facts,
          "partnerFactsUsed" => partner_facts,
          "invalidCurrentFacts" => invalid_current_facts,
          "invalidPartnerFacts" => invalid_partner_facts,
          "currentFactsProvided" => current_facts.any?,
          "partnerFactsProvided" => partner_facts.any?,
          "metadataValid" =>
            current_metadata_valid && partner_metadata_valid,
          "allFactsValid" =>
            current_metadata_valid &&
            partner_metadata_valid &&
            invalid_current_facts.empty? &&
            invalid_partner_facts.empty?
        }
      end

      {
        "allFactsValid" => results.all? do |result|
          result["allFactsValid"]
        end,
        "questions" => results
      }
    end

    def failure
      {
        success: false,
        questions: []
      }
    end
  end
end