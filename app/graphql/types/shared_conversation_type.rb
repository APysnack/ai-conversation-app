module Types
  class SharedConversationType < Types::BaseObject
    field :id, ID, null: false
    field :condition, String, null: false
    field :status, String, null: false
    field :enabled, Boolean, null: false

    field :current_round, Integer, null: false
    field :round_count, Integer, null: false
    field :round_duration_seconds, Integer, null: false

    field :round_ends_at, String, null: true
    field :server_time, String, null: false

    field :paused, Boolean, null: false
    field :paused_remaining_ms, Integer, null: true
    field :revision, Integer, null: false

    field :materials_ready, Boolean, null: false

    field :my_ready, Boolean, null: false
    field :partner_ready, Boolean, null: false
    field :ready_count, Integer, null: false

    field :my_confirmed, Boolean, null: false
    field :partner_confirmed, Boolean, null: false
    field :confirmed_count, Integer, null: false

    field :is_my_turn, Boolean, null: false
    field :partner_email, String, null: true

    field :events, GraphQL::Types::JSON, null: false

    field :images, [String, null: true], null: false
  end
end