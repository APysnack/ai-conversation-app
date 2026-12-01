import { useState } from 'react';
import { useDispatch } from 'react-redux';

import { createGameSession } from '../../store/thunks';

import {
  Section,
  SectionHeader,
  Card,
  CardHeading,
  ParticipantList,
  ParticipantRow,
  ParticipantTop,
  ParticipantInfo,
  SessionHistory,
  ConditionBadge,
  Status,
  Button,
  TextButton,
  AssignmentPanel,
  FormGrid,
  Field,
  Select,
  SettingsSection,
  FormActions,
  Feedback,
  Message,
  ToggleContainer,
} from './AdminPage.styles';

import {
  DEFAULT_SYSTEM_SETTINGS,
  hasSubmittedPreGameSurvey,
  formatCondition,
  getAssignmentInfo,
  getAvailablePartners,
} from './AdminPage.utils';

const SETTING_FIELDS = [
  {
    key: 'humor',
    label: 'Humor',
    options: [
      ['low', 'Low'],
      ['medium', 'Medium'],
      ['high', 'High'],
    ],
  },
  {
    key: 'ambiguity',
    label: 'Ambiguity',
    options: [
      ['low', 'Low'],
      ['medium', 'Medium'],
      ['high', 'High'],
    ],
  },
  {
    key: 'personalness',
    label: 'Personalness',
    options: [
      ['low', 'Low'],
      ['medium', 'Medium'],
      ['high', 'High'],
    ],
  },
  {
    key: 'visualStyle',
    label: 'Visual style',
    options: [
      ['cartoon', 'Cartoon'],
      ['realistic', 'Realistic'],
    ],
  },
];

function ParticipantAssignments({ participants, sessions, loading, error, onSessionCreated }) {
  const dispatch = useDispatch();

  const [expandedParticipantId, setExpandedParticipantId] = useState(null);

  const [selectedPartnerId, setSelectedPartnerId] = useState('');

  const [firstSessionCondition, setFirstSessionCondition] = useState('control');

  const [creatingSession, setCreatingSession] = useState(false);

  const [assignmentFeedback, setAssignmentFeedback] = useState(null);

  const [showFullyAssigned, setShowFullyAssigned] = useState(false);

  const [systemSettings, setSystemSettings] = useState({
    ...DEFAULT_SYSTEM_SETTINGS,
  });

  const participantsNeedingAssignment = participants.filter(
    (participant) => !getAssignmentInfo(sessions, participant.id).complete
  );

  const fullyAssignedParticipants = participants.filter(
    (participant) => getAssignmentInfo(sessions, participant.id).complete
  );

  function openAssignment(participant) {
    const info = getAssignmentInfo(sessions, participant.id);

    setExpandedParticipantId(String(participant.id));

    setSelectedPartnerId('');

    setFirstSessionCondition(info.missingCondition || 'control');

    setSystemSettings({
      ...DEFAULT_SYSTEM_SETTINGS,
    });

    setAssignmentFeedback(null);
  }

  function closeAssignment() {
    setExpandedParticipantId(null);
    setSelectedPartnerId('');
    setAssignmentFeedback(null);
  }

  async function handleCreateSession(event, participant) {
    event.preventDefault();
    setAssignmentFeedback(null);

    const info = getAssignmentInfo(sessions, participant.id);

    const condition = info.sessionCount === 0 ? firstSessionCondition : info.missingCondition;

    if (!selectedPartnerId) {
      setAssignmentFeedback({
        success: false,
        message: 'Please select a partner.',
      });

      return;
    }

    const availablePartners = getAvailablePartners(
      participants,
      sessions,
      participant.id,
      condition
    );

    const partnerIsAvailable = availablePartners.some(
      (candidate) => String(candidate.id) === selectedPartnerId
    );

    if (!partnerIsAvailable) {
      setAssignmentFeedback({
        success: false,
        message: 'That participant is no longer eligible. Please refresh.',
      });

      return;
    }

    setCreatingSession(true);

    try {
      await dispatch(
        createGameSession({
          userOneId: String(participant.id),
          userTwoId: selectedPartnerId,
          condition,
          systemSettings: condition === 'ai_mediated' ? systemSettings : undefined,
        })
      ).unwrap();

      closeAssignment();

      await onSessionCreated();
    } catch (error) {
      setAssignmentFeedback({
        success: false,
        message: typeof error === 'string' ? error : error?.message || 'Unable to create session.',
      });
    } finally {
      setCreatingSession(false);
    }
  }

  function renderSessionHistory(info) {
    return (
      <SessionHistory>
        {info.hasControl ? (
          <ConditionBadge $ai={false}>Control assigned</ConditionBadge>
        ) : (
          <Status $state="waiting">Control needed</Status>
        )}

        {info.hasAiMediated ? (
          <ConditionBadge $ai>AI-mediated assigned</ConditionBadge>
        ) : (
          <Status $state="waiting">AI-mediated needed</Status>
        )}
      </SessionHistory>
    );
  }

  function renderAssignmentForm(participant, info, nextCondition, availablePartners) {
    return (
      <AssignmentPanel>
        <h3>Assign {formatCondition(nextCondition)} session</h3>

        <p>
          Select a partner who has not already participated in this condition or been paired with
          this participant.
        </p>

        <form onSubmit={(event) => handleCreateSession(event, participant)}>
          <FormGrid>
            <Field>
              Interaction condition
              <Select
                value={nextCondition}
                disabled={creatingSession || info.sessionCount > 0}
                onChange={(event) => {
                  setFirstSessionCondition(event.target.value);

                  setSelectedPartnerId('');
                }}
              >
                <option value="control">Control</option>

                <option value="ai_mediated">AI-mediated</option>
              </Select>
            </Field>

            <Field>
              Select partner
              <Select
                value={selectedPartnerId}
                disabled={creatingSession}
                onChange={(event) => setSelectedPartnerId(event.target.value)}
              >
                <option value="">Choose a participant</option>

                {availablePartners.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.email}
                  </option>
                ))}
              </Select>
            </Field>
          </FormGrid>

          {nextCondition === 'ai_mediated' && (
            <SettingsSection>
              <h4>AI Generation Settings</h4>

              <p>Both participants will use the same configuration for this session.</p>

              <FormGrid>
                {SETTING_FIELDS.map((setting) => (
                  <Field key={setting.key}>
                    {setting.label}

                    <Select
                      value={systemSettings[setting.key]}
                      disabled={creatingSession}
                      onChange={(event) =>
                        setSystemSettings((current) => ({
                          ...current,
                          [setting.key]: event.target.value,
                        }))
                      }
                    >
                      {setting.options.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                ))}
              </FormGrid>
            </SettingsSection>
          )}

          {availablePartners.length === 0 && (
            <p>No eligible partners are currently available for this condition.</p>
          )}

          <FormActions>
            <Button
              type="submit"
              disabled={creatingSession || !selectedPartnerId || availablePartners.length === 0}
            >
              {creatingSession
                ? 'Creating session...'
                : `Create ${formatCondition(nextCondition)} session`}
            </Button>

            <TextButton type="button" disabled={creatingSession} onClick={closeAssignment}>
              Cancel
            </TextButton>
          </FormActions>

          {assignmentFeedback && (
            <Feedback $success={assignmentFeedback.success} role="alert">
              {assignmentFeedback.message}
            </Feedback>
          )}
        </form>
      </AssignmentPanel>
    );
  }

  return (
    <Section>
      <SectionHeader>
        <h2>Participant Assignments</h2>

        <p>
          Assign each participant one control interaction and one AI-mediated interaction with
          different partners.
        </p>
      </SectionHeader>

      <Card>
        <CardHeading>
          <h3>
            {participantsNeedingAssignment.length}
            {' participants need assignments'}
          </h3>

          <p>Use manual assignments when additional participants need to be paired.</p>
        </CardHeading>

        {error ? (
          <Message $color="#fca5a5">Unable to load participant assignments.</Message>
        ) : loading ? (
          <Message>Loading participant assignments...</Message>
        ) : participants.length === 0 ? (
          <Message>No participants have registered yet.</Message>
        ) : participantsNeedingAssignment.length === 0 ? (
          <Message $color="#86efac">✓ Everyone has been assigned both sessions.</Message>
        ) : (
          <ParticipantList>
            {participantsNeedingAssignment.map((participant) => {
              const submitted = hasSubmittedPreGameSurvey(participant);

              const info = getAssignmentInfo(sessions, participant.id);

              const isExpanded = expandedParticipantId === String(participant.id);

              const nextCondition =
                info.sessionCount === 0 ? firstSessionCondition : info.missingCondition;

              const availablePartners = info.canAssign
                ? getAvailablePartners(participants, sessions, participant.id, nextCondition)
                : [];

              return (
                <ParticipantRow key={participant.id}>
                  <ParticipantTop>
                    <ParticipantInfo>
                      <strong>{participant.email}</strong>

                      <span>
                        Participant #{participant.id}
                        {' · '}
                        {info.sessionCount} of 2 sessions assigned
                      </span>
                    </ParticipantInfo>

                    {!submitted ? (
                      <Status $state="waiting">Pre-game survey needed</Status>
                    ) : info.needsReview ? (
                      <Status $state="waiting">Needs review</Status>
                    ) : (
                      <Button
                        type="button"
                        disabled={creatingSession}
                        onClick={() =>
                          isExpanded ? closeAssignment() : openAssignment(participant)
                        }
                      >
                        {isExpanded ? 'Close' : 'Assign next session'}
                      </Button>
                    )}
                  </ParticipantTop>

                  {renderSessionHistory(info)}

                  {info.needsReview && (
                    <Message $color="#fca5a5">
                      This participant has multiple sessions but is missing a required condition.
                    </Message>
                  )}

                  {isExpanded &&
                    info.canAssign &&
                    submitted &&
                    renderAssignmentForm(participant, info, nextCondition, availablePartners)}
                </ParticipantRow>
              );
            })}
          </ParticipantList>
        )}

        {!loading && !error && fullyAssignedParticipants.length > 0 && (
          <>
            <ToggleContainer>
              <TextButton type="button" onClick={() => setShowFullyAssigned((current) => !current)}>
                {showFullyAssigned ? 'Hide' : 'Show'}
                {' fully assigned participants ('}
                {fullyAssignedParticipants.length})
              </TextButton>
            </ToggleContainer>

            {showFullyAssigned && (
              <ParticipantList>
                {fullyAssignedParticipants.map((participant) => (
                  <ParticipantRow key={participant.id}>
                    <ParticipantTop>
                      <ParticipantInfo>
                        <strong>{participant.email}</strong>

                        <span>Participant #{participant.id}</span>
                      </ParticipantInfo>

                      <Status $state="complete">✓ All sessions assigned</Status>
                    </ParticipantTop>

                    {renderSessionHistory(getAssignmentInfo(sessions, participant.id))}
                  </ParticipantRow>
                ))}
              </ParticipantList>
            )}
          </>
        )}
      </Card>
    </Section>
  );
}

export default ParticipantAssignments;
