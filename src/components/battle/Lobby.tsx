'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Copy, History, Play, Send, Swords, Trophy, UserPlus, X } from 'lucide-react';
import { api } from '@/services/api';
import { useApp } from '@/context/AppContext';
import { useTelegram } from '@/context/TelegramContext';
import { formatDayMonth, useT, type Lang, type TFunction } from '@/i18n';
import { battleLink, faceColor, LEVELS, ME_COLOR, RIVAL_COLOR } from '@/lib/battle';
import { openTelegramLink } from '@/lib/telegramLink';
import { Button, IconButton } from '@/components/ui/Button';
import { Card, IconTile, Notice, Row, Skeleton } from '@/components/ui/Surface';
import type { Battle, BattleHome, BattleOffer, BattlePast, BattleRank } from '@/types/battle';
import { ArenaPage, Face, useRivalName } from './Arena';

const daysAgo = (date: Date) => {
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((day(new Date()) - day(date)) / 86_400_000);
};

function playedText(playedAt: string, t: TFunction, lang: Lang) {
  const date = new Date(playedAt);
  const days = daysAgo(date);
  if (days <= 0) return t('battle.replayToday');
  if (days === 1) return t('battle.replayYesterday');
  return t('battle.replayOn', { date: formatDayMonth(date, lang) });
}

// The first screen: where the learner stands, and the way in.
export function Lobby({
  onFind,
  onGoOn,
  onInvite,
  onRanking,
  onHistory,
  onClose,
  busy,
}: {
  onFind: () => void;
  onGoOn: (id: string) => void;
  onInvite: () => void;
  onRanking: () => void;
  onHistory: () => void;
  onClose: () => void;
  busy: boolean;
}) {
  const { t } = useT();
  const nameOf = useRivalName();
  const [home, setHome] = useState<BattleHome | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    api
      .getBattles()
      .then((h) => {
        setHome(h);
        setFailed(false);
      })
      .catch((err) => {
        console.warn('battle: lobby failed', err);
        setFailed(true);
      });
  }, []);
  useEffect(load, [load]);

  const level = home && LEVELS[home.level];
  const last = home?.last;
  const stats = home && [
    { value: <span style={{ color: level!.color }}>{t(level!.title)}</span>, label: t('battle.level') },
    { value: home.points, label: t('battle.points', { n: home.points }) },
    { value: home.wins, label: t('battle.wins', { n: home.wins }) },
  ];

  return (
    <ArenaPage
      top={
        <IconButton label={t('common.back')} onClick={onClose} className="-ml-2.5">
          <ArrowLeft className="w-[22px] h-[22px]" />
        </IconButton>
      }
      footer={
        home?.current ? (
          <Button block icon={<Play className="w-5 h-5" />} loading={busy} onClick={() => onGoOn(home.current!)}>
            {t('battle.goOn')}
          </Button>
        ) : (
          <Button block icon={<Swords className="w-5 h-5" />} loading={busy} onClick={onFind}>
            {t('battle.find')}
          </Button>
        )
      }
    >
      <div className="flex flex-col items-center text-center">
        <span className="w-[104px] h-[104px] rounded-full flex items-center justify-center bg-gradient-to-br from-[#3b82f6] to-[#1d4ed8] shadow-[0_0_0_10px_rgba(147,197,253,0.18),0_18px_50px_rgba(37,99,235,0.45)] mt-2">
          <Swords className="w-12 h-12 text-white" strokeWidth={1.8} aria-hidden />
        </span>
        <h1 className="type-display text-ink mt-7">{t('battle.title')}</h1>
        <p className="type-body text-muted mt-1">{t('battle.subtitle')}</p>
      </div>

      {failed && !home ? (
        <div className="mt-6">
          <Notice action={t('common.retry')} onAction={load}>
            {t('battle.loadError')}
          </Notice>
        </div>
      ) : (
        <>
          <Card className="mt-6 grid grid-cols-3 text-center !px-2">
            {stats
              ? stats.map((s, i) => (
                  <div key={i} className="min-w-0">
                    <div className="text-[22px] leading-7 font-bold tracking-[-0.03em] text-ink tnum truncate">{s.value}</div>
                    <div className="type-caption text-muted">{s.label}</div>
                  </div>
                ))
              : [0, 1, 2].map((i) => <Skeleton key={i} className="h-12 mx-3 rounded-xl" />)}
          </Card>
          <Card padded={false} className="mt-4 divide-y divide-line overflow-hidden">
            <Row leading={<IconTile icon={UserPlus} />} title={t('battle.invite')} subtitle={t('battle.inviteHint')} chevron onClick={onInvite} />
            <Row
              leading={<IconTile icon={Trophy} />}
              title={t('battle.ranking')}
              subtitle={home ? (home.place > 0 ? t('battle.place', { n: home.place }) : t('battle.noPlace')) : ' '}
              chevron
              onClick={onRanking}
            />
            <Row
              leading={<IconTile icon={History} />}
              title={t('battle.history')}
              subtitle={
                !home ? ' ' : !last ? t('battle.noHistory') : last.outcome === 'solo' ? t('battle.lastSolo', { n: last.right }) : t('battle.last', { me: last.right, rival: last.rivalRight, name: nameOf(last.rival) })
              }
              chevron
              onClick={onHistory}
            />
          </Card>
        </>
      )}
    </ArenaPage>
  );
}

// joining: a friend's link is being opened, nobody is searched for.
export function Searching({ name, joining, onCancel }: { name?: string; joining: boolean; onCancel: () => void }) {
  const { t } = useT();
  return (
    <ArenaPage
      center
      footer={
        <Button block variant="secondary" onClick={onCancel}>
          {t('battle.cancel')}
        </Button>
      }
    >
      <div className="flex flex-col items-center text-center" role="status">
        <div className="relative w-[min(78vw,310px)] aspect-square flex items-center justify-center" aria-hidden>
          <span className="absolute inset-0 rounded-full border border-[#60a5fa]/40" />
          <span className="absolute inset-[16%] rounded-full border border-[#60a5fa]/40" />
          <span className="absolute inset-0 rounded-full arena-sweep" />
          <Face name={name} color={ME_COLOR} size={84} ring="rgba(255,255,255,.18)" />
        </div>
        <h1 className="type-h1 text-ink mt-8">{t(joining ? 'common.loading' : 'battle.searching')}</h1>
        {!joining && <p className="type-body text-muted mt-1">{t('battle.searchingHint')}</p>}
      </div>
    </ArenaPage>
  );
}

// Nobody is searching now. Never an invented rival: a real earlier game,
// openly said, a friend, or, while there is no such game, the first one.
export function NoRival({
  offer,
  busy,
  onReplay,
  onSolo,
  onInvite,
  onAgain,
  onClose,
}: {
  offer: BattleOffer | null;
  busy: boolean;
  onReplay: () => void;
  onSolo: () => void;
  onInvite: () => void;
  onAgain: () => void;
  onClose: () => void;
}) {
  const { t, lang } = useT();
  const nameOf = useRivalName();
  const name = nameOf(offer?.name);
  return (
    <ArenaPage
      center
      top={
        <IconButton label={t('common.close')} onClick={onClose} className="-ml-2.5">
          <X className="w-[22px] h-[22px]" />
        </IconButton>
      }
      footer={
        <>
          <Button block loading={busy} onClick={offer ? onReplay : onSolo}>
            {offer ? t('battle.startWith', { name }) : t('battle.soloStart')}
          </Button>
          <Button block variant="secondary" onClick={onAgain}>
            {t('battle.searchAgain')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center text-center">
        <span aria-hidden className="w-24 h-24 rounded-full border-2 border-dashed border-muted flex items-center justify-center text-[40px] font-bold text-muted">
          ?
        </span>
        <h1 className="type-h1 text-ink mt-6">{t('battle.none')}</h1>
        <p className="type-body text-muted mt-1">{t('battle.noneTwo')}</p>
      </div>
      <Card padded={false} className="mt-7 divide-y divide-line overflow-hidden text-left">
        <button type="button" disabled={busy} onClick={offer ? onReplay : onSolo} className={CHOICE}>
          {offer ? <Face name={offer.name} color={faceColor(offer.name)} size={44} /> : <IconTile icon={Play} size={44} />}
          <span className="min-w-0">
            <span className="block type-title text-ink">{offer ? t('battle.replayOf', { name }) : t('battle.solo')}</span>
            <span className="block type-caption text-muted mt-0.5">{offer ? playedText(offer.playedAt, t, lang) : t('battle.soloHint')}</span>
          </span>
        </button>
        <button type="button" onClick={onInvite} className={CHOICE}>
          <IconTile icon={Send} size={44} />
          <span className="min-w-0">
            <span className="block type-title text-ink">{t('battle.invite')}</span>
            <span className="block type-caption text-muted mt-0.5">{t('battle.inviteTelegram')}</span>
          </span>
        </button>
      </Card>
    </ArenaPage>
  );
}
const CHOICE = 'w-full flex items-center gap-3.5 p-4 hover:bg-surface-2/60 active:bg-surface-2 focus-ring cursor-pointer text-left';

// Waiting for a friend to open the link, or for a known rival to come back.
export function Waiting({ battle, sent, onClose }: { battle: Battle; sent: boolean; onClose: () => void }) {
  const { showToast } = useApp();
  const { haptic, isTelegram } = useTelegram();
  const { t } = useT();
  const nameOf = useRivalName();
  const rival = battle.rival;
  const link = battleLink(battle.id);
  const reachable = api.sessionKind() !== 'guest';

  const share = () => {
    haptic('light');
    openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(t('battle.shareText'))}`, isTelegram);
  };
  const copy = async () => {
    haptic('light');
    try {
      await navigator.clipboard.writeText(link);
      showToast(t('battle.copied'));
    } catch {
      showToast(link);
    }
  };

  return (
    <ArenaPage
      center
      top={
        <IconButton label={t('common.close')} onClick={onClose} className="-ml-2.5">
          <X className="w-[22px] h-[22px]" />
        </IconButton>
      }
      footer={
        rival ? (
          <Button block variant="secondary" onClick={onClose}>
            {t('battle.cancel')}
          </Button>
        ) : (
          <>
            <Button block icon={<Send className="w-5 h-5" />} onClick={share}>
              {t('battle.share')}
            </Button>
            <Button block variant="secondary" icon={<Copy className="w-5 h-5" />} onClick={copy}>
              {t('battle.copy')}
            </Button>
          </>
        )
      }
    >
      <div className="flex flex-col items-center text-center" role="status">
        <div className="flex items-center gap-5">
          <Face name={battle.me.name} color={ME_COLOR} size={84} />
          <Swords className="w-7 h-7 text-muted" aria-hidden />
          {rival ? (
            <span className="opacity-60">
              <Face name={rival.name} color={RIVAL_COLOR} size={84} />
            </span>
          ) : (
            <span aria-hidden className="w-[84px] h-[84px] rounded-full border-2 border-dashed border-muted flex items-center justify-center text-[34px] font-bold text-muted">
              ?
            </span>
          )}
        </div>
        <h1 className="type-h1 text-ink mt-7">{rival ? t('battle.awaited', { name: nameOf(rival.name) }) : t('battle.callTitle')}</h1>
        <p className="type-body text-muted mt-1.5 max-w-xs">{rival ? t(sent ? 'battle.awaitedSent' : 'battle.awaitedText') : t('battle.callText')}</p>
        {!rival && reachable && <p className="type-body text-muted mt-2 max-w-xs">{t('battle.callBot')}</p>}
      </div>
    </ArenaPage>
  );
}

const MEDALS = ['#fbbf24', '#cbd5e1', '#dfa071'];

export function Ranking({ onBack }: { onBack: () => void }) {
  const { haptic } = useTelegram();
  const { t } = useT();
  const nameOf = useRivalName();
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [lists, setLists] = useState<Partial<Record<'week' | 'month', { items: BattleRank[]; me?: BattleRank }>>>({});
  const [failed, setFailed] = useState(false);

  const load = useCallback((p: 'week' | 'month') => {
    api
      .getBattleRanking(p)
      .then((list) => {
        setLists((all) => ({ ...all, [p]: list }));
        setFailed(false);
      })
      .catch((err) => {
        console.warn('battle: ranking failed', err);
        setFailed(true);
      });
  }, []);
  useEffect(() => load(period), [load, period]);

  const list = lists[period];
  const rest = list?.items.slice(3) ?? [];
  const below = list?.me && !list.items.some((r) => r.me) ? list.me : undefined;

  return (
    <ArenaPage
      top={
        <>
          <IconButton label={t('common.back')} onClick={onBack} className="-ml-2.5">
            <ArrowLeft className="w-[22px] h-[22px]" />
          </IconButton>
          <h1 className="type-h2 text-ink">{t('battle.ranking')}</h1>
        </>
      }
    >
      <div className="flex p-1 rounded-btn bg-surface-2" role="tablist" aria-label={t('battle.period')}>
        {(['week', 'month'] as const).map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={p === period}
            onClick={() => {
              haptic('selection');
              setPeriod(p);
            }}
            className={`flex-1 h-10 rounded-[10px] text-[14px] font-semibold cursor-pointer focus-ring transition-colors ${p === period ? 'bg-brand text-white' : 'text-muted hover:text-ink'}`}
          >
            {t(p === 'week' ? 'battle.week' : 'battle.month')}
          </button>
        ))}
      </div>

      {!list ? (
        failed ? (
          <div className="mt-6">
            <Notice action={t('common.retry')} onAction={() => load(period)}>
              {t('battle.loadError')}
            </Notice>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 mt-6">
            <Skeleton className="h-56 rounded-card" />
            <Skeleton className="h-16 rounded-card" />
            <Skeleton className="h-16 rounded-card" />
          </div>
        )
      ) : list.items.length === 0 ? (
        <div className="flex flex-col items-center text-center mt-16">
          <Trophy className="w-14 h-14 text-muted" strokeWidth={1.5} aria-hidden />
          <p className="type-body text-body mt-4 max-w-xs">{t('battle.rankEmpty')}</p>
        </div>
      ) : (
        <div key={period} className="animate-rise-in">
          <ol className="grid grid-cols-3 gap-2 items-end mt-6 px-2">
            {[1, 0, 2].map((i) => {
              const r = list.items[i];
              const place = ['order-2', 'order-1', 'order-3'][i];
              if (!r) return <li key={i} aria-hidden className={place} />;
              const size = i === 0 ? 80 : 66;
              return (
                <li key={i} className={`flex flex-col items-center min-w-0 ${place}`}>
                  <Face name={r.name} color={r.me ? ME_COLOR : faceColor(r.name)} size={size} ring={MEDALS[i]} />
                  <span className="mt-3 max-w-full truncate text-[14px] font-semibold text-ink">{r.me ? t('battle.you') : nameOf(r.name)}</span>
                  <span className="type-caption font-semibold text-muted tnum">{t('battle.rankPoints', { n: r.points })}</span>
                  <span
                    className="mt-1.5 w-full rounded-t-[14px] flex justify-center pt-3 text-[26px] leading-none font-bold text-[#0f172a]"
                    style={{ background: MEDALS[i], height: [108, 78, 58][i] }}
                  >
                    {r.place}
                  </span>
                </li>
              );
            })}
          </ol>
          <ol className="flex flex-col gap-2.5 mt-2.5" start={4}>
            {rest.map((r) => (
              <RankRow key={r.place} rank={r} />
            ))}
            {below && (
              <>
                <li aria-hidden className="text-center text-muted leading-none">
                  •••
                </li>
                <RankRow rank={below} />
              </>
            )}
          </ol>
        </div>
      )}
      <p className="type-caption text-muted text-center mt-5">{t('battle.rankRules')}</p>
    </ArenaPage>
  );
}

function RankRow({ rank }: { rank: BattleRank }) {
  const { t } = useT();
  const nameOf = useRivalName();
  return (
    <li className={`flex items-center gap-3 px-4 h-16 rounded-card bg-surface ${rank.me ? 'shadow-[inset_0_0_0_2px_#3b82f6]' : 'shadow-card'}`}>
      <span className="w-7 text-[16px] font-semibold text-muted tnum">{rank.place}</span>
      <Face name={rank.name} color={rank.me ? ME_COLOR : faceColor(rank.name)} size={40} />
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-semibold text-ink truncate">{rank.me ? t('battle.you') : nameOf(rank.name)}</span>
        <span className="block type-caption text-muted">{t(LEVELS[rank.level].title)}</span>
      </span>
      <span className="text-[18px] font-bold text-ink tnum">{rank.points}</span>
    </li>
  );
}

export function Past({ onOpen, onBack, busy }: { onOpen: (id: string) => void; onBack: () => void; busy: boolean }) {
  const { t, lang } = useT();
  const nameOf = useRivalName();
  const [items, setItems] = useState<BattlePast[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    api
      .getBattleHistory()
      .then((list) => {
        setItems(list);
        setFailed(false);
      })
      .catch((err) => {
        console.warn('battle: history failed', err);
        setFailed(true);
      });
  }, []);
  useEffect(load, [load]);

  const tone = { win: 'text-success-text', lose: 'text-danger-text', draw: 'text-body', solo: 'text-body' };
  return (
    <ArenaPage
      top={
        <>
          <IconButton label={t('common.back')} onClick={onBack} className="-ml-2.5">
            <ArrowLeft className="w-[22px] h-[22px]" />
          </IconButton>
          <h1 className="type-h2 text-ink">{t('battle.history')}</h1>
        </>
      }
    >
      {!items ? (
        failed ? (
          <Notice action={t('common.retry')} onAction={load}>
            {t('battle.loadError')}
          </Notice>
        ) : (
          <div className="flex flex-col gap-2.5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[68px] rounded-card" />
            ))}
          </div>
        )
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center text-center mt-16">
          <History className="w-14 h-14 text-muted" strokeWidth={1.5} aria-hidden />
          <p className="type-body text-body mt-4 max-w-xs">{t('battle.historyEmpty')}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {items.map((b) => {
            const solo = b.outcome === 'solo';
            const name = solo ? t('battle.solo') : nameOf(b.rival);
            const date = formatDayMonth(new Date(b.finishedAt), lang);
            return (
              <li key={b.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onOpen(b.id)}
                  className="w-full flex items-center gap-3 px-4 min-h-[68px] py-2.5 rounded-card bg-surface shadow-card text-left hover:bg-surface-2 pressable focus-ring cursor-pointer"
                >
                  {solo ? <IconTile icon={Play} /> : <Face name={b.rival} color={faceColor(b.rival)} size={40} />}
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-semibold text-ink truncate">{name}</span>
                    <span className="block type-caption text-muted truncate">
                      {date}
                      {b.kind === 'replay' ? ` · ${t('battle.replayMark')}` : ''}
                    </span>
                  </span>
                  <span className="text-right shrink-0">
                    <span className={`block text-[18px] font-bold tnum ${tone[b.outcome]}`}>{solo ? `${b.right}/10` : `${b.right} : ${b.rivalRight}`}</span>
                    {b.points > 0 && <span className="block type-caption text-muted tnum">{t('battle.plus', { n: b.points })}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </ArenaPage>
  );
}
