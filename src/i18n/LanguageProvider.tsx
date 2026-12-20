'use client';

import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { api } from '@/services/api';
import { htmlLang, isLang, type Lang, type Vars } from './types';
import { template, translate } from './translate';
import type { MessageKey } from './uz';

export const LANG_STORAGE_KEY = 'avtofast_lang';

// Telegram's own language for the learner, only when the page really runs
// inside Telegram (signed initData).
function telegramLanguage(): Lang | null {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tg = (window as any).Telegram?.WebApp;
  if (!tg?.initData) return null;
  const code = String(tg.initDataUnsafe?.user?.language_code ?? '').toLowerCase();
  return code.startsWith('ru') ? 'ru' : null;
}

function storeLanguage(lang: Lang) {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // private mode: the choice lasts for this page load
  }
}

// The language to start in: ?lang= from the landing page (taken once, then
// dropped from the address), the learner's earlier choice, Telegram's
// language, else Uzbek.
function detectLanguage(): Lang {
  const params = new URLSearchParams(window.location.search);
  if (params.has('lang')) {
    const fromUrl = params.get('lang');
    params.delete('lang');
    const qs = params.toString();
    window.history.replaceState(null, '', window.location.pathname + (qs ? `?${qs}` : '') + window.location.hash);
    if (isLang(fromUrl)) {
      storeLanguage(fromUrl);
      return fromUrl;
    }
  }
  try {
    const stored = localStorage.getItem(LANG_STORAGE_KEY);
    if (isLang(stored)) return stored;
  } catch {
    // storage unavailable
  }
  return telegramLanguage() ?? 'uz';
}

// Everything outside React that follows the language: the API's locale and
// <html lang>. (The tab title follows in an effect: Next writes its own
// metadata title after hydration.)
function applyLanguage(lang: Lang) {
  api.setLanguage(lang);
  document.documentElement.lang = htmlLang(lang);
}

export type TFunction = (key: MessageKey, vars?: Vars) => string;
export type RichFunction = (key: MessageKey, vars: Record<string, React.ReactNode>, count?: number) => React.ReactNode;

interface LanguageContextType {
  lang: Lang;
  setLanguage: (lang: Lang) => void;
  t: TFunction;
  // A message with React nodes in its placeholders (bold words, styled
  // numbers); count picks the plural form.
  rich: RichFunction;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  // The server renders Uzbek; the real language is applied before the first
  // paint, so a Russian learner never sees the Uzbek frame.
  const [lang, setLang] = useState<Lang>('uz');

  // A layout effect runs before every passive effect in the tree, so the API
  // has its locale before the first data request goes out.
  useLayoutEffect(() => {
    const detected = detectLanguage();
    applyLanguage(detected);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLang(detected);
  }, []);

  useEffect(() => {
    const title = translate(lang, 'app.title');
    document.title = title;
    // Next's streamed metadata can land after this; keep the title in step.
    const head = document.querySelector('head');
    if (!head) return;
    const observer = new MutationObserver(() => {
      if (document.title !== title) document.title = title;
    });
    observer.observe(head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [lang]);

  const setLanguage = useCallback((next: Lang) => {
    storeLanguage(next);
    applyLanguage(next);
    setLang(next);
  }, []);

  const t = useCallback<TFunction>((key, vars) => translate(lang, key, vars), [lang]);

  const rich = useCallback<RichFunction>(
    (key, vars, count) => {
      const parts = template(lang, key, { count }).split(/(\{\w+\})/);
      return parts.map((part, i) => {
        const name = /^\{(\w+)\}$/.exec(part)?.[1];
        return <React.Fragment key={i}>{name && name in vars ? vars[name] : part}</React.Fragment>;
      });
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, setLanguage, t, rich }), [lang, setLanguage, t, rich]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useT(): LanguageContextType {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useT must be used within LanguageProvider');
  return ctx;
}
