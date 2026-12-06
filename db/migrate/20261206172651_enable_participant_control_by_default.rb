class EnableParticipantControlByDefault < ActiveRecord::Migration[7.1]
  def up
    change_column_default :game_sessions,
                          :participant_control_enabled,
                          from: false,
                          to: true

    execute <<~SQL
      UPDATE game_sessions
      SET participant_control_enabled = TRUE
      WHERE status IN ('pending', 'ready')
    SQL
  end

  def down
    change_column_default :game_sessions,
                          :participant_control_enabled,
                          from: true,
                          to: false
  end
end