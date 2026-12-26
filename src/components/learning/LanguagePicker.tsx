'use client';

import React from 'react';
import { useApp } from '@/context/AppContext';
import { htmlLang, LANGS, LANGUAGE_NAMES, useT } from '@/i18n';
import { CHOICE_OFF, CHOICE_ON } from '@/components/learning/GoalPicker';

// The three languages side by side, each named in itself. Telegram only tells
// Russian from the rest, so a reader of the Cyrillic script is asked here.
export function LanguagePicker() {
  const { changeLanguage } = useApp();
  const { t, lang } = useT();
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('onb.langTitle')}>
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={l === lang}
          lang={htmlLang(l)}
          onClick={() => changeLanguage(l)}
          className={`min-h-12 px-1 rounded-btn text-[15px] leading-tight font-semibold pressable focus-ring cursor-pointer ${l === lang ? CHOICE_ON : CHOICE_OFF}`}
        >
          {LANGUAGE_NAMES[l]}
        </button>
      ))}
    </div>
  );
}
