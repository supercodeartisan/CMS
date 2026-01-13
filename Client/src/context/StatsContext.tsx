import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Event, Entry, WinnerMeta } from "../global.d.ts";
import { aspireHttp } from "../api/aspireHttp";

const getBase = () => (import.meta.env.BASE_URL.endsWith("/") ? import.meta.env.BASE_URL : import.meta.env.BASE_URL + "/");
const ASSETS_TO_PRELOAD = [
  "card-bg.png",
  "winner-bg.jpg",
].map((p) => getBase() + p);

let preloadDone = false;
function preloadAssets() {
  if (preloadDone) return;
  preloadDone = true;
  ASSETS_TO_PRELOAD.forEach((src) => {
    if (src.endsWith(".mp4")) {
      const video = document.createElement("video");
      video.src = src;
      video.preload = "auto";
    } else {
      const img = new Image();
      img.src = src;
    }
  });
}

export type StatsState = {
  events: Event[];
  eventEntryCounts: Record<string, number>;
  eventLatestWinnerMeta: Record<string, WinnerMeta | null>;
  winnerEntriesByEventId: Record<string, Entry>;
  latestDrawWinnerEntry: Entry | null;
};

type StatsContextValue = StatsState & {
  loading: boolean;
  error: string | null;
  refetch: () => Promise<Event[]>;
  refetchSilent: () => Promise<Event[]>;
  updateEventEntryCount: (eventId: string, delta: number) => void;
  setEventEntryCount: (eventId: string, count: number) => void;
  setEventLatestWinner: (eventId: string, meta: WinnerMeta | null, entry: Entry | null) => void;
  addEvent: (event: Event) => void;
  removeEvent: (eventId: string) => void;
};

const StatsContext = createContext<StatsContextValue | null>(null);

export function StatsProvider({ children }: { children: ReactNode }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [eventEntryCounts, setEventEntryCounts] = useState<Record<string, number>>({});
  const [eventLatestWinnerMeta, setEventLatestWinnerMeta] = useState<
    Record<string, WinnerMeta | null>
  >({});
  const [winnerEntriesByEventId, setWinnerEntriesByEventId] = useState<Record<string, Entry>>({});
  const [latestDrawWinnerEntry, setLatestDrawWinnerEntry] = useState<Entry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async (): Promise<Event[]> => {
    setLoading(true);
    setError(null);
    try {
      const data = await aspireHttp.events.list(false);
      setEvents(data.events);
      setEventEntryCounts(data.eventEntryCounts ?? {});
      setEventLatestWinnerMeta(data.eventLatestWinnerMeta ?? {});
      setWinnerEntriesByEventId(data.winnerEntriesByEventId ?? {});
      setLatestDrawWinnerEntry(data.latestDrawWinnerEntry ?? null);
      queueMicrotask(preloadAssets);
      return data.events;
    } catch {
      setError("Failed to load events.");
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const refetchSilent = useCallback(async (): Promise<Event[]> => {
    try {
      const data = await aspireHttp.events.list(false);
      setEvents(data.events);
      setEventEntryCounts(data.eventEntryCounts ?? {});
      setEventLatestWinnerMeta(data.eventLatestWinnerMeta ?? {});
      setWinnerEntriesByEventId(data.winnerEntriesByEventId ?? {});
      setLatestDrawWinnerEntry(data.latestDrawWinnerEntry ?? null);
      queueMicrotask(preloadAssets);
      return data.events;
    } catch {
      return [];
    }
  }, []);

  const updateEventEntryCount = useCallback((eventId: string, delta: number) => {
    setEventEntryCounts((prev) => ({
      ...prev,
      [eventId]: Math.max(0, (prev[eventId] ?? 0) + delta),
    }));
  }, []);

  const setEventEntryCount = useCallback((eventId: string, count: number) => {
    setEventEntryCounts((prev) => ({ ...prev, [eventId]: Math.max(0, count) }));
  }, []);

  const setEventLatestWinner = useCallback((eventId: string, meta: WinnerMeta | null, entry: Entry | null) => {
    setEventLatestWinnerMeta((prev) => ({ ...prev, [eventId]: meta }));
    if (entry) {
      setWinnerEntriesByEventId((prev) => ({ ...prev, [eventId]: entry }));
      setLatestDrawWinnerEntry(entry);
    } else {
      setWinnerEntriesByEventId((prev) => {
        const next = { ...prev };
        delete next[eventId];
        return next;
      });
    }
  }, []);

  const addEvent = useCallback((event: Event) => {
    setEvents((prev) => [event, ...prev]);
    setEventEntryCounts((prev) => ({ ...prev, [event.id]: 0 }));
    setEventLatestWinnerMeta((prev) => ({ ...prev, [event.id]: null }));
  }, []);

  const removeEvent = useCallback((eventId: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== eventId));
    setEventEntryCounts((prev) => {
      const next = { ...prev };
      delete next[eventId];
      return next;
    });
    setEventLatestWinnerMeta((prev) => {
      const next = { ...prev };
      delete next[eventId];
      return next;
    });
    setWinnerEntriesByEventId((prev) => {
      const next = { ...prev };
      delete next[eventId];
      return next;
    });
  }, []);

  const value: StatsContextValue = {
    events,
    eventEntryCounts,
    eventLatestWinnerMeta,
    winnerEntriesByEventId,
    latestDrawWinnerEntry,
    loading,
    error,
    refetch,
    refetchSilent,
    updateEventEntryCount,
    setEventEntryCount,
    setEventLatestWinner,
    addEvent,
    removeEvent,
  };

  return <StatsContext.Provider value={value}>{children}</StatsContext.Provider>;
}

export function useStats() {
  const ctx = useContext(StatsContext);
  if (!ctx) throw new Error("useStats must be used within StatsProvider");
  return ctx;
}

export function useStatsLoader(authenticated: boolean) {
  const { refetch } = useStats();

  useEffect(() => {
    if (!authenticated) return;
    refetch();
  }, [authenticated, refetch]);
}
