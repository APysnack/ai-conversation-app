import { useState } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import { gql } from '@apollo/client';
import { Link } from 'react-router-dom';

import { useTheme } from '../../context/ThemeContext';

import {
  GET_SHARED_CONVERSATION,
  UPDATE_SHARED_CONVERSATION,
} from '../../utils/sharedConversationQueries';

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

function SessionControls({ session }) {
  const { theme } = useTheme();
  const [actionError, setActionError] = useState('');

  const { data, error, refetch } = useQuery(GET_SHARED_CONVERSATION, {
    variables: { id: session.id },
    fetchPolicy: 'network-only',
    pollInterval: 5000,
  });

  const [updateConversation, { loading }] = useMutation(UPDATE_SHARED_CONVERSATION);

  const conversation = data?.sharedConversation;

  const colors = theme.colors;

  const isCompleted = conversation?.status === 'completed';

  const isInProgress = conversation?.status === 'in_progress';

  const title =
    session.condition === 'ai_mediated' ? 'Image Conversation' : 'Question Conversation';

  async function changeMode(action) {
    setActionError('');

    try {
      const result = await updateConversation({
        variables: {
          id: session.id,
          action,
        },
      });

      const response = result.data?.updateSharedConversation;

      if (!response?.success) {
        throw new Error(response?.message || 'Unable to update session.');
      }

      await refetch();
    } catch (err) {
      setActionError(err.message);
    }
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

      {error && <p style={{ color: '#ef7777' }}>Unable to load session state.</p>}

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

          {isInProgress && (
            <p>
              <strong>Current round:</strong> {conversation.currentRound + 1} of{' '}
              {conversation.roundCount}
            </p>
          )}

          {!isCompleted && !isInProgress && (
            <button
              type="button"
              disabled={loading || (!conversation.enabled && !conversation.materialsReady)}
              onClick={() => changeMode(conversation.enabled ? 'disable' : 'enable')}
              style={{
                width: '100%',
                padding: '12px',
                borderRadius: '8px',
                border: 'none',
                background: colors.primaryButton,
                color: 'white',
                fontWeight: 600,
                cursor: 'pointer',
                opacity:
                  loading || (!conversation.enabled && !conversation.materialsReady) ? 0.5 : 1,
              }}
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
          Enable conversations when you want participants to complete them independently using their
          own devices.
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
