import { useState } from 'react';
import styled from 'styled-components';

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

  @media (max-width: 600px) {
    padding: 16px;
  }
`;

const OutcomeLabel = styled.label`
  display: block;
  color: #b5bac1;
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 8px;
`;

const OutcomeSelect = styled.select`
  display: block;
  width: 100%;
  max-width: 400px;
  padding: 12px 14px;
  margin-bottom: 24px;
  box-sizing: border-box;
  background: #1e1f22;
  color: #f2f3f5;
  border: 1px solid #41434a;
  border-radius: 8px;
  font-size: 16px;
  cursor: pointer;
`;

const SummaryGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 24px;

  @media (max-width: 480px) {
    grid-template-columns: 1fr;
  }
`;

const SummaryCard = styled.div`
  background: #1e1f22;
  border: 1px solid #41434a;
  border-radius: 10px;
  padding: 16px;
  text-align: center;
`;

const SummaryLabel = styled.div`
  color: #b5bac1;
  font-size: 14px;
  margin-bottom: 8px;
`;

const SummaryValue = styled.div`
  color: ${({ $color }) => $color || '#f2f3f5'};
  font-size: 26px;
  font-weight: 700;
`;

const SummaryPercentage = styled.div`
  color: #b5bac1;
  font-size: 14px;
  margin-top: 6px;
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
  font-weight: 600;

  color: ${({ $value }) => ($value > 0 ? '#86efac' : $value < 0 ? '#fca5a5' : '#b5bac1')};
`;

const ChartContainer = styled.div`
  background: #1e1f22;
  border: 1px solid #41434a;
  border-radius: 10px;
  padding: 20px;
  margin-top: 24px;

  h3 {
    color: #f2f3f5;
    margin-top: 0;
  }
`;

const ChartRow = styled.div`
  display: grid;
  grid-template-columns: 60px minmax(0, 1fr) 40px;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
`;

const ParticipantLabel = styled.div`
  color: #f2f3f5;
  font-size: 14px;
`;

const ChartTrack = styled.div`
  position: relative;
  height: 24px;
  background: #2b2d31;
  border-radius: 4px;
  overflow: hidden;
`;

const CenterLine = styled.div`
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 1px;
  background: #949ba4;
`;

const ChartBar = styled.div`
  position: absolute;
  top: 4px;
  bottom: 4px;

  left: ${({ $value }) => ($value >= 0 ? '50%' : `${50 - (Math.abs($value) / 6) * 50}%`)};

  width: ${({ $value }) => `${(Math.abs($value) / 6) * 50}%`};

  background: ${({ $value }) => ($value > 0 ? '#57d98c' : '#f28b82')};

  border-radius: 3px;
`;

const ZeroMarker = styled.div`
  position: absolute;
  top: 50%;
  left: 50%;
  width: 8px;
  height: 8px;
  background: #b5bac1;
  border-radius: 50%;
  transform: translate(-50%, -50%);
`;

const ChartAxis = styled.div`
  display: grid;
  grid-template-columns: 60px minmax(0, 1fr) 40px;
  gap: 12px;
  margin-top: 8px;
`;

const AxisValues = styled.div`
  display: flex;
  justify-content: space-between;
  color: #b5bac1;
  font-size: 12px;
`;

const ChartLegend = styled.div`
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 20px;
  font-size: 13px;
`;

const LegendItem = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  color: #b5bac1;
`;

const LegendColor = styled.span`
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 3px;
  background: ${({ $color }) => $color};
`;

function formatDifference(value) {
  return `${value > 0 ? '+' : ''}${value}`;
}

function formatPercentage(count, total) {
  if (total === 0) {
    return '0%';
  }

  return `${((count / total) * 100).toFixed(1)}%`;
}

function IndividualResults({ analytics }) {
  const [selectedMetric, setSelectedMetric] = useState('enjoyment');

  const metrics = analytics.results;

  const metric = metrics.find((item) => item.key === selectedMetric);

  const participants = analytics.pairedParticipants;

  const rows = participants.map((participant) => {
    const control = participant.control.survey[selectedMetric];

    const aiMediated = participant.ai_mediated.survey[selectedMetric];

    return {
      id: participant.id,
      label: participant.label,
      control,
      aiMediated,
      difference: aiMediated - control,
    };
  });

  const total = rows.length;

  const improved = rows.filter((row) => row.difference > 0).length;

  const unchanged = rows.filter((row) => row.difference === 0).length;

  const declined = rows.filter((row) => row.difference < 0).length;

  return (
    <Panel>
      <h2>Individual Participant Results</h2>

      <p>
        Compare each participant's post-game ratings between the control and AI-mediated
        conversations.
      </p>

      {total === 0 ? (
        <p>
          Individual results will appear once at least one participant has completed both
          conversations and their post-game surveys.
        </p>
      ) : (
        <>
          <OutcomeLabel htmlFor="individual-outcome">Select survey outcome</OutcomeLabel>

          <OutcomeSelect
            id="individual-outcome"
            value={selectedMetric}
            onChange={(event) => setSelectedMetric(event.target.value)}
          >
            {metrics.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}
              </option>
            ))}
          </OutcomeSelect>

          <SummaryGrid>
            <SummaryCard>
              <SummaryLabel>AI-mediated Higher</SummaryLabel>

              <SummaryValue $color="#86efac">
                {improved} of {total}
              </SummaryValue>

              <SummaryPercentage>{formatPercentage(improved, total)}</SummaryPercentage>
            </SummaryCard>

            <SummaryCard>
              <SummaryLabel>Unchanged</SummaryLabel>

              <SummaryValue>
                {unchanged} of {total}
              </SummaryValue>

              <SummaryPercentage>{formatPercentage(unchanged, total)}</SummaryPercentage>
            </SummaryCard>

            <SummaryCard>
              <SummaryLabel>Control Higher</SummaryLabel>

              <SummaryValue $color="#fca5a5">
                {declined} of {total}
              </SummaryValue>

              <SummaryPercentage>{formatPercentage(declined, total)}</SummaryPercentage>
            </SummaryCard>
          </SummaryGrid>

          <TableContainer>
            <Table>
              <thead>
                <tr>
                  <th>Participant</th>
                  <th>Control</th>
                  <th>AI-mediated</th>
                  <th>Difference</th>
                  <th>Higher Rating</th>
                </tr>
              </thead>

              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.label}</td>

                    <td>{row.control}</td>

                    <td>{row.aiMediated}</td>

                    <td>
                      <Difference $value={row.difference}>
                        {formatDifference(row.difference)}
                      </Difference>
                    </td>

                    <td>
                      <Difference $value={row.difference}>
                        {row.difference > 0
                          ? 'AI-mediated'
                          : row.difference < 0
                          ? 'Control'
                          : 'Equal'}
                      </Difference>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </TableContainer>

          <ChartContainer>
            <h3>Individual Change in {metric?.label}</h3>

            {rows.map((row) => (
              <ChartRow key={row.id}>
                <ParticipantLabel>{row.label}</ParticipantLabel>

                <ChartTrack
                  role="img"
                  aria-label={`${row.label}: rating change ${formatDifference(row.difference)}`}
                >
                  <CenterLine />

                  {row.difference === 0 ? <ZeroMarker /> : <ChartBar $value={row.difference} />}
                </ChartTrack>

                <Difference $value={row.difference}>{formatDifference(row.difference)}</Difference>
              </ChartRow>
            ))}

            <ChartAxis>
              <div />

              <AxisValues>
                {[-6, -4, -2, 0, 2, 4, 6].map((value) => (
                  <span key={value}>{formatDifference(value)}</span>
                ))}
              </AxisValues>

              <div />
            </ChartAxis>

            <ChartLegend>
              <LegendItem>
                <LegendColor $color="#f28b82" />
                Control higher
              </LegendItem>

              <LegendItem>
                <LegendColor $color="#b5bac1" />
                Unchanged
              </LegendItem>

              <LegendItem>
                <LegendColor $color="#57d98c" />
                AI-mediated higher
              </LegendItem>
            </ChartLegend>
          </ChartContainer>

          <p>
            Difference = AI-mediated rating minus control rating. Ratings range from 1 to 7, so
            individual differences can range from -6 to +6.
          </p>

          <p>
            Only participants who completed both experimental conditions and submitted both
            post-game surveys are included.
          </p>
        </>
      )}
    </Panel>
  );
}

export default IndividualResults;
