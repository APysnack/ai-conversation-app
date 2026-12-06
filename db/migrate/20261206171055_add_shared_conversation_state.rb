class AddSharedConversationState < ActiveRecord::Migration[7.1]
  def change
    add_column :game_sessions,
               :participant_control_enabled,
               :boolean,
               default: false,
               null: false

    add_column :game_sessions,
               :current_round,
               :integer,
               default: 0,
               null: false

    add_column :game_sessions,
               :round_ends_at,
               :datetime

    add_column :game_participations,
               :ready_at,
               :datetime

    add_column :game_participations,
               :confirmed_round,
               :integer,
               default: -1,
               null: false
  end
end