class AddSharedConversationControls < ActiveRecord::Migration[7.1]
  def change
    add_column :game_sessions,
               :round_duration_seconds,
               :integer,
               default: 120,
               null: false

    add_column :game_sessions,
               :paused_remaining_ms,
               :integer

    add_column :game_sessions,
               :conversation_revision,
               :integer,
               default: 0,
               null: false

    add_column :game_sessions,
               :conversation_events,
               :jsonb,
               default: [],
               null: false
  end
end