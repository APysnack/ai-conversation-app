import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Section,
  SectionHeader,
  Card,
  TableWrapper,
  Table,
  SessionRow,
  ConditionBadge,
  Status,
  ReadinessDetails,
  ReadinessSummary,
  Requirement,
  Message,
} from './AdminPage.styles';

import { formatCondition, getSortedSessions } from './AdminPage.utils';

function GameSessions({ sessions, participants, loading, error }) {
  const navigate = useNavigate();

  const sortedSessions = useMemo(
    () => getSortedSessions(sessions, participants),
    [sessions, participants]
  );

  const readyCount = sortedSessions.filter((session) => session.readiness.ready).length;

  const completedCount = sortedSessions.filter((session) => session.readiness.completed).length;

  const inProgressCount = sortedSessions.filter((session) => session.readiness.inProgress).length;

  const waitingCount = sortedSessions.length - readyCount - completedCount - inProgressCount;

  function openSession(sessionId) {
    navigate(`/admin/game-sessions/${sessionId}`);
  }

  function handleKeyDown(event, sessionId) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openSession(sessionId);
    }
  }

  return (
    <Section>
      <SectionHeader>
        <h2>Game Sessions</h2>

        <p>Ready sessions are highlighted in green. Select a session to open its presentation.</p>
      </SectionHeader>

      <Card>
        {error ? (
          <Message $color="#fca5a5">Unable to load game sessions. Please refresh.</Message>
        ) : loading ? (
          <Message>Loading game sessions...</Message>
        ) : sortedSessions.length === 0 ? (
          <Message>No game sessions have been created yet.</Message>
        ) : (
          <>
            <ReadinessSummary>
              <span>
                <strong style={{ color: '#86efac' }}>{readyCount}</strong>
                Ready to begin
              </span>

              <span>
                <strong style={{ color: '#93c5fd' }}>{inProgressCount}</strong>
                In progress
              </span>

              <span>
                <strong style={{ color: '#fcd34d' }}>{waitingCount}</strong>
                Waiting
              </span>

              <span>
                <strong>{completedCount}</strong>
                Completed
              </span>
            </ReadinessSummary>

            <TableWrapper>
              <Table>
                <thead>
                  <tr>
                    <th>Session</th>
                    <th>Participant 1</th>
                    <th>Participant 2</th>
                    <th>Condition</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {sortedSessions.map((session) => {
                    const readiness = session.readiness;

                    const isAi = session.condition === 'ai_mediated';

                    return (
                      <SessionRow
                        key={session.id}
                        $ready={readiness.ready}
                        role="link"
                        tabIndex={0}
                        aria-label={
                          `Open session ${session.id}: ` +
                          `${session.userOne?.email || 'Unknown'} and ` +
                          `${session.userTwo?.email || 'Unknown'}. ` +
                          readiness.label
                        }
                        onClick={() => openSession(session.id)}
                        onKeyDown={(event) => handleKeyDown(event, session.id)}
                      >
                        <td>#{session.id}</td>

                        <td>{session.userOne?.email || 'Unknown'}</td>

                        <td>{session.userTwo?.email || 'Unknown'}</td>

                        <td>
                          <ConditionBadge $ai={isAi}>
                            {formatCondition(session.condition)}
                          </ConditionBadge>
                        </td>

                        <td>
                          <Status $state={readiness.state}>
                            {readiness.ready && '✓ '}
                            {readiness.completed && '✓ '}
                            {readiness.label}
                          </Status>

                          {isAi && !readiness.completed && (
                            <ReadinessDetails>
                              <Requirement $complete={readiness.surveysCompleted === 2}>
                                {readiness.surveysCompleted === 2 ? '✓ ' : ''}
                                {readiness.surveysCompleted}/2
                                {' pre-game surveys'}
                              </Requirement>

                              <Requirement $complete={readiness.preparedParticipants === 2}>
                                {readiness.preparedParticipants === 2 ? '✓ ' : ''}
                                {readiness.imagesGenerated}/6
                                {' images generated'}
                              </Requirement>
                            </ReadinessDetails>
                          )}

                          {!isAi && readiness.ready && (
                            <ReadinessDetails>No preparation required</ReadinessDetails>
                          )}
                        </td>
                      </SessionRow>
                    );
                  })}
                </tbody>
              </Table>
            </TableWrapper>
          </>
        )}
      </Card>
    </Section>
  );
}

export default GameSessions;
