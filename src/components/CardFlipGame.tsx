import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { WheelEntry, WheelSettings } from '../types/wheel';
import { playAssignChime, playTickSound, playWinFanfare } from '../utils/audio';

interface CardFlipGameProps {
  entries: WheelEntry[];
  settings: WheelSettings;
  onHideEntry: (id: string) => void;
  onAllMatched?: () => void;
  onNotify: (msg: string) => void;
}

type CardGameMode = 'pick' | 'memory';
type CardSuit = 'club' | 'spade' | 'diamond' | 'heart';

interface PlayCard {
  uid: string;
  entryId: string;
  label: string;
  suit: CardSuit;
  flipped: boolean;
  matched: boolean;
}

const SUIT_LIST: CardSuit[] = ['club', 'spade', 'diamond', 'heart'];

const SUIT_SYMBOL: Record<CardSuit, string> = {
  club: '♣',
  spade: '♠',
  diamond: '♦',
  heart: '♥',
};

const SUIT_IS_RED: Record<CardSuit, boolean> = {
  club: false,
  spade: false,
  diamond: true,
  heart: true,
};

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const FALLBACK_LABELS_KM = [
  'សុខា',
  'ដារ៉ា',
  'វិច្ឆិកា',
  'បុប្ផា',
  'រតនា',
  'ពិសិដ្ឋ',
  'ចាន់ណា',
  'សំណាង',
];

const FALLBACK_LABELS_EN = [
  'Sokha',
  'Dara',
  'Vichhika',
  'Bopha',
  'Ratana',
  'Piseth',
  'Channa',
  'Samnang',
];

export const CardFlipGame: React.FC<CardFlipGameProps> = ({
  entries,
  settings,
  onHideEntry,
  onAllMatched,
  onNotify,
}) => {
  const isKm = settings.language === 'km';
  const [mode, setMode] = useState<CardGameMode>('pick');
  const [pairCount, setPairCount] = useState<number>(6);
  const [deck, setDeck] = useState<PlayCard[]>([]);
  const [lastPickedId, setLastPickedId] = useState<string | null>(null);
  const [moves, setMoves] = useState<number>(0);
  const [matchedPairs, setMatchedPairs] = useState<number>(0);
  const [totalPairs, setTotalPairs] = useState<number>(0);
  const [memoryLocked, setMemoryLocked] = useState<boolean>(false);
  const [openPairUids, setOpenPairUids] = useState<string[]>([]);
  const mismatchTimerRef = useRef<number | null>(null);
  const prevEntriesKeyRef = useRef<string>('');

  const activeEntries = useMemo(() => {
    const visible = entries.filter((e) => !e.hidden && e.label.trim());
    if (visible.length > 0) return visible;
    const fallbacks = isKm ? FALLBACK_LABELS_KM : FALLBACK_LABELS_EN;
    return fallbacks.map((label, idx) => ({
      id: `fallback_${idx}`,
      label,
      hidden: false,
    }));
  }, [entries, isKm]);

  const clearPendingTimer = useCallback(() => {
    if (mismatchTimerRef.current !== null) {
      window.clearTimeout(mismatchTimerRef.current);
      mismatchTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearPendingTimer, [clearPendingTimer]);

  const buildPickDeck = useCallback(
    (shuffleOrder = false) => {
      clearPendingTimer();
      const source = shuffleOrder ? shuffleArray(activeEntries) : activeEntries;
      const cards: PlayCard[] = source.map((item, idx) => ({
        uid: `pick_${item.id}_${idx}`,
        entryId: item.id,
        label: item.label,
        suit: SUIT_LIST[idx % SUIT_LIST.length],
        flipped: false,
        matched: false,
      }));
      setDeck(cards);
      setLastPickedId(null);
      setOpenPairUids([]);
      setMemoryLocked(false);
    },
    [activeEntries, clearPendingTimer]
  );

  const buildMemoryDeck = useCallback(
    (targetPairs: number) => {
      clearPendingTimer();
      const capped = Math.max(
        2,
        Math.min(targetPairs, activeEntries.length, 10)
      );
      const chosen = shuffleArray(activeEntries).slice(0, capped);
      const pairs: PlayCard[] = [];
      chosen.forEach((item, idx) => {
        const suit = SUIT_LIST[idx % SUIT_LIST.length];
        pairs.push(
          {
            uid: `mem_${item.id}_a_${idx}`,
            entryId: item.id,
            label: item.label,
            suit,
            flipped: false,
            matched: false,
          },
          {
            uid: `mem_${item.id}_b_${idx}`,
            entryId: item.id,
            label: item.label,
            suit,
            flipped: false,
            matched: false,
          }
        );
      });
      setDeck(shuffleArray(pairs));
      setMoves(0);
      setMatchedPairs(0);
      setTotalPairs(chosen.length);
      setOpenPairUids([]);
      setMemoryLocked(false);
      setLastPickedId(null);
    },
    [activeEntries, clearPendingTimer]
  );

  // Rebuild deck whenever mode, pairCount, or entry roster meaningfully changes
  useEffect(() => {
    const key = `${mode}|${pairCount}|${activeEntries.map((e) => `${e.id}:${e.label}`).join(',')}`;
    if (key === prevEntriesKeyRef.current) return;
    prevEntriesKeyRef.current = key;
    if (mode === 'pick') {
      buildPickDeck(false);
    } else {
      buildMemoryDeck(pairCount);
    }
  }, [activeEntries, buildMemoryDeck, buildPickDeck, mode, pairCount]);

  const handleShuffle = () => {
    playTickSound(settings.soundPreset, settings.soundVolume);
    if (mode === 'pick') {
      clearPendingTimer();
      setDeck((prev) =>
        shuffleArray(prev).map((c) => ({ ...c, flipped: false, matched: false }))
      );
      setLastPickedId(null);
      onNotify(isKm ? 'បានច្របល់សន្លឹកបៀររួចរាល់!' : 'Cards shuffled!');
    } else {
      buildMemoryDeck(pairCount);
      onNotify(isKm ? 'បានចាប់ផ្តើមផ្គូផ្គងថ្មី!' : 'New memory deck shuffled!');
    }
  };

  const handleRevealAll = () => {
    clearPendingTimer();
    setMemoryLocked(false);
    setOpenPairUids([]);
    setDeck((prev) => prev.map((c) => ({ ...c, flipped: true })));
    playAssignChime(settings.soundPreset, settings.soundVolume);
  };

  const handleFlipAllDown = () => {
    clearPendingTimer();
    setMemoryLocked(false);
    setOpenPairUids([]);
    setLastPickedId(null);
    setDeck((prev) =>
      prev.map((c) => ({
        ...c,
        flipped: mode === 'memory' ? c.matched : false,
      }))
    );
  };

  const handlePickRandomCard = () => {
    const faceDown = deck.filter((c) => !c.flipped);
    if (faceDown.length === 0) {
      onNotify(
        isKm ? 'សន្លឹកបៀរទាំងអស់ត្រូវបានបើកអស់ហើយ!' : 'All cards are already revealed.'
      );
      return;
    }
    const chosen = faceDown[Math.floor(Math.random() * faceDown.length)];
    handleCardClick(chosen.uid);
  };

  const handleCardClick = (uid: string) => {
    if (mode === 'pick') {
      setDeck((prev) => {
        const target = prev.find((c) => c.uid === uid);
        if (!target) return prev;
        const nextFlipped = !target.flipped;
        if (nextFlipped) {
          setLastPickedId(target.uid);
          playAssignChime(settings.soundPreset, settings.soundVolume);
        } else {
          if (lastPickedId === target.uid) setLastPickedId(null);
          playTickSound(settings.soundPreset, settings.soundVolume);
        }
        return prev.map((c) =>
          c.uid === uid ? { ...c, flipped: nextFlipped } : c
        );
      });
      return;
    }

    // Memory Match mode
    if (memoryLocked) return;
    const clicked = deck.find((c) => c.uid === uid);
    if (!clicked || clicked.matched || clicked.flipped) return;
    if (openPairUids.includes(uid)) return;

    playTickSound(settings.soundPreset, settings.soundVolume);
    const nextOpen = [...openPairUids, uid];
    setDeck((prev) =>
      prev.map((c) => (c.uid === uid ? { ...c, flipped: true } : c))
    );
    setOpenPairUids(nextOpen);

    if (nextOpen.length === 2) {
      const [firstUid, secondUid] = nextOpen;
      const first = deck.find((c) => c.uid === firstUid);
      const second = clicked;
      setMoves((m) => m + 1);

      if (first && first.entryId === second.entryId) {
        // Match found!
        setDeck((prev) =>
          prev.map((c) =>
            c.uid === firstUid || c.uid === secondUid
              ? { ...c, flipped: true, matched: true }
              : c
          )
        );
        setOpenPairUids([]);
        const nextMatched = matchedPairs + 1;
        setMatchedPairs(nextMatched);
        if (nextMatched >= totalPairs) {
          playWinFanfare(settings.soundPreset, settings.soundVolume);
          onAllMatched?.();
        } else {
          playAssignChime(settings.soundPreset, settings.soundVolume);
        }
      } else {
        // Not a match — pause briefly then flip back
        setMemoryLocked(true);
        mismatchTimerRef.current = window.setTimeout(() => {
          setDeck((prev) =>
            prev.map((c) =>
              c.uid === firstUid || c.uid === secondUid
                ? { ...c, flipped: false }
                : c
            )
          );
          setOpenPairUids([]);
          setMemoryLocked(false);
          mismatchTimerRef.current = null;
        }, 820);
      }
    }
  };

  const lastPickedCard = useMemo(
    () => deck.find((c) => c.uid === lastPickedId) || null,
    [deck, lastPickedId]
  );

  const memoryComplete = mode === 'memory' && totalPairs > 0 && matchedPairs >= totalPairs;
  const maxAvailablePairs = Math.min(10, Math.max(2, activeEntries.length));

  return (
    <div className="w-full max-w-[920px] mx-auto rounded-2xl bg-[#0A1324] text-white border border-[#1E2B44] shadow-xl p-4 sm:p-6 space-y-5">
      {/* Header matching screenshot */}
      <div className="space-y-1.5">
        <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight text-white">
          {isKm ? 'ហ្គេមបើកសន្លឹកបៀរ (Offline)' : 'Card Flip Game (Offline)'}
        </h2>
        <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
          {isKm
            ? 'ចុចលើសន្លឹកបៀរណាមួយដើម្បីបើកមើលឈ្មោះ ឬលេងផ្គូផ្គងបៀរដូចគ្នា ។'
            : 'Tap any playing card to reveal a name, or switch to Memory Match pairs.'}
        </p>
      </div>

      {/* Mode Switcher Segmented Pill matching screenshot */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#162138] border border-[#273652]">
        <button
          type="button"
          onClick={() => setMode('pick')}
          className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
            mode === 'pick'
              ? 'bg-[#334155] text-white shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          {isKm ? 'ចាប់បៀររើសឈ្មោះ' : 'Flip & Pick Name'}
        </button>
        <button
          type="button"
          onClick={() => setMode('memory')}
          className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
            mode === 'memory'
              ? 'bg-[#334155] text-white shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          {isKm ? 'ផ្គូផ្គងបៀរ (Memory)' : 'Memory Match'}
        </button>
      </div>

      {/* Main Card Table Container */}
      <div className="rounded-2xl bg-[#111B30] border border-[#24324B] p-4 sm:p-5 space-y-4">
        {/* Top Row: Count & Controls matching screenshot */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm sm:text-[15px] font-medium text-slate-200 font-mono-num">
              {mode === 'pick' ? (
                <>
                  {deck.length} {isKm ? 'ជម្រើស' : deck.length === 1 ? 'option' : 'options'}
                </>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    {matchedPairs}/{totalPairs} {isKm ? 'គូ' : 'pairs'}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span>
                    {moves} {isKm ? 'លើក' : 'moves'}
                  </span>
                </div>
              )}
            </div>

            {mode === 'memory' && (
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-400 mr-1">{isKm ? 'ចំនួនគូ៖' : 'Pairs:'}</span>
                {[4, 6, 8].map((count) => {
                  const disabled = count > maxAvailablePairs;
                  const active = Math.min(pairCount, maxAvailablePairs) === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      disabled={disabled}
                      onClick={() => setPairCount(count)}
                      className={`px-2.5 py-1 rounded-md font-semibold border transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                        active
                          ? 'bg-[#3B82F6] border-[#60A5FA] text-white'
                          : 'bg-[#1B2842] border-[#334155] text-slate-200 hover:bg-[#243454]'
                      }`}
                    >
                      {count}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Action Buttons Row matching screenshot */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShuffle}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#27344B] hover:bg-[#324360] border border-[#3B4C6A] text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Shuffle className="w-4 h-4" />
              <span>{isKm ? 'ច្របល់' : 'Shuffle'}</span>
            </button>

            <button
              type="button"
              onClick={handleRevealAll}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#27344B] hover:bg-[#324360] border border-[#3B4C6A] text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-4 h-4" />
              <span>{isKm ? 'បើកទាំងអស់' : 'Reveal all'}</span>
            </button>

            <button
              type="button"
              onClick={handleFlipAllDown}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#27344B] hover:bg-[#324360] border border-[#3B4C6A] text-sm font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <EyeOff className="w-4 h-4" />
              <span>{isKm ? 'ផ្កាប់ទាំងអស់' : 'Flip all down'}</span>
            </button>

            {mode === 'pick' && (
              <button
                type="button"
                onClick={handlePickRandomCard}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#2B8CFF] to-[#5B52F5] hover:opacity-95 text-sm font-semibold text-white transition-opacity cursor-pointer whitespace-nowrap ml-auto"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isKm ? 'បើកចៃដន្យ ១' : 'Pick 1 Random'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Last Picked Highlight Strip (Pick mode) */}
        {mode === 'pick' && lastPickedCard && (
          <div className="rounded-xl bg-[#192847] border border-[#3B82F6]/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 animate-pw-pop">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-xs font-semibold text-sky-300 whitespace-nowrap">
                {isKm ? 'ទើបបើកបាន៖' : 'Last revealed:'}
              </span>
              <span className="text-base sm:text-lg font-display font-bold text-white truncate">
                {lastPickedCard.label}
              </span>
            </div>
            {!lastPickedCard.entryId.startsWith('fallback_') && (
              <button
                type="button"
                onClick={() => {
                  onHideEntry(lastPickedCard.entryId);
                  setLastPickedId(null);
                  onNotify(
                    isKm
                      ? `បានលាក់ "${lastPickedCard.label}" ចេញពីបញ្ជី`
                      : `Hidden "${lastPickedCard.label}" from deck`
                  );
                }}
                className="px-3 py-1 rounded-lg bg-[#2A3B5E] hover:bg-[#374B74] text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap"
              >
                {isKm ? 'លាក់ឈ្មោះនេះ' : 'Remove card'}
              </button>
            )}
          </div>
        )}

        {/* Memory Complete Banner */}
        {memoryComplete && (
          <div className="rounded-xl bg-emerald-950/70 border border-emerald-500/60 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 animate-pw-pop">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-6 h-6 text-amber-400 shrink-0" />
              <div>
                <div className="text-sm sm:text-base font-bold text-emerald-200">
                  {isKm ? 'អបអរសាទរ! អ្នកផ្គូផ្គងបានគ្រប់គូ!' : 'Awesome! You matched all pairs!'}
                </div>
                <div className="text-xs text-emerald-300/85 font-mono-num">
                  {isKm ? `ចំណាយ ${moves} លើក` : `Completed in ${moves} moves`}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleShuffle}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#062417] text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isKm ? 'លេងម្តងទៀត' : 'Play Again'}</span>
            </button>
          </div>
        )}

        {/* Playing Cards Grid matching screenshot */}
        <div
          className={`grid gap-3 sm:gap-4 ${
            mode === 'memory'
              ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
              : deck.length <= 2
                ? 'grid-cols-2'
                : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
          }`}
        >
          {deck.map((card, idx) => {
            const symbol = SUIT_SYMBOL[card.suit];
            const isRed = SUIT_IS_RED[card.suit];
            const isLast = mode === 'pick' && lastPickedId === card.uid && card.flipped;
            const fontSizeClass =
              card.label.length > 16
                ? 'text-sm sm:text-base'
                : card.label.length > 10
                  ? 'text-base sm:text-lg'
                  : 'text-lg sm:text-xl';

            return (
              <button
                key={card.uid}
                type="button"
                onClick={() => handleCardClick(card.uid)}
                aria-label={card.flipped ? card.label : `Card #${idx + 1}`}
                className="pw-card-scene group h-[154px] sm:h-[168px] w-full text-left focus:outline-none cursor-pointer"
              >
                <div
                  className={`pw-card-inner ${card.flipped ? 'is-flipped' : ''}`}
                >
                  {/* BACK FACE — Exact blue-to-indigo gradient card with crisp white border */}
                  <div className="pw-card-face rounded-2xl p-[3px] bg-white/95 shadow-md group-hover:-translate-y-0.5 transition-transform">
                    <div className="w-full h-full rounded-[13px] bg-gradient-to-br from-[#2B8CFF] via-[#3A74FF] to-[#5B52F5] flex flex-col items-center justify-center gap-2 relative overflow-hidden">
                      <span
                        aria-hidden="true"
                        className="absolute inset-2 rounded-[10px] border border-white/15 pointer-events-none"
                      />
                      <span className="text-2xl sm:text-3xl leading-none text-white drop-shadow-xs select-none">
                        {symbol}
                      </span>
                      <span className="text-sm font-semibold font-mono-num text-white/95">
                        #{idx + 1}
                      </span>
                    </div>
                  </div>

                  {/* FRONT FACE — Crisp white playing card revealing name */}
                  <div
                    className={`pw-card-face pw-card-front rounded-2xl p-[3px] shadow-lg ${
                      card.matched
                        ? 'bg-emerald-400'
                        : isLast
                          ? 'bg-amber-400'
                          : 'bg-white'
                    }`}
                  >
                    <div
                      className={`w-full h-full rounded-[13px] flex flex-col items-center justify-center px-3 py-2 relative ${
                        card.matched
                          ? 'bg-emerald-50 text-emerald-950'
                          : 'bg-white text-[#0F172A]'
                      }`}
                    >
                      {/* Top-left suit corner */}
                      <div
                        className={`absolute top-2.5 left-3 flex items-center gap-1 text-xs font-bold leading-none ${
                          isRed ? 'text-rose-600' : 'text-slate-800'
                        }`}
                      >
                        <span className="font-mono-num">#{idx + 1}</span>
                        <span className="text-sm">{symbol}</span>
                      </div>

                      {/* Matched check badge */}
                      {card.matched && (
                        <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}

                      {/* Center Revealed Name */}
                      <div
                        className={`font-display font-bold text-center leading-snug break-words max-w-full ${fontSizeClass}`}
                      >
                        {card.label}
                      </div>

                      {/* Bottom-right suit corner */}
                      <div
                        className={`absolute bottom-2.5 right-3 flex items-center gap-1 text-xs font-bold leading-none rotate-180 ${
                          isRed ? 'text-rose-600' : 'text-slate-800'
                        }`}
                        aria-hidden="true"
                      >
                        <span className="font-mono-num">#{idx + 1}</span>
                        <span className="text-sm">{symbol}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Helpful tiny hint */}
        <p className="text-xs text-slate-400 text-center pt-1">
          {isKm
            ? 'គន្លឹះ៖ អ្នកអាចកែឈ្មោះ ឬបន្ថែមសិស្សក្នុងបញ្ជីខាងស្តាំដើម្បីប្តូរសន្លឹកបៀរភ្លាមៗ។'
            : 'Tip: Edit or paste names in the Inputs panel to update this deck instantly.'}
        </p>
      </div>
    </div>
  );
};
