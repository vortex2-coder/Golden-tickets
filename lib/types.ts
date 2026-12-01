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
