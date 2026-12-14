export function money(value: number) { return `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value)}`; }
export function dateLabel(value: string) { return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
export function readable(value: string) { return value.replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase()); }
export function validateDuration(value: unknown): number {
  const duration = Number(value);
  if (!Number.isSafeInteger(duration) || duration < 1 || duration > 365) throw new Error('Choose a whole-number duration between 1 and 365.');
  return duration;
}
export function getPersona(user: { role: string; ownerStatus?: string } | null): 'customer' | 'owner' | 'admin' {
  if (user?.role === 'admin') return 'admin';
  return user?.role === 'owner' || user?.ownerStatus === 'approved' ? 'owner' : 'customer';
}
export function safeReturnPath(value: unknown): string { return typeof value === 'string' && /^\/(rentals|rides|bookings|profile)(\/[^?]*)?$/.test(value) ? value : '/'; }
export function resolveBikeImageUri(rawUrl: string | undefined | null, apiUrl: string): string {
  let value = String(rawUrl || '').trim().replace(/\\/g, '/');
  if (!value) return '';
  value = value.replace(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(\/(?:bike-photos|uploads\/bikes)\/.+)$/i, '$1');
  if (/^\/?uploads\/bikes\/([^/?#]+)$/i.test(value)) {
    value = `/bike-photos/${value.replace(/^\/?uploads\/bikes\//i, '')}`;
  } else if (/^bike-photos\/([^/?#]+)$/i.test(value)) {
    value = `/${value}`;
  }
  return value.startsWith('/') ? `${apiUrl}${value}` : value;
}
