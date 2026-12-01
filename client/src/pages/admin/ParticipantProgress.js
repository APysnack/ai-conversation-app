import { useMemo } from 'react';

import {
  Section,
  SectionHeader,
  Card,
  TableWrapper,
  ProgressTable,
  Status,
  Message,
} from './AdminPage.styles';

import { getParticipantProgress } from './AdminPage.utils';

function ProgressCell({ complete, unavailable = false }) {
  if (unavailable) {
    return <Status $state="neutral">Not assigned</Status>;
  }

  return (
    <Status $state={complete ? 'complete' : 'waiting'}>
      {complete ? '✓ Complete' : 'Pending'}
    </Status>
  );
}

function ParticipantProgress({ participants, sessions, loading, error }) {
  const participantProgress = useMemo(
    () =>
      participants.map((participant) => ({
        participant,
        progress: getParticipantProgress(participant, sessions),
      })),
    [participants, sessions]
  );

  return (
    <Section>
      <SectionHeader>
        <h2>Participant Progress</h2>

        <p>
          Track each participant's progress through preparation, conversations, and post-game
          surveys.
        </p>
      </SectionHeader>

      <Card>
        {error ? (
          <Message $color="#fca5a5">Unable to load participant progress.</Message>
        ) : loading ? (
          <Message>Loading participant progress...</Message>
        ) : participants.length === 0 ? (
          <Message>No participants have registered yet.</Message>
        ) : (
          <TableWrapper>
            <ProgressTable>
              <thead>
                <tr>
                  <th>Participant</th>
                  <th>Pre-game Survey</th>
                  <th>AI Preparation</th>
                  <th>Control Conversation</th>
                  <th>Control Post-survey</th>
                  <th>AI Conversation</th>
                  <th>AI Post-survey</th>
                </tr>
              </thead>

              <tbody>
                {participantProgress.map(({ participant, progress }) => (
                  <tr key={participant.id}>
                    <td>
                      <strong>{participant.email}</strong>

                      {progress.experimentComplete && (
                        <div
                          style={{
                            color: '#86efac',
                            fontSize: '12px',
                            marginTop: '6px',
                          }}
                        >
                          ✓ Experiment complete
                        </div>
                      )}
                    </td>

                    <td>
                      <ProgressCell complete={progress.preSurveyComplete} />
                    </td>

                    <td>
                      <ProgressCell
                        complete={progress.aiPreparationComplete}
                        unavailable={!progress.hasAiSession}
                      />
                    </td>

                    <td>
                      <ProgressCell
                        complete={progress.controlConversationComplete}
                        unavailable={!progress.hasControlSession}
                      />
                    </td>

                    <td>
                      <ProgressCell
                        complete={progress.controlPostSurveyComplete}
                        unavailable={!progress.hasControlSession}
                      />
                    </td>

                    <td>
                      <ProgressCell
                        complete={progress.aiConversationComplete}
                        unavailable={!progress.hasAiSession}
                      />
                    </td>

                    <td>
                      <ProgressCell
                        complete={progress.aiPostSurveyComplete}
                        unavailable={!progress.hasAiSession}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </ProgressTable>
          </TableWrapper>
        )}
      </Card>
    </Section>
  );
}

export default ParticipantProgress;
