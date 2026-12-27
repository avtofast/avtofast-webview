// Telegram opens its own links without leaving for a browser.
export function openTelegramLink(url: string, isTelegram: boolean) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tg = isTelegram ? (window as any).Telegram?.WebApp : undefined;
  if (tg?.openTelegramLink) tg.openTelegramLink(url);
  else window.open(url, '_blank', 'noopener');
}
