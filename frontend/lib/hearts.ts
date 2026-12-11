import { useEffect, useState } from "react";
export function useHearts(count = 5, next?: number | null) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    if (!next) return;
    const tick = () => setNow(Math.floor(Date.now() / 1000));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [next]);
  const earned = next && now >= next ? 1 + Math.floor((now - next) / 300) : 0;
  const hearts = Math.min(5, count + earned),
    seconds =
      next && hearts < 5
        ? Math.min(300, Math.max(0, next + earned * 300 - now))
        : 0;
  return {
    hearts,
    timer: seconds
      ? Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0")
      : "",
  };
}
