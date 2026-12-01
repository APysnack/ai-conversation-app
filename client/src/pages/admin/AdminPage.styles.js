import styled from 'styled-components';

export const Page = styled.main`
  width: 100%;
  min-height: calc(100vh - 64px);
  box-sizing: border-box;
  padding: 32px 24px;
  background: #36393f;
  color: #ffffff;

  & > * {
    max-width: 1200px;
    margin-left: auto;
    margin-right: auto;
  }

  @media (max-width: 600px) {
    padding: 20px 12px;
  }
`;

export const PageHeader = styled.header`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 28px;

  h1 {
    margin: 0 0 8px;
    font-size: 26px;
  }

  p {
    margin: 0;
    color: #b9bbbe;
    font-size: 14px;
  }

  @media (max-width: 600px) {
    align-items: flex-start;
    flex-direction: column;
  }
`;

export const StatsGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 32px;

  @media (max-width: 850px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

export const StatCard = styled.div`
  padding: 20px;
  border-radius: 12px;
  background: #2f3136;
  border: 1px solid ${(p) => (p.$highlight ? '#398557' : '#202225')};
`;

export const StatLabel = styled.div`
  color: #b9bbbe;
  font-size: 13px;
  margin-bottom: 10px;
`;

export const StatValue = styled.div`
  color: ${(p) => (p.$highlight ? '#86efac' : '#ffffff')};
  font-size: 28px;
  font-weight: 700;
`;

export const Section = styled.section`
  margin-bottom: 32px;
`;

export const SectionHeader = styled.div`
  margin-bottom: 16px;

  h2 {
    margin: 0 0 5px;
    font-size: 18px;
  }

  p {
    margin: 0;
    color: #b9bbbe;
    font-size: 13px;
    line-height: 1.5;
  }
`;

export const Card = styled.div`
  background: #2f3136;
  border: 1px solid #202225;
  border-radius: 12px;
  overflow: hidden;
`;

export const CardHeading = styled.div`
  padding: 18px 20px;
  border-bottom: 1px solid #4f545c;

  h3 {
    margin: 0 0 5px;
    font-size: 15px;
  }

  p {
    margin: 0;
    color: #b9bbbe;
    font-size: 13px;
    line-height: 1.5;
  }
`;

export const Button = styled.button`
  border: none;
  border-radius: 8px;
  padding: 10px 16px;
  background: ${(p) => (p.$secondary ? '#40444b' : '#5865f2')};
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;

  &:hover:not(:disabled) {
    filter: brightness(1.12);
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

export const TextButton = styled.button`
  padding: 8px 12px;
  border: 1px solid #4f545c;
  border-radius: 8px;
  background: transparent;
  color: #b9bbbe;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background: #36393f;
  }
`;

export const ParticipantList = styled.div`
  display: flex;
  flex-direction: column;
`;

export const ParticipantRow = styled.div`
  padding: 18px 20px;
  border-top: 1px solid #4f545c;

  &:first-child {
    border-top: none;
  }
`;

export const ParticipantTop = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;

  @media (max-width: 650px) {
    align-items: flex-start;
    flex-direction: column;
  }
`;

export const ParticipantInfo = styled.div`
  min-width: 0;

  strong {
    display: block;
    font-size: 14px;
    overflow-wrap: anywhere;
  }

  span {
    display: block;
    margin-top: 5px;
    color: #b9bbbe;
    font-size: 12px;
  }
`;

export const SessionHistory = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 12px;
`;

export const ConditionBadge = styled.span`
  display: inline-block;
  padding: 5px 10px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  background: ${(p) => (p.$ai ? '#e0e7ff' : '#dbeafe')};
  color: ${(p) => (p.$ai ? '#3730a3' : '#1e40af')};
`;

export const Status = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;

  background: ${(p) => {
    switch (p.$state) {
      case 'ready':
        return 'rgba(46, 160, 67, 0.20)';
      case 'complete':
        return 'rgba(46, 160, 67, 0.12)';
      case 'in_progress':
        return '#dbeafe';
      case 'waiting':
        return 'rgba(245, 158, 11, 0.12)';
      default:
        return '#40444b';
    }
  }};

  color: ${(p) => {
    switch (p.$state) {
      case 'ready':
      case 'complete':
        return '#86efac';
      case 'in_progress':
        return '#1e40af';
      case 'waiting':
        return '#fcd34d';
      default:
        return '#b9bbbe';
    }
  }};
`;

export const AssignmentPanel = styled.div`
  margin-top: 16px;
  padding: 18px;
  border-radius: 8px;
  background: #202225;
  border: 1px solid #4f545c;

  h3 {
    margin: 0 0 8px;
    font-size: 15px;
  }

  p {
    color: #b9bbbe;
    font-size: 13px;
    line-height: 1.5;
  }
`;

export const FormGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;

  @media (max-width: 650px) {
    grid-template-columns: 1fr;
  }
`;

export const Field = styled.label`
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
`;

export const Select = styled.select`
  width: 100%;
  box-sizing: border-box;
  padding: 11px 12px;
  border: 1px solid #4f545c;
  border-radius: 8px;
  background: #2f3136;
  color: #ffffff;
  font-size: 14px;

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

export const SettingsSection = styled.div`
  margin-bottom: 18px;
  padding: 16px;
  border: 1px solid #4f545c;
  border-radius: 8px;
  background: #2f3136;

  h4 {
    margin: 0 0 8px;
    font-size: 14px;
  }
`;

export const FormActions = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
`;

export const Feedback = styled.div`
  margin-top: 14px;
  color: ${(p) => (p.$success ? '#86efac' : '#fca5a5')};
  font-size: 13px;
`;

export const TableWrapper = styled.div`
  overflow-x: auto;
`;

export const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  text-align: left;

  th {
    padding: 13px 20px;
    font-size: 12px;
    font-weight: 600;
    color: #b9bbbe;
    background: #202225;
    white-space: nowrap;
  }

  td {
    padding: 15px 20px;
    font-size: 13px;
    color: #ffffff;
    border-top: 1px solid #4f545c;
  }
`;

export const SessionRow = styled.tr`
  cursor: pointer;
  transition: background 0.15s ease;

  background: ${(p) => (p.$ready ? 'rgba(46, 160, 67, 0.12)' : 'transparent')};

  box-shadow: ${(p) => (p.$ready ? 'inset 4px 0 0 #57d98c' : 'none')};

  &:hover {
    background: ${(p) => (p.$ready ? 'rgba(46, 160, 67, 0.20)' : 'rgba(255, 255, 255, 0.07)')};
  }

  &:focus-visible {
    outline: 2px solid #b9bbbe;
    outline-offset: -2px;
  }
`;

export const ReadinessDetails = styled.div`
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 9px;
  font-size: 12px;
  color: #b9bbbe;
`;

export const Requirement = styled.span`
  color: ${(p) => (p.$complete ? '#86efac' : '#b9bbbe')};
  white-space: nowrap;
`;

export const ReadinessSummary = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  padding: 16px 20px;
  border-bottom: 1px solid #4f545c;
  font-size: 13px;
  color: #b9bbbe;

  strong {
    margin-right: 5px;
    font-size: 16px;
  }
`;

export const ProgressTable = styled(Table)`
  min-width: 900px;

  td,
  th {
    padding: 14px;
    white-space: nowrap;
  }

  td:first-child {
    min-width: 190px;
    white-space: normal;
    overflow-wrap: anywhere;
  }
`;

export const Message = styled.div`
  padding: 22px 20px;
  color: ${(p) => p.$color || '#b9bbbe'};
  font-size: 14px;
  line-height: 1.5;
`;

export const ToggleContainer = styled.div`
  padding: 14px 20px;
`;
