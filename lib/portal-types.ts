export type AdminRole = "super_admin" | "finance" | "operations" | "support";
export type EventStatus = "draft" | "pending_organiser" | "approved" | "published" | "suspended" | "cancelled" | "completed";
export type PaymentStatus = "pending" | "successful" | "failed" | "refunded";
export type PayoutStatus = "requested" | "approved" | "on_hold" | "rejected" | "processing" | "successful" | "failed";

export type EventRecord = {
  id: string; title: string; description: string | null; venue: string | null;
  starts_at: string; status: EventStatus; organiser_id: string | null;
  created_at: string; poster_path: string | null;
};
