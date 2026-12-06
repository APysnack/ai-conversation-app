import { useEffect, useState } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import { Link, useParams } from 'react-router-dom';

import { useTheme } from '../../context/ThemeContext';
import { CONTROL_QUESTIONS } from '../../constants/controlQuestions';

import {
  GET_SHARED_CONVERSATION,
  GET_SHARED_CONVERSATION_MATERIALS,
  UPDATE_SHARED_CONVERSATION,
} from '../../utils/sharedConversationQueries';

function SharedConversation() {
  const { gameId } = useParams();
  const { theme } = useTheme();

  const [actionError, setActionError] = useState('');
  const [clockOffset, setClockOffset] = useState(0);
  const [now, setNow] = useState(Date.now());

  const { data, loading, error, refetch, stopPolling } = useQuery(GET_SHARED_CONVERSATION, {
    variables: { id: gameId },
    fetchPolicy: 'network-only',
    pollInterval: 2000,
    notifyOnNetworkStatusChange: false,
  });

  const conversation = data?.sharedConversation;

  const isAiMediated = conversation?.condition === 'ai_mediated';

  const isInProgress = conversation?.status === 'in_progress';

  const isCompleted = conversation?.status === 'completed';

  const shouldLoadImages = isAiMediated && isInProgress && conversation?.enabled;

  const {
    data: materialsData,
    loading: materialsLoading,
    error: materialsError,
    refetch: refetchMaterials,
  } = useQuery(GET_SHARED_CONVERSATION_MATERIALS, {
    variables: { id: gameId },
    skip: !shouldLoadImages,
    fetchPolicy: 'cache-first',
  });

  const [updateConversation, { loading: updating }] = useMutation(UPDATE_SHARED_CONVERSATION);

  const images = materialsData?.sharedConversation?.images || [];

  const round = conversation?.currentRound ?? 0;

  const roundCount = conversation?.roundCount ?? 6;

  const isLastRound = round === roundCount - 1;

  const currentImage = images[round];

  const currentQuestion = CONTROL_QUESTIONS[round];

  useEffect(() => {
    if (!conversation?.serverTime) return;

    const serverTime = new Date(conversation.serverTime).getTime();

    if (Number.isFinite(serverTime)) {
      setClockOffset(serverTime - Date.now());
    }
  }, [conversation?.serverTime]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 200);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (isCompleted) {
      stopPolling();
    }
  }, [isCompleted, stopPolling]);

  const deadline = conversation?.roundEndsAt ? new Date(conversation.roundEndsAt).getTime() : null;

  const remainingSeconds = deadline
    ? Math.max(0, Math.ceil((deadline - (now + clockOffset)) / 1000))
    : 0;

  const minutes = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');

  const seconds = String(remainingSeconds % 60).padStart(2, '0');

  const timerFinished = remainingSeconds === 0;

  const title = isAiMediated ? 'Image Conversation' : 'Question Conversation';

  const colors = theme.colors;

  const containerStyle = {
    minHeight: 'calc(100dvh - 70px)',
    padding: '20px 12px',
    boxSizing: 'border-box',
    background: colors.background,
    color: colors.text,
  };

  const cardStyle = {
    width: '100%',
    maxWidth: '620px',
    margin: '0 auto',
    padding: '20px',
    boxSizing: 'border-box',
    background: colors.card,
    border: `1px solid ${colors.cardBorder}`,
    borderRadius: '14px',
  };

  const materialStyle = {
    marginTop: '20px',
    padding: '20px',
    borderRadius: '12px',
    background: colors.background,
    border: `1px solid ${colors.cardBorder}`,
  };

  function buttonStyle(disabled = false) {
    return {
      display: 'block',
      width: '100%',
      boxSizing: 'border-box',
      padding: '15px 18px',
      marginTop: '20px',
      border: 'none',
      borderRadius: '8px',
      background: colors.primaryButton,
      color: 'white',
      textAlign: 'center',
      textDecoration: 'none',
      fontSize: '16px',
      fontWeight: 600,
      cursor: disabled ? 'default' : 'pointer',
      opacity: disabled ? 0.5 : 1,
    };
  }

  async function performAction(action) {
    if (updating) return;

    setActionError('');

    try {
      const result = await updateConversation({
        variables: {
          id: gameId,
          action,
          expectedRound: action === 'confirm_round' ? round : null,
        },
      });

      const response = result.data?.updateSharedConversation;

      if (!response?.success) {
        throw new Error(response?.message || 'Unable to update conversation.');
      }

      await refetch();
    } catch (err) {
      setActionError(err.message || 'Unable to update conversation.');
    }
  }

  function renderWaitingRoom() {
    if (!conversation.enabled) {
      return (
        <>
          <h3>Waiting for your researcher</h3>

          <p>Your researcher will make this conversation available when it is time to begin.</p>
        </>
      );
    }

    if (!conversation.materialsReady) {
      return (
        <>
          <h3>Waiting for preparation</h3>

          <p>Both participants must complete their preparation before starting.</p>
        </>
      );
    }

    return (
      <>
        <h3 style={{ textAlign: 'center' }}>Ready to begin?</h3>

        <p style={{ lineHeight: 1.6 }}>
          Make sure you can communicate with your conversation partner before selecting Ready. The
          conversation will begin automatically when both participants are ready.
        </p>

        <div style={materialStyle}>
          <p>{conversation.myReady ? '✓' : '○'} You</p>

          <p>{conversation.partnerReady ? '✓' : '○'} Your conversation partner</p>

          <strong>{conversation.readyCount} of 2 participants ready</strong>
        </div>

        <button
          type="button"
          disabled={updating || conversation.myReady}
          style={buttonStyle(updating || conversation.myReady)}
          onClick={() => performAction('ready')}
        >
          {conversation.myReady
            ? 'Waiting for your partner...'
            : updating
            ? 'Saving...'
            : "I'm Ready"}
        </button>
      </>
    );
  }

  function renderProgress() {
    return (
      <>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: '10px',
            marginTop: '20px',
          }}
        >
          <strong>
            Round {round + 1} of {roundCount}
          </strong>

          <span>{conversation.isMyTurn ? 'Your turn' : "Partner's turn"}</span>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '5px',
            marginTop: '12px',
          }}
        >
          {Array.from({ length: roundCount }).map((_, index) => (
            <div
              key={index}
              style={{
                flex: 1,
                height: '6px',
                borderRadius: '4px',
                background: index <= round ? colors.primaryButton : colors.cardBorder,
              }}
            />
          ))}
        </div>

        <div
          style={{
            textAlign: 'center',
            marginTop: '20px',
            fontSize: '36px',
            fontWeight: 700,
            fontVariantNumeric: 'tabular-nums',
            color: timerFinished ? '#57d98c' : colors.text,
          }}
        >
          {minutes}:{seconds}
        </div>

        <p
          style={{
            textAlign: 'center',
            fontSize: '14px',
            opacity: 0.8,
          }}
        >
          {timerFinished
            ? 'You may continue when both participants are ready.'
            : 'Use this time to discuss the current topic.'}
        </p>
      </>
    );
  }

  function renderImage() {
    if (materialsLoading) {
      return <p>Loading discussion images...</p>;
    }

    if (materialsError || !currentImage) {
      return (
        <div style={materialStyle}>
          <p>Unable to load the discussion image.</p>

          <button type="button" style={buttonStyle()} onClick={() => refetchMaterials()}>
            Retry
          </button>
        </div>
      );
    }

    return (
      <>
        <div
          style={{
            ...materialStyle,
            padding: '8px',
          }}
        >
          <img
            src={currentImage}
            alt={`Discussion image for round ${round + 1}`}
            style={{
              display: 'block',
              width: '100%',
              maxHeight: '55dvh',
              objectFit: 'contain',
              borderRadius: '8px',
            }}
          />
        </div>

        <p
          style={{
            textAlign: 'center',
            lineHeight: 1.6,
          }}
        >
          {conversation.isMyTurn
            ? 'Let your partner interpret your image. Then explain the experience behind it and discuss it together.'
            : "Try to interpret your partner's image. Ask questions and discuss the experience after they explain it."}
        </p>
      </>
    );
  }

  function renderQuestion() {
    return (
      <>
        <div
          style={{
            ...materialStyle,
            minHeight: '160px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            fontSize: '22px',
            lineHeight: 1.5,
            fontWeight: 500,
          }}
        >
          {currentQuestion}
        </div>

        <p
          style={{
            textAlign: 'center',
            lineHeight: 1.6,
          }}
        >
          {conversation.isMyTurn
            ? 'Answer the question and discuss your response with your partner.'
            : 'Listen to your partner and feel free to ask follow-up questions.'}
        </p>
      </>
    );
  }

  function renderActiveConversation() {
    const materialAvailable = !isAiMediated || Boolean(currentImage);

    const disabled =
      !timerFinished ||
      updating ||
      conversation.myConfirmed ||
      !materialAvailable ||
      Boolean(error);

    let buttonLabel = isLastRound ? 'Finish Conversation' : 'Ready for Next Round';

    if (!timerFinished) {
      buttonLabel = 'Waiting for Timer';
    } else if (conversation.myConfirmed) {
      buttonLabel = 'Waiting for Your Partner...';
    } else if (updating) {
      buttonLabel = 'Saving...';
    }

    return (
      <>
        {renderProgress()}

        {isAiMediated ? renderImage() : renderQuestion()}

        {conversation.partnerConfirmed && !conversation.myConfirmed && (
          <p
            style={{
              textAlign: 'center',
              color: '#57d98c',
            }}
          >
            Your partner is ready to continue.
          </p>
        )}

        <button
          type="button"
          disabled={disabled}
          style={buttonStyle(disabled)}
          onClick={() => performAction('confirm_round')}
        >
          {buttonLabel}
        </button>
      </>
    );
  }

  function renderCompleted() {
    return (
      <div style={{ textAlign: 'center' }}>
        <div
          style={{
            fontSize: '40px',
            color: '#57d98c',
          }}
        >
          ✓
        </div>

        <h2>Conversation Complete!</h2>

        <p style={{ lineHeight: 1.6 }}>
          Thank you for participating. Please complete your post-game questionnaire independently.
        </p>

        <Link to={`/postgame/${gameId}`} style={buttonStyle()}>
          Complete Post-game Survey
        </Link>
      </div>
    );
  }

  return (
    <main style={containerStyle}>
      <div style={cardStyle}>
        <h2 style={{ textAlign: 'center' }}>{conversation ? title : 'Conversation'}</h2>

        {!conversation && loading && <p>Loading your conversation...</p>}

        {error && (
          <div role="alert">
            <p style={{ color: '#ef7777' }}>Unable to synchronize with the server.</p>

            <button type="button" style={buttonStyle()} onClick={() => refetch()}>
              Retry Connection
            </button>
          </div>
        )}

        {conversation && (
          <>
            {isCompleted
              ? renderCompleted()
              : isInProgress && conversation.enabled
              ? renderActiveConversation()
              : renderWaitingRoom()}
          </>
        )}

        {actionError && (
          <p
            role="alert"
            style={{
              color: '#ef7777',
              marginTop: '16px',
            }}
          >
            {actionError}
          </p>
        )}

        <div
          style={{
            marginTop: '28px',
            textAlign: 'center',
          }}
        >
          <Link to="/members" style={{ color: colors.text }}>
            Back to Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}

export default SharedConversation;
