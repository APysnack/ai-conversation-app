import { useCallback, useEffect, useMemo, useState } from 'react';

import { useQuery } from '@apollo/client/react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import { fetchUsers } from '../store/thunks';

import { GET_ALL_GAME_SESSIONS } from '../utils/graphqlQueries';

import GameSessions from './admin/GameSessions';
import ParticipantAssignments from './admin/ParticipantAssignments';
import ParticipantProgress from './admin/ParticipantProgress';

import {
  Page,
  PageHeader,
  Button,
  StatsGrid,
  StatCard,
  StatLabel,
  StatValue,
  Message,
} from './admin/AdminPage.styles';

import {
  getAssignmentInfo,
  getParticipantProgress,
  getSessionReadiness,
} from './admin/AdminPage.utils';

const EMPTY_SESSIONS = [];

function AdminPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [users, setUsers] = useState([]);

  const [currentUserId, setCurrentUserId] = useState(null);

  const [participantsLoading, setParticipantsLoading] = useState(true);

  const [participantsError, setParticipantsError] = useState(null);

  const [refreshing, setRefreshing] = useState(false);

  const {
    data: sessionsData,
    loading: sessionsLoading,
    error: sessionsError,
    refetch: refetchSessions,
  } = useQuery(GET_ALL_GAME_SESSIONS, {
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: true,
  });

  const sessions = sessionsData?.allGameSessions || EMPTY_SESSIONS;

  const loadParticipants = useCallback(async () => {
    setParticipantsLoading(true);
    setParticipantsError(null);

    try {
      const result = await dispatch(fetchUsers()).unwrap();

      setUsers(result.users || []);
      setCurrentUserId(result.currentUserId);
    } catch (error) {
      setParticipantsError(
        typeof error === 'string' ? error : error?.message || 'Unable to load participants.'
      );
    } finally {
      setParticipantsLoading(false);
    }
  }, [dispatch]);

  useEffect(() => {
    loadParticipants();
  }, [loadParticipants]);

  const participants = useMemo(
    () => users.filter((user) => String(user.id) !== String(currentUserId)),
    [users, currentUserId]
  );

  const statistics = useMemo(() => {
    const fullyAssignedCount = participants.filter(
      (participant) => getAssignmentInfo(sessions, participant.id).complete
    ).length;

    const experimentCompleteCount = participants.filter(
      (participant) => getParticipantProgress(participant, sessions).experimentComplete
    ).length;

    const readySessionCount = sessions.filter(
      (session) => getSessionReadiness(session, participants).ready
    ).length;

    return {
      participantCount: participants.length,
      fullyAssignedCount,
      experimentCompleteCount,
      readySessionCount,
    };
  }, [participants, sessions]);

  const refreshData = useCallback(async () => {
    setRefreshing(true);

    try {
      await Promise.allSettled([loadParticipants(), refetchSessions()]);
    } finally {
      setRefreshing(false);
    }
  }, [loadParticipants, refetchSessions]);

  const loading = participantsLoading || sessionsLoading || refreshing;

  const error = participantsError || sessionsError?.message || null;

  const statValue = (value) => (loading || error ? '—' : value);

  return (
    <Page>
      <PageHeader>
        <div>
          <h1>Study Administration</h1>

          <p>Facilitate conversations, monitor progress, and manage participant assignments.</p>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <Button type="button" onClick={() => navigate('/admin/analytics')}>
            Analytics
          </Button>

          <Button type="button" onClick={refreshData} disabled={loading}>
            {loading ? 'Loading...' : 'Refresh data'}
          </Button>
        </div>
      </PageHeader>

      {error && (
        <Message $color="#fca5a5" role="alert">
          {error}
        </Message>
      )}

      <StatsGrid>
        <StatCard>
          <StatLabel>Total Participants</StatLabel>

          <StatValue>{statValue(statistics.participantCount)}</StatValue>
        </StatCard>

        <StatCard $highlight={!loading && !error && statistics.readySessionCount > 0}>
          <StatLabel>Sessions Ready</StatLabel>

          <StatValue $highlight={!loading && !error && statistics.readySessionCount > 0}>
            {statValue(statistics.readySessionCount)}
          </StatValue>
        </StatCard>

        <StatCard>
          <StatLabel>Fully Assigned</StatLabel>

          <StatValue>{statValue(statistics.fullyAssignedCount)}</StatValue>
        </StatCard>

        <StatCard>
          <StatLabel>Experiment Complete</StatLabel>

          <StatValue>{statValue(statistics.experimentCompleteCount)}</StatValue>
        </StatCard>
      </StatsGrid>

      <GameSessions
        sessions={sessions}
        participants={participants}
        loading={loading}
        error={error}
      />

      <ParticipantProgress
        participants={participants}
        sessions={sessions}
        loading={loading}
        error={error}
      />

      <ParticipantAssignments
        participants={participants}
        sessions={sessions}
        loading={loading}
        error={error}
        onSessionCreated={refetchSessions}
      />
    </Page>
  );
}

export default AdminPage;
