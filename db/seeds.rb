
# db/seeds.rb

# Create default roles.
Role.find_or_create_by!(name: "admin")
Role.find_or_create_by!(name: "member")

puts "Default roles initialized."

if Rails.env.development?
  participant_count = Integer(
    ENV.fetch("PARTICIPANT_COUNT", "8")
  )

  unless participant_count >= 4 && participant_count.even?
    raise ArgumentError,
          "PARTICIPANT_COUNT must be an even number of at least 4."
  end

  admin_email = ENV.fetch(
    "ADMIN_EMAIL",
    "admin@gmail.com"
  )

  admin_password = ENV.fetch(
    "ADMIN_PASSWORD",
    "password"
  )

  participant_password = ENV.fetch(
    "PARTICIPANT_PASSWORD",
    "password"
  )

  ActiveRecord::Base.transaction do
    # Create the admin account.
    admin = User.find_or_create_by!(
      email: admin_email
    ) do |user|
      user.password = admin_password
      user.password_confirmation = admin_password
    end

    admin.add_role(:admin) unless admin.has_role?(:admin)

    puts "Admin account initialized: #{admin.email}"

    # Create participant accounts.
    participants = Array.new(participant_count) do |index|
      email = "participant#{index + 1}@gmail.com"

      participant = User.find_or_create_by!(
        email: email
      ) do |user|
        user.password = participant_password
        user.password_confirmation = participant_password
      end

      if participant.has_role?(:admin)
        raise "#{email} cannot be both an admin and a participant."
      end

      participant.add_role(:member) unless participant.has_role?(:member)

      puts "Participant initialized: #{participant.email}"

      participant
    end

    # Find or create a session without duplicating
    # existing sessions or overwriting research data.
    create_session = lambda do |user_one, user_two, condition|
      existing_session = GameSession
        .where(condition: condition)
        .where(
          "(user_one_id = :one AND user_two_id = :two) OR " \
          "(user_one_id = :two AND user_two_id = :one)",
          one: user_one.id,
          two: user_two.id
        )
        .first

      session = existing_session || GameSession.create!(
        user_one: user_one,
        user_two: user_two,
        condition: condition,
        status: "pending",
        system_settings: GameConfiguration::SYSTEM_SETTINGS.deep_dup
      )

      puts "#{condition}: #{user_one.email} <-> #{user_two.email}"

      session
    end

    # CONTROL CONDITION
    #
    # Example with eight participants:
    # P1 + P2
    # P3 + P4
    # P5 + P6
    # P7 + P8

    puts "\nCreating control sessions..."

    participants.each_slice(2) do |user_one, user_two|
      create_session.call(
        user_one,
        user_two,
        "control"
      )
    end

    # AI-MEDIATED CONDITION
    #
    # Shift the participant list by one position.
    #
    # Example with eight participants:
    # P2 + P3
    # P4 + P5
    # P6 + P7
    # P8 + P1
    #
    # This ensures everyone has a different partner.

    puts "\nCreating AI-mediated sessions..."

    participants.rotate(1).each_slice(2) do |user_one, user_two|
      create_session.call(
        user_one,
        user_two,
        "ai_mediated"
      )
    end

    puts "\nExperiment infrastructure initialized."
    puts "Configured participants: #{participant_count}"
    puts "Configured control sessions: #{participant_count / 2}"
    puts "Configured AI-mediated sessions: #{participant_count / 2}"
    puts "Configured participation records: #{participant_count * 2}"
  end
else
  puts "Research accounts are only seeded in development."
end

puts "\nDatabase seeding complete."
