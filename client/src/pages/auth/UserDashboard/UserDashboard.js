import { useQuery } from '@apollo/client/react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';

import { DashboardContainer, DashboardCard, DashboardTitle } from './DashboardElements';

import { useTheme } from '../../../context/ThemeContext';

import {
  GET_DASHBOARD_PARTICIPATIONS,
  GET_SHARED_CONVERSATION,
} from '../../../utils/sharedConversationQueries';

import { hasUsableImages } from '../../../utils/imageUtils';

import { hasSubmittedPostGameSurvey } from '../../../utils/postGameSurveyUtils';

function isPrepared(participation) {
  return hasUsableImages(participation?.generatedImages);
}

function UserDashboard() {
  const { theme } = useTheme();

  const user = useSelector((state) => state.user.user);

  const { data, loading, error, refetch } = useQuery(GET_DASHBOARD_PARTICIPATIONS, {
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: true,
  });

  const survey = user?.settings?.preGameSurvey;

  const preGameComplete = !!survey && Object.keys(survey).length > 0;

  const participations = data?.myGameParticipations || [];

  const wrongUser = participations.some(
    (participation) => String(participation.user?.id) !== String(user?.id)
  );

  const ai = participations.find(
    (participation) => participation.gameSession.condition === 'ai_mediated'
  );

  const control = participations.find(
    (participation) => participation.gameSession.condition === 'control'
  );

  const { data: aiStateData } = useQuery(GET_SHARED_CONVERSATION, {
    variables: {
      id: ai?.gameSession?.id || '',
    },
    skip: !ai,
    fetchPolicy: 'network-only',
    pollInterval: 5000,
  });

  const { data: controlStateData } = useQuery(GET_SHARED_CONVERSATION, {
    variables: {
      id: control?.gameSession?.id || '',
    },
    skip: !control,
    fetchPolicy: 'network-only',
    pollInterval: 5000,
  });

  const aiState = aiStateData?.sharedConversation;

  const controlState = controlStateData?.sharedConversation;

  const prepared = isPrepared(ai);

  const preparationAvailable =
    ai?.gameSession?.preparationAvailable === true || aiState?.materialsReady === true;

  const preparationStarted =
    Array.isArray(ai?.preparationData?.questions) && ai.preparationData.questions.length > 0;

  const finished = (participation) =>
    !!participation?.conversationCompletedAt &&
    hasSubmittedPostGameSurvey(participation?.postGameSurvey);

  const completed = [preGameComplete, prepared, finished(ai), finished(control)].filter(
    Boolean
  ).length;

  const experimentComplete = completed === 4;

  const successColor = '#57d98c';
  const successBorder = '#398557';
  const successBackground = 'rgba(46, 160, 67, 0.08)';
  const successBadgeBackground = 'rgba(46, 160, 67, 0.18)';

  const actionStyle = {
    display: 'block',
    padding: '12px 16px',
    borderRadius: '8px',
    background: theme.colors.primaryButton,
    color: 'white',
    textDecoration: 'none',
    textAlign: 'center',
    fontWeight: 600,
    marginTop: '12px',
  };

  function step(title, status, description, action, to) {
    const isComplete = status === 'Completed';

    return (
      <section
        style={{
          border: `1px solid ${isComplete ? successBorder : theme.colors.cardBorder}`,
          borderRadius: '10px',
          padding: '16px',
          marginTop: '14px',
          background: theme.colors.background,
          backgroundImage: isComplete
            ? `linear-gradient(${successBackground}, ${successBackground})`
            : 'none',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          <strong>{title}</strong>

          <span
            style={{
              fontSize: '13px',
              fontWeight: isComplete ? 600 : 400,
              color: isComplete ? successColor : theme.colors.text,
              background: isComplete ? successBadgeBackground : 'transparent',
              padding: isComplete ? '5px 10px' : '0',
              borderRadius: '6px',
              opacity: isComplete ? 1 : 0.8,
              whiteSpace: 'nowrap',
            }}
          >
            {isComplete ? '✓ Completed' : status}
          </span>
        </div>

        <p
          style={{
            fontSize: '14px',
            lineHeight: 1.5,
            margin: '8px 0 0',
            opacity: 0.85,
          }}
        >
          {description}
        </p>

        {action && (
          <Link to={to} style={actionStyle}>
            {action}
          </Link>
        )}
      </section>
    );
  }

  function preparationStep() {
    const title = '2. Conversation Preparation';

    if (prepared) {
      return step(title, 'Completed', 'Your discussion images are ready.');
    }

    if (!preGameComplete) {
      return step(title, 'Waiting', 'Complete your initial survey first.');
    }

    if (!ai) {
      return step(title, 'Waiting', 'Your researcher will assign your image conversation.');
    }

    if (!preparationAvailable) {
      return step(
        title,
        'Waiting for partner',
        'Your conversation partner has not completed their initial survey yet.'
      );
    }

    if (preparationStarted) {
      return step(
        title,
        'In progress',
        'Continue preparing your discussion images.',
        'Continue Preparation',
        '/preparation'
      );
    }

    return step(
      title,
      'Ready',
      'Answer three personalized questions to create your discussion images.',
      'Begin Preparation',
      '/preparation'
    );
  }

  function conversation(title, participation, sharedState) {
    if (!participation) {
      return step(title, 'Waiting', 'Your researcher will assign this conversation.');
    }

    const gameId = participation.gameSession.id;

    if (finished(participation)) {
      return step(title, 'Completed', 'Your conversation and survey are complete.');
    }

    if (participation.conversationCompletedAt || sharedState?.status === 'completed') {
      return step(
        title,
        'Survey ready',
        'Please tell us about your conversation.',
        'Complete Post-game Survey',
        `/postgame/${gameId}`
      );
    }

    if (sharedState?.enabled) {
      if (!sharedState.materialsReady) {
        return step(
          title,
          'Waiting for preparation',
          'Both participants must complete their preparation.'
        );
      }

      if (sharedState.status === 'in_progress') {
        return step(
          title,
          'In progress',
          `Your conversation is on round ${sharedState.currentRound + 1} of ${
            sharedState.roundCount
          }.`,
          'Resume Conversation',
          `/conversation/${gameId}`
        );
      }

      return step(
        title,
        'Ready',
        'Join your assigned partner to begin the conversation.',
        'Join Conversation',
        `/conversation/${gameId}`
      );
    }

    return step(
      title,
      'Waiting',
      'Your researcher will let you know when this conversation is available.'
    );
  }

  return (
    <DashboardContainer
      style={{
        padding: '24px 16px',
        boxSizing: 'border-box',
      }}
    >
      <DashboardCard
        style={{
          maxWidth: '620px',
          boxSizing: 'border-box',
          textAlign: 'left',
          padding: '28px',
          color: theme.colors.text,
        }}
      >
        <DashboardTitle style={{ textAlign: 'center' }}>AI Conversation Experiment</DashboardTitle>

        {error || wrongUser ? (
          <div role="alert">
            <p>Unable to load your experiment progress. Please try again.</p>

            <button type="button" onClick={() => refetch()}>
              Retry
            </button>
          </div>
        ) : !user || (!data && loading) ? (
          <p>Loading your experiment progress...</p>
        ) : (
          <>
            <p
              style={{
                textAlign: 'center',
                opacity: 0.8,
              }}
            >
              Complete the steps below. Your conversations will become available when your
              researcher is ready for you to begin.
            </p>

            <div
              style={{
                fontSize: '14px',
                marginTop: '24px',
                marginBottom: '6px',
                color: experimentComplete ? successColor : theme.colors.text,
                fontWeight: experimentComplete ? 600 : 400,
              }}
            >
              {completed} of 4 steps completed
            </div>

            <progress
              value={completed}
              max={4}
              aria-label="Experiment progress"
              style={{
                width: '100%',
                accentColor: experimentComplete ? successColor : theme.colors.primaryButton,
              }}
            />

            {step(
              '1. About You',
              preGameComplete ? 'Completed' : 'Ready',
              preGameComplete
                ? 'Your initial survey has been saved.'
                : 'Tell us about your interests and experiences.',
              preGameComplete ? null : 'Complete Pre-game Survey',
              '/pregame'
            )}

            {preparationStep()}

            {conversation('Question Conversation', control, controlState)}

            {conversation('Image Conversation', ai, aiState)}

            {experimentComplete && (
              <div
                role="status"
                style={{
                  textAlign: 'center',
                  marginTop: '24px',
                  padding: '20px',
                  borderRadius: '10px',
                  border: `1px solid ${successBorder}`,
                  background: successBackground,
                }}
              >
                <div
                  style={{
                    fontSize: '28px',
                    color: successColor,
                    marginBottom: '8px',
                  }}
                >
                  ✓
                </div>

                <strong style={{ color: successColor }}>Experiment Complete!</strong>

                <p
                  style={{
                    fontSize: '14px',
                    lineHeight: 1.5,
                    margin: '8px 0 0',
                    opacity: 0.85,
                  }}
                >
                  Thank you for participating in our study.
                </p>
              </div>
            )}

            <div
              style={{
                textAlign: 'center',
                marginTop: '24px',
              }}
            >
              <button
                type="button"
                onClick={() => refetch()}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: theme.colors.text,
                  cursor: 'pointer',
                  textDecoration: 'underline',
                  marginRight: '20px',
                }}
              >
                Refresh Progress
              </button>

              <Link to="/data" style={{ color: theme.colors.text }}>
                View My Data
              </Link>
            </div>
          </>
        )}
      </DashboardCard>
    </DashboardContainer>
  );
}

export default UserDashboard;
