class SharedConversationService
  ROUND_COUNT = 6
  ROUND_DURATION = 120.seconds

  class ConversationError < StandardError; end

  def initialize(game_session, user)
    @game_session = game_session
    @user = user
  end

  def state(include_materials: false)
    @game_session.reload

    participation = participant_record

    unless participation || admin?
      raise ConversationError, "Not authorized."
    end

    participants = participant_records

    partner = participants.find do |record|
      record.user_id != @user.id
    end

    result = {
      id: @game_session.id,
      condition: @game_session.condition,
      status: @game_session.status,
      enabled: @game_session.participant_control_enabled,
      current_round: @game_session.current_round,
      round_count: ROUND_COUNT,
      round_ends_at: @game_session.round_ends_at&.iso8601(3),
      server_time: Time.current.iso8601(3),
      materials_ready: materials_ready?,
      my_ready: participation&.ready_at.present?,
      partner_ready: partner&.ready_at.present?,
      ready_count: participants.count { |record| record.ready_at.present? },
      my_confirmed: confirmed?(participation),
      partner_confirmed: confirmed?(partner),
      is_my_turn: current_turn_user_id == @user.id,
      images: []
    }

    if include_materials &&
       participation &&
       @game_session.participant_control_enabled &&
       @game_session.status == "in_progress" &&
       @game_session.condition == "ai_mediated"

      result[:images] = ordered_images
    end

    result
  end

  def perform(action, expected_round: nil)
    @game_session.with_lock do
      case action
      when "enable"
        enable!
      when "disable"
        disable!
      when "ready"
        ready!
      when "confirm_round"
        confirm_round!(expected_round)
      else
        raise ConversationError, "Unknown conversation action."
      end
    end

    state
  end

  private

  def admin?
    @user.has_role?(:admin)
  end

  def participant_records
    @game_session.game_participations
      .select(
        :id,
        :game_session_id,
        :user_id,
        :ready_at,
        :confirmed_round,
        :conversation_completed_at
      )
      .to_a
  end

  def participant_record
    participant_records.find do |record|
      record.user_id == @user.id
    end
  end

  def require_admin!
    unless admin?
      raise ConversationError, "Not authorized."
    end
  end

  def require_participant!
    participant_record ||
      raise(ConversationError, "You are not assigned to this conversation.")
  end

  def require_enabled!
    unless @game_session.participant_control_enabled
      raise ConversationError,
            "Your researcher has not enabled this conversation."
    end
  end

  def enable!
    require_admin!

    if %w[in_progress completed].include?(@game_session.status)
      raise ConversationError,
            "This conversation has already started or completed."
    end

    unless materials_ready?
      raise ConversationError,
            "Both participants must finish their preparation first."
    end

    @game_session.update!(
      participant_control_enabled: true,
      status: "ready"
    )
  end

  def disable!
    require_admin!

    if %w[in_progress completed].include?(@game_session.status)
      raise ConversationError,
            "You cannot disable a conversation after it has started."
    end

    @game_session.update!(
      participant_control_enabled: false,
      status: "pending",
      current_round: 0,
      round_ends_at: nil
    )

    @game_session.game_participations.update_all(
      ready_at: nil,
      confirmed_round: -1
    )
  end

  def ready!
    require_enabled!

    participation = require_participant!

    return if @game_session.status == "in_progress"
    return if @game_session.status == "completed"

    unless materials_ready?
      raise ConversationError,
            "Conversation materials are not ready."
    end

    unless participation.ready_at
      participation.update!(ready_at: Time.current)
    end

    participants = participant_records

    if participants.length == 2 &&
       participants.all? { |record| record.ready_at.present? }

      @game_session.update!(
        status: "in_progress",
        current_round: 0,
        round_ends_at: Time.current + ROUND_DURATION
      )
    end
  end

  def confirm_round!(expected_round)
    require_enabled!

    participation = require_participant!

    return if @game_session.status == "completed"

    unless @game_session.status == "in_progress"
      raise ConversationError, "The conversation has not started."
    end

    # Ignore duplicate or delayed requests from an earlier round.
    unless expected_round == @game_session.current_round
      return
    end

    if @game_session.round_ends_at.nil? ||
       Time.current < @game_session.round_ends_at

      raise ConversationError,
            "Please wait until the round timer finishes."
    end

    participation.update!(
      confirmed_round: @game_session.current_round
    )

    participants = participant_records

    everyone_confirmed =
      participants.length == 2 &&
      participants.all? do |record|
        record.confirmed_round == @game_session.current_round
      end

    return unless everyone_confirmed

    if @game_session.current_round == ROUND_COUNT - 1
      complete!
    else
      @game_session.update!(
        current_round: @game_session.current_round + 1,
        round_ends_at: Time.current + ROUND_DURATION
      )
    end
  end

  def complete!
    completed_at = Time.current

    @game_session.update!(
      status: "completed",
      round_ends_at: nil
    )

    @game_session.game_participations.each do |participation|
      participation.update!(
        conversation_completed_at:
          participation.conversation_completed_at || completed_at
      )
    end
  end

  def confirmed?(participation)
    participation.present? &&
      participation.confirmed_round == @game_session.current_round
  end

  def current_turn_user_id
    if @game_session.current_round.even?
      @game_session.user_one_id
    else
      @game_session.user_two_id
    end
  end

  def materials_ready?
    participants = participant_records

    return false unless participants.length == 2

    surveys_ready = User
      .where(id: participants.map(&:user_id))
      .where(
        "jsonb_typeof(settings -> 'preGameSurvey') = 'object'"
      )
      .where(
        "settings -> 'preGameSurvey' <> '{}'::jsonb"
      )
      .count == 2

    return false unless surveys_ready

    return true if @game_session.condition == "control"

    # Check image readiness inside PostgreSQL rather than loading
    # the base64 image strings into Ruby on every polling request.
    ready_count = @game_session.game_participations
      .where(<<~SQL)
        CASE
          WHEN jsonb_typeof(generated_images) = 'array'
          THEN
            jsonb_array_length(generated_images) = 3
            AND NOT EXISTS (
              SELECT 1
              FROM jsonb_array_elements_text(generated_images) AS image(value)
              WHERE image.value IS NULL
                 OR image.value !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$'
            )
          ELSE FALSE
        END
      SQL
      .count

    ready_count == 2
  end

  def ordered_images
    records = @game_session.game_participations
      .select(:user_id, :generated_images)
      .index_by(&:user_id)

    first_images =
      records[@game_session.user_one_id]&.generated_images || []

    second_images =
      records[@game_session.user_two_id]&.generated_images || []

    3.times.flat_map do |index|
      [first_images[index], second_images[index]]
    end
  end
end