
require "base64"

module Mutations
  class GenerateImages < GraphQL::Schema::Mutation
    field :success, Boolean, null: false
    field :images, [String], null: false

    argument :game_id, String, required: true
    argument :partner_user_id, String, required: true
    argument :interactions, [GraphQL::Types::JSON], required: true

    def resolve(game_id:, partner_user_id:, interactions:)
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
      return failure unless session.game_participations.exists?(user_id: partner.id)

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

        # Preserve valid images and replace failed images
        # or old SVG placeholders with empty strings.
        images = Array.new(3) do |index|
          existing_image = participation.generated_images[index]

          valid_image?(existing_image) ? existing_image : ""
        end

        # Validate all three interactions before generating images.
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

          # Do not allow an answer to change if its image
          # has already been successfully generated.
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

        # Save the participant's answers.
        participation.update!(
          preparation_data: preparation.merge(
            "interactions" => normalized
          ),
          generated_images: images
        )

        current_user_survey =
          user.settings&.dig("preGameSurvey") || {}

        partner_survey =
          partner.settings&.dig("preGameSurvey") || {}

        system_settings =
          session.system_settings.presence ||
          GameConfiguration::SYSTEM_SETTINGS

        normalized.each_with_index do |interaction, index|
          # Skip images that have already been generated.
          next if images[index].present?

          begin
            result = ImageGenerationService.generate(
              response: interaction["response"],
              question: interaction["question"],
              current_user_information: current_user_survey,
              partner_information: partner_survey,
              system_settings: system_settings
            )

            candidate =
              "data:#{result[:mime_type]};base64,#{result[:data]}"

            if valid_image?(candidate)
              images[index] = candidate
            end
          rescue StandardError => e
            Rails.logger.warn(
              "Image generation failed at slot #{index}: #{e.class}"
            )
          end
        end

        participation.update!(
          generated_images: images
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
