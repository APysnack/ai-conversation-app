module Types
  module Models
    class GameSessionType < Types::BaseObject
      field :id, ID, null: false
      field :condition, String, null: false
      field :status, String, null: false
      field :system_settings, GraphQL::Types::JSON, null: false

      field :user_one, Types::Models::UserType, null: false
      field :user_two, Types::Models::UserType, null: false

      field :game_participations, [Types::Models::GameParticipationType], null: false

      field :preparation_available, Boolean, null: false

      field :created_at, String, null: false
      field :updated_at, String, null: false

      def game_participations
        GameParticipation
          .where(game_session_id: object.id)
          .includes(:user)
          .order(:created_at)
      end

      def preparation_available
        return false unless object.condition == "ai_mediated"

        [object.user_one, object.user_two].all? do |user|
          survey = user.settings&.dig("preGameSurvey")

          survey.is_a?(Hash) && survey.any?
        end
      end
    end
  end
end