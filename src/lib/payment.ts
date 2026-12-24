import type { PayProvider } from '@/types';

// The payment the learner is in the middle of. They leave the app to pay, so
// it is kept on the device and picked up when they come back.
export interface PendingPayment {
  id: string;
  // Absent when the payment page sent them back to a fresh page.
  url?: string;
  at: number;
}

const KEY = 'avtofast_payment';
const MAX_AGE = 24 * 60 * 60 * 1000;

export function savePayment(p: PendingPayment | null) {
  try {
    if (p) localStorage.setItem(KEY, JSON.stringify(p));
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: the payment is still confirmed by the server.
  }
}

export function storedPayment(): PendingPayment | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null') as PendingPayment | null;
    return p?.id && Date.now() - p.at < MAX_AGE ? p : null;
  } catch {
    return null;
  }
}

// ?payment=<id>, where the payment page returns a browser. Taken once, then
// dropped from the address so a reload does not repeat it.
export function takeReturnedPayment(): string | null {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('payment');
  if (!id) return null;
  params.delete('payment');
  const qs = params.toString();
  window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : ''));
  return id;
}

// In Telegram the page opens in the phone's browser, where the Payme, Click
// and Uzum apps can take over; the Mini App stays open behind it.
export function openPaymentPage(url: string, isTelegram: boolean) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tg = isTelegram ? (window as any).Telegram?.WebApp : undefined;
  if (tg?.openLink) tg.openLink(url);
  else window.location.assign(url);
}

// Each service in its own logo, at the size they look equal side by side. The
// Uzum mark has no word in it, so its name is written next to it.
export const PROVIDERS: Record<PayProvider, { name: string; logo: string; width: number; height: number; label?: boolean }> = {
  payme: { name: 'Payme', logo: '/pay/payme.webp', width: 76, height: 22 },
  click: { name: 'Click', logo: '/pay/click.webp', width: 69, height: 28 },
  uzum: { name: 'Uzum', logo: '/pay/uzum.webp', width: 28, height: 28, label: true },
};
