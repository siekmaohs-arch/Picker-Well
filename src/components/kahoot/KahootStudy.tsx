import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Shuffle,
  X,
} from 'lucide-react';
import { KAHOOT_ANSWER_STYLE, KahootQuiz } from '../../data/kahootPresets';
import { playAssignChime, playTickSound } from '../../utils/audio';

interface KahootStudyProps {
  quizzes: KahootQuiz[];
  selectedQuizId: string;
  soundVolume: number;
  onSelectQuizId: (id: string) => void;
  onPlayQuiz: (quiz: KahootQuiz) => void;
}

export const KahootStudy: React.FC<KahootStudyProps> = ({
  quizzes,
  selectedQuizId,
  soundVolume,
  onSelectQuizId,
  onPlayQuiz,
}) => {
  const activeQuiz = quizzes.find((q) => q.id === selectedQuizId) || quizzes[0];

  const [order, setOrder] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knownIds, setKnownIds] = useState<Set<string>>(new Set());
  const [reviewIds, setReviewIds] = useState<Set<string>>(new Set());
  const [reviewOnly, setReviewOnly] = useState(false);

  useEffect(() => {
    if (!activeQuiz) return;
    setOrder(activeQuiz.questions.map((q) => q.id));
    setIndex(0);
    setFlipped(false);
    setKnownIds(new Set());
    setReviewIds(new Set());
    setReviewOnly(false);
  }, [activeQuiz?.id]);

  const deck = useMemo(() => {
    if (!activeQuiz) return [];
    const byId = new Map(activeQuiz.questions.map((q) => [q.id, q]));
    const ordered = order.length
      ? order.map((id) => byId.get(id)).filter((q): q is NonNullable<typeof q> => Boolean(q))
      : activeQuiz.questions;
    if (reviewOnly) {
      return ordered.filter((q) => reviewIds.has(q.id));
    }
    return ordered;
  }, [activeQuiz, order, reviewIds, reviewOnly]);

  const safeIndex = deck.length > 0 ? Math.min(index, deck.length - 1) : 0;
  const card = deck[safeIndex];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((v) => !v);
      } else if (e.code === 'ArrowRight') {
        setFlipped(false);
        setIndex((i) => Math.min(deck.length - 1, i + 1));
      } else if (e.code === 'ArrowLeft') {
        setFlipped(false);
        setIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deck.length]);

  if (!activeQuiz) {
    return (
      <div className="bg-white border border-[#DCE1EA] rounded-2xl p-10 text-center text-sm text-[#4B5563]">
        មិនទាន់មានកម្រងសំណួរសម្រាប់រៀនទេ។ សូមបង្កើតសំណួរថ្មីជាមុន។
      </div>
    );
  }

  const totalCount = activeQuiz.questions.length;
  const progressPct = totalCount > 0 ? Math.round((knownIds.size / totalCount) * 100) : 0;

  const handleShuffle = () => {
    const next = [...activeQuiz.questions.map((q) => q.id)];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    setOrder(next);
    setIndex(0);
    setFlipped(false);
    playTickSound('classic', soundVolume * 0.5);
  };

  const handleMark = (status: 'known' | 'review') => {
    if (!card) return;
    if (status === 'known') {
      setKnownIds((prev) => {
        const next = new Set(prev);
        next.add(card.id);
        return next;
      });
      setReviewIds((prev) => {
        const next = new Set(prev);
        next.delete(card.id);
        return next;
      });
      playAssignChime('classic', soundVolume * 0.6);
    } else {
      setReviewIds((prev) => {
        const next = new Set(prev);
        next.add(card.id);
        return next;
      });
      setKnownIds((prev) => {
        const next = new Set(prev);
        next.delete(card.id);
        return next;
      });
      playTickSound('wood', soundVolume * 0.5);
    }
    setFlipped(false);
    if (safeIndex < deck.length - 1) {
      setIndex((i) => i + 1);
    }
  };

  const handleReset = () => {
    setKnownIds(new Set());
    setReviewIds(new Set());
    setReviewOnly(false);
    setIndex(0);
    setFlipped(false);
  };

  const correctStyle = card ? KAHOOT_ANSWER_STYLE[card.correctIndex] : KAHOOT_ANSWER_STYLE[0];

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Header Controls */}
      <div className="bg-white border border-[#DCE1EA] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <label className="text-xs font-semibold text-[#4B5563] whitespace-nowrap">
            កម្រងសំណួរ៖
          </label>
          <select
            value={activeQuiz.id}
            onChange={(e) => onSelectQuizId(e.target.value)}
            className="min-h-[40px] px-3 py-1.5 text-sm font-semibold text-[#1F242D] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#46178F]"
          >
            {quizzes.map((q) => (
              <option key={q.id} value={q.id}>
                {q.title} ({q.questions.length})
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setReviewOnly((v) => !v)}
            disabled={reviewIds.size === 0 && !reviewOnly}
            className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap disabled:opacity-45 ${
              reviewOnly
                ? 'bg-[#D89E00] text-white border-[#B88600]'
                : 'bg-white text-[#374151] border-[#CBD5E1] hover:bg-[#F3F4F6]'
            }`}
          >
            រំលឹកឡើងវិញ ({reviewIds.size})
          </button>
          <button
            type="button"
            onClick={handleShuffle}
            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F242D] rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>ច្របល់</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F242D] rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ចាប់ផ្តើមថ្មី</span>
          </button>
        </div>
      </div>

      {/* Progress Summary */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-[#4B5563]">
          <span className="font-mono-num">
            ចាំហើយ {knownIds.size}/{totalCount}
            <span className="mx-1.5">·</span>
            ត្រូវរំលឹក {reviewIds.size}
          </span>
          <span className="font-mono-num font-bold text-[#26890C]">{progressPct}%</span>
        </div>
        <div className="w-full h-2 bg-[#E5E7EB] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#26890C] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Interactive Flashcard */}
      {!card ? (
        <div className="bg-white border border-[#DCE1EA] rounded-2xl p-10 text-center space-y-3">
          <p className="text-base font-semibold text-[#1F242D]">
            {reviewOnly
              ? 'អ្នកបានរំលឹកប័ណ្ណទាំងអស់ចប់ហើយ!'
              : 'មិនមានប័ណ្ណនៅក្នុងកម្រងនេះទេ។'}
          </p>
          <button
            type="button"
            onClick={() => setReviewOnly(false)}
            className="min-h-[40px] px-5 py-2 text-sm font-bold bg-[#46178F] text-white rounded-lg cursor-pointer"
          >
            បង្ហាញប័ណ្ណទាំងអស់
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setFlipped((v) => !v)}
            className={`w-full min-h-[280px] sm:min-h-[320px] rounded-2xl border-2 p-8 flex flex-col items-center justify-center text-center gap-5 cursor-pointer transition-transform duration-200 active:scale-[0.99] shadow-sm ${
              flipped
                ? 'bg-[#EEF5E7] border-[#26890C] text-[#181C16]'
                : 'bg-white border-[#46178F]/30 hover:border-[#46178F] text-[#181C16]'
            }`}
          >
            <div className="text-xs font-semibold text-[#6B7280]">
              {flipped ? 'ចម្លើយត្រឹមត្រូវ' : 'សំណួរ — ចុច ឬចុច Space ដើម្បីត្រឡប់'}
              <span className="mx-2">·</span>
              <span className="font-mono-num">
                {safeIndex + 1} / {deck.length}
              </span>
            </div>

            {!flipped ? (
              <>
                <h3 className="font-display font-bold text-2xl sm:text-3xl leading-snug max-w-2xl">
                  {card.prompt}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-2xl text-left pt-2">
                  {card.choices.map((ch, idx) => (
                    <div
                      key={idx}
                      className="px-3.5 py-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#374151] flex items-center gap-2"
                    >
                      <span
                        className="w-6 h-6 rounded text-white text-xs font-bold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: KAHOOT_ANSWER_STYLE[idx].bg }}
                      >
                        {KAHOOT_ANSWER_STYLE[idx].glyph}
                      </span>
                      <span className="truncate">{ch}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-white font-display font-bold text-2xl sm:text-3xl"
                  style={{ backgroundColor: correctStyle.bg }}
                >
                  <span>{correctStyle.glyph}</span>
                  <span>{card.choices[card.correctIndex]}</span>
                </div>
                <p className="text-sm text-[#4B5563] max-w-xl mx-auto">
                  {card.prompt}
                </p>
              </div>
            )}
          </button>

          {/* Navigation & Knowledge Mark Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => {
                setFlipped(false);
                setIndex((i) => Math.max(0, i - 1));
              }}
              className="min-h-[44px] px-4 py-2 text-sm font-semibold bg-white border border-[#CBD5E1] hover:bg-[#F3F4F6] disabled:opacity-40 rounded-lg flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>មុន</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleMark('review')}
                className="min-h-[44px] px-4 py-2 text-sm font-bold bg-[#FFFBEB] border border-[#D89E00] text-[#92400E] hover:bg-[#FEF3C7] rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <X className="w-4 h-4" />
                <span>រៀនម្តងទៀត</span>
              </button>
              <button
                type="button"
                onClick={() => handleMark('known')}
                className="min-h-[44px] px-4 py-2 text-sm font-bold bg-[#26890C] hover:bg-[#1F7009] text-white rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Check className="w-4 h-4" />
                <span>ចាំហើយ</span>
              </button>
            </div>

            <button
              type="button"
              disabled={safeIndex >= deck.length - 1}
              onClick={() => {
                setFlipped(false);
                setIndex((i) => Math.min(deck.length - 1, i + 1));
              }}
              className="min-h-[44px] px-4 py-2 text-sm font-semibold bg-white border border-[#CBD5E1] hover:bg-[#F3F4F6] disabled:opacity-40 rounded-lg flex items-center gap-1 cursor-pointer"
            >
              <span>បន្ទាប់</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Jump to Play */}
          {knownIds.size === totalCount && totalCount > 0 && (
            <div className="bg-[#EEF5E7] border border-[#26890C]/40 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-bold text-[#1F5A0B]">
                អស្ចារ្យ! អ្នកចាំសំណួរទាំងអស់ក្នុងកម្រងនេះហើយ — សាកល្បងលេងប្រកួតឥឡូវ?
              </span>
              <button
                type="button"
                onClick={() => onPlayQuiz(activeQuiz)}
                className="min-h-[40px] px-4 py-2 text-sm font-bold bg-[#1368CE] hover:bg-[#0F56AC] text-white rounded-lg cursor-pointer whitespace-nowrap"
              >
                ចាប់ផ្តើមលេង
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
