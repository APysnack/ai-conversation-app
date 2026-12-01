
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

        # Both participants must complete their surveys
        # before personalized questions can be generated.
        return failure unless survey_completed?(current_user_survey)
        return failure unless survey_completed?(partner_survey)

        system_settings =
          session.system_settings.presence ||
          GameConfiguration::SYSTEM_SETTINGS

        response = GeminiService.test(
          current_user_survey,
          partner_survey,
          system_settings
        )

        parsed_response = JSON.parse(response)
        questions = parsed_response["questions"]

        return failure unless valid_questions?(questions)

        participation.update!(
          preparation_data: existing_data.merge(
            "questions" => questions
          )
        )

        {
          success: true,
          questions: questions
        }
      end
    rescue StandardError => e
      Rails.logger.error(
        "Question generation failed: #{e.class}"
      )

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

    def failure
      {
        success: false,
        questions: []
      }
    end
  end
end
