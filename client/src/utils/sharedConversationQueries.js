import { gql } from '@apollo/client';

export const SHARED_CONVERSATION_FIELDS = gql`
  fragment SharedConversationFields on SharedConversation {
    id
    condition
    status
    enabled

    currentRound
    roundCount
    roundDurationSeconds

    roundEndsAt
    serverTime

    paused
    pausedRemainingMs
    revision

    materialsReady

    myReady
    partnerReady
    readyCount

    myConfirmed
    partnerConfirmed
    confirmedCount

    isMyTurn
    partnerEmail
  }
`;

export const GET_SHARED_CONVERSATION = gql`
  query GetSharedConversation($id: ID!) {
    sharedConversation(id: $id) {
      ...SharedConversationFields
    }
  }

  ${SHARED_CONVERSATION_FIELDS}
`;

export const GET_ADMIN_SHARED_CONVERSATION = gql`
  query GetAdminSharedConversation($id: ID!) {
    sharedConversation(id: $id) {
      ...SharedConversationFields
      events
    }
  }

  ${SHARED_CONVERSATION_FIELDS}
`;

export const GET_SHARED_CONVERSATION_MATERIALS = gql`
  query GetSharedConversationMaterials($id: ID!) {
    sharedConversation(id: $id, includeMaterials: true) {
      id
      images
    }
  }
`;

export const UPDATE_SHARED_CONVERSATION = gql`
  mutation UpdateSharedConversation(
    $id: ID!
    $action: String!
    $expectedRound: Int
    $expectedRevision: Int
    $durationSeconds: Int
  ) {
    updateSharedConversation(
      id: $id
      action: $action
      expectedRound: $expectedRound
      expectedRevision: $expectedRevision
      durationSeconds: $durationSeconds
    ) {
      success
      message
      conversation {
        ...SharedConversationFields
      }
    }
  }

  ${SHARED_CONVERSATION_FIELDS}
`;

export const GET_DASHBOARD_PARTICIPATIONS = gql`
  query GetDashboardParticipations {
    myGameParticipations {
      id
      user {
        id
      }
      gameSession {
        id
        condition
        status
        preparationAvailable
      }
      preparationData
      generatedImages
      postGameSurvey
      conversationCompletedAt
    }
  }
`;
