'use client';
import { useMemo, useState } from 'react';
import { formatKes } from '@/lib/format';
import type { PublicTicketType } from '@/lib/types';

export default function TicketSelector({ tickets, eventTitle }: { tickets: PublicTicketType[]; eventTitle: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const chosen = tickets.find(t => t.id === selected) ?? null;
  const total = useMemo(() => chosen ? chosen.price_kes * quantity : 0, [chosen, quantity]);
  if (!tickets.length) return <div className="empty-ticket-types"><h3>Tickets are not available yet</h3><p>Please check back later for ticket categories and prices.</p></div>;
  return <div className="ticket-selector">
    <div className="ticket-list">{tickets.map(ticket => {
      const active = ticket.id === selected;
      return <button type="button" key={ticket.id} className={`ticket-option ${active ? 'selected' : ''}`} onClick={() => { setSelected(active ? null : ticket.id); setQuantity(1); }} aria-expanded={active}>
        <span className="ticket-option-main"><strong>{ticket.name}</strong><small>{ticket.description || (ticket.sales_open ? 'Select this ticket' : 'Sales currently closed')}</small></span>
        <span className="ticket-price">{formatKes(ticket.price_kes)}</span>
        {active && <span className="quantity-panel" onClick={e => e.stopPropagation()}>
          <span className="quantity-label">Quantity</span>
          <span className="quantity-controls"><button type="button" aria-label="Decrease quantity" onClick={() => setQuantity(v => Math.max(1, v - 1))} disabled={quantity <= 1}>−</button><b>{quantity}</b><button type="button" aria-label="Increase quantity" onClick={() => setQuantity(v => Math.min(ticket.available_quantity, v + 1))} disabled={quantity >= ticket.available_quantity}>+</button></span>
          <small>{ticket.available_quantity} currently available</small>
          <span className="ticket-total">Total <strong>{formatKes(total)}</strong></span>
          <a className="gold-button" href={`/checkout?ticket=${encodeURIComponent(ticket.id)}&quantity=${quantity}`}>Continue to Checkout</a>
        </span>}
      </button>;
    })}</div>
    {chosen && <p className="selection-note">Selected: {quantity} × {chosen.name} for {eventTitle}.</p>}
  </div>;
}
