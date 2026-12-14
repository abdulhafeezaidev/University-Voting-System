import { useEffect, useState } from "react";
import api from "../services/api";

export interface LiveCountData {
  electionId: string;
  electionTitle: string;
  status: string;
  resultsPublished: boolean;
  totalParticipants: number;
  eligibleVoters: number;
  turnoutPercentage: number;
  cached: boolean;
  cacheMode: "redis" | "fallback-memory";
  ttlSeconds: number;
  asOf: string;
}

const POLL_INTERVAL_MS = 10_000;

/**
 * Visibility-aware 10-second live turnout poller backed by Redis Cache-Aside.
 * Pauses automatically when the tab is hidden to avoid wasted requests.
 */
export function useLiveCount(electionId: string | undefined, enabled = true) {
  const [data, setData] = useState<LiveCountData | null>(null);

  useEffect(() => {
    if (!electionId || !enabled) return;

    let cancelled = false;
    let timer: number | undefined;

    const fetchCount = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await api.get<{ data: LiveCountData }>(
          `/results/${electionId}/live-count`
        );
        if (!cancelled && res.data?.data) {
          setData(res.data.data);
        }
      } catch {
        // Keep last known count cleanly without interrupting the voter
      }
    };

    const schedule = () => {
      window.clearInterval(timer);
      timer = window.setInterval(() => {
        void fetchCount();
      }, POLL_INTERVAL_MS);
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void fetchCount();
      }
    };

    void fetchCount();
    schedule();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [electionId, enabled]);

  return data;
}
