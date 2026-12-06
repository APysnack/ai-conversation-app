import { useEffect, useState } from 'react';

export function useSharedRoundTimer(conversation) {
  const [clockOffset, setClockOffset] = useState(0);
  const [now, setNow] = useState(Date.now());

  const serverTime = conversation?.serverTime;

  const active = conversation?.status === 'in_progress';

  const paused = conversation?.paused === true;

  useEffect(() => {
    if (!serverTime) return;

    const serverTimestamp = new Date(serverTime).getTime();

    if (Number.isFinite(serverTimestamp)) {
      const currentTime = Date.now();

      setClockOffset(serverTimestamp - currentTime);

      setNow(currentTime);
    }
  }, [serverTime]);

  useEffect(() => {
    if (!active || paused) return;

    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 200);

    return () => {
      window.clearInterval(interval);
    };
  }, [active, paused]);

  let remainingMs = 0;

  if (paused) {
    remainingMs = conversation?.pausedRemainingMs ?? 0;
  } else if (conversation?.roundEndsAt) {
    const deadline = new Date(conversation.roundEndsAt).getTime();

    remainingMs = Math.max(0, deadline - (now + clockOffset));
  }

  const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000));

  const minutes = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');

  const seconds = String(remainingSeconds % 60).padStart(2, '0');

  return {
    remainingSeconds,
    formattedTime: `${minutes}:${seconds}`,
    timerFinished: active && remainingSeconds === 0,
    paused,
  };
}

function SharedRoundTimer({ timer, colors, compact = false }) {
  const { formattedTime, timerFinished, paused } = timer;

  const timerColor = paused ? '#f6ca86' : timerFinished ? '#57d98c' : colors.text;

  return (
    <div
      style={{
        textAlign: 'center',
        marginTop: compact ? '8px' : '20px',
        marginBottom: compact ? '8px' : '16px',
      }}
    >
      <div
        style={{
          fontSize: compact ? '28px' : '42px',
          fontWeight: 700,
          fontVariantNumeric: 'tabular-nums',
          color: timerColor,
        }}
      >
        {formattedTime}
      </div>

      <div
        style={{
          marginTop: '6px',
          fontSize: '13px',
          color: timerColor,
        }}
      >
        {paused ? 'Timer paused' : timerFinished ? 'Timer complete' : 'Time remaining'}
      </div>
    </div>
  );
}

export default SharedRoundTimer;
