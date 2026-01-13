export type NavId = "events" | "entries" | "live-draw" | "register";
export type TabId = "entries" | "live-draw" | "settings";

export const EVENT_DETAIL_TABS: { id: TabId; label: string }[] = [
  { id: "entries", label: "Entries" },
  { id: "live-draw", label: "Live Draw" },
];

export const EVENTS_PAGE_SIZE = 6;
export const ENTRIES_PAGE_SIZE = 10;
