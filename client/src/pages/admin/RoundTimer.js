import { useEffect, useState } from 'react';
import styled, { keyframes } from 'styled-components';

const gentleGlow = keyframes`
  0%, 100% {
    box-shadow: 0 0 0 0 rgba(246, 202, 134, 0);
  }

  50% {
    box-shadow: 0 0 18px 4px rgba(246, 202, 134, 0.3);
  }
`;

const TimerContainer = styled.div`
  margin-top: 24px;
  padding: 18px;
  border-radius: 12px;

  background: ${({ $colors }) => $colors.background};

  border: 1px solid ${({ $expired, $colors }) => ($expired ? '#F6CA86' : $colors.cardBorder)};

  color: ${({ $colors }) => $colors.text};

  transition: border-color 200ms ease;
`;

const TimerHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
`;

const TimerLabel = styled.div`
  font-size: 13px;
  font-weight: 600;
  opacity: 0.8;
`;

const TimerValue = styled.div`
  font-size: 26px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;

  color: ${({ $expired, $colors }) => ($expired ? '#F6CA86' : $colors.text)};
`;

const ProgressTrack = styled.div`
  height: 7px;
  margin-top: 14px;
  border-radius: 999px;
  overflow: hidden;
  background: rgba(128, 128, 128, 0.2);
`;

const ProgressFill = styled.div`
  height: 100%;
  width: ${({ $percentage }) => $percentage}%;
  border-radius: 999px;

  background: ${({ $percentage }) => ($percentage <= 15 ? '#F6CA86' : '#8EDDB2')};

  transition: width 250ms linear;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const TimerButton = styled.button`
  padding: 8px 14px;
  border-radius: 8px;

  border: 1px solid ${({ $colors }) => $colors.cardBorder};
  background: ${({ $colors }) => $colors.card};
  color: ${({ $colors }) => $colors.text};

  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;

  &:hover {
    border-color: #b9a4f4;
  }

  &:focus-visible {
    outline: 2px solid #b9a4f4;
    outline-offset: 3px;
  }
`;

const ExpirationNotice = styled.div`
  margin-top: 16px;
  padding: 16px;

  border: 1px solid #f6ca86;
  border-radius: 10px;
  background: rgba(246, 202, 134, 0.08);

  animation: ${gentleGlow} 1.5s ease-in-out 2;

  strong {
    display: block;
    color: #f6ca86;
    font-size: 16px;
    margin-bottom: 6px;
  }

  p {
    margin: 0;
    font-size: 14px;
    line-height: 1.6;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`;
}

function RoundTimer({
  durationSeconds,
  theme,
  onExpire,
  isLastRound = false,
  isCompleting = false,
}) {
  const [deadline, setDeadline] = useState(() => Date.now() + durationSeconds * 1000);

  const [remainingMilliseconds, setRemainingMilliseconds] = useState(durationSeconds * 1000);

  const [isPaused, setIsPaused] = useState(false);

  const remainingSeconds = Math.ceil(remainingMilliseconds / 1000);

  const isExpired = remainingMilliseconds <= 0;

  const percentage = Math.max(
    0,
    Math.min(100, (remainingMilliseconds / (durationSeconds * 1000)) * 100)
  );

  useEffect(() => {
    if (isPaused || isExpired || isCompleting) {
      return;
    }

    const updateTimer = () => {
      setRemainingMilliseconds(Math.max(0, deadline - Date.now()));
    };

    updateTimer();

    const interval = window.setInterval(updateTimer, 200);

    return () => {
      window.clearInterval(interval);
    };
  }, [deadline, isPaused, isExpired, isCompleting]);

  useEffect(() => {
    if (isExpired) {
      onExpire?.();
    }
  }, [isExpired, onExpire]);

  const handlePause = () => {
    setRemainingMilliseconds(Math.max(0, deadline - Date.now()));

    setIsPaused(true);
  };

  const handleResume = () => {
    setDeadline(Date.now() + remainingMilliseconds);
    setIsPaused(false);
  };

  return (
    <TimerContainer $colors={theme.colors} $expired={isExpired}>
      <TimerHeader>
        <div>
          <TimerLabel>
            {isExpired ? 'Round time elapsed' : isPaused ? 'Timer paused' : 'Time remaining'}
          </TimerLabel>

          <TimerValue $colors={theme.colors} $expired={isExpired}>
            {formatTime(remainingSeconds)}
          </TimerValue>
        </div>

        {!isExpired && !isCompleting && (
          <TimerButton
            type="button"
            $colors={theme.colors}
            onClick={isPaused ? handleResume : handlePause}
          >
            {isPaused ? 'Resume' : 'Pause'}
          </TimerButton>
        )}
      </TimerHeader>

      <ProgressTrack
        role="progressbar"
        aria-label="Round time remaining"
        aria-valuemin={0}
        aria-valuemax={durationSeconds}
        aria-valuenow={remainingSeconds}
      >
        <ProgressFill $percentage={percentage} />
      </ProgressTrack>

      {isExpired && (
        <ExpirationNotice role="status">
          <strong>{isLastRound ? '✨ Time to wrap up!' : '✨ Ready for the next round!'}</strong>

          <p>
            {isLastRound
              ? 'Finish your current thought before completing the conversation.'
              : 'Finish your current thought before moving on.'}
          </p>
        </ExpirationNotice>
      )}
    </TimerContainer>
  );
}

export default RoundTimer;
