import { useEffect, useState, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';

import { useTheme } from '../../context/ThemeContext';
import client from '../../utils/apolloClient';

import { testGemini, generateImages } from '../../store/thunks/userThunks';

import { GET_MY_GAME_PARTICIPATIONS } from '../../utils/graphqlQueries';

import { isUsableImage, hasUsableImages } from '../../utils/imageUtils';

import { SurveyContainer, SurveyCard, Instructions, Question } from './PreGameSurvey.styles';

function Preparation() {
  const dispatch = useDispatch();
  const { theme } = useTheme();

  const [participation, setParticipation] = useState(null);
  const [answers, setAnswers] = useState({});
  const [avatarDescription, setAvatarDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const attempted = useRef(false);
  const inFlight = useRef(false);

  const questions = Array.isArray(participation?.preparationData?.questions)
    ? participation.preparationData.questions
    : [];

  const images = Array.isArray(participation?.generatedImages) ? participation.generatedImages : [];

  const complete = hasUsableImages(images);

  const hasQuestions =
    questions.length === 3 &&
    questions.every((question) => {
      const text = typeof question === 'string' ? question : question?.question;

      return typeof text === 'string' && text.trim().length > 0;
    });

  const partner = participation
    ? [participation.gameSession.userOne, participation.gameSession.userTwo].find(
        (user) => String(user.id) !== String(participation.user.id)
      )
    : null;

  const locked =
    !!participation?.conversationCompletedAt || participation?.gameSession.status === 'completed';

  const answered = questions.filter((_, index) => answers[index]?.trim()).length;

  const readyImages = images.filter(isUsableImage).length;

  const avatarLocked = locked || readyImages > 0;

  // Load the participant's existing preparation data.
  useEffect(() => {
    let active = true;

    client
      .query({
        query: GET_MY_GAME_PARTICIPATIONS,
        fetchPolicy: 'network-only',
      })
      .then(({ data }) => {
        if (!active) return;

        const existingParticipation = data.myGameParticipations.find(
          (item) => item.gameSession.condition === 'ai_mediated'
        );

        setParticipation(existingParticipation || null);

        const savedInteractions = existingParticipation?.preparationData?.interactions || [];

        const savedAnswers = Object.fromEntries(
          savedInteractions.map((interaction, index) => [index, interaction.response || ''])
        );

        setAnswers(savedAnswers);

        setAvatarDescription(existingParticipation?.preparationData?.avatarDescription || '');
      })
      .catch(() => {
        if (active) {
          setError('Unable to load preparation. Please refresh and try again.');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // Generate personalized questions if none exist.
  async function loadQuestions() {
    if (!participation || hasQuestions || inFlight.current || locked) {
      return;
    }

    inFlight.current = true;

    setBusy(true);
    setError('');

    try {
      const result = await dispatch(
        testGemini({
          participationId: participation.id,
        })
      ).unwrap();

      setParticipation((previous) => ({
        ...previous,
        preparationData: {
          ...previous.preparationData,
          questions: result,
        },
      }));
    } catch (error) {
      console.error('Question generation failed:', error);

      setError('Unable to prepare your questions. Please try again.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  // Automatically generate questions when the page loads.
  useEffect(() => {
    if (!loading && participation && !hasQuestions && !attempted.current && !locked) {
      attempted.current = true;
      loadQuestions();
    }
  }, [loading, participation, hasQuestions, locked]);

  function handleAnswerChange(index, value) {
    if (busy || locked || isUsableImage(images[index])) {
      return;
    }

    setAnswers((previous) => ({
      ...previous,
      [index]: value,
    }));
  }

  function handleAvatarChange(value) {
    if (busy || avatarLocked) {
      return;
    }

    setAvatarDescription(value);
  }

  // Generate missing images and preserve successful ones.
  async function createImages() {
    if (inFlight.current || !hasQuestions || answered !== 3 || complete || locked || !partner) {
      return;
    }

    inFlight.current = true;

    setBusy(true);
    setError('');

    const normalizedAvatarDescription = avatarDescription.trim();

    const interactions = questions.map((question, index) => ({
      question: typeof question === 'string' ? question : question.question,
      response: answers[index].trim(),
    }));

    try {
      const result = await dispatch(
        generateImages({
          gameId: String(participation.gameSession.id),
          partnerUserId: String(partner.id),
          interactions,
          avatarDescription: normalizedAvatarDescription,
        })
      ).unwrap();

      setAvatarDescription(normalizedAvatarDescription);

      setParticipation((previous) => ({
        ...previous,
        generatedImages: result,
        preparationData: {
          ...previous.preparationData,
          interactions,
          avatarDescription: normalizedAvatarDescription,
        },
      }));

      if (!hasUsableImages(result)) {
        setError(
          'Some images could not be created. You can revise the affected answers or try again.'
        );
      }
    } catch (error) {
      console.error('Image generation failed:', error);

      setError(
        'Unable to create images. Please refresh before retrying if the request was interrupted.'
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const buttonStyle = {
    width: '100%',
    padding: '14px 24px',
    marginTop: '20px',
    border: 'none',
    borderRadius: '8px',
    background: theme.colors.primaryButton,
    color: 'white',
    fontWeight: 600,
    fontSize: '16px',
    cursor: 'pointer',
  };

  const textareaStyle = {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    marginTop: '12px',
    padding: '14px',
    borderRadius: '8px',
    border: `1px solid ${theme.colors.cardBorder}`,
    background: theme.colors.background,
    color: theme.colors.text,
    fontSize: '15px',
    resize: 'vertical',
    lineHeight: 1.5,
  };

  const successColor = '#57d98c';
  const successBorder = '#398557';
  const successBackground = 'rgba(46, 160, 67, 0.08)';
  const errorColor = '#f28b82';
  const avatarColor = '#B9A4F4';

  return (
    <SurveyContainer $background={theme.colors.background}>
      <SurveyCard $background={theme.colors.card}>
        <Link
          to="/members"
          style={{
            display: 'inline-block',
            color: theme.colors.text,
            fontSize: '14px',
            textDecoration: 'none',
            opacity: 0.8,
            marginBottom: '12px',
          }}
        >
          ← Back to dashboard
        </Link>

        <h2 style={{ color: theme.colors.text }}>Conversation Preparation</h2>

        <Instructions $color={theme.colors.text}>
          Answer three personalized questions. We'll turn your answers into images for your upcoming
          conversation.
        </Instructions>

        {/* LOADING PARTICIPATION */}

        {loading ? (
          <div
            role="status"
            style={{
              padding: '32px 16px',
              textAlign: 'center',
              color: theme.colors.text,
            }}
          >
            Loading your preparation...
          </div>
        ) : !participation ? (
          <Instructions $color={theme.colors.text}>
            {error
              ? 'Your preparation could not be loaded.'
              : "You don't have an image conversation assigned yet."}
          </Instructions>
        ) : !hasQuestions ? (
          <div
            style={{
              padding: '32px 16px',
              textAlign: 'center',
              color: theme.colors.text,
            }}
          >
            {busy || !attempted.current ? (
              <>
                <h3 role="status">Preparing your personalized questions...</h3>

                <p style={{ fontSize: '14px', opacity: 0.8 }}>This may take a moment.</p>

                <progress
                  aria-label="Generating questions"
                  style={{
                    width: '100%',
                    accentColor: theme.colors.primaryButton,
                  }}
                />
              </>
            ) : !locked ? (
              <button type="button" style={buttonStyle} onClick={loadQuestions}>
                Retry Question Generation
              </button>
            ) : (
              <p>This conversation has already been completed.</p>
            )}
          </div>
        ) : (
          <>
            {/* PROGRESS */}

            <div
              style={{
                marginTop: '24px',
                padding: '16px',
                borderRadius: '10px',
                background: theme.colors.background,
                border: `1px solid ${theme.colors.cardBorder}`,
                color: theme.colors.text,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '14px',
                  marginBottom: '8px',
                }}
              >
                <span>Questions answered</span>

                <strong>{answered} of 3</strong>
              </div>

              <progress
                value={answered}
                max={3}
                aria-label="Questions answered"
                style={{
                  width: '100%',
                  accentColor: answered === 3 ? successColor : theme.colors.primaryButton,
                }}
              />

              {images.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: '14px',
                    marginTop: '12px',
                    color: complete ? successColor : theme.colors.text,
                  }}
                >
                  <span>Images ready</span>

                  <strong>{readyImages} of 3</strong>
                </div>
              )}
            </div>

            {/* PERSONALIZED QUESTIONS */}

            {questions.map((question, index) => {
              const questionText = typeof question === 'string' ? question : question.question;

              const ready = isUsableImage(images[index]);

              const failed = images.length > 0 && !ready;

              return (
                <section
                  key={index}
                  style={{
                    marginTop: '24px',
                    padding: '16px',
                    borderRadius: '10px',
                    border: `1px solid ${
                      ready ? successBorder : failed ? errorColor : theme.colors.cardBorder
                    }`,
                    background: ready ? successBackground : theme.colors.background,
                    color: theme.colors.text,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '12px',
                      fontSize: '13px',
                    }}
                  >
                    <strong>Question {index + 1}</strong>

                    {ready ? (
                      <span style={{ color: successColor }}>✓ Image ready</span>
                    ) : answers[index]?.trim() ? (
                      <span style={{ opacity: 0.8 }}>Answered</span>
                    ) : (
                      <span style={{ opacity: 0.6 }}>Not answered</span>
                    )}
                  </div>

                  <Question $background={theme.colors.primaryButton} $color="white">
                    {questionText}
                  </Question>

                  <textarea
                    rows={4}
                    value={answers[index] || ''}
                    readOnly={ready || locked}
                    disabled={busy}
                    aria-label={`Answer to question ${index + 1}`}
                    onChange={(event) => handleAnswerChange(index, event.target.value)}
                    placeholder="Write your answer here..."
                    style={{
                      ...textareaStyle,
                      opacity: ready ? 0.8 : 1,
                    }}
                  />

                  {/* SUCCESSFUL IMAGE */}

                  {ready && (
                    <div style={{ marginTop: '16px' }}>
                      <img
                        src={images[index]}
                        alt={`Discussion image ${index + 1}`}
                        style={{
                          display: 'block',
                          width: '100%',
                          maxWidth: '320px',
                          margin: '0 auto',
                          borderRadius: '10px',
                          border: `1px solid ${successBorder}`,
                        }}
                      />

                      <p
                        style={{
                          fontSize: '13px',
                          color: successColor,
                          textAlign: 'center',
                          marginBottom: 0,
                        }}
                      >
                        ✓ Your image has been saved.
                      </p>
                    </div>
                  )}

                  {/* FAILED IMAGE */}

                  {failed && (
                    <div
                      style={{
                        marginTop: '12px',
                        fontSize: '14px',
                        lineHeight: 1.5,
                      }}
                    >
                      <strong style={{ color: errorColor }}>Image unavailable</strong>

                      <p
                        style={{
                          margin: '6px 0 0',
                          opacity: 0.85,
                        }}
                      >
                        We couldn't create an image from this answer. You can revise your answer or
                        try again without changing it.
                      </p>
                    </div>
                  )}
                </section>
              );
            })}

            {/* OPTIONAL AVATAR DESCRIPTION */}

            <section
              style={{
                marginTop: '24px',
                padding: '16px',
                borderRadius: '10px',
                border: `1px solid ${theme.colors.cardBorder}`,
                background: theme.colors.background,
                color: theme.colors.text,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  marginBottom: '12px',
                }}
              >
                <strong
                  style={{
                    color: avatarColor,
                    fontSize: '16px',
                  }}
                >
                  🎭 Your Avatar
                </strong>

                <span
                  style={{
                    fontSize: '12px',
                    opacity: 0.7,
                  }}
                >
                  Optional
                </span>
              </div>

              <label
                htmlFor="avatar-description"
                style={{
                  display: 'block',
                  fontSize: '15px',
                  fontWeight: 600,
                  lineHeight: 1.5,
                }}
              >
                How would you like to appear in your images?
              </label>

              <p
                id="avatar-description-help"
                style={{
                  fontSize: '14px',
                  lineHeight: 1.6,
                  opacity: 0.85,
                  margin: '8px 0',
                }}
              >
                Describe yourself or invent a character to represent you. Your avatar can look like
                you, someone entirely different, or even a fictional creature.
              </p>

              <textarea
                id="avatar-description"
                aria-describedby="avatar-description-help"
                rows={3}
                maxLength={500}
                value={avatarDescription}
                readOnly={avatarLocked}
                disabled={busy}
                onChange={(event) => handleAvatarChange(event.target.value)}
                placeholder="e.g. A tall man with a beard, a woman with dark skin and curly hair, a cartoon fox..."
                style={{
                  ...textareaStyle,
                  opacity: avatarLocked ? 0.8 : 1,
                }}
              />

              <p
                style={{
                  fontSize: '12px',
                  lineHeight: 1.5,
                  opacity: 0.7,
                  marginBottom: 0,
                }}
              >
                {avatarLocked
                  ? 'Your avatar preference has been saved for this conversation.'
                  : 'Leave blank if you prefer the AI to decide. Your description will guide all three images.'}
              </p>
            </section>

            {/* IMAGE GENERATION */}

            {!complete && !locked && (
              <div style={{ marginTop: '24px' }}>
                {busy && (
                  <div
                    role="status"
                    style={{
                      textAlign: 'center',
                      color: theme.colors.text,
                    }}
                  >
                    <p>Creating your images. This may take a moment...</p>

                    <progress
                      aria-label="Generating images"
                      style={{
                        width: '100%',
                        accentColor: theme.colors.primaryButton,
                      }}
                    />
                  </div>
                )}

                <button
                  type="button"
                  disabled={busy || answered !== 3}
                  onClick={createImages}
                  style={{
                    ...buttonStyle,
                    opacity: busy || answered !== 3 ? 0.6 : 1,
                    cursor: busy || answered !== 3 ? 'not-allowed' : 'pointer',
                  }}
                >
                  {busy
                    ? 'Creating Images...'
                    : images.length > 0
                    ? 'Retry Missing Images'
                    : 'Create My Images'}
                </button>

                {answered !== 3 && (
                  <p
                    style={{
                      fontSize: '13px',
                      textAlign: 'center',
                      color: theme.colors.text,
                      opacity: 0.7,
                    }}
                  >
                    Answer all three questions to continue.
                  </p>
                )}

                {images.length > 0 && !busy && (
                  <p
                    style={{
                      fontSize: '13px',
                      textAlign: 'center',
                      color: theme.colors.text,
                      opacity: 0.8,
                    }}
                  >
                    Your successful images will be preserved. Only missing images will be
                    regenerated.
                  </p>
                )}
              </div>
            )}

            {/* PREPARATION COMPLETE */}

            {complete && (
              <div
                role="status"
                style={{
                  marginTop: '28px',
                  padding: '20px',
                  textAlign: 'center',
                  borderRadius: '10px',
                  border: `1px solid ${successBorder}`,
                  background: successBackground,
                  color: theme.colors.text,
                }}
              >
                <h3
                  style={{
                    color: successColor,
                    marginTop: 0,
                  }}
                >
                  ✓ Preparation Complete
                </h3>

                <p style={{ fontSize: '14px', lineHeight: 1.5 }}>
                  Your three discussion images are ready. Return to your dashboard and follow the
                  researcher's instructions.
                </p>

                <Link
                  to="/members"
                  style={{
                    ...buttonStyle,
                    display: 'block',
                    boxSizing: 'border-box',
                    textAlign: 'center',
                    textDecoration: 'none',
                  }}
                >
                  Finish Preparation
                </Link>
              </div>
            )}
          </>
        )}

        {/* ERROR MESSAGE */}

        {error && (
          <p
            role="alert"
            style={{
              color: errorColor,
              fontSize: '14px',
              lineHeight: 1.5,
              marginTop: '20px',
            }}
          >
            {error}
          </p>
        )}
      </SurveyCard>
    </SurveyContainer>
  );
}

export default Preparation;
