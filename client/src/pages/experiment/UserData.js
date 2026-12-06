import { useQuery } from '@apollo/client/react';
import { GET_MY_GAME_PARTICIPATIONS } from '../../utils/graphqlQueries';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import styled from 'styled-components';

import { hasSubmittedPostGameSurvey, isValidRating } from '../../utils/postGameSurveyUtils';

import { SurveyContainer, SurveyCard, Instructions } from './PreGameSurvey.styles';

import { useTheme } from '../../context/ThemeContext';

/* ============================================================
   STYLES
   ============================================================ */

const PageTitle = styled.h1`
  color: ${({ $colors }) => $colors.text};
  text-align: center;
  font-size: 28px;
  font-weight: 700;
  margin: 0 0 40px;
`;

const SectionHeader = styled.div`
  margin: 40px 0 24px;
  padding-bottom: 14px;
  border-bottom: 1px solid ${({ $colors }) => $colors.cardBorder};
`;

const SectionHeading = styled.h2`
  color: ${({ $colors }) => $colors.text};
  font-size: 21px;
  font-weight: 700;
  margin: 0;
`;

const SectionDescription = styled.p`
  color: ${({ $colors }) => $colors.text};
  opacity: 0.7;
  font-size: 14px;
  line-height: 1.5;
  margin: 6px 0 0;
`;

const SubsectionHeading = styled.h3`
  color: ${({ $colors }) => $colors.text};
  font-size: 15px;
  font-weight: 600;
  margin: 24px 0 10px;
`;

const DataCardContainer = styled.div`
  background: ${({ $colors }) => $colors.background};
  border: 1px solid ${({ $colors }) => $colors.cardBorder};
  border-radius: 10px;
  padding: 4px 18px;
  margin-bottom: 24px;
`;

const DataRowContainer = styled.div`
  display: grid;
  grid-template-columns: minmax(150px, 210px) minmax(0, 1fr);
  gap: 20px;
  padding: 14px 0;
  border-bottom: 1px solid ${({ $colors }) => $colors.cardBorder};
  color: ${({ $colors }) => $colors.text};
  align-items: start;

  &:last-child {
    border-bottom: none;
  }

  @media (max-width: 600px) {
    grid-template-columns: 1fr;
    gap: 5px;
    padding: 12px 0;
  }
`;

const DataLabel = styled.div`
  font-weight: 500;
  font-size: 14px;
  line-height: 1.5;
  opacity: 0.75;
`;

const DataValue = styled.div`
  font-size: 14px;
  line-height: 1.5;
  white-space: ${({ $multiline }) => ($multiline ? 'pre-wrap' : 'normal')};
  overflow-wrap: anywhere;
  min-width: 0;
`;

const ConversationCard = styled.div`
  background: ${({ $colors }) => $colors.background};
  border: 1px solid ${({ $colors }) => $colors.cardBorder};
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 20px;

  @media (max-width: 600px) {
    padding: 16px;
  }
`;

const ConversationTitle = styled.h3`
  color: ${({ $colors }) => $colors.text};
  font-size: 17px;
  font-weight: 600;
  margin: 0;
  padding-bottom: 16px;
  border-bottom: 1px solid ${({ $colors }) => $colors.cardBorder};
`;

const StatusText = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 500;
  color: ${({ $completed, $colors }) => ($completed ? '#57b98a' : $colors.text)};
  opacity: ${({ $completed }) => ($completed ? 1 : 0.7)};
`;

const SurveyButton = styled(Link)`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: ${({ $colors }) => $colors.primaryButton};
  color: white;
  border-radius: 8px;
  padding: 13px 20px;
  margin-top: 18px;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.5;
  text-align: center;
  text-decoration: none;
  transition: filter 150ms ease, transform 150ms ease;

  &:hover {
    filter: brightness(1.1);
  }

  &:active {
    transform: translateY(1px);
  }

  &:focus-visible {
    outline: 2px solid ${({ $colors }) => $colors.text};
    outline-offset: 3px;
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;

    &:active {
      transform: none;
    }
  }
`;

const SurveyNotice = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 10px;
  color: ${({ $colors }) => $colors.text};
  border-top: 1px solid ${({ $colors }) => $colors.cardBorder};
  padding-top: 16px;
  margin-top: 4px;
  font-size: 13px;
  line-height: 1.6;
  opacity: 0.75;
`;

const NoticeIcon = styled.span`
  flex-shrink: 0;
  font-size: 15px;
`;

const RatingValue = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
`;

const RatingNumber = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  padding: 5px 10px;
  border-radius: 6px;
  background: ${({ $accent }) => `${$accent}20`};
  border: 1px solid ${({ $accent }) => `${$accent}40`};
  color: ${({ $accent }) => $accent};
  font-size: 13px;
  font-weight: 600;
`;

/* ============================================================
   POST-GAME SURVEY FIELDS
   ============================================================ */

const POST_GAME_RATINGS = [
  {
    name: 'enjoyment',
    label: 'Enjoyment',
    accent: '#F6CA86',
    anchors: {
      1: 'Not at all',
      4: 'Moderately',
      7: 'Very much',
    },
  },
  {
    name: 'connection',
    label: 'Social connection',
    accent: '#F3A7C6',
    anchors: {
      1: 'Not at all connected',
      4: 'Somewhat connected',
      7: 'Very connected',
    },
  },
  {
    name: 'disclosureComfort',
    label: 'Comfort sharing personal information',
    accent: '#8EDDB2',
    anchors: {
      1: 'Very uncomfortable',
      4: 'Neutral',
      7: 'Very comfortable',
    },
  },
  {
    name: 'perceivedUnderstanding',
    label: 'Feeling understood',
    accent: '#8DCFF4',
    anchors: {
      1: 'Not at all',
      4: 'Somewhat',
      7: 'Very much',
    },
  },
  {
    name: 'interactionAgain',
    label: 'Willingness to interact again',
    accent: '#B9A4F4',
    anchors: {
      1: 'Very unlikely',
      4: 'Neither likely nor unlikely',
      7: 'Very likely',
    },
  },
];

/* ============================================================
   USER DATA
   ============================================================ */

function UserData() {
  const { theme } = useTheme();

  const currentUser = useSelector((state) => state.user.user);

  const settings = currentUser?.settings || {};
  const preGameSurvey = settings.preGameSurvey || {};

  const { data, loading, error } = useQuery(GET_MY_GAME_PARTICIPATIONS, {
    fetchPolicy: 'network-only',
  });

  const participations = data?.myGameParticipations || [];

  return (
    <SurveyContainer $background={theme.colors.background}>
      <SurveyCard $background={theme.colors.card}>
        <PageTitle $colors={theme.colors}>My Data</PageTitle>

        {/* PRE-GAME SURVEY */}

        <SectionTitle
          title="Pre-game Survey"
          description="Information you shared before your conversations."
          theme={theme}
        />

        <SubsectionTitle title="About Me" theme={theme} />

        <DataCard theme={theme}>
          <DataRow
            label="Things you love or enjoy"
            value={formatArray(preGameSurvey.interests)}
            theme={theme}
          />

          {preGameSurvey.interestDetails && (
            <DataRow
              label="Additional interests"
              value={preGameSurvey.interestDetails}
              theme={theme}
              multiline
            />
          )}

          <DataRow
            label="Meaningful relationships"
            value={formatArray(preGameSurvey.relationships)}
            theme={theme}
          />

          {preGameSurvey.petDetails && (
            <DataRow label="Pet details" value={preGameSurvey.petDetails} theme={theme} />
          )}

          {preGameSurvey.otherRelationship && (
            <DataRow
              label="Other meaningful relationships"
              value={preGameSurvey.otherRelationship}
              theme={theme}
              multiline
            />
          )}

          <DataRow
            label="Personality characteristics"
            value={formatArray(preGameSurvey.personalityTraits)}
            theme={theme}
          />

          <DataRow
            label="Preferred conversation topics"
            value={formatArray(preGameSurvey.conversationTopics)}
            theme={theme}
          />

          <DataRow
            label="Something people wouldn't guess"
            value={preGameSurvey.hiddenFact}
            theme={theme}
            multiline
          />
        </DataCard>

        <SubsectionTitle title="Comfort & Preferences" theme={theme} />

        <DataCard theme={theme}>
          <DataRow
            label="Comfort meeting new people"
            value={formatPreGameRating(preGameSurvey.comfort)}
            theme={theme}
          />

          <DataRow
            label="Comfort sharing personal information"
            value={formatPreGameRating(preGameSurvey.personalInformation)}
            theme={theme}
          />
        </DataCard>

        {/* GAME DATA */}

        <SectionTitle
          title="Game Data"
          description="Your conversations and post-game survey responses."
          theme={theme}
        />

        {loading ? (
          <Instructions $color={theme.colors.text}>Loading conversations...</Instructions>
        ) : error ? (
          <Instructions $color={theme.colors.text}>
            Unable to load conversations. Please refresh.
          </Instructions>
        ) : participations.length === 0 ? (
          <Instructions $color={theme.colors.text}>No assigned conversations yet.</Instructions>
        ) : (
          participations.map((participation) => (
            <GameDataSection key={participation.id} participation={participation} theme={theme} />
          ))
        )}
      </SurveyCard>
    </SurveyContainer>
  );
}

/* ============================================================
   GAME DATA
   ============================================================ */

function GameDataSection({ participation, theme }) {
  const session = participation.gameSession;

  const partner =
    String(session.userOne.id) === String(participation.user.id)
      ? session.userTwo
      : session.userOne;

  const completed = Boolean(participation.conversationCompletedAt);

  const postGameSurvey = participation.postGameSurvey || {};

  const hasPostGameSurvey = hasSubmittedPostGameSurvey(postGameSurvey);

  return (
    <ConversationCard $colors={theme.colors}>
      <ConversationTitle $colors={theme.colors}>
        {session.condition === 'ai_mediated' ? 'Image Conversation' : 'Question Conversation'}
      </ConversationTitle>

      <div>
        <DataRow label="Conversation partner" value={partner.email} theme={theme} />

        <DataRow
          label="Conversation"
          value={<CompletionStatus completed={completed} theme={theme} />}
          theme={theme}
        />

        <DataRow
          label="Post-game survey"
          value={<CompletionStatus completed={hasPostGameSurvey} theme={theme} />}
          theme={theme}
        />
      </div>

      {hasPostGameSurvey && (
        <>
          <SubsectionTitle title="Your Survey Responses" theme={theme} />

          <div>
            {POST_GAME_RATINGS.map((rating) => (
              <DataRow
                key={rating.name}
                label={rating.label}
                value={
                  <SurveyRating
                    value={postGameSurvey[rating.name]}
                    accent={rating.accent}
                    anchors={rating.anchors}
                  />
                }
                theme={theme}
              />
            ))}
          </div>
        </>
      )}

      {!hasPostGameSurvey &&
        (completed ? (
          <SurveyButton to={`/postgame/${session.id}`} $colors={theme.colors}>
            Fill Out Post-Game Survey
            <span aria-hidden="true">→</span>
          </SurveyButton>
        ) : (
          <SurveyNotice $colors={theme.colors}>
            <NoticeIcon aria-hidden="true">ⓘ</NoticeIcon>

            <span>Complete this conversation before filling out its survey.</span>
          </SurveyNotice>
        ))}
    </ConversationCard>
  );
}

function CompletionStatus({ completed, theme }) {
  return (
    <StatusText $completed={completed} $colors={theme.colors}>
      {completed && <span aria-hidden="true">✓</span>}
      {completed ? 'Completed' : 'Not completed'}
    </StatusText>
  );
}

function SurveyRating({ value, accent, anchors }) {
  if (!isValidRating(value)) {
    return '—';
  }

  return (
    <RatingValue>
      <RatingNumber $accent={accent}>{value} / 7</RatingNumber>

      {anchors[value] && <span>{anchors[value]}</span>}
    </RatingValue>
  );
}

/* ============================================================
   SECTION COMPONENTS
   ============================================================ */

function SectionTitle({ title, description, theme }) {
  return (
    <SectionHeader $colors={theme.colors}>
      <SectionHeading $colors={theme.colors}>{title}</SectionHeading>

      {description && <SectionDescription $colors={theme.colors}>{description}</SectionDescription>}
    </SectionHeader>
  );
}

function SubsectionTitle({ title, theme }) {
  return <SubsectionHeading $colors={theme.colors}>{title}</SubsectionHeading>;
}

/* ============================================================
   DATA COMPONENTS
   ============================================================ */

function DataCard({ children, theme }) {
  return <DataCardContainer $colors={theme.colors}>{children}</DataCardContainer>;
}

function DataRow({ label, value, theme, multiline = false }) {
  return (
    <DataRowContainer $colors={theme.colors}>
      <DataLabel>{label}</DataLabel>

      <DataValue $multiline={multiline}>{formatValue(value)}</DataValue>
    </DataRowContainer>
  );
}

/* ============================================================
   FORMATTING
   ============================================================ */

function formatArray(value) {
  if (!Array.isArray(value) || value.length === 0) {
    return '—';
  }

  return value.join(', ');
}

function formatValue(value) {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  return value;
}

function formatPreGameRating(value) {
  const number = Number(value);

  return isValidRating(number) ? `${number} / 7` : '—';
}

export default UserData;
