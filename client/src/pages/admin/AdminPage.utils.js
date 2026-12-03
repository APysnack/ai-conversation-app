import { isUsableImage, hasUsableImages } from '../../utils/imageUtils';

import { hasSubmittedPostGameSurvey as isPostGameSurveyComplete } from '../../utils/postGameSurveyUtils';

export const DEFAULT_SYSTEM_SETTINGS = {
  humor: 'high',
  ambiguity: 'high',
  personalness: 'high',
  visualStyle: 'cartoon',
};

export function hasSubmittedPreGameSurvey(user) {
  const survey = user?.settings?.preGameSurvey;

  return (
    survey !== null &&
    typeof survey === 'object' &&
    !Array.isArray(survey) &&
    Object.keys(survey).length > 0
  );
}

export function hasGeneratedImages(participation) {
  return hasUsableImages(participation?.generatedImages);
}

export function hasSubmittedPostGameSurvey(participation) {
  return isPostGameSurveyComplete(participation?.postGameSurvey);
}

export function formatCondition(condition) {
  return condition === 'ai_mediated' ? 'AI-mediated' : 'Control';
}

export function getParticipantSessions(sessions, participantId) {
  return sessions.filter(
    (session) =>
      String(session.userOne?.id) === String(participantId) ||
      String(session.userTwo?.id) === String(participantId)
  );
}

export function getParticipationForCondition(sessions, participantId, condition) {
  const session = sessions.find((item) => item.condition === condition);

  if (!session) return null;

  return (
    session.gameParticipations?.find(
      (participation) => String(participation.user?.id) === String(participantId)
    ) || null
  );
}

export function getAssignmentInfo(sessions, participantId) {
  const participantSessions = getParticipantSessions(sessions, participantId);

  const assignedConditions = new Set(participantSessions.map((session) => session.condition));

  const hasControl = assignedConditions.has('control');

  const hasAiMediated = assignedConditions.has('ai_mediated');

  const complete = hasControl && hasAiMediated;
  const sessionCount = participantSessions.length;

  const needsReview = !complete && sessionCount >= 2;

  let missingCondition = null;

  if (!hasControl) {
    missingCondition = 'control';
  } else if (!hasAiMediated) {
    missingCondition = 'ai_mediated';
  }

  return {
    sessions: participantSessions,
    sessionCount,
    hasControl,
    hasAiMediated,
    missingCondition,
    complete,
    needsReview,
    canAssign: !complete && !needsReview,
  };
}

export function getAvailablePartners(participants, sessions, participantId, condition) {
  const participantSessions = getParticipantSessions(sessions, participantId);

  const previousPartnerIds = new Set(
    participantSessions.map((session) => {
      const isUserOne = String(session.userOne.id) === String(participantId);

      return String(isUserOne ? session.userTwo.id : session.userOne.id);
    })
  );

  return participants.filter((candidate) => {
    const candidateId = String(candidate.id);

    if (candidateId === String(participantId)) {
      return false;
    }

    if (previousPartnerIds.has(candidateId)) {
      return false;
    }

    // Preserve the existing manual assignment requirement.
    if (!hasSubmittedPreGameSurvey(candidate)) {
      return false;
    }

    const info = getAssignmentInfo(sessions, candidate.id);

    if (!info.canAssign) {
      return false;
    }

    if (info.sessionCount === 0) {
      return true;
    }

    return info.missingCondition === condition;
  });
}

export function getParticipantProgress(participant, sessions) {
  const participantSessions = getParticipantSessions(sessions, participant.id);

  const controlParticipation = getParticipationForCondition(
    participantSessions,
    participant.id,
    'control'
  );

  const aiParticipation = getParticipationForCondition(
    participantSessions,
    participant.id,
    'ai_mediated'
  );

  const preSurveyComplete = hasSubmittedPreGameSurvey(participant);

  const aiPreparationComplete = hasGeneratedImages(aiParticipation);

  const controlConversationComplete = Boolean(controlParticipation?.conversationCompletedAt);

  const aiConversationComplete = Boolean(aiParticipation?.conversationCompletedAt);

  const controlPostSurveyComplete = hasSubmittedPostGameSurvey(controlParticipation);

  const aiPostSurveyComplete = hasSubmittedPostGameSurvey(aiParticipation);

  const coreComplete =
    preSurveyComplete &&
    aiPreparationComplete &&
    controlConversationComplete &&
    aiConversationComplete;

  const experimentComplete = coreComplete && controlPostSurveyComplete && aiPostSurveyComplete;

  return {
    preSurveyComplete,
    aiPreparationComplete,
    controlConversationComplete,
    aiConversationComplete,
    controlPostSurveyComplete,
    aiPostSurveyComplete,
    coreComplete,
    experimentComplete,
    hasControlSession: Boolean(controlParticipation),
    hasAiSession: Boolean(aiParticipation),
  };
}

export function getSessionReadiness(session, participants) {
  const participantIds = [session.userOne?.id, session.userTwo?.id].filter(Boolean);

  const sessionParticipants = participantIds.map((id) =>
    participants.find((participant) => String(participant.id) === String(id))
  );

  const participations = participantIds.map((id) =>
    session.gameParticipations?.find(
      (participation) => String(participation.user?.id) === String(id)
    )
  );

  const surveysCompleted = sessionParticipants.filter(hasSubmittedPreGameSurvey).length;

  const preparedParticipants = participations.filter(hasGeneratedImages).length;

  const imagesGenerated = participations.reduce((total, participation) => {
    const images = participation?.generatedImages;

    if (!Array.isArray(images)) {
      return total;
    }

    return total + images.slice(0, 3).filter(isUsableImage).length;
  }, 0);

  const hasBothParticipants =
    participantIds.length === 2 &&
    new Set(participantIds.map(String)).size === 2 &&
    participations.every(Boolean);

  const completed = session.status === 'completed';

  const inProgress = session.status === 'in_progress';

  const requirementsMet =
    hasBothParticipants &&
    (session.condition === 'control' ||
      (session.condition === 'ai_mediated' &&
        surveysCompleted === 2 &&
        preparedParticipants === 2));

  const ready = !completed && !inProgress && requirementsMet;

  let label = 'Awaiting preparation';
  let state = 'waiting';

  if (completed) {
    label = 'Completed';
    state = 'complete';
  } else if (inProgress) {
    label = 'In progress';
    state = 'in_progress';
  } else if (ready) {
    label = 'Ready to begin';
    state = 'ready';
  } else if (!hasBothParticipants) {
    label = 'Incomplete assignment';
  }

  return {
    ready,
    completed,
    inProgress,
    requirementsMet,
    surveysCompleted,
    preparedParticipants,
    imagesGenerated,
    hasBothParticipants,
    label,
    state,
  };
}

export function getSortedSessions(sessions, participants) {
  function getPriority(session) {
    if (session.readiness.inProgress) return 0;
    if (session.readiness.ready) return 1;
    if (session.readiness.completed) return 3;

    return 2;
  }

  return sessions
    .map((session) => ({
      ...session,
      readiness: getSessionReadiness(session, participants),
    }))
    .sort((a, b) => {
      const priorityDifference = getPriority(a) - getPriority(b);

      if (priorityDifference !== 0) {
        return priorityDifference;
      }

      return Number(a.id) - Number(b.id);
    });
}
