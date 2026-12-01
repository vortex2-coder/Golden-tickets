export function formatKes(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) return 'Price unavailable';
  return new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', maximumFractionDigits: 0 }).format(amount);
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) && value.length <= 254;
}

export function normalizeSearch(value: string): string {
  return value.normalize('NFKC').trim().toLocaleLowerCase('en');
}
