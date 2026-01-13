export {};

declare module "*.svg" {
  const src: string;
  export default src;
}

declare module "*.png" {
  const src: string;
  export default src;
}

export type Event = {
  id: string;
  name: string;
  slug?: string;
  status?: "active" | "inactive";
  createdAt: string;
  description?: string;
  location?: string;
  scheduledAt?: string;
  endsAt?: string;
  drawCount?: number;
  latestDrawnAt?: string | null;
  latestWinnerEntryId?: string | null;
};

export type Entry = {
  id: string;
  eventId: string;
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  status?: "active" | "inactive";
  consent?: string | null;
  createdAt: string;
  updatedAt?: string;
};

export type WinnerMeta = {
  id: string;
  eventId: string;
  entryId: string;
  drawnAt: string;
};

export type ActivityItem = {
  id: string;
  eventId: string;
  kind: string;
  message: string;
  createdAt: string;
};

// window.aspire is no longer used in the web build (moved to HTTP API).
