export type PublicEvent = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  starts_at: string;
  venue: string;
  city: string;
  poster_url: string | null;
  published: boolean;
};

export type PublicTicketType = {
  id: string;
  event_id: string;
  name: string;
  description: string | null;
  price_kes: number;
  available_quantity: number;
  sales_open: boolean;
};

export type AdminRole = "super_admin" | "finance" | "operations" | "support";

export type AdminEventStatus =
  | "draft"
  | "pending_organiser"
  | "approved"
  | "published"
  | "suspended"
  | "cancelled"
  | "completed";

export type AdminPermission =
  | "events.create"
  | "events.assign"
  | "events.review"
  | "events.publish"
  | "events.suspend"
  | "events.cancel"
  | "organisers.manage"
  | "customers.read"
  | "funds.read"
  | "payouts.review"
  | "commissions.manage"
  | "admins.manage"
  | "settings.manage"
  | "audit.read";
