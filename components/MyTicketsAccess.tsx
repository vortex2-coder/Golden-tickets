'use client';
import { useState } from 'react';
import { CheckCircle, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { isValidEmail } from '@/lib/format';
import EventAdvert from '@/components/EventAdvert';

export default function MyTicketsAccess() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [stage, setStage] = useState<'email' | 'password' | 'authenticated'>('email');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function checkPurchase(e: React.FormEvent) {
    e.preventDefault(); setMessage('');
    if (!isValidEmail(email)) { setMessage('Enter a valid email address.'); return; }
    setBusy(true);
    try {
      const response = await fetch('/api/tickets/access', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
      const result = await response.json();
      if (response.ok && result.eligible) setStage('password');
      else setMessage(result.message || 'We could not find a completed ticket purchase for this email. Explore events to buy a ticket.');
    } catch { setMessage('We could not check your purchase right now. Please try again later.'); }
    finally { setBusy(false); }
  }
  async function createAccess(e: React.FormEvent) {
    e.preventDefault(); setMessage('');
    if (password.length < 12) { setMessage('Use a password with at least 12 characters.'); return; }
    setBusy(true);
    try {
      const response = await fetch('/api/tickets/activate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const result = await response.json();
      if (response.ok && result.authenticated === true) {
        setStage('authenticated');
        setMessage('');
        return;
      }
      setMessage(result.message || 'Account activation is not configured yet.');
    } catch { setMessage('Account activation is not available right now.'); }
    finally { setBusy(false); }
  }
  return <><section className="access-card">
    {stage === 'authenticated' ? <>
      <div className="access-icon"><CheckCircle size={25}/></div>
      <h2>Signed in to My Tickets</h2>
      <p>Your account is authenticated. Ticket wallet features are not active yet.</p>
    </> : <>
      <div className="access-icon">{stage === 'email' ? <Mail size={25}/> : <LockKeyhole size={25}/>}</div>
      <h2>{stage === 'email' ? 'Find your tickets' : 'Create your password'}</h2>
      <p>{stage === 'email' ? 'Enter the email address you used when purchasing your ticket.' : `A completed purchase was found for ${email}. Create a password to continue after verifying your email.`}</p>
      {stage === 'email' ? <form onSubmit={checkPurchase} className="access-form"><label htmlFor="ticket-email">Email address</label><input id="ticket-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" maxLength={254} required/><button className="gold-button full" disabled={busy}>{busy ? 'Checking…' : 'Continue'}</button></form> : <form onSubmit={createAccess} className="access-form"><label htmlFor="ticket-password">Create password</label><div className="password-field"><input id="ticket-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} minLength={12} required/><button type="button" className="eye-button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(v => !v)}>{showPassword ? <EyeOff size={19}/> : <Eye size={19}/>}</button></div><small>At least 12 characters. Email verification is required before account activation.</small><button className="gold-button full" disabled={busy}>{busy ? 'Processing…' : 'Continue to email verification'}</button><button type="button" className="text-button" onClick={() => { setStage('email'); setPassword(''); setMessage(''); }}>Use another email</button></form>}
      {message && <p className="form-message" role="alert">{message}</p>}
    </>}
  </section>{stage === 'authenticated' && <EventAdvert/>}</>;
}
