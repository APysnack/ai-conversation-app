class FrontendController < ActionController::API
  def index
    index_path = Rails.root.join("public", "index.html")

    if File.exist?(index_path)
      send_file index_path,
                type: "text/html",
                disposition: "inline"
    else
      render plain: "Frontend has not been built.",
             status: :not_found
    end
  end
end