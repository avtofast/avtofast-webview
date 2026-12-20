'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { api, type WebLoginLink } from '@/services/api';

export type SignInStage = 'choose' | 'waiting' | 'expired' | 'rejected' | 'error';

const POLL_MS = 2000;

// Phones open the t.me link straight into the Telegram app; on a computer the
// link may open Telegram Desktop, and a QR code lets the phone do it.
function isPhone(): boolean {
  return typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

// Browser sign-in through the bot: a one-time link, confirmed in Telegram,
// polled here until the bot says yes (or no, or the link runs out).
export function useTelegramSignIn(onApproved: () => void) {
  const [stage, setStage] = useState<SignInStage>('choose');
  const [link, setLink] = useState<WebLoginLink | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [phone, setPhone] = useState(false);
  // Each attempt gets a number; bumping it stops the attempt's polling loop
  // (going back, starting again, leaving the screen).
  const attempt = useRef(0);

  useEffect(() => {
    // Reading the device after mount keeps the server and client render equal.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPhone(isPhone());
    const attempts = attempt;
    return () => {
      attempts.current++;
    };
  }, []);

  const start = useCallback(async () => {
    const run = ++attempt.current;
    setStage('waiting');
    setLink(null);
    let l: WebLoginLink;
    try {
      l = await api.startWebLogin();
      setLink(l);
      setQr(await QRCode.toDataURL(l.url, { margin: 1, width: 440, color: { dark: '#0F172A', light: '#FFFFFF' } }));
    } catch {
      if (attempt.current === run) setStage('error');
      return;
    }
    if (isPhone()) window.location.href = l.url;

    while (attempt.current === run) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      if (attempt.current !== run) return;
      try {
        const r = await api.pollWebLogin(l.code);
        if (attempt.current !== run) return;
        if (r.status === 'approved') {
          onApproved();
          return;
        }
        if (r.status !== 'pending') {
          setStage(r.status);
          return;
        }
      } catch {
        // A dropped request is not a failed sign-in: keep waiting.
      }
    }
  }, [onApproved]);

  // Back to the choice: the attempt in flight stops polling.
  const cancel = useCallback(() => {
    attempt.current++;
    setStage('choose');
    setLink(null);
  }, []);

  return { stage, link, qr, phone, start, cancel };
}
