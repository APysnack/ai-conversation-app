Rails.application.routes.draw do
  post "/graphql", to: "graphql#execute"

  if Rails.env.development?
    mount GraphiQL::Rails::Engine,
          at: "/graphiql",
          graphql_path: "/graphql"
  end

  get "current_user", to: "current_user#index"

  get "up" => "rails/health#show",
      as: :rails_health_check

  # React frontend routes in production.
  if Rails.env.production?
    root "frontend#index"

    get "/login", to: "frontend#index"
    get "/register", to: "frontend#index"
    get "/members", to: "frontend#index"
    get "/settings", to: "frontend#index"
    get "/pregame", to: "frontend#index"
    get "/preparation", to: "frontend#index"
    get "/game", to: "frontend#index"

    get "/conversation/:gameId",
        to: "frontend#index"

    get "/postgame/:gameId",
        to: "frontend#index"

    get "/data", to: "frontend#index"
    get "/admin", to: "frontend#index"
    get "/admin/analytics", to: "frontend#index"

    get "/admin/conversations",
        to: "frontend#index"

    get "/admin/game-sessions/:id",
        to: "frontend#index"
  end

  devise_for :users,
             path: "",
             path_names: {
               sign_in: "login",
               sign_out: "logout",
               registration: "signup"
             },
             controllers: {
               sessions: "users/sessions",
               registrations: "users/registrations"
             }
end