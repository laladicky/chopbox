import { useCallback, useEffect, useRef, useState } from "react";

const REFRESH_MS = 30000;

// Loads once, then again every 30 seconds while the tab is visible.
// On failure the last good data stays on screen alongside the error.
export default function useLiveQuery(load) {
  const [state, setState] = useState({ data: null, error: "", isLoading: true, updatedAt: null });
  const requestRef = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++requestRef.current;
    setState((current) => ({ ...current, isLoading: true }));

    try {
      const data = await load();
      if (request !== requestRef.current) return;
      setState({ data, error: "", isLoading: false, updatedAt: new Date() });
    } catch (error) {
      if (request !== requestRef.current) return;
      setState((current) => ({
        ...current,
        error: error.message || "Unable to load the latest data.",
        isLoading: false,
      }));
    }
  }, [load]);

  useEffect(() => {
    function refreshIfVisible() {
      if (!document.hidden) refresh();
    }

    refresh();
    const timer = window.setInterval(refreshIfVisible, REFRESH_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);

    return () => {
      requestRef.current += 1;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [refresh]);

  return { ...state, refresh };
}
