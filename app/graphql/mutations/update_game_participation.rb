module Mutations
  class UpdateGameParticipation < GraphQL::Schema::Mutation
    field :success, Boolean, null: false
    field :message, String, null: false

    field :participation,
          Types::Models::GameParticipationType,
          null: true

    argument :participation_id, ID, required: true

    argument :preparation_data,
             GraphQL::Types::JSON,
             required: false

    argument :post_game_survey,
             GraphQL::Types::JSON,
             required: false

    argument :conversation_completed,
             Boolean,
             required: false

    def resolve(
      participation_id:,
      preparation_data: nil,
      post_game_survey: nil,
      conversation_completed: nil
    )
      user = context[:current_user]

      unless user
        return failure("You must be logged in.")
      end

      if preparation_data.nil? &&
         post_game_survey.nil? &&
         conversation_completed.nil?

        return failure("No data was provided to update.")
      end

      participation = user.game_participations.find_by(
        id: participation_id
      )

      unless participation
        return failure("Participation not found.")
      end

      game_session = participation.game_session

      if game_session.participant_control_enabled &&
         !conversation_completed.nil?

        return failure(
          "Conversation completion is managed by the shared session."
        )
      end

      if !post_game_survey.nil? &&
         participation.conversation_completed_at.nil?

        return failure(
          "Complete your conversation before submitting the survey."
        )
      end

      attributes = {}

      unless preparation_data.nil?
        attributes[:preparation_data] = preparation_data
      end

      unless post_game_survey.nil?
        attributes[:post_game_survey] = post_game_survey
      end

      unless conversation_completed.nil?
        attributes[:conversation_completed_at] =
          conversation_completed ?
            (participation.conversation_completed_at || Time.current) :
            nil
      end

      if participation.update(attributes)
        {
          success: true,
          message: "Participation updated successfully.",
          participation: participation
        }
      else
        failure(participation.errors.full_messages.join(", "))
      end
    end

    private

    def failure(message)
      {
        success: false,
        message: message,
        participation: nil
      }
    end
  end
end