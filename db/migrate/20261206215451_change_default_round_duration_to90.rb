class ChangeDefaultRoundDurationTo90 < ActiveRecord::Migration[7.1]
  def change
    change_column_default :game_sessions,
                          :round_duration_seconds,
                          from: 120,
                          to: 90
  end
end