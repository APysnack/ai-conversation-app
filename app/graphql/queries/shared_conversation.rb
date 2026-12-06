module Queries
  class SharedConversation < GraphQL::Schema::Resolver
    type Types::SharedConversationType, null: false

    argument :id, ID, required: true

    argument :include_materials,
             Boolean,
             required: false,
             default_value: false

    def resolve(id:, include_materials:)
      user = context[:current_user]

      unless user
        raise GraphQL::ExecutionError, "You must be logged in."
      end

      game_session = ::GameSession.find_by(id: id)

      unless game_session
        raise GraphQL::ExecutionError, "Conversation not found."
      end

      SharedConversationService
        .new(game_session, user)
        .state(include_materials: include_materials)

    rescue SharedConversationService::ConversationError => e
      raise GraphQL::ExecutionError, e.message
    end
  end
end