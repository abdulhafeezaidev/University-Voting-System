import { useCallback, useEffect, useState } from "react";
import api, { getErrorMessage } from "../services/api";

export interface PublicLiveElection {
  id: string;
  title: string;
  status: string;
  resultsPublished: boolean;
  targetClass: string | null;
  targetSection: string | null;
  startDate: string;
  endDate: string;
  totalParticipants: number;
  eligibleVoters: number;
  turnoutPercentage: number;
}

export interface PublicLiveSummary {
  cached: boolean;
  cacheMode: "redis" | "fallback-memory";
  ttlSeconds: number;
  asOf: string;
  totalActiveElections: number;
  totalLiveVotesCast: number;
  elections: PublicLiveElection[];
}

const POLL_INTERVAL_MS = 10_000;

/**
 * Visibility-aware 10-second poller for the public Redis-cached live turnout endpoint.
 */
export function usePublicLive(enabled = true) {
  const [data, setData] = useState<PublicLiveSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => {
    setTick((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    const load = async () => {
      try {
        const response = await api.get<{ data: PublicLiveSummary }>("/results/live/public");
        if (!cancelled && response.data?.data) {
          setData(response.data.data);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err, "Unable to load live turnout right now."));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    const poll = () => {
      if (document.visibilityState === "hidden") return;
      void load();
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void load();
      }
    };

    void load();
    const timer = window.setInterval(poll, POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, tick]);

  return { data, loading, error, reload };
}
