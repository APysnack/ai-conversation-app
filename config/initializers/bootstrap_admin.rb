Rails.application.config.after_initialize do
  if Rails.env.production? && ENV["ADMIN_EMAIL"].present?
    admin = User.find_by(email: ENV["ADMIN_EMAIL"].strip.downcase)

    if admin && !admin.has_role?(:admin)
      admin.add_role(:admin)
      Rails.logger.info("Administrator role initialized.")
    end
  end
end