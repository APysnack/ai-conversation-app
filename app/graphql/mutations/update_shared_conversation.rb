module Mutations
  class UpdateSharedConversation < GraphQL::Schema::Mutation
    field :success, Boolean, null: false
    field :message, String, null: false

    field :conversation,
          Types::SharedConversationType,
          null: true

    argument :id, ID, required: true
    argument :action, String, required: true

    argument :expected_round,
             Integer,
             required: false

    argument :expected_revision,
             Integer,
             required: false

    argument :duration_seconds,
             Integer,
             required: false

    def resolve(
      id:,
      action:,
      expected_round: nil,
      expected_revision: nil,
      duration_seconds: nil
    )
      user = context[:current_user]

      unless user
        raise GraphQL::ExecutionError,
              "You must be logged in."
      end

      game_session = ::GameSession.find_by(id: id)

      unless game_session
        raise GraphQL::ExecutionError,
              "Conversation not found."
      end

      conversation = SharedConversationService
        .new(game_session, user)
        .perform(
          action,
          expected_round: expected_round,
          expected_revision: expected_revision,
          duration_seconds: duration_seconds
        )

      {
        success: true,
        message: "Conversation updated successfully.",
        conversation: conversation
      }

    rescue SharedConversationService::ConversationError,
           ActiveRecord::RecordInvalid => e

      {
        success: false,
        message: e.message,
        conversation: nil
      }
    end
  end
end