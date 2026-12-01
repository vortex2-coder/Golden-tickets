'use client';
import { Search } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

export default function EventSearch() {
  const params = useSearchParams();
  const router = useRouter();
  const [query, setQuery] = useState(params.get('q') ?? '');
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim();
    router.push(value ? `/?q=${encodeURIComponent(value)}#events` : '/#events');
  }
  return <form className="search-form" onSubmit={submit} role="search">
    <Search size={24} aria-hidden="true"/><label className="sr-only" htmlFor="event-search">Search for an event</label>
    <input id="event-search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search for an event..." maxLength={100}/>
    <button type="submit">Search</button>
  </form>;
}
