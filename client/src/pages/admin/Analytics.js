import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { gql } from '@apollo/client';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';

import { hasSubmittedPostGameSurvey, isValidRating } from '../../utils/postGameSurveyUtils';

import ResearchCharts from './ResearchCharts';
import IndividualResults from './IndividualResults';

import {
  Page,
  PageHeader,
  Button,
  StatsGrid,
  StatCard,
  StatLabel,
  StatValue,
  Message,
} from './AdminPage.styles';

const GET_ANALYTICS = gql`
  query GetAnalytics {
    allGameSessions {
      id
      condition
      status
      gameParticipations {
        id
        user {
          id
          settings
        }
        conversationCompletedAt
        postGameSurvey
      }
    }
  }
`;

const METRICS = [
  {
    key: 'enjoyment',
    label: 'Enjoyment',
    chartLabel: ['Enjoyment'],
  },
  {
    key: 'connection',
    label: 'Connection',
    chartLabel: ['Connection'],
  },
  {
    key: 'disclosureComfort',
    label: 'Disclosure comfort',
    chartLabel: ['Disclosure', 'comfort'],
  },
  {
    key: 'perceivedUnderstanding',
    label: 'Perceived understanding',
    chartLabel: ['Perceived', 'understanding'],
  },
  {
    key: 'interactionAgain',
    label: 'Willingness to interact again',
    chartLabel: ['Interact', 'again'],
  },
];

const EMPTY_SESSIONS = [];

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
`;

const Panel = styled.section`
  background: #2b2d31;
  border: 1px solid #41434a;
  border-radius: 12px;
  padding: 24px;
  margin-top: 24px;

  h2 {
    margin-top: 0;
    color: #f2f3f5;
  }

  p {
    color: #b5bac1;
    line-height: 1.6;
  }
`;

const TableContainer = styled.div`
  overflow-x: auto;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  color: #f2f3f5;

  th,
  td {
    padding: 14px 12px;
    border-bottom: 1px solid #41434a;
    text-align: right;
    white-space: nowrap;
  }

  th:first-child,
  td:first-child {
    text-align: left;
  }

  th {
    color: #b5bac1;
    font-size: 14px;
  }
`;

const Difference = styled.span`
  color: ${({ $value }) => ($value > 0 ? '#86efac' : $value < 0 ? '#fca5a5' : '#b5bac1')};
`;

function getParticipantLabel(userId) {
  return `P${userId}`;
}

function normalizeBaselineRating(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const rating = Number(value);

  return isValidRating(rating) ? rating : null;
}

function getConditionOrder(participant) {
  const controlTime = participant.control?.completedAt;
  const aiTime = participant.ai_mediated?.completedAt;

  if (!controlTime || !aiTime) {
    return 'Unknown';
  }

  const controlTimestamp = Date.parse(controlTime);
  const aiTimestamp = Date.parse(aiTime);

  if (
    !Number.isFinite(controlTimestamp) ||
    !Number.isFinite(aiTimestamp) ||
    controlTimestamp === aiTimestamp
  ) {
    return 'Unknown';
  }

  return controlTimestamp < aiTimestamp ? 'Control first' : 'AI-mediated first';
}

function calculateAnalytics(sessions) {
  const participants = new Map();

  sessions.forEach((session) => {
    const { condition } = session;

    if (!['control', 'ai_mediated'].includes(condition)) {
      return;
    }

    const participations = session.gameParticipations || [];

    participations.forEach((participation) => {
      const userId = participation.user?.id;

      if (!userId) return;

      const preGameSurvey = participation.user?.settings?.preGameSurvey || {};

      if (!participants.has(userId)) {
        participants.set(userId, {
          id: userId,
          label: getParticipantLabel(userId),
          baselineComfort: normalizeBaselineRating(preGameSurvey.comfort),
          baselineDisclosure: normalizeBaselineRating(preGameSurvey.personalInformation),
          control: null,
          ai_mediated: null,
        });
      }

      const participant = participants.get(userId);

      const partner = participations.find((other) => other.user?.id !== userId);

      const survey = participation.postGameSurvey || {};

      const conversationCompleted = Boolean(participation.conversationCompletedAt);

      const surveyCompleted = hasSubmittedPostGameSurvey(survey);

      participant[condition] = {
        sessionId: session.id,
        sessionStatus: session.status,
        partnerId: partner?.user?.id ? getParticipantLabel(partner.user.id) : null,
        completedAt: participation.conversationCompletedAt,
        conversationCompleted,
        surveyCompleted,
        complete: conversationCompleted && surveyCompleted,
        survey,
      };
    });
  });

  const allParticipants = Array.from(participants.values()).sort((a, b) =>
    String(a.id).localeCompare(String(b.id), undefined, {
      numeric: true,
    })
  );

  const controlCount = allParticipants.filter(
    (participant) => participant.control?.complete
  ).length;

  const aiMediatedCount = allParticipants.filter(
    (participant) => participant.ai_mediated?.complete
  ).length;

  const pairedParticipants = allParticipants.filter(
    (participant) => participant.control?.complete && participant.ai_mediated?.complete
  );

  const pairedCount = pairedParticipants.length;

  const results = METRICS.map((metric) => {
    if (pairedCount === 0) {
      return {
        ...metric,
        control: null,
        aiMediated: null,
        difference: null,
        improved: 0,
        unchanged: 0,
        declined: 0,
      };
    }

    const control =
      pairedParticipants.reduce(
        (sum, participant) => sum + participant.control.survey[metric.key],
        0
      ) / pairedCount;

    const aiMediated =
      pairedParticipants.reduce(
        (sum, participant) => sum + participant.ai_mediated.survey[metric.key],
        0
      ) / pairedCount;

    const differences = pairedParticipants.map(
      (participant) =>
        participant.ai_mediated.survey[metric.key] - participant.control.survey[metric.key]
    );

    const difference = differences.reduce((sum, value) => sum + value, 0) / pairedCount;

    return {
      ...metric,
      control,
      aiMediated,
      difference,
      improved: differences.filter((value) => value > 0).length,
      unchanged: differences.filter((value) => value === 0).length,
      declined: differences.filter((value) => value < 0).length,
    };
  });

  return {
    allParticipants,
    controlCount,
    aiMediatedCount,
    pairedCount,
    pairedParticipants,
    results,
  };
}

function escapeCSV(value) {
  if (value === null || value === undefined) {
    return '';
  }

  return `"${String(value).replace(/"/g, '""')}"`;
}

function exportCSV(headers, rows, filename) {
  const csv = [headers, ...rows].map((row) => row.map(escapeCSV).join(',')).join('\n');

  const blob = new Blob([csv], {
    type: 'text/csv;charset=utf-8;',
  });

  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadPairedCSV(analytics) {
  const headers = [
    'participant',
    'baseline_meeting_comfort',
    'baseline_disclosure_comfort',
    'condition_order',
    'control_partner',
    'ai_mediated_partner',
    ...METRICS.flatMap((metric) => [
      `${metric.key}_control`,
      `${metric.key}_ai_mediated`,
      `${metric.key}_difference`,
    ]),
  ];

  const rows = analytics.pairedParticipants.map((participant) => [
    participant.label,
    participant.baselineComfort,
    participant.baselineDisclosure,
    getConditionOrder(participant),
    participant.control.partnerId,
    participant.ai_mediated.partnerId,
    ...METRICS.flatMap((metric) => {
      const control = participant.control.survey[metric.key];

      const aiMediated = participant.ai_mediated.survey[metric.key];

      return [control, aiMediated, aiMediated - control];
    }),
  ]);

  exportCSV(headers, rows, 'paired-experiment-results.csv');
}

function downloadAllDataCSV(analytics) {
  const headers = [
    'participant',
    'baseline_meeting_comfort',
    'baseline_disclosure_comfort',
    'condition',
    'condition_order',
    'session_id',
    'session_status',
    'partner',
    'conversation_completed',
    'survey_completed',
    'conversation_completed_at',
    'included_in_paired_analysis',
    ...METRICS.map((metric) => metric.key),
  ];

  const rows = analytics.allParticipants.flatMap((participant) => {
    const paired = Boolean(participant.control?.complete && participant.ai_mediated?.complete);

    return ['control', 'ai_mediated']
      .filter((condition) => participant[condition])
      .map((condition) => {
        const result = participant[condition];

        return [
          participant.label,
          participant.baselineComfort,
          participant.baselineDisclosure,
          condition,
          getConditionOrder(participant),
          result.sessionId,
          result.sessionStatus,
          result.partnerId,
          result.conversationCompleted,
          result.surveyCompleted,
          result.completedAt,
          paired,
          ...METRICS.map((metric) =>
            isValidRating(result.survey[metric.key]) ? result.survey[metric.key] : null
          ),
        ];
      });
  });

  exportCSV(headers, rows, 'all-experiment-data.csv');
}

function formatValue(value) {
  return value === null || value === undefined ? '—' : value.toFixed(2);
}

function formatDifference(value) {
  if (value === null || value === undefined) {
    return '—';
  }

  return `${value > 0 ? '+' : ''}${value.toFixed(2)}`;
}

function Analytics() {
  const navigate = useNavigate();

  const { data, loading, error, refetch } = useQuery(GET_ANALYTICS, {
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: true,
  });

  const sessions = data?.allGameSessions || EMPTY_SESSIONS;

  const analytics = useMemo(() => calculateAnalytics(sessions), [sessions]);

  const canDownloadPaired = !loading && !error && analytics.pairedCount > 0;

  const canDownloadAll = !loading && !error && analytics.allParticipants.length > 0;

  const formatCount = (value) => (loading || error ? '—' : value);

  return (
    <Page>
      <PageHeader>
        <div>
          <h1>Experiment Analytics</h1>

          <p>Compare post-game survey results across experimental conditions.</p>
        </div>

        <Actions>
          <Button type="button" onClick={() => navigate('/admin')}>
            Back to Admin
          </Button>

          <Button type="button" onClick={() => refetch()} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh data'}
          </Button>
        </Actions>
      </PageHeader>

      {error && (
        <Message $color="#fca5a5" role="alert">
          {error.message}
        </Message>
      )}

      <StatsGrid>
        <StatCard>
          <StatLabel>Assigned Participants</StatLabel>

          <StatValue>{formatCount(analytics.allParticipants.length)}</StatValue>
        </StatCard>

        <StatCard>
          <StatLabel>Control Surveys</StatLabel>

          <StatValue>{formatCount(analytics.controlCount)}</StatValue>
        </StatCard>

        <StatCard>
          <StatLabel>AI-Mediated Surveys</StatLabel>

          <StatValue>{formatCount(analytics.aiMediatedCount)}</StatValue>
        </StatCard>

        <StatCard>
          <StatLabel>Paired Participants</StatLabel>

          <StatValue>{formatCount(analytics.pairedCount)}</StatValue>
        </StatCard>
      </StatsGrid>

      {!loading && !error && (
        <>
          <ResearchCharts analytics={analytics} />

          <Panel>
            <h2>Summary Statistics</h2>

            <TableContainer>
              <Table>
                <thead>
                  <tr>
                    <th>Outcome</th>
                    <th>Control</th>
                    <th>AI-mediated</th>
                    <th>Difference</th>
                    <th>Higher</th>
                    <th>Unchanged</th>
                    <th>Lower</th>
                  </tr>
                </thead>

                <tbody>
                  {analytics.results.map((result) => (
                    <tr key={result.key}>
                      <td>{result.label}</td>

                      <td>{formatValue(result.control)}</td>

                      <td>{formatValue(result.aiMediated)}</td>

                      <td>
                        <Difference $value={result.difference}>
                          {formatDifference(result.difference)}
                        </Difference>
                      </td>

                      <td>{result.improved}</td>
                      <td>{result.unchanged}</td>
                      <td>{result.declined}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableContainer>

            <p>Difference = AI-mediated mean minus control mean.</p>

            <p>
              Only participants who completed both conditions are included in these descriptive
              statistics.
            </p>
          </Panel>

          <IndividualResults analytics={analytics} />

          <Panel>
            <h2>Export Research Data</h2>

            <p>
              Download numerical survey results, baseline comfort ratings, participant identifiers,
              partner identifiers, and condition order for further analysis.
            </p>

            <Actions>
              <Button
                type="button"
                onClick={() => downloadPairedCSV(analytics)}
                disabled={!canDownloadPaired}
              >
                Download Paired CSV
              </Button>

              <Button
                type="button"
                onClick={() => downloadAllDataCSV(analytics)}
                disabled={!canDownloadAll}
              >
                Download All Data
              </Button>
            </Actions>
          </Panel>
        </>
      )}
    </Page>
  );
}

export default Analytics;
