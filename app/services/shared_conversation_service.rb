class SharedConversationService
  ROUND_COUNT = 6
  DEFAULT_ROUND_DURATION = 120
  ALLOWED_DURATIONS = [60, 90, 120, 150, 180, 240, 300].freeze

  class ConversationError < StandardError; end

  def initialize(game_session, user)
    @game_session = game_session
    @user = user
  end

  def state(include_materials: false)
    @game_session.reload

    participants = participant_records

    participation = participants.find do |record|
      record.user_id == @user.id
    end

    unless participation || admin?
      raise ConversationError, "Not authorized."
    end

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
      round_duration_seconds: round_duration,

      round_ends_at: @game_session.round_ends_at&.iso8601(3),
      server_time: Time.current.iso8601(3),

      paused: paused?,
      paused_remaining_ms: @game_session.paused_remaining_ms,
      revision: @game_session.conversation_revision,

      materials_ready: materials_ready?,

      my_ready: participation&.ready_at.present?,
      partner_ready: partner&.ready_at.present?,

      ready_count: participants.count do |record|
        record.ready_at.present?
      end,

      my_confirmed: confirmed?(participation),
      partner_confirmed: confirmed?(partner),

      confirmed_count: participants.count do |record|
        confirmed?(record)
      end,

      is_my_turn: current_turn_user_id == @user.id,

      partner_email: participation ? partner_email : nil,

      events: admin? ? @game_session.conversation_events : [],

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

  def perform(
    action,
    expected_round: nil,
    expected_revision: nil,
    duration_seconds: nil
  )
    @game_session.with_lock do
      case action
      when "enable"
        enable!

      when "disable"
        disable!

      when "ready"
        ready!(expected_revision)

      when "confirm_round"
        require_participant!
        require_active!
        require_current_state!(
          expected_round,
          expected_revision
        )

        confirm_round!

      when "pause"
        require_controller!
        require_active!
        require_current_state!(
          expected_round,
          expected_revision
        )

        pause!

      when "resume"
        require_controller!
        require_active!
        require_current_state!(
          expected_round,
          expected_revision
        )

        resume!

      when "restart_timer"
        require_controller!
        require_active!
        require_current_state!(
          expected_round,
          expected_revision
        )

        restart_timer!

      when "previous_round"
        require_controller!
        require_active!
        require_current_state!(
          expected_round,
          expected_revision
        )

        previous_round!

      when "admin_advance"
        require_admin!
        require_active!
        require_current_state!(
          expected_round,
          expected_revision
        )

        admin_advance!

      when "set_duration"
        require_admin!
        require_revision!(expected_revision)

        set_duration!(duration_seconds)

      when "restart_conversation"
        require_admin!
        require_active!
        require_current_state!(
          expected_round,
          expected_revision
        )

        restart_conversation!

      else
        raise ConversationError,
              "Unknown conversation action."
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

  def partner_email
    partner_id =
      if @game_session.user_one_id == @user.id
        @game_session.user_two_id
      else
        @game_session.user_one_id
      end

    User.where(id: partner_id).pick(:email)
  end

  def require_admin!
    unless admin?
      raise ConversationError, "Not authorized."
    end
  end

  def require_participant!
    participant_record ||
      raise(
        ConversationError,
        "You are not assigned to this conversation."
      )
  end

  def require_controller!
    return if admin?

    require_participant!
  end

  def require_enabled!
    unless @game_session.participant_control_enabled
      raise ConversationError,
            "Participant control is disabled."
    end
  end

  def require_active!
    require_enabled!

    unless @game_session.status == "in_progress"
      raise ConversationError,
            "The conversation is not currently active."
    end
  end

  def require_revision!(expected_revision)
    unless expected_revision ==
           @game_session.conversation_revision

      raise ConversationError,
            "The conversation has changed. Please try again."
    end
  end

  def require_current_state!(
    expected_round,
    expected_revision
  )
    require_revision!(expected_revision)

    unless expected_round == @game_session.current_round
      raise ConversationError,
            "The round has changed. Please try again."
    end
  end

  def round_duration
    @game_session.round_duration_seconds ||
      DEFAULT_ROUND_DURATION
  end

  def paused?
    !@game_session.paused_remaining_ms.nil?
  end

  def remaining_ms
    if paused?
      return @game_session.paused_remaining_ms
    end

    deadline = @game_session.round_ends_at

    return 0 unless deadline

    [
      ((deadline - Time.current) * 1000).ceil,
      0
    ].max
  end

  def next_revision
    @game_session.conversation_revision + 1
  end

  def record_event!(action, details = {})
    events = @game_session.conversation_events || []

    event = {
      "action" => action,
      "actor_id" => @user.id,
      "actor_role" => admin? ? "admin" : "participant",
      "round" => @game_session.current_round + 1,
      "timestamp" => Time.current.iso8601(3),
      "details" => details
    }

    @game_session.update!(
      conversation_events: events + [event]
    )
  end

  def clear_confirmations!
    @game_session.game_participations.update_all(
      confirmed_round: -1,
      updated_at: Time.current
    )
  end

  def clear_readiness!
    @game_session.game_participations.update_all(
      ready_at: nil,
      confirmed_round: -1,
      updated_at: Time.current
    )
  end

  def enable!
    require_admin!

    if %w[in_progress completed].include?(
      @game_session.status
    )
      raise ConversationError,
            "This conversation has already started or completed."
    end

    @game_session.update!(
      participant_control_enabled: true,
      status: "pending",
      conversation_revision: next_revision
    )

    record_event!("enable_participant_control")
  end

  def disable!
    require_admin!

    if %w[in_progress completed].include?(
      @game_session.status
    )
      raise ConversationError,
            "You cannot disable an active or completed conversation."
    end

    clear_readiness!

    @game_session.update!(
      participant_control_enabled: false,
      status: "pending",
      current_round: 0,
      round_ends_at: nil,
      paused_remaining_ms: nil,
      conversation_revision: next_revision
    )

    record_event!("disable_participant_control")
  end

  def ready!(expected_revision)
    require_enabled!

    participation = require_participant!

    return if @game_session.status == "in_progress"
    return if @game_session.status == "completed"

    require_revision!(expected_revision)

    unless materials_ready?
      raise ConversationError,
            "Conversation materials are not ready."
    end

    unless participation.ready_at
      participation.update!(
        ready_at: Time.current
      )
    end

    participants = participant_records

    if participants.length == 2 &&
       participants.all? { |record| record.ready_at.present? }

      clear_confirmations!

      @game_session.update!(
        status: "in_progress",
        current_round: 0,
        round_ends_at: Time.current + round_duration.seconds,
        paused_remaining_ms: nil,
        conversation_revision: next_revision
      )
    end
  end

  def confirm_round!
    participation = require_participant!

    if paused?
      raise ConversationError,
            "Resume the timer before continuing."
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
        confirmed?(record)
      end

    advance_round! if everyone_confirmed
  end

  def pause!
    return if paused?

    time_left = remaining_ms

    clear_confirmations!

    @game_session.update!(
      paused_remaining_ms: time_left,
      round_ends_at: nil,
      conversation_revision: next_revision
    )

    record_event!(
      "pause",
      { "remaining_ms" => time_left }
    )
  end

  def resume!
    return unless paused?

    time_left = @game_session.paused_remaining_ms

    @game_session.update!(
      round_ends_at: Time.current + (time_left / 1000.0),
      paused_remaining_ms: nil,
      conversation_revision: next_revision
    )

    record_event!(
      "resume",
      { "remaining_ms" => time_left }
    )
  end

  def restart_timer!
    was_paused = paused?

    clear_confirmations!

    @game_session.update!(
      round_ends_at:
        was_paused ? nil : Time.current + round_duration.seconds,

      paused_remaining_ms:
        was_paused ? round_duration * 1000 : nil,

      conversation_revision: next_revision
    )

    record_event!("restart_timer")
  end

  def previous_round!
    if @game_session.current_round.zero?
      raise ConversationError,
            "You are already on the first round."
    end

    previous_round = @game_session.current_round

    record_event!(
      "previous_round",
      {
        "from_round" => previous_round + 1,
        "to_round" => previous_round
      }
    )

    move_to_round!(previous_round - 1)
  end

  def admin_advance!
    if @game_session.current_round >= ROUND_COUNT - 1
      raise ConversationError,
            "Use normal completion on the final round."
    end

    record_event!("admin_advance")

    advance_round!
  end

  def advance_round!
    if @game_session.current_round == ROUND_COUNT - 1
      complete!
    else
      move_to_round!(
        @game_session.current_round + 1
      )
    end
  end

  def move_to_round!(round)
    was_paused = paused?

    clear_confirmations!

    @game_session.update!(
      current_round: round,

      round_ends_at:
        was_paused ? nil : Time.current + round_duration.seconds,

      paused_remaining_ms:
        was_paused ? round_duration * 1000 : nil,

      conversation_revision: next_revision
    )
  end

  def set_duration!(duration_seconds)
    require_enabled!

    if @game_session.status == "completed"
      raise ConversationError,
            "This conversation has already completed."
    end

    unless ALLOWED_DURATIONS.include?(duration_seconds)
      raise ConversationError,
            "Invalid round duration."
    end

    previous_duration = round_duration

    @game_session.update!(
      round_duration_seconds: duration_seconds,
      conversation_revision: next_revision
    )

    record_event!(
      "set_duration",
      {
        "previous_duration" => previous_duration,
        "new_duration" => duration_seconds
      }
    )
  end

  def restart_conversation!
    if participant_records.any? do |record|
      record.conversation_completed_at.present?
    end
      raise ConversationError,
            "Cannot restart a completed participation."
    end

    record_event!("restart_conversation")

    clear_readiness!

    @game_session.update!(
      status: "pending",
      current_round: 0,
      round_ends_at: nil,
      paused_remaining_ms: nil,
      conversation_revision: next_revision
    )
  end

  def complete!
    completed_at = Time.current

    @game_session.update!(
      status: "completed",
      round_ends_at: nil,
      paused_remaining_ms: nil,
      conversation_revision: next_revision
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
      participation.confirmed_round ==
        @game_session.current_round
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
      [
        first_images[index],
        second_images[index]
      ]
    end
  end
end