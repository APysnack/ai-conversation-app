import { useState } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import { gql } from '@apollo/client';
import { Link } from 'react-router-dom';

import { useTheme } from '../../context/ThemeContext';

import SharedRoundTimer, { useSharedRoundTimer } from '../../components/SharedRoundTimer';

import {
  GET_ADMIN_SHARED_CONVERSATION,
  UPDATE_SHARED_CONVERSATION,
} from '../../utils/sharedConversationQueries';

const ROUND_DURATIONS = [60, 90, 120, 150, 180, 240, 300];

const GET_SESSION_LIST = gql`
  query GetSharedConversationSessionList {
    allGameSessions {
      id
      condition
      status
      userOne {
        id
        email
      }
      userTwo {
        id
        email
      }
    }
  }
`;

const EVENT_LABELS = {
  enable_participant_control: 'Participant control enabled',
  disable_participant_control: 'Participant control disabled',
  pause: 'Timer paused',
  resume: 'Timer resumed',
  restart_timer: 'Timer restarted',
  previous_round: 'Returned to previous round',
  admin_advance: 'Admin advanced round',
  set_duration: 'Round duration changed',
  restart_conversation: 'Conversation restarted',
};

function SessionControls({ session }) {
  const { theme } = useTheme();

  const [actionError, setActionError] = useState('');
  const [showEvents, setShowEvents] = useState(false);

  const { data, error, refetch } = useQuery(GET_ADMIN_SHARED_CONVERSATION, {
    variables: { id: session.id },
    fetchPolicy: 'no-cache',
    pollInterval: 3000,
    notifyOnNetworkStatusChange: false,
  });

  const [updateConversation, { loading }] = useMutation(UPDATE_SHARED_CONVERSATION, {
    fetchPolicy: 'no-cache',
  });

  const conversation = data?.sharedConversation;

  const timer = useSharedRoundTimer(conversation);

  const colors = theme.colors;

  const isCompleted = conversation?.status === 'completed';

  const isInProgress = conversation?.status === 'in_progress';

  const controlsDisabled = loading || Boolean(error);

  const title =
    session.condition === 'ai_mediated' ? 'Image Conversation' : 'Question Conversation';

  const events = Array.isArray(conversation?.events) ? conversation.events : [];

  function buttonStyle(disabled = false, secondary = false) {
    return {
      width: '100%',
      padding: '12px',
      boxSizing: 'border-box',
      borderRadius: '8px',
      border: secondary ? `1px solid ${colors.cardBorder}` : 'none',
      background: secondary ? colors.background : colors.primaryButton,
      color: secondary ? colors.text : 'white',
      fontWeight: 600,
      cursor: disabled ? 'default' : 'pointer',
      opacity: disabled ? 0.5 : 1,
    };
  }

  async function performAction(action, durationSeconds = null) {
    if (!conversation || controlsDisabled) return;

    setActionError('');

    try {
      const result = await updateConversation({
        variables: {
          id: session.id,
          action,
          expectedRound: conversation.currentRound,
          expectedRevision: conversation.revision,
          durationSeconds,
        },
      });

      const response = result.data?.updateSharedConversation;

      if (!response?.success) {
        throw new Error(response?.message || 'Unable to update session.');
      }

      await refetch();
    } catch (err) {
      setActionError(err.message);

      try {
        await refetch();
      } catch {
        // Connection errors are displayed separately.
      }
    }
  }

  function confirmAction(action, message) {
    if (window.confirm(message)) {
      performAction(action);
    }
  }

  function renderDurationSelector() {
    if (isCompleted || !conversation.enabled) {
      return null;
    }

    return (
      <div
        style={{
          marginTop: '18px',
          marginBottom: '18px',
        }}
      >
        <label
          htmlFor={`duration-${session.id}`}
          style={{
            display: 'block',
            fontWeight: 600,
            marginBottom: '8px',
          }}
        >
          Round Duration
        </label>

        <select
          id={`duration-${session.id}`}
          value={conversation.roundDurationSeconds}
          disabled={controlsDisabled}
          onChange={(event) => performAction('set_duration', Number(event.target.value))}
          style={{
            width: '100%',
            padding: '12px',
            borderRadius: '8px',
            border: `1px solid ${colors.cardBorder}`,
            background: colors.background,
            color: colors.text,
          }}
        >
          {ROUND_DURATIONS.map((duration) => (
            <option key={duration} value={duration}>
              {duration} seconds
              {' ('}
              {duration / 60} minutes)
            </option>
          ))}
        </select>

        {isInProgress && (
          <p
            style={{
              fontSize: '13px',
              opacity: 0.8,
              lineHeight: 1.5,
            }}
          >
            Changes apply to subsequent rounds. Restart the current timer to apply the new duration
            immediately.
          </p>
        )}
      </div>
    );
  }

  function renderActiveControls() {
    if (!isInProgress || !conversation.enabled) {
      return null;
    }

    const previousDisabled = controlsDisabled || conversation.currentRound === 0;

    const advanceDisabled =
      controlsDisabled || conversation.currentRound === conversation.roundCount - 1;

    return (
      <div
        style={{
          borderTop: `1px solid ${colors.cardBorder}`,
          marginTop: '18px',
          paddingTop: '18px',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '12px',
            alignItems: 'center',
          }}
        >
          <div>
            <div
              style={{
                fontSize: '13px',
                opacity: 0.8,
              }}
            >
              Current Round
            </div>

            <strong style={{ fontSize: '28px' }}>
              {conversation.currentRound + 1}
              {' / '}
              {conversation.roundCount}
            </strong>
          </div>

          <SharedRoundTimer timer={timer} colors={colors} compact />
        </div>

        <p>
          <strong>Ready to advance:</strong> {conversation.confirmedCount} of 2
        </p>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '10px',
          }}
        >
          <button
            type="button"
            disabled={controlsDisabled}
            style={buttonStyle(controlsDisabled, true)}
            onClick={() => performAction(timer.paused ? 'resume' : 'pause')}
          >
            {timer.paused ? 'Resume' : 'Pause'}
          </button>

          <button
            type="button"
            disabled={controlsDisabled}
            style={buttonStyle(controlsDisabled, true)}
            onClick={() =>
              confirmAction('restart_timer', 'Restart the current round timer on both devices?')
            }
          >
            Restart Timer
          </button>

          <button
            type="button"
            disabled={previousDisabled}
            style={buttonStyle(previousDisabled, true)}
            onClick={() =>
              confirmAction('previous_round', 'Return both participants to the previous round?')
            }
          >
            Previous Round
          </button>

          <button
            type="button"
            disabled={advanceDisabled}
            style={buttonStyle(advanceDisabled, true)}
            onClick={() =>
              confirmAction(
                'admin_advance',
                'Advance both participants without waiting ' +
                  'for the timer or their confirmations? ' +
                  'This intervention will be recorded.'
              )
            }
          >
            Advance Round
          </button>
        </div>

        <div style={{ marginTop: '16px' }}>
          <button
            type="button"
            disabled={controlsDisabled}
            style={buttonStyle(controlsDisabled, true)}
            onClick={() =>
              confirmAction(
                'restart_conversation',
                'Restart the entire conversation? Both ' +
                  'participants will return to the waiting room. ' +
                  'Their generated images will be preserved.'
              )
            }
          >
            Restart Entire Conversation
          </button>
        </div>
      </div>
    );
  }

  function renderEventHistory() {
    return (
      <div
        style={{
          marginTop: '20px',
          paddingTop: '16px',
          borderTop: `1px solid ${colors.cardBorder}`,
        }}
      >
        <button
          type="button"
          aria-expanded={showEvents}
          onClick={() => setShowEvents((previous) => !previous)}
          style={{
            background: 'transparent',
            border: 'none',
            color: colors.text,
            cursor: 'pointer',
            padding: 0,
            fontWeight: 600,
          }}
        >
          {showEvents ? '▾' : '▸'} Intervention History
          {' ('}
          {events.length})
        </button>

        {showEvents && (
          <div style={{ marginTop: '12px' }}>
            {events.length === 0 ? (
              <p>No interventions recorded.</p>
            ) : (
              [...events].reverse().map((event, index) => (
                <div
                  key={`${event.timestamp}-${index}`}
                  style={{
                    padding: '12px 0',
                    borderBottom: `1px solid ${colors.cardBorder}`,
                  }}
                >
                  <strong style={{ fontSize: '14px' }}>
                    {EVENT_LABELS[event.action] || event.action}
                  </strong>

                  <div
                    style={{
                      fontSize: '12px',
                      opacity: 0.8,
                      marginTop: '5px',
                    }}
                  >
                    Round {event.round}
                    {' · '}
                    {event.actor_role}
                    {' · '}
                    {new Date(event.timestamp).toLocaleString()}
                  </div>

                  {event.action === 'set_duration' && (
                    <div
                      style={{
                        fontSize: '12px',
                        marginTop: '5px',
                      }}
                    >
                      {event.details?.previous_duration}s{' → '}
                      {event.details?.new_duration}s
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <section
      style={{
        border: `1px solid ${colors.cardBorder}`,
        borderRadius: '12px',
        padding: '18px',
        marginTop: '16px',
        background: colors.card,
      }}
    >
      <h3 style={{ marginTop: 0 }}>
        Session #{session.id} — {title}
      </h3>

      <p style={{ overflowWrap: 'anywhere' }}>
        {session.userOne.email}
        {' / '}
        {session.userTwo.email}
      </p>

      {error && (
        <div role="alert">
          <p style={{ color: '#ef7777' }}>Unable to synchronize session state.</p>

          <button type="button" style={buttonStyle(false, true)} onClick={() => refetch()}>
            Retry Connection
          </button>
        </div>
      )}

      {!conversation && !error && <p>Loading session state...</p>}

      {conversation && (
        <>
          <p>
            <strong>Status:</strong> {conversation.status}
          </p>

          <p>
            <strong>Mode:</strong>{' '}
            {conversation.enabled ? 'Participant-controlled' : 'Researcher-controlled'}
          </p>

          <p>
            <strong>Materials:</strong>{' '}
            {conversation.materialsReady ? 'Ready' : 'Waiting for preparation'}
          </p>

          {conversation.enabled && (
            <p>
              <strong>Participants ready:</strong> {conversation.readyCount} of 2
            </p>
          )}

          {renderDurationSelector()}

          {!isCompleted && !isInProgress && (
            <button
              type="button"
              disabled={controlsDisabled}
              style={buttonStyle(controlsDisabled)}
              onClick={() => performAction(conversation.enabled ? 'disable' : 'enable')}
            >
              {loading
                ? 'Saving...'
                : conversation.enabled
                ? 'Disable Participant Control'
                : 'Enable Participant Control'}
            </button>
          )}

          {!conversation.enabled && (
            <div style={{ marginTop: '16px' }}>
              <Link to={`/admin/game-sessions/${session.id}`} style={{ color: colors.text }}>
                Open Researcher Presentation
              </Link>
            </div>
          )}

          {renderActiveControls()}

          {renderEventHistory()}
        </>
      )}

      {actionError && (
        <p role="alert" style={{ color: '#ef7777' }}>
          {actionError}
        </p>
      )}
    </section>
  );
}

function SharedConversationAdmin() {
  const { theme } = useTheme();

  const { data, loading, error, refetch } = useQuery(GET_SESSION_LIST, {
    fetchPolicy: 'network-only',
  });

  const sessions = data?.allGameSessions || [];

  return (
    <main
      style={{
        minHeight: '100vh',
        padding: '24px 16px',
        background: theme.colors.background,
        color: theme.colors.text,
      }}
    >
      <div
        style={{
          maxWidth: '850px',
          margin: '0 auto',
        }}
      >
        <Link to="/admin" style={{ color: theme.colors.text }}>
          Back to Admin
        </Link>

        <h1>Participant-Controlled Conversations</h1>

        <p style={{ lineHeight: 1.6 }}>
          Participants can conduct their conversations independently once their preparation is
          complete. Use this page to monitor progress and intervene when necessary.
        </p>

        <button type="button" onClick={() => refetch()}>
          Refresh Sessions
        </button>

        {loading && <p>Loading sessions...</p>}

        {error && <p>Unable to load sessions.</p>}

        {!loading && sessions.length === 0 && <p>No conversations have been assigned.</p>}

        {sessions.map((session) => (
          <SessionControls key={session.id} session={session} />
        ))}
      </div>
    </main>
  );
}

export default SharedConversationAdmin;
