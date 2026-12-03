import { useCallback, useEffect, useState } from 'react';
import { gql } from '@apollo/client';
import { useNavigate, useParams } from 'react-router-dom';

import { useTheme } from '../../context/ThemeContext';
import client from '../../utils/apolloClient';

import { GET_GAME_SESSION_FOR_PRESENTATION } from '../../utils/graphqlQueries';
import { CONTROL_QUESTIONS } from '../../constants/controlQuestions';
import { isUsableImage, hasUsableImages } from '../../utils/imageUtils';

import { SurveyContainer, SurveyCard, Instructions } from '../experiment/PreGameSurvey.styles';

import RoundTimer from './RoundTimer';

const DEFAULT_ROUND_DURATION = 120;

const ROUND_DURATION_OPTIONS = [
  { value: 60, label: '1 minute' },
  { value: 90, label: '1 minute 30 seconds' },
  { value: 120, label: '2 minutes' },
  { value: 150, label: '2 minutes 30 seconds' },
  { value: 180, label: '3 minutes' },
  { value: 240, label: '4 minutes' },
  { value: 300, label: '5 minutes' },
];

const COMPLETE_GAME_SESSION_MUTATION = gql`
  mutation CompleteGameSession($id: ID!) {
    completeGameSession(id: $id) {
      success
      message
      gameSession {
        id
        status
      }
    }
  }
`;

function GameSessionPresentation() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { theme } = useTheme();

  const [gameSession, setGameSession] = useState(null);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);

  const [hasStarted, setHasStarted] = useState(false);
  const [isRoundExpired, setIsRoundExpired] = useState(false);

  const [roundDuration, setRoundDuration] = useState(DEFAULT_ROUND_DURATION);

  const [isLoading, setIsLoading] = useState(true);
  const [isCompleting, setIsCompleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadGameSession = async () => {
      try {
        setIsLoading(true);
        setError('');
        setHasStarted(false);
        setIsRoundExpired(false);
        setCurrentSlideIndex(0);
        setRoundDuration(DEFAULT_ROUND_DURATION);

        const { data } = await client.query({
          query: GET_GAME_SESSION_FOR_PRESENTATION,
          variables: { id },
          fetchPolicy: 'network-only',
        });

        if (isMounted) {
          setGameSession(data.gameSessionForPresentation);
        }
      } catch (error) {
        console.error('Failed to load game session:', error);

        if (isMounted) {
          setError(error.message || 'Unable to load this game session.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    loadGameSession();

    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleRoundExpired = useCallback(() => {
    setIsRoundExpired(true);
  }, []);

  const isAiMediated = gameSession?.condition === 'ai_mediated';

  const isCompleted = gameSession?.status === 'completed';

  const participations = gameSession?.gameParticipations || [];

  const userOneParticipation = participations.find(
    (participation) => String(participation.user.id) === String(gameSession?.userOne.id)
  );

  const userTwoParticipation = participations.find(
    (participation) => String(participation.user.id) === String(gameSession?.userTwo.id)
  );

  const getImages = (participation) => {
    return Array.isArray(participation?.generatedImages) ? participation.generatedImages : [];
  };

  const userOneImages = getImages(userOneParticipation);
  const userTwoImages = getImages(userTwoParticipation);

  /* ============================================================
     CONVERSATION MATERIALS
     ============================================================ */

  const imageSlides = [];

  for (let index = 0; index < 3; index += 1) {
    imageSlides.push({
      image: userOneImages[index],
      user: gameSession?.userOne,
      imageNumber: index + 1,
      participantNumber: 1,
    });

    imageSlides.push({
      image: userTwoImages[index],
      user: gameSession?.userTwo,
      imageNumber: index + 1,
      participantNumber: 2,
    });
  }

  const hasDiscussionMaterials = isAiMediated
    ? hasUsableImages(userOneImages) && hasUsableImages(userTwoImages)
    : true;

  const slideCount = isAiMediated ? imageSlides.length : CONTROL_QUESTIONS.length;

  const isFirstSlide = currentSlideIndex === 0;

  const isLastSlide = currentSlideIndex === slideCount - 1;

  const materialLabel = isAiMediated ? 'images' : 'questions';

  const currentSlide = imageSlides[currentSlideIndex];

  const currentParticipantNumber = (currentSlideIndex % 2) + 1;

  const currentParticipant =
    currentParticipantNumber === 1 ? gameSession?.userOne : gameSession?.userTwo;

  const estimatedDuration = (roundDuration * slideCount) / 60;

  const previousDisabled = isFirstSlide || isCompleting;

  const forwardDisabled = !isRoundExpired || isCompleting;

  /* ============================================================
     CONVERSATION ACTIONS
     ============================================================ */

  const handleStartConversation = () => {
    if (!gameSession || !hasDiscussionMaterials || isCompleted || hasStarted) {
      return;
    }

    setError('');
    setIsRoundExpired(false);
    setCurrentSlideIndex(0);
    setHasStarted(true);
  };

  const handlePreviousSlide = () => {
    if (!hasStarted || isFirstSlide || isCompleting) {
      return;
    }

    setError('');
    setIsRoundExpired(false);

    setCurrentSlideIndex((previous) => Math.max(0, previous - 1));
  };

  const handleNextSlide = () => {
    if (!hasStarted || !isRoundExpired || isLastSlide || isCompleting) {
      return;
    }

    setError('');
    setIsRoundExpired(false);

    setCurrentSlideIndex((previous) => Math.min(slideCount - 1, previous + 1));
  };

  const handleRestartConversation = () => {
    if (isCompleting) {
      return;
    }

    const confirmed = window.confirm(
      'Restart this conversation? This will return to the beginning and reset the timer.'
    );

    if (!confirmed) {
      return;
    }

    setHasStarted(false);
    setIsRoundExpired(false);
    setCurrentSlideIndex(0);
    setError('');
  };

  const handleCompleteSession = async () => {
    if (!gameSession || !hasStarted || !isRoundExpired || isCompleting || isCompleted) {
      return;
    }

    if (!hasDiscussionMaterials) {
      setError('The discussion materials are not ready yet.');
      return;
    }

    if (!isLastSlide) {
      setError(
        `Please go through all ${slideCount} ${materialLabel} before completing this session.`
      );

      return;
    }

    const confirmed = window.confirm(
      'Are you sure you want to mark this entire game session as completed?'
    );

    if (!confirmed) {
      return;
    }

    try {
      setIsCompleting(true);
      setError('');

      const { data } = await client.mutate({
        mutation: COMPLETE_GAME_SESSION_MUTATION,
        variables: { id },
      });

      const result = data.completeGameSession;

      if (!result.success) {
        throw new Error(result.message);
      }

      setGameSession((previous) => ({
        ...previous,
        status: result.gameSession.status,
      }));

      setHasStarted(false);
      setIsRoundExpired(false);
    } catch (error) {
      console.error('Failed to complete game session:', error);

      setError(error.message || 'Unable to complete this game session.');
    } finally {
      setIsCompleting(false);
    }
  };

  /* ============================================================
     STYLES
     ============================================================ */

  const navigationButtonStyle = (disabled, secondary = false) => ({
    flex: 1,
    padding: '12px 20px',

    border: secondary ? `1px solid ${theme.colors.cardBorder}` : 'none',

    borderRadius: '8px',

    background: secondary
      ? theme.colors.background
      : disabled
      ? theme.colors.cardBorder
      : theme.colors.primaryButton,

    color: secondary ? theme.colors.text : disabled ? theme.colors.text : 'white',

    fontFamily: 'inherit',
    fontSize: '15px',
    fontWeight: 600,

    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.45 : 1,

    transition: 'background-color 200ms ease, opacity 200ms ease',
  });

  const panelStyle = {
    padding: '20px',
    borderRadius: '12px',
    background: theme.colors.background,
    border: `1px solid ${theme.colors.cardBorder}`,
    color: theme.colors.text,
  };

  const participantAccent = currentParticipantNumber === 1 ? '#B9A4F4' : '#8EDDB2';

  /* ============================================================
     CONVERSATION SETUP
     ============================================================ */

  function renderSetup() {
    return (
      <div style={{ ...panelStyle, marginTop: '24px' }}>
        <h3 style={{ marginTop: 0 }}>Ready to begin?</h3>

        <Instructions $color={theme.colors.text}>
          This conversation contains {slideCount} {materialLabel}. Participants will take turns
          discussing each one.
        </Instructions>

        <label
          htmlFor="roundDuration"
          style={{
            display: 'block',
            marginTop: '24px',
            marginBottom: '10px',
            fontWeight: 600,
            fontSize: '14px',
          }}
        >
          Time per round
        </label>

        <select
          id="roundDuration"
          value={roundDuration}
          onChange={(event) => setRoundDuration(Number(event.target.value))}
          style={{
            width: '100%',
            padding: '12px',
            borderRadius: '8px',
            border: `1px solid ${theme.colors.cardBorder}`,
            background: theme.colors.card,
            color: theme.colors.text,
            fontFamily: 'inherit',
            fontSize: '15px',
          }}
        >
          {ROUND_DURATION_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <div
          style={{
            marginTop: '18px',
            padding: '16px',
            borderRadius: '8px',
            background: 'rgba(142, 221, 178, 0.08)',
            border: '1px solid rgba(142, 221, 178, 0.25)',
          }}
        >
          <div
            style={{
              fontSize: '13px',
              opacity: 0.8,
              marginBottom: '6px',
            }}
          >
            Minimum conversation duration
          </div>

          <strong
            style={{
              color: '#8EDDB2',
              fontSize: '24px',
            }}
          >
            {estimatedDuration} minutes
          </strong>

          <p
            style={{
              fontSize: '13px',
              lineHeight: 1.6,
              marginBottom: 0,
              opacity: 0.8,
            }}
          >
            Each round must finish its countdown before participants can move forward. Participants
            may continue discussing after the timer expires.
          </p>
        </div>

        <button
          type="button"
          onClick={handleStartConversation}
          style={{
            ...navigationButtonStyle(false),
            width: '100%',
            marginTop: '24px',
          }}
        >
          Start Conversation
        </button>
      </div>
    );
  }

  /* ============================================================
     ROUND HEADER
     ============================================================ */

  function renderRoundHeader() {
    return (
      <div style={{ marginBottom: '20px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            color: theme.colors.text,
            fontSize: '14px',
          }}
        >
          <strong>
            {isAiMediated ? 'Image' : 'Question'} {currentSlideIndex + 1} of {slideCount}
          </strong>

          <span>
            Round {currentSlideIndex + 1} / {slideCount}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '6px',
            marginTop: '14px',
          }}
        >
          {Array.from({ length: slideCount }).map((_, index) => (
            <div
              key={index}
              style={{
                flex: 1,
                height: '6px',
                borderRadius: '4px',

                background:
                  index < currentSlideIndex
                    ? '#8EDDB2'
                    : index === currentSlideIndex
                    ? participantAccent
                    : theme.colors.cardBorder,
              }}
            />
          ))}
        </div>

        <div
          style={{
            marginTop: '20px',
            padding: '12px 16px',
            borderRadius: '8px',
            background: `${participantAccent}15`,
            border: `1px solid ${participantAccent}40`,
          }}
        >
          <div
            style={{
              color: participantAccent,
              fontSize: '12px',
              fontWeight: 700,
              letterSpacing: '1px',
              textTransform: 'uppercase',
              marginBottom: '6px',
            }}
          >
            Participant {currentParticipantNumber}
            {isAiMediated ? "'s image" : "'s turn"}
          </div>

          <div
            style={{
              color: theme.colors.text,
              fontSize: '14px',
            }}
          >
            {currentParticipant?.email}
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================
     IMAGE ROUND
     ============================================================ */

  function renderImageRound() {
    return (
      <div
        style={{
          width: '100%',
          padding: '12px',
          boxSizing: 'border-box',
          borderRadius: '12px',
          background: theme.colors.background,
          border: `1px solid ${theme.colors.cardBorder}`,
        }}
      >
        <img
          src={currentSlide.image}
          alt={`Discussion image ${currentSlideIndex + 1}`}
          style={{
            display: 'block',
            width: '100%',
            maxHeight: '460px',
            objectFit: 'contain',
            borderRadius: '8px',
          }}
        />
      </div>
    );
  }

  /* ============================================================
     CONTROL ROUND
     ============================================================ */

  function renderControlRound() {
    return (
      <div
        style={{
          minHeight: '220px',
          padding: '32px',
          boxSizing: 'border-box',

          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',

          textAlign: 'center',
          borderRadius: '12px',

          background: theme.colors.background,
          border: `1px solid ${theme.colors.cardBorder}`,
          color: theme.colors.text,

          fontSize: '24px',
          lineHeight: 1.6,
          fontWeight: 500,
        }}
      >
        {CONTROL_QUESTIONS[currentSlideIndex]}
      </div>
    );
  }

  /* ============================================================
     ACTIVE CONVERSATION
     ============================================================ */

  function renderConversation() {
    return (
      <div style={{ marginTop: '24px' }}>
        {renderRoundHeader()}

        {isAiMediated ? renderImageRound() : renderControlRound()}

        <RoundTimer
          key={`${id}-${currentSlideIndex}`}
          durationSeconds={roundDuration}
          theme={theme}
          onExpire={handleRoundExpired}
          isLastRound={isLastSlide}
          isCompleting={isCompleting}
        />

        <div
          style={{
            display: 'flex',
            gap: '12px',
            marginTop: '20px',
          }}
        >
          <button
            type="button"
            onClick={handlePreviousSlide}
            disabled={previousDisabled}
            style={navigationButtonStyle(previousDisabled, true)}
          >
            ← Previous
          </button>

          {isLastSlide ? (
            <button
              type="button"
              onClick={handleCompleteSession}
              disabled={forwardDisabled}
              style={navigationButtonStyle(forwardDisabled)}
            >
              {isCompleting ? 'Completing Session...' : 'Complete Conversation'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNextSlide}
              disabled={forwardDisabled}
              style={navigationButtonStyle(forwardDisabled)}
            >
              {isAiMediated ? 'Next Image →' : 'Next Question →'}
            </button>
          )}
        </div>

        {!isRoundExpired && (
          <p
            style={{
              textAlign: 'center',
              fontSize: '13px',
              color: theme.colors.text,
              opacity: 0.65,
              marginTop: '12px',
              marginBottom: 0,
            }}
          >
            {isLastSlide
              ? 'The conversation can be completed when the timer expires.'
              : 'The next round will become available when the timer expires.'}
          </p>
        )}

        <div
          style={{
            textAlign: 'center',
            marginTop: '24px',
          }}
        >
          <button
            type="button"
            onClick={handleRestartConversation}
            disabled={isCompleting}
            style={{
              border: 'none',
              background: 'transparent',
              color: theme.colors.text,
              opacity: 0.6,
              fontSize: '12px',
              textDecoration: 'underline',
              cursor: isCompleting ? 'default' : 'pointer',
            }}
          >
            Restart Conversation
          </button>
        </div>
      </div>
    );
  }

  /* ============================================================
     MATERIALS NOT READY
     ============================================================ */

  function renderUnavailableMaterials() {
    return (
      <div style={{ ...panelStyle, marginTop: '20px' }}>
        <strong>The discussion images aren't ready yet.</strong>

        <Instructions $color={theme.colors.text}>
          Both participants need three generated images before the presentation can begin.
        </Instructions>

        <Instructions $color={theme.colors.text}>
          {gameSession.userOne.email}: {userOneImages.slice(0, 3).filter(isUsableImage).length}/3
          <br />
          {gameSession.userTwo.email}: {userTwoImages.slice(0, 3).filter(isUsableImage).length}/3
        </Instructions>
      </div>
    );
  }

  /* ============================================================
     COMPLETED SESSION
     ============================================================ */

  function renderCompletedSession() {
    return (
      <div
        style={{
          ...panelStyle,
          border: '1px solid rgba(142, 221, 178, 0.4)',
          background: 'rgba(142, 221, 178, 0.08)',
        }}
      >
        <h3
          style={{
            color: '#8EDDB2',
            marginTop: 0,
          }}
        >
          ✓ Conversation completed
        </h3>

        <p style={{ lineHeight: 1.6 }}>
          This conversation has been marked as complete. Both participants can now complete their
          post-game surveys.
        </p>

        <button
          type="button"
          onClick={() => navigate('/admin')}
          style={{
            ...navigationButtonStyle(false),
            width: '100%',
            marginTop: '12px',
          }}
        >
          Return to Admin Panel
        </button>
      </div>
    );
  }

  /* ============================================================
     MAIN RENDER
     ============================================================ */

  return (
    <SurveyContainer $background={theme.colors.background}>
      <SurveyCard $background={theme.colors.card}>
        {isLoading && (
          <Instructions $color={theme.colors.text}>Loading game session...</Instructions>
        )}

        {!isLoading && !gameSession && !error && (
          <Instructions $color={theme.colors.text}>Game session not found.</Instructions>
        )}

        {!isLoading && gameSession && (
          <>
            {/* CONVERSATION EXPERIENCE */}

            <div>
              <h2
                style={{
                  color: theme.colors.text,
                  marginTop: 0,
                }}
              >
                {isAiMediated ? 'Image Conversation' : 'Question Conversation'}
              </h2>

              {!isCompleted && !hasStarted && (
                <Instructions $color={theme.colors.text}>
                  {isAiMediated
                    ? 'Participants will take turns interpreting, explaining, and discussing their personalized images.'
                    : 'Participants will take turns answering and discussing the conversation questions.'}
                </Instructions>
              )}

              {isCompleted
                ? renderCompletedSession()
                : !hasDiscussionMaterials
                ? renderUnavailableMaterials()
                : !hasStarted
                ? renderSetup()
                : renderConversation()}
            </div>

            {/* GAME SESSION INFORMATION */}

            <div
              style={{
                marginTop: '40px',
                paddingTop: '24px',
                borderTop: `1px solid ${theme.colors.cardBorder}`,
              }}
            >
              <h3
                style={{
                  color: theme.colors.text,
                  fontSize: '16px',
                  marginTop: 0,
                  marginBottom: '16px',
                  opacity: 0.8,
                }}
              >
                Game Session #{id}
              </h3>

              <div
                style={{
                  ...panelStyle,
                  display: 'flex',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '20px',
                  fontSize: '13px',
                }}
              >
                <div>
                  <strong>Participant 1</strong>
                  <div style={{ marginTop: '6px', opacity: 0.8 }}>{gameSession.userOne.email}</div>
                </div>

                <div>
                  <strong>Participant 2</strong>
                  <div style={{ marginTop: '6px', opacity: 0.8 }}>{gameSession.userTwo.email}</div>
                </div>

                <div>
                  <strong>Condition</strong>
                  <div style={{ marginTop: '6px', opacity: 0.8 }}>
                    {isAiMediated ? 'AI-mediated' : 'Control'}
                  </div>
                </div>

                <div>
                  <strong>Status</strong>
                  <div style={{ marginTop: '6px', opacity: 0.8 }}>
                    {isCompleted ? 'Completed' : hasStarted ? 'In progress' : gameSession.status}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {error && (
          <p
            role="alert"
            style={{
              color: '#F5B0A0',
              marginTop: '20px',
            }}
          >
            {error}
          </p>
        )}

        {/* ADMIN NAVIGATION */}

        <button
          type="button"
          disabled={isCompleting}
          onClick={() => {
            if (
              hasStarted &&
              !isCompleted &&
              !window.confirm('Leave this conversation? Your current round and timer will be lost.')
            ) {
              return;
            }

            navigate('/admin');
          }}
          style={{
            width: '100%',
            padding: '12px 16px',
            marginTop: '20px',
            border: `1px solid ${theme.colors.cardBorder}`,
            borderRadius: '8px',
            background: theme.colors.background,
            color: theme.colors.text,
            fontFamily: 'inherit',
            fontSize: '13px',
            cursor: isCompleting ? 'default' : 'pointer',
          }}
        >
          ← Back to Admin Panel
        </button>
      </SurveyCard>
    </SurveyContainer>
  );
}

export default GameSessionPresentation;
