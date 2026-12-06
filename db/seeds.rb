# db/seeds.rb

require "json"

seed_experiment =
  Rails.env.development? ||
  (
    Rails.env.production? &&
    ENV["SEED_EXPERIMENT"] == "true"
  )

reset_experiment =
  Rails.env.production? &&
  ENV["RESET_EXPERIMENT"] == "true"

if reset_experiment && !seed_experiment
  raise ArgumentError,
        "RESET_EXPERIMENT requires SEED_EXPERIMENT=true."
end

ActiveRecord::Base.transaction do
  # RESET EXPERIMENTAL DATA
  #
  # Clear application tables without dropping the database
  # or modifying Rails migration history.

  if reset_experiment
    puts "\nWARNING: Clearing all experimental data."

    ActiveRecord::Base.connection.execute(
      <<~SQL
        TRUNCATE TABLE
          game_participations,
          game_sessions,
          users_roles,
          users,
          roles
        RESTART IDENTITY
      SQL
    )

    puts "Database cleared successfully."
    puts "Remaining users: #{User.count}"
    puts "Remaining sessions: #{GameSession.count}"
    puts "Remaining participations: #{GameParticipation.count}"

    unless User.count.zero? &&
           GameSession.count.zero? &&
           GameParticipation.count.zero?
      raise "Experimental database reset failed."
    end
  end

  # CREATE DEFAULT ROLES

  Role.find_or_create_by!(name: "admin")
  Role.find_or_create_by!(name: "member")

  puts "Default roles initialized."

  if seed_experiment
    admin_email = ENV.fetch(
      "ADMIN_EMAIL",
      "admin@gmail.com"
    )

    # CONFIGURE PASSWORDS

    if Rails.env.production?
      admin_password = ENV.fetch("ADMIN_PASSWORD")

      participant_passwords = JSON.parse(
        ENV.fetch("PARTICIPANT_PASSWORDS")
      )
    else
      admin_password = "researchskills"

      participant_passwords = [
        "bicycle",
        "pineapple",
        "elephant",
        "pancakes",
        "rainbow",
        "popcorn",
        "penguin",
        "watermelon",
        "mountain",
        "dinosaur",
        "sunflower",
        "blueberry"
      ]
    end

    valid_passwords =
      participant_passwords.is_a?(Array) &&
      participant_passwords.all? do |password|
        password.is_a?(String) &&
          password.length >= 6
      end

    unless valid_passwords
      raise ArgumentError,
            "Participant passwords must be an array of valid passwords."
    end

    participant_count = participant_passwords.length

    unless participant_count >= 4 &&
           (participant_count % 4).zero?
      raise ArgumentError,
            "The participant count must be a multiple of 4."
    end

    unless participant_passwords.uniq.length == participant_count
      raise ArgumentError,
            "Participant passwords must be unique."
    end

    # CREATE ADMIN ACCOUNT

    admin = User.find_or_create_by!(
      email: admin_email
    ) do |user|
      user.password = admin_password
      user.password_confirmation = admin_password
    end

    admin.add_role(:admin) unless admin.has_role?(:admin)

    puts "\nAdmin account initialized."
    puts "Email: #{admin.email}"

    if Rails.env.development?
      puts "Password: #{admin_password}"
    end

    # CREATE PARTICIPANT ACCOUNTS

    puts "\nCreating participant accounts..."

    participants = participant_passwords.each_with_index.map do |password, index|
      email = "user#{index + 1}@gmail.com"

      participant = User.find_or_create_by!(
        email: email
      ) do |user|
        user.password = password
        user.password_confirmation = password
      end

      if participant.has_role?(:admin)
        raise "#{email} cannot be both an admin and a participant."
      end

      participant.add_role(:member) unless participant.has_role?(:member)

      if Rails.env.development?
        puts "#{participant.email} | Password: #{password}"
      else
        puts "Participant initialized: #{participant.email}"
      end

      participant
    end

    # SESSION CREATION HELPER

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
        round_duration_seconds: 90,
        system_settings: GameConfiguration::SYSTEM_SETTINGS.deep_dup
      )

      puts "#{condition}: #{user_one.email} <-> #{user_two.email}"

      session
    end

    # CREATE INDEPENDENT GROUPS OF FOUR
    #
    # Control:
    #   User 1 + User 2
    #   User 3 + User 4
    #
    # AI-mediated:
    #   User 2 + User 3
    #   User 4 + User 1

    participants.each_slice(4).with_index(1) do |group, group_number|
      user_one, user_two, user_three, user_four = group

      puts "\n========================================"
      puts "GROUP #{group_number}"
      puts "========================================"

      puts "\nCreating control sessions..."

      create_session.call(
        user_one,
        user_two,
        "control"
      )

      create_session.call(
        user_three,
        user_four,
        "control"
      )

      puts "\nCreating AI-mediated sessions..."

      create_session.call(
        user_two,
        user_three,
        "ai_mediated"
      )

      create_session.call(
        user_four,
        user_one,
        "ai_mediated"
      )
    end

    # VERIFY DATABASE CONTENTS

    if reset_experiment
      expected_counts = {
        users: participant_count + 1,
        sessions: participant_count,
        control_sessions: participant_count / 2,
        ai_sessions: participant_count / 2,
        participations: participant_count * 2
      }

      actual_counts = {
        users: User.count,
        sessions: GameSession.count,
        control_sessions: GameSession.where(condition: "control").count,
        ai_sessions: GameSession.where(condition: "ai_mediated").count,
        participations: GameParticipation.count
      }

      unless actual_counts == expected_counts
        raise "Unexpected database counts: #{actual_counts.inspect}"
      end

      puts "\nDatabase verification passed."
    end

    # SUMMARY

    puts "\n========================================"
    puts "EXPERIMENT INFRASTRUCTURE INITIALIZED"
    puts "========================================"

    puts "Total accounts: #{User.count}"
    puts "Configured participants: #{participant_count}"
    puts "Configured groups: #{participant_count / 4}"
    puts "Control sessions: #{GameSession.where(condition: 'control').count}"
    puts "AI-mediated sessions: #{GameSession.where(condition: 'ai_mediated').count}"
    puts "Total sessions: #{GameSession.count}"
    puts "Participation records: #{GameParticipation.count}"
  else
    puts "Experimental account seeding is disabled."
  end
end

puts "\nDatabase seeding complete."