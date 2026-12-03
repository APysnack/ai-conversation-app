import { useEffect, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { useNavigate, useParams } from 'react-router-dom';

import {
  SurveyContainer,
  SurveyCard,
  WelcomeHeader,
  WelcomeContent,
  Mascot,
  Question,
  QuestionLabel,
  Options,
  Option,
  ScaleLabel,
  SubmitButton,
} from './PreGameSurvey.styles';

import { useTheme } from '../../context/ThemeContext';

import {
  GET_MY_GAME_PARTICIPATIONS,
  UPDATE_GAME_PARTICIPATION_MUTATION,
} from '../../utils/graphqlQueries';

const RATING_QUESTIONS = [
  {
    name: 'enjoyment',
    label: '😊 Your experience',
    accent: '#F6CA86',
    question: 'How much did you enjoy this interaction?',
    labels: ['Not at all', 'Moderately', 'Very much'],
  },
  {
    name: 'connection',
    label: '💕 Feeling connected',
    accent: '#F3A7C6',
    question: 'How connected did you feel to your partner?',
    labels: ['Not at all connected', 'Somewhat connected', 'Very connected'],
  },
  {
    name: 'disclosureComfort',
    label: '💚 Opening up',
    accent: '#8EDDB2',
    question: 'How comfortable did you feel sharing personal information with your partner?',
    labels: ['Very uncomfortable', 'Neutral', 'Very comfortable'],
  },
  {
    name: 'perceivedUnderstanding',
    label: '💬 Feeling understood',
    accent: '#8DCFF4',
    question: 'To what extent did you feel that your partner understood you?',
    labels: ['Not at all', 'Somewhat', 'Very much'],
  },
  {
    name: 'interactionAgain',
    label: '✨ Meeting again',
    accent: '#B9A4F4',
    question:
      'How likely would you be to interact with your partner again if given the opportunity?',
    labels: ['Very unlikely', 'Neither likely nor unlikely', 'Very likely'],
  },
];

const INITIAL_ANSWERS = {
  enjoyment: '',
  connection: '',
  disclosureComfort: '',
  perceivedUnderstanding: '',
  interactionAgain: '',
};

function isValidRating(value) {
  const number = Number(value);

  return Number.isInteger(number) && number >= 1 && number <= 7;
}

function QuestionHeader({ question, label, accent, theme, id }) {
  return (
    <Question id={id} $accent={accent} $color={theme.colors.text}>
      <QuestionLabel $color={accent}>{label}</QuestionLabel>

      {question}
    </Question>
  );
}

function RatingQuestion({
  question,
  label,
  accent,
  name,
  value,
  onChange,
  labels,
  theme,
  disabled,
}) {
  const questionId = `question-${name}`;
  const scaleId = `scale-${name}`;

  return (
    <section role="group" aria-labelledby={questionId} aria-describedby={scaleId}>
      <QuestionHeader
        id={questionId}
        question={question}
        label={label}
        accent={accent}
        theme={theme}
      />

      <Options>
        {[1, 2, 3, 4, 5, 6, 7].map((number) => (
          <label
            key={number}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '8px',
              cursor: disabled ? 'default' : 'pointer',
            }}
          >
            <span
              aria-hidden="true"
              style={{
                color: theme.colors.text,
                fontSize: '13px',
                fontWeight: 500,
                opacity: 0.8,
              }}
            >
              {number}
            </span>

            <Option
              type="radio"
              name={name}
              value={number}
              $selectedBackground={accent}
              aria-label={`${number} out of 7`}
              checked={value === String(number)}
              onChange={(event) => onChange(event.target.value)}
              disabled={disabled}
            />
          </label>
        ))}
      </Options>

      <ScaleLabel id={scaleId} $color={theme.colors.text}>
        {labels.map((scaleLabel) => (
          <span key={scaleLabel}>{scaleLabel}</span>
        ))}
      </ScaleLabel>
    </section>
  );
}

function SurveyMessage({ title, message, theme, onReturn, onRetry }) {
  return (
    <SurveyContainer $background={theme.colors.background}>
      <SurveyCard $background={theme.colors.card}>
        <WelcomeHeader>
          <Mascot src="/images/dinosaur-mascot.png" alt="" aria-hidden="true" />

          <WelcomeContent $color={theme.colors.text}>
            <h1>{title}</h1>
            <p>{message}</p>
          </WelcomeContent>
        </WelcomeHeader>

        {onRetry && (
          <SubmitButton type="button" onClick={onRetry} $background={theme.colors.primaryButton}>
            Try Again
          </SubmitButton>
        )}

        {onReturn && (
          <SubmitButton type="button" onClick={onReturn} $background={theme.colors.primaryButton}>
            Return to My Data
          </SubmitButton>
        )}
      </SurveyCard>
    </SurveyContainer>
  );
}

function PostGameSurvey() {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const { gameId } = useParams();

  const [answers, setAnswers] = useState({
    ...INITIAL_ANSWERS,
  });

  const [submissionError, setSubmissionError] = useState('');

  const {
    data,
    loading: loadingParticipations,
    error: participationError,
    refetch,
  } = useQuery(GET_MY_GAME_PARTICIPATIONS, {
    fetchPolicy: 'network-only',
  });

  const [updateGameParticipation, { loading: isSubmitting }] = useMutation(
    UPDATE_GAME_PARTICIPATION_MUTATION
  );

  const participations = data?.myGameParticipations || [];

  const participation = participations.find(
    (item) => String(item.gameSession?.id) === String(gameId)
  );

  const savedSurvey = participation?.postGameSurvey;

  useEffect(() => {
    const restoredAnswers = { ...INITIAL_ANSWERS };

    RATING_QUESTIONS.forEach(({ name }) => {
      if (isValidRating(savedSurvey?.[name])) {
        restoredAnswers[name] = String(savedSurvey[name]);
      }
    });

    setAnswers(restoredAnswers);
    setSubmissionError('');
  }, [participation?.id, savedSurvey]);

  const answeredCount = RATING_QUESTIONS.filter(({ name }) => isValidRating(answers[name])).length;

  const totalQuestions = RATING_QUESTIONS.length;

  const allQuestionsAnswered = answeredCount === totalQuestions;

  const progressPercentage = (answeredCount / totalQuestions) * 100;

  const handleAnswer = (name, value) => {
    setAnswers((previous) => ({
      ...previous,
      [name]: value,
    }));

    setSubmissionError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!participation || !participation.conversationCompletedAt || isSubmitting) {
      return;
    }

    if (!allQuestionsAnswered) {
      setSubmissionError('Please answer all five questions before submitting.');

      return;
    }

    setSubmissionError('');

    const postGameSurvey = {
      enjoyment: Number(answers.enjoyment),
      connection: Number(answers.connection),
      disclosureComfort: Number(answers.disclosureComfort),
      perceivedUnderstanding: Number(answers.perceivedUnderstanding),
      interactionAgain: Number(answers.interactionAgain),
    };

    try {
      const result = await updateGameParticipation({
        variables: {
          participationId: participation.id,
          postGameSurvey,
        },
      });

      const response = result.data?.updateGameParticipation;

      if (response?.success) {
        navigate('/data');
      } else {
        setSubmissionError(response?.message || 'Something went wrong while saving your survey.');
      }
    } catch (error) {
      console.error('Failed to save post-game survey:', error);

      setSubmissionError('We could not save your survey. Please try again.');
    }
  };

  if (loadingParticipations) {
    return (
      <SurveyMessage
        title="Getting things ready..."
        message="We're loading your post-game survey."
        theme={theme}
      />
    );
  }

  if (participationError) {
    return (
      <SurveyMessage
        title="Unable to load survey"
        message="We couldn't retrieve your game participation. Please try again."
        theme={theme}
        onRetry={() => refetch()}
        onReturn={() => navigate('/data')}
      />
    );
  }

  if (!participation) {
    return (
      <SurveyMessage
        title="Game not found"
        message="We couldn't find a game session associated with this survey in your account."
        theme={theme}
        onReturn={() => navigate('/data')}
      />
    );
  }

  if (!participation.conversationCompletedAt) {
    return (
      <SurveyMessage
        title="Not quite yet!"
        message="You'll be able to complete your survey after your conversation has been marked as complete."
        theme={theme}
        onReturn={() => navigate('/data')}
      />
    );
  }

  return (
    <SurveyContainer $background={theme.colors.background}>
      <SurveyCard $background={theme.colors.card}>
        <form onSubmit={handleSubmit}>
          {/* WELCOME */}

          <WelcomeHeader>
            <Mascot src="/images/dinosaur-mascot.png" alt="" aria-hidden="true" />

            <WelcomeContent $color={theme.colors.text}>
              <h1>How did it go?</h1>

              <p>Thanks for taking the time to get to know someone new!</p>

              <p style={{ marginTop: '8px' }}>
                We'd love to hear about your experience. There are no right or wrong answers. Please
                answer based on the interaction you just completed.
              </p>
            </WelcomeContent>
          </WelcomeHeader>

          {/* PROGRESS */}

          <div style={{ marginBottom: '24px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '12px',
                marginBottom: '10px',
                color: theme.colors.text,
                fontSize: '13px',
              }}
            >
              <span>Survey progress</span>

              <span>
                {answeredCount} of {totalQuestions} answered
              </span>
            </div>

            <div
              role="progressbar"
              aria-label="Survey progress"
              aria-valuemin={0}
              aria-valuemax={totalQuestions}
              aria-valuenow={answeredCount}
              style={{
                height: '6px',
                background: 'rgba(128, 128, 128, 0.2)',
                borderRadius: '999px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${progressPercentage}%`,
                  height: '100%',
                  borderRadius: '999px',
                  background: '#8EDDB2',
                  transition: 'width 200ms ease',
                }}
              />
            </div>
          </div>

          {/* RATING QUESTIONS */}

          {RATING_QUESTIONS.map((question) => (
            <RatingQuestion
              key={question.name}
              {...question}
              value={answers[question.name]}
              onChange={(value) => handleAnswer(question.name, value)}
              theme={theme}
              disabled={isSubmitting}
            />
          ))}

          {/* SUBMISSION ERROR */}

          {submissionError && (
            <p
              role="alert"
              style={{
                color: '#F5B0A0',
                marginTop: '20px',
                fontSize: '14px',
                lineHeight: 1.6,
              }}
            >
              {submissionError}
            </p>
          )}

          {/* SUBMIT */}

          <SubmitButton
            type="submit"
            disabled={isSubmitting}
            $background={theme.colors.primaryButton}
          >
            {isSubmitting ? 'Saving...' : 'All done! ✨'}
          </SubmitButton>

          <p
            style={{
              color: theme.colors.text,
              textAlign: 'center',
              fontSize: '13px',
              lineHeight: 1.6,
              opacity: 0.7,
              marginTop: '12px',
              marginBottom: 0,
            }}
          >
            Thank you for sharing your experience with us!
          </p>
        </form>
      </SurveyCard>
    </SurveyContainer>
  );
}

export default PostGameSurvey;
