import { useEffect, useRef } from 'react';
import styled from 'styled-components';

import { Button } from './AdminPage.styles';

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

const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 20px;
`;

const Canvas = styled.canvas`
  display: block;
  width: 100%;
  height: auto;
  background: white;
  border-radius: 8px;
`;

const COLORS = {
  control: '#4472C4',
  aiMediated: '#E89B50',
  higher: '#27866b',
  unchanged: '#737986',
  lower: '#c45a54',
  text: '#172033',
  secondary: '#64748b',
  grid: '#e2e8f0',
  axis: '#94a3b8',
};

function initializeCanvas(canvas, width, height) {
  if (!canvas) return null;

  const context = canvas.getContext('2d');

  if (!context) return null;

  const scale = 2;

  canvas.width = width * scale;
  canvas.height = height * scale;

  context.scale(scale, scale);

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);

  return context;
}

function drawText(
  context,
  text,
  x,
  y,
  { size = 18, color = COLORS.text, align = 'center', bold = false } = {}
) {
  context.fillStyle = color;
  context.textAlign = align;
  context.font = `${bold ? 'bold ' : ''}${size}px Arial`;

  context.fillText(text, x, y);
}

function drawLegend(context, items, width, y) {
  context.font = '18px Arial';

  const gap = 32;

  const itemWidths = items.map((item) => 32 + context.measureText(item.label).width);

  const totalWidth = itemWidths.reduce((sum, value) => sum + value, 0) + gap * (items.length - 1);

  let x = (width - totalWidth) / 2;

  items.forEach((item, index) => {
    context.fillStyle = item.color;

    context.fillRect(x, y, 20, 20);

    drawText(context, item.label, x + 30, y + 16, { align: 'left' });

    x += itemWidths[index] + gap;
  });
}

function drawEmptyState(context, width, height) {
  drawText(context, 'Waiting for completed paired surveys.', width / 2, height / 2, {
    color: COLORS.secondary,
    size: 22,
  });
}

function drawMeanRatingsChart(canvas, analytics) {
  const width = 1200;
  const height = 760;

  const context = initializeCanvas(canvas, width, height);

  if (!context) return;

  drawText(context, 'Mean Post-Game Ratings by Condition', width / 2, 48, {
    size: 30,
    bold: true,
  });

  drawText(context, `Paired participants: n = ${analytics.pairedCount}`, width / 2, 80, {
    color: COLORS.secondary,
  });

  drawLegend(
    context,
    [
      {
        label: 'Control',
        color: COLORS.control,
      },
      {
        label: 'AI-mediated',
        color: COLORS.aiMediated,
      },
    ],
    width,
    110
  );

  if (analytics.pairedCount === 0) {
    drawEmptyState(context, width, height);
    return;
  }

  const left = 100;
  const right = 45;
  const top = 175;
  const bottom = 605;

  const plotWidth = width - left - right;
  const plotHeight = bottom - top;

  // Horizontal grid lines and Y-axis labels.
  for (let value = 0; value <= 7; value += 1) {
    const y = bottom - (value / 7) * plotHeight;

    context.strokeStyle = COLORS.grid;
    context.lineWidth = 1;

    context.beginPath();
    context.moveTo(left, y);
    context.lineTo(width - right, y);
    context.stroke();

    drawText(context, String(value), left - 15, y + 6, {
      align: 'right',
      color: COLORS.secondary,
      size: 17,
    });
  }

  // Y-axis title.
  context.save();

  context.translate(30, top + plotHeight / 2);

  context.rotate(-Math.PI / 2);

  drawText(context, 'Mean rating (1–7)', 0, 0, {
    bold: true,
  });

  context.restore();

  const groupWidth = plotWidth / analytics.results.length;

  const barWidth = 58;
  const barGap = 10;

  analytics.results.forEach((result, index) => {
    const centerX = left + groupWidth * (index + 0.5);

    const bars = [
      {
        value: result.control,
        color: COLORS.control,
        x: centerX - barWidth - barGap / 2,
      },
      {
        value: result.aiMediated,
        color: COLORS.aiMediated,
        x: centerX + barGap / 2,
      },
    ];

    bars.forEach((bar) => {
      if (bar.value === null) return;

      const barHeight = (bar.value / 7) * plotHeight;

      const y = bottom - barHeight;

      context.fillStyle = bar.color;

      context.fillRect(bar.x, y, barWidth, barHeight);

      drawText(context, bar.value.toFixed(2), bar.x + barWidth / 2, y - 10, {
        size: 17,
        bold: true,
      });
    });

    result.chartLabel.forEach((line, lineIndex) => {
      drawText(context, line, centerX, bottom + 32 + lineIndex * 23, {
        size: 17,
      });
    });
  });

  // Draw the X and Y axes.
  context.strokeStyle = COLORS.axis;
  context.lineWidth = 2;

  context.beginPath();
  context.moveTo(left, top);
  context.lineTo(left, bottom);
  context.lineTo(width - right, bottom);
  context.stroke();

  drawText(
    context,
    'Only participants who completed both conditions are included.',
    width / 2,
    720,
    {
      color: COLORS.secondary,
      size: 16,
    }
  );
}

function drawIndividualChangesChart(canvas, analytics) {
  const width = 1200;
  const height = 740;

  const context = initializeCanvas(canvas, width, height);

  if (!context) return;

  drawText(context, 'Individual Changes by Outcome', width / 2, 48, {
    size: 30,
    bold: true,
  });

  drawText(context, `Paired participants: n = ${analytics.pairedCount}`, width / 2, 80, {
    color: COLORS.secondary,
  });

  drawLegend(
    context,
    [
      {
        label: 'Higher',
        color: COLORS.higher,
      },
      {
        label: 'Unchanged',
        color: COLORS.unchanged,
      },
      {
        label: 'Lower',
        color: COLORS.lower,
      },
    ],
    width,
    110
  );

  if (analytics.pairedCount === 0) {
    drawEmptyState(context, width, height);
    return;
  }

  const left = 330;
  const right = 60;
  const top = 175;
  const rowHeight = 78;
  const barHeight = 44;

  const plotWidth = width - left - right;

  const bottom = top + (analytics.results.length - 1) * rowHeight + barHeight + 20;

  const maxCount = analytics.pairedCount;

  const tickStep = Math.max(1, Math.ceil(maxCount / 10));

  const ticks = [];

  for (let value = 0; value <= maxCount; value += tickStep) {
    ticks.push(value);
  }

  if (ticks[ticks.length - 1] !== maxCount) {
    ticks.push(maxCount);
  }

  // Vertical grid lines.
  ticks.forEach((value) => {
    const x = left + (value / maxCount) * plotWidth;

    context.strokeStyle = COLORS.grid;
    context.lineWidth = 1;

    context.beginPath();
    context.moveTo(x, top - 15);
    context.lineTo(x, bottom);
    context.stroke();

    drawText(context, String(value), x, bottom + 28, {
      size: 17,
      color: COLORS.secondary,
    });
  });

  analytics.results.forEach((result, index) => {
    const y = top + index * rowHeight;

    drawText(context, result.label, left - 20, y + barHeight / 2 + 6, {
      align: 'right',
      size: 18,
    });

    const segments = [
      {
        count: result.improved,
        color: COLORS.higher,
      },
      {
        count: result.unchanged,
        color: COLORS.unchanged,
      },
      {
        count: result.declined,
        color: COLORS.lower,
      },
    ];

    let x = left;

    segments.forEach((segment) => {
      if (segment.count === 0) return;

      const segmentWidth = (segment.count / maxCount) * plotWidth;

      context.fillStyle = segment.color;

      context.fillRect(x, y, segmentWidth, barHeight);

      if (segmentWidth >= 24) {
        drawText(context, String(segment.count), x + segmentWidth / 2, y + barHeight / 2 + 7, {
          color: '#ffffff',
          bold: true,
          size: 20,
        });
      }

      x += segmentWidth;
    });
  });

  // X-axis.
  context.strokeStyle = COLORS.axis;
  context.lineWidth = 2;

  context.beginPath();
  context.moveTo(left, bottom);
  context.lineTo(width - right, bottom);
  context.stroke();

  drawText(context, 'Number of participants', left + plotWidth / 2, bottom + 65, {
    bold: true,
  });

  drawText(context, 'Change = AI-mediated rating minus control rating.', width / 2, 675, {
    color: COLORS.secondary,
    size: 16,
  });

  drawText(
    context,
    'Only participants who completed both conditions are included.',
    width / 2,
    705,
    {
      color: COLORS.secondary,
      size: 16,
    }
  );
}

function downloadChart(canvas, filename) {
  if (!canvas) return;

  const link = document.createElement('a');

  link.href = canvas.toDataURL('image/png');
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();
}

function ResearchCharts({ analytics }) {
  const meanRatingsCanvasRef = useRef(null);
  const individualChangesCanvasRef = useRef(null);

  useEffect(() => {
    drawMeanRatingsChart(meanRatingsCanvasRef.current, analytics);

    drawIndividualChangesChart(individualChangesCanvasRef.current, analytics);
  }, [analytics]);

  const hasPairedData = analytics.pairedCount > 0;

  return (
    <>
      <Panel>
        <Header>
          <div>
            <h2>Mean Post-Game Ratings by Condition</h2>

            <p>
              Average ratings for each outcome among participants who completed both experimental
              conditions.
            </p>
          </div>

          <Button
            type="button"
            disabled={!hasPairedData}
            onClick={() =>
              downloadChart(meanRatingsCanvasRef.current, 'mean-post-game-ratings.png')
            }
          >
            Download PNG
          </Button>
        </Header>

        <Canvas
          ref={meanRatingsCanvasRef}
          role="img"
          aria-label="Grouped bar chart comparing mean post-game ratings between control and AI-mediated conditions"
        />
      </Panel>

      <Panel>
        <Header>
          <div>
            <h2>Individual Changes by Outcome</h2>

            <p>
              Number of paired participants who rated the AI-mediated condition higher, lower, or
              the same as the control condition.
            </p>
          </div>

          <Button
            type="button"
            disabled={!hasPairedData}
            onClick={() =>
              downloadChart(individualChangesCanvasRef.current, 'individual-changes-by-outcome.png')
            }
          >
            Download PNG
          </Button>
        </Header>

        <Canvas
          ref={individualChangesCanvasRef}
          role="img"
          aria-label="Stacked bar chart showing the number of participants with higher, unchanged, and lower ratings for each outcome"
        />
      </Panel>
    </>
  );
}

export default ResearchCharts;
