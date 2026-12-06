require "base64"

module Mutations
  class GenerateImages < GraphQL::Schema::Mutation
    field :success, Boolean, null: false
    field :images, [String], null: false

    argument :game_id, String, required: true
    argument :partner_user_id, String, required: true
    argument :interactions, [GraphQL::Types::JSON], required: true
    argument :avatar_description, String, required: false

    def resolve(
      game_id:,
      partner_user_id:,
      interactions:,
      avatar_description: nil
    )
      user = context[:current_user]

      return failure unless user

      session = GameSession.find_by(id: game_id)

      return failure unless session&.condition == "ai_mediated"

      participation = session.game_participations.find_by(
        user_id: user.id
      )

      return failure unless participation

      partner =
        if session.user_one_id == user.id
          session.user_two
        else
          session.user_one
        end

      return failure unless partner
      return failure unless partner.id.to_s == partner_user_id.to_s
      return failure unless session.game_participations.exists?(
        user_id: partner.id
      )

      return failure unless interactions.is_a?(Array) &&
                            interactions.length == 3

      participation.with_lock do
        return failure if participation.conversation_completed_at.present? ||
                          session.reload.status == "completed"

        preparation = participation.preparation_data || {}
        questions = preparation["questions"]

        return failure unless questions.is_a?(Array) &&
                              questions.length == 3

        saved = preparation["interactions"] || []

        images = Array.new(3) do |index|
          existing_image = participation.generated_images[index]

          valid_image?(existing_image) ? existing_image : ""
        end

        # Normalize the optional avatar description.
        saved_avatar_description =
          preparation["avatarDescription"].to_s.strip

        normalized_avatar_description =
          if avatar_description.nil?
            saved_avatar_description
          else
            avatar_description.strip
          end

        return failure if normalized_avatar_description.length > 500

        # Preserve the avatar description associated with
        # any successfully generated images.
        if images.any?(&:present?)
          return failure unless normalized_avatar_description ==
                                saved_avatar_description
        end

        # Validate all three answers before generating images.
        normalized = interactions.each_with_index.map do |interaction, index|
          question =
            if questions[index].is_a?(Hash)
              questions[index]["question"]
            else
              questions[index]
            end

          return failure unless interaction.is_a?(Hash)
          return failure unless interaction["question"] == question
          return failure unless interaction["response"].is_a?(String)
          return failure unless interaction["response"].strip.present?

          response = interaction["response"].strip

          # Preserve answers associated with successful images.
          if images[index].present?
            return failure unless saved[index].is_a?(Hash)
            return failure unless saved[index]["question"] == question
            return failure unless saved[index]["response"] == response
          end

          {
            "question" => question,
            "response" => response
          }
        end

        # Prefer the exact survey information used during
        # question generation.
        question_context =
          preparation["questionGenerationContext"] || {}

        current_user_survey =
          question_context["currentParticipantSurvey"] ||
          user.reload.settings&.dig("preGameSurvey") ||
          {}

        partner_survey =
          question_context["partnerSurvey"] ||
          partner.reload.settings&.dig("preGameSurvey") ||
          {}

        system_settings =
          question_context["systemSettings"].presence ||
          session.system_settings.presence ||
          GameConfiguration::SYSTEM_SETTINGS

        return failure unless current_user_survey.is_a?(Hash) &&
                              current_user_survey.any?

        return failure unless partner_survey.is_a?(Hash) &&
                              partner_survey.any?

        # Older questions may not have a saved survey snapshot.
        context_source =
          if question_context["currentParticipantSurvey"].present? &&
             question_context["partnerSurvey"].present?
            "question_generation_snapshot"
          else
            "current_surveys"
          end

        existing_metadata =
          preparation["imageGenerationMetadata"] || []

        image_metadata = Array.new(3) do |index|
          existing_metadata[index]
        end

        preparation = preparation.merge(
          "interactions" => normalized,
          "avatarDescription" => normalized_avatar_description
        )

        # Save answers and avatar preference before making
        # external API requests.
        participation.update!(
          preparation_data: preparation,
          generated_images: images
        )

        Rails.logger.info(
          "Generating images for participation #{participation.id}. " \
          "Current participant: #{user.id}. " \
          "Partner: #{partner.id}. " \
          "Context source: #{context_source}."
        )

        normalized.each_with_index do |interaction, index|
          # Skip images that have already been generated.
          next if images[index].present?

          metadata = {
            "imageNumber" => index + 1,
            "currentParticipantId" => user.id,
            "partnerParticipantId" => partner.id,
            "currentParticipantSurvey" => current_user_survey.deep_dup,
            "partnerSurvey" => partner_survey.deep_dup,
            "contextSource" => context_source,
            "question" => interaction["question"],
            "response" => interaction["response"],
            "avatarDescription" => normalized_avatar_description,
            "systemSettings" => system_settings.deep_dup,
            "model" => ImageGenerationService::MODEL,
            "promptVersion" => ImageGenerationService::PROMPT_VERSION,
            "attemptedAt" => Time.current.iso8601,
            "status" => "pending"
          }

          begin
            result = ImageGenerationService.generate(
              response: interaction["response"],
              question: interaction["question"],
              current_user_information: current_user_survey,
              partner_information: partner_survey,
              system_settings: system_settings,
              avatar_description: normalized_avatar_description
            )

            candidate =
              "data:#{result[:mime_type]};base64,#{result[:data]}"

            if valid_image?(candidate)
              images[index] = candidate

              metadata["status"] = "completed"
              metadata["generatedAt"] = Time.current.iso8601
              metadata["mimeType"] = result[:mime_type]
            else
              metadata["status"] = "failed"
              metadata["failureReason"] = "invalid_or_missing_image"
            end
          rescue StandardError => e
            metadata["status"] = "failed"
            metadata["failureReason"] = e.class.name

            Rails.logger.warn(
              "Image generation failed at slot #{index}: #{e.class}"
            )
          end

          image_metadata[index] = metadata
        end

        participation.update!(
          preparation_data: preparation.merge(
            "imageGenerationMetadata" => image_metadata
          ),
          generated_images: images
        )

        Rails.logger.info(
          "Image generation finished for participation " \
          "#{participation.id}. " \
          "Usable images: #{images.count { |image| valid_image?(image) }}/3"
        )

        {
          success: true,
          images: images
        }
      end
    rescue StandardError => e
      Rails.logger.error(
        "Image generation failed: #{e.class}"
      )

      if ImageGenerationService.research_debug?
        puts e.message
      end

      failure
    end

    private

    def valid_image?(value)
      return false unless value.is_a?(String)

      match = /\Adata:image\/(jpeg|png|webp);base64,([A-Za-z0-9+\/=]+)\z/.match(value)

      return false unless match

      bytes = Base64.strict_decode64(match[2])

      case match[1]
      when "jpeg"
        bytes.start_with?("\xFF\xD8\xFF".b) &&
          bytes.end_with?("\xFF\xD9".b)
      when "png"
        bytes.start_with?("\x89PNG\r\n\x1A\n".b)
      when "webp"
        bytes.start_with?("RIFF") &&
          bytes[8, 4] == "WEBP"
      else
        false
      end
    rescue ArgumentError
      false
    end

    def failure
      {
        success: false,
        images: []
      }
    end
  end
end