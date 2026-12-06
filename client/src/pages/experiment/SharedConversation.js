import { useEffect, useState } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import { Link, useParams } from 'react-router-dom';

import { useTheme } from '../../context/ThemeContext';
import { CONTROL_QUESTIONS } from '../../constants/controlQuestions';

import SharedRoundTimer, { useSharedRoundTimer } from '../../components/SharedRoundTimer';

import {
  GET_SHARED_CONVERSATION,
  GET_SHARED_CONVERSATION_MATERIALS,
  UPDATE_SHARED_CONVERSATION,
} from '../../utils/sharedConversationQueries';

function SharedConversation() {
  const { gameId } = useParams();
  const { theme } = useTheme();

  const [actionError, setActionError] = useState('');
  const [showInstructions, setShowInstructions] = useState(false);

  const { data, loading, error, refetch, stopPolling } = useQuery(GET_SHARED_CONVERSATION, {
    variables: { id: gameId },
    fetchPolicy: 'no-cache',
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
    fetchPolicy: 'no-cache',
  });

  const [updateConversation, { loading: updating }] = useMutation(UPDATE_SHARED_CONVERSATION, {
    fetchPolicy: 'no-cache',
  });

  const timer = useSharedRoundTimer(conversation);

  const images = materialsData?.sharedConversation?.images || [];

  const round = conversation?.currentRound ?? 0;
  const roundCount = conversation?.roundCount ?? 6;

  const isLastRound = round === roundCount - 1;

  const currentImage = images[round];
  const currentQuestion = CONTROL_QUESTIONS[round];

  const [loadedImage, setLoadedImage] = useState(null);
  const [failedImage, setFailedImage] = useState(null);

  const imageReady =
    Boolean(currentImage) && loadedImage === currentImage && failedImage !== currentImage;

  const materialAvailable = isAiMediated ? imageReady : Boolean(currentQuestion);

  const controlsDisabled = updating || Boolean(error);

  const colors = theme.colors;

  const title = isAiMediated ? 'Image Conversation' : 'Question Conversation';

  useEffect(() => {
    if (isCompleted) {
      stopPolling();
    }
  }, [isCompleted, stopPolling]);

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

  function buttonStyle(disabled = false, secondary = false) {
    return {
      display: 'block',
      width: '100%',
      boxSizing: 'border-box',
      padding: '13px 14px',
      border: secondary ? `1px solid ${colors.cardBorder}` : 'none',
      borderRadius: '8px',
      background: secondary ? colors.background : colors.primaryButton,
      color: secondary ? colors.text : 'white',
      textAlign: 'center',
      textDecoration: 'none',
      fontSize: '15px',
      fontWeight: 600,
      cursor: disabled ? 'default' : 'pointer',
      opacity: disabled ? 0.5 : 1,
    };
  }

  async function performAction(action) {
    if (!conversation || controlsDisabled) return;

    setActionError('');

    try {
      const result = await updateConversation({
        variables: {
          id: gameId,
          action,
          expectedRound: round,
          expectedRevision: conversation.revision,
        },
      });

      const response = result.data?.updateSharedConversation;

      if (!response?.success) {
        throw new Error(response?.message || 'Unable to update conversation.');
      }

      await refetch();
    } catch (err) {
      setActionError(err.message || 'Unable to update conversation.');

      try {
        await refetch();
      } catch {
        // The connection error is displayed separately.
      }
    }
  }

  function handlePrevious() {
    if (round === 0 || controlsDisabled) return;

    const confirmed = window.confirm(
      'Return both participants to the previous round? ' + 'The timer for that round will restart.'
    );

    if (confirmed) {
      performAction('previous_round');
    }
  }

  function handleRestartTimer() {
    const confirmed = window.confirm('Restart the current round timer on both devices?');

    if (confirmed) {
      performAction('restart_timer');
    }
  }

  function handleContinue() {
    if (isLastRound) {
      const confirmed = window.confirm('Are you sure you have finished your conversation?');

      if (!confirmed) return;
    }

    performAction('confirm_round');
  }

  async function retryImages() {
    setFailedImage(null);
    setLoadedImage(null);

    try {
      await refetchMaterials();
    } catch {
      // The query error is displayed in renderImage.
    }
  }

  function renderInstructions() {
    return (
      <section
        style={{
          ...materialStyle,
          marginTop: '24px',
          padding: '14px',
        }}
      >
        <button
          type="button"
          aria-expanded={showInstructions}
          onClick={() => setShowInstructions((previous) => !previous)}
          style={{
            width: '100%',
            border: 'none',
            background: 'transparent',
            color: colors.text,
            textAlign: 'left',
            fontWeight: 600,
            fontSize: '15px',
            cursor: 'pointer',
          }}
        >
          {showInstructions ? '▾' : '▸'} Game Instructions
        </button>

        {showInstructions && (
          <div
            style={{
              fontSize: '14px',
              lineHeight: 1.7,
            }}
          >
            {isAiMediated ? (
              <>
                <p>
                  Take turns discussing the six images. Each image represents an experience or
                  response from one participant.
                </p>

                <p>
                  If the image belongs to your partner, try to interpret what it represents before
                  they explain it.
                </p>

                <p>
                  If the image belongs to you, allow your partner to interpret it first. Then
                  explain the experience behind it.
                </p>
              </>
            ) : (
              <p>
                Take turns answering the six questions. Listen to your partner, discuss their
                responses, and ask follow-up questions.
              </p>
            )}

            <p>
              Each round has a minimum discussion time. You may continue discussing after the timer
              finishes.
            </p>

            <p>Both participants must confirm before advancing to the next round.</p>

            <p>
              Pause the timer if you need clarification or experience an interruption. Timer and
              navigation changes affect both devices.
            </p>

            <p>After the final round, complete your post-game questionnaire independently.</p>
          </div>
        )}
      </section>
    );
  }

  function renderWaitingRoom() {
    if (!conversation.enabled) {
      return (
        <>
          <h3>Waiting for your researcher</h3>

          <p>Your researcher will let you know when this conversation is available.</p>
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

    const disabled = controlsDisabled || conversation.myReady;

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

        <div style={{ marginTop: '20px' }}>
          <button
            type="button"
            disabled={disabled}
            style={buttonStyle(disabled)}
            onClick={() => performAction('ready')}
          >
            {conversation.myReady
              ? 'Waiting for your partner...'
              : updating
              ? 'Saving...'
              : "I'm Ready"}
          </button>
        </div>

        {renderInstructions()}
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
      </>
    );
  }

  function renderTimerControls() {
    return (
      <>
        <SharedRoundTimer timer={timer} colors={colors} />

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
            {timer.paused ? '▶ Resume' : 'Ⅱ Pause'}
          </button>

          <button
            type="button"
            disabled={controlsDisabled}
            style={buttonStyle(controlsDisabled, true)}
            onClick={handleRestartTimer}
          >
            ↻ Restart Timer
          </button>
        </div>

        <p
          style={{
            textAlign: 'center',
            fontSize: '13px',
            opacity: 0.8,
            lineHeight: 1.5,
          }}
        >
          {timer.paused
            ? 'The timer is paused for both participants.'
            : timer.timerFinished
            ? 'Continue discussing or confirm that you are ready.'
            : 'Use this time to discuss the current topic.'}
        </p>
      </>
    );
  }

  function renderImage() {
    if (materialsLoading) {
      return <p>Loading discussion images...</p>;
    }

    if (materialsError || !currentImage || failedImage === currentImage) {
      return (
        <div style={materialStyle}>
          <p>Unable to load the discussion image.</p>

          <button type="button" style={buttonStyle()} onClick={retryImages}>
            Retry Images
          </button>
        </div>
      );
    }

    return (
      <>
        <p
          style={{
            fontSize: '14px',
            fontWeight: 600,
            textAlign: 'center',
          }}
        >
          {conversation.isMyTurn ? 'Your image' : "Your partner's image"}
          {' — '}
          Image {Math.floor(round / 2) + 1} of 3
        </p>

        <div
          style={{
            ...materialStyle,
            padding: '8px',
          }}
        >
          <img
            key={currentImage}
            src={currentImage}
            alt={`Discussion image for round ${round + 1}`}
            onLoad={() => setLoadedImage(currentImage)}
            onError={() => setFailedImage(currentImage)}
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

  function renderNavigation() {
    const previousDisabled = controlsDisabled || round === 0;

    const nextDisabled =
      controlsDisabled ||
      timer.paused ||
      !timer.timerFinished ||
      conversation.myConfirmed ||
      !materialAvailable;

    let nextLabel = isLastRound ? 'Finish Conversation' : 'Ready for Next Round';

    if (timer.paused) {
      nextLabel = 'Timer Paused';
    } else if (!timer.timerFinished) {
      nextLabel = 'Waiting for Timer';
    } else if (conversation.myConfirmed) {
      nextLabel = 'Waiting for Partner...';
    } else if (updating) {
      nextLabel = 'Saving...';
    } else if (!materialAvailable) {
      nextLabel = 'Waiting for Materials';
    }

    return (
      <>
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

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 2fr',
            gap: '10px',
            marginTop: '20px',
          }}
        >
          <button
            type="button"
            disabled={previousDisabled}
            style={buttonStyle(previousDisabled, true)}
            onClick={handlePrevious}
          >
            Previous
          </button>

          <button
            type="button"
            disabled={nextDisabled}
            style={buttonStyle(nextDisabled)}
            onClick={handleContinue}
          >
            {nextLabel}
          </button>
        </div>
      </>
    );
  }

  function renderActiveConversation() {
    return (
      <>
        {renderProgress()}

        {renderTimerControls()}

        {isAiMediated ? renderImage() : renderQuestion()}

        {renderNavigation()}

        {renderInstructions()}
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

        {conversation?.partnerEmail && (
          <p
            style={{
              textAlign: 'center',
              fontSize: '13px',
              opacity: 0.8,
              overflowWrap: 'anywhere',
            }}
          >
            Conversation partner: {conversation.partnerEmail}
          </p>
        )}

        {!conversation && loading && <p>Loading your conversation...</p>}

        {error && (
          <div role="alert">
            <p style={{ color: '#ef7777' }}>
              Connection interrupted. Your progress is saved. Please reconnect before continuing.
            </p>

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

        {!isCompleted && conversation && !error && (
          <p
            style={{
              textAlign: 'center',
              fontSize: '12px',
              color: '#57d98c',
              marginTop: '20px',
            }}
          >
            ● Connected to session
          </p>
        )}

        <div
          style={{
            marginTop: '20px',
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
