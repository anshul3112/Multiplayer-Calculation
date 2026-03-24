import { useEffect, useState } from "react";

export const useStopwatch = (activeKey) => {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    setElapsedMs(0);
  }, [activeKey]);

  useEffect(() => {
    const intervalId = setInterval(() => {
      setElapsedMs((prev) => prev + 100);
    }, 100);

    return () => clearInterval(intervalId);
  }, [activeKey]);

  const seconds = (elapsedMs / 1000).toFixed(1);

  return { elapsedMs, seconds };
};
