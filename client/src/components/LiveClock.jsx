import { useEffect, useState } from 'react';
import { TZ, TZ_SHORT } from '../lib.js';

export default function LiveClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const dateText = now.toLocaleDateString('en-IN', {
    timeZone: TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return (
    <div className="clock" aria-label="Current date and time" title={TZ}>
      <div className="clock-time">{now.toLocaleTimeString('en-IN', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })}</div>
      <div className="clock-date">{TZ_SHORT ? `${dateText} · ${TZ_SHORT}` : dateText}</div>
    </div>
  );
}
