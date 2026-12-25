import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  Moon,
  Paintbrush,
  Palette,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  SkipBack,
  Sun,
  Trash2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DEFAULT_READING_PASSAGES,
  READING_COLORS,
  ReadingPassage,
  STROOP_COLORS,
} from '../data/readingPresets';
import { WheelEntry, WheelSettings } from '../types/wheel';
import { playAssignChime, playTickSound, playWinFanfare } from '../utils/audio';

const STORAGE_CUSTOM_PASSAGES_KEY = 'pw_reading_custom_passages_v1';
const STORAGE_ACTIVE_PASSAGE_KEY = 'pw_reading_active_state_v1';

type ReaderTab = 'passage' | 'stroop';
type SplitMode = 'line' | 'sentence' | 'word';
type StroopMode = 'ink' | 'word';

interface ColorReaderProps {
  entries: WheelEntry[];
  settings: WheelSettings;
  onNotify: (msg: string) => void;
}

interface TextSegment {
  id: number;
  text: string;
  /** Which color group index (0..colorCount-1) this segment belongs to */
  colorIndex: number;
  /** Optional line index to preserve visual line breaks in word/sentence modes */
  lineBreakBefore?: boolean;
}

function splitTextIntoSegments(text: string, mode: SplitMode): { text: string; lineBreakBefore: boolean }[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (mode === 'line') {
    return lines.map((line, i) => ({ text: line, lineBreakBefore: i > 0 }));
  }

  if (mode === 'sentence') {
    const out: { text: string; lineBreakBefore: boolean }[] = [];
    lines.forEach((line, lineIdx) => {
      // Split after Khmer khan/bariyoosan or Latin sentence terminators while keeping punctuation
      const parts = line
        .split(/(?<=[។៕.!?])\s*/)
        .map((p) => p.trim())
        .filter(Boolean);
      parts.forEach((part, pIdx) => {
        out.push({ text: part, lineBreakBefore: lineIdx > 0 && pIdx === 0 });
      });
    });
    return out;
  }

  // Word mode: split on whitespace (works for space-separated Khmer words & English words)
  const words: { text: string; lineBreakBefore: boolean }[] = [];
  lines.forEach((line, lineIdx) => {
    const tokens = line.split(/\s+/).filter(Boolean);
    tokens.forEach((tok, tIdx) => {
      words.push({ text: tok, lineBreakBefore: lineIdx > 0 && tIdx === 0 });
    });
  });
  return words;
}

function pickRandomStroopPair(prevWordIdx?: number, prevInkIdx?: number) {
  let wordIdx = Math.floor(Math.random() * STROOP_COLORS.length);
  let inkIdx = Math.floor(Math.random() * STROOP_COLORS.length);
  // Guarantee word & ink color are different for genuine challenge
  while (inkIdx === wordIdx) {
    inkIdx = Math.floor(Math.random() * STROOP_COLORS.length);
  }
  if (prevWordIdx !== undefined && prevInkIdx !== undefined) {
    let guard = 0;
    while (wordIdx === prevWordIdx && inkIdx === prevInkIdx && guard < 10) {
      wordIdx = Math.floor(Math.random() * STROOP_COLORS.length);
      inkIdx = (wordIdx + 1 + Math.floor(Math.random() * (STROOP_COLORS.length - 1))) % STROOP_COLORS.length;
      guard++;
    }
  }
  return { wordIdx, inkIdx };
}

export const ColorReader: React.FC<ColorReaderProps> = ({ entries, settings, onNotify }) => {
  const isKm = settings.language === 'km';

  // Custom saved passages persisted offline in localStorage
  const [customPassages, setCustomPassages] = useState<ReadingPassage[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CUSTOM_PASSAGES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as ReadingPassage[];
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });

  const allPassages = useMemo(
    () => [...DEFAULT_READING_PASSAGES, ...customPassages],
    [customPassages]
  );

  const [activeTab, setActiveTab] = useState<ReaderTab>('passage');
  const [activePassageId, setActivePassageId] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_ACTIVE_PASSAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.passageId) return String(parsed.passageId);
      }
    } catch {
      // Ignore
    }
    return DEFAULT_READING_PASSAGES[0].id;
  });

  const activePassage = useMemo(
    () => allPassages.find((p) => p.id === activePassageId) || allPassages[0],
    [allPassages, activePassageId]
  );

  const [readingText, setReadingText] = useState<string>(activePassage.text);
  const [passageTitleDraft, setPassageTitleDraft] = useState<string>('');
  const [showEditor, setShowEditor] = useState<boolean>(false);

  const [splitMode, setSplitMode] = useState<SplitMode>(activePassage.recommendedSplit);
  const [colorCount, setColorCount] = useState<number>(4);
  const [manualOverrides, setManualOverrides] = useState<Record<number, number>>({});
  const [brushMode, setBrushMode] = useState<boolean>(false);
  const [activeBrushColor, setActiveBrushColor] = useState<number>(0);

  // Filter / spotlight one color group (-1 = show all)
  const [filterColorIndex, setFilterColorIndex] = useState<number>(-1);
  // Optional student assignments mapped to each color index
  const [assignedStudents, setAssignedStudents] = useState<string[]>([]);

  // Pacer & display state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [secondsPerStep, setSecondsPerStep] = useState<number>(2.0);
  const [fontSize, setFontSize] = useState<number>(28);
  const [darkBoard, setDarkBoard] = useState<boolean>(false);
  const [beatSound, setBeatSound] = useState<boolean>(true);
  const [readAloud, setReadAloud] = useState<boolean>(false);

  // Stroop Color Word Game state
  const [stroopMode, setStroopMode] = useState<StroopMode>('ink');
  const [stroopLang, setStroopLang] = useState<'km' | 'en'>('km');
  const [stroopPair, setStroopPair] = useState<{ wordIdx: number; inkIdx: number }>(() =>
    pickRandomStroopPair()
  );
  const [stroopRound, setStroopRound] = useState<number>(1);
  const [stroopAuto, setStroopAuto] = useState<boolean>(false);
  const [stroopSpeed, setStroopSpeed] = useState<number>(2.2);
  const [stroopReveal, setStroopReveal] = useState<boolean>(false);

  const segmentRefs = useRef<Record<number, HTMLElement | null>>({});
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  // Persist custom passages
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM_PASSAGES_KEY, JSON.stringify(customPassages));
    } catch {
      // Ignore quota
    }
  }, [customPassages]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_ACTIVE_PASSAGE_KEY,
        JSON.stringify({ passageId: activePassageId })
      );
    } catch {
      // Ignore
    }
  }, [activePassageId]);

  const stopSpeech = useCallback(() => {
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
  }, [speechSupported]);

  useEffect(() => {
    return () => stopSpeech();
  }, [stopSpeech]);

  const speakText = useCallback(
    (text: string) => {
      if (!readAloud || !speechSupported) return;
      try {
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        const hasKhmer = /[\u1780-\u17FF]/.test(text);
        utt.lang = hasKhmer ? 'km-KH' : 'en-US';
        utt.rate = Math.max(0.65, Math.min(1.35, 1.8 / Math.max(0.8, secondsPerStep)));
        window.speechSynthesis.speak(utt);
      } catch {
        // Silently ignore speech errors in unsupported offline browsers
      }
    },
    [readAloud, secondsPerStep, speechSupported]
  );

  // Build colored segments
  const rawTokens = useMemo(() => splitTextIntoSegments(readingText, splitMode), [readingText, splitMode]);

  const segments: TextSegment[] = useMemo(() => {
    return rawTokens.map((tok, idx) => ({
      id: idx,
      text: tok.text,
      colorIndex: (manualOverrides[idx] ?? idx) % colorCount,
      lineBreakBefore: tok.lineBreakBefore,
    }));
  }, [rawTokens, manualOverrides, colorCount]);

  // Sequence of indices that are currently visible under the active color filter
  const playableIndices = useMemo(() => {
    if (filterColorIndex === -1) return segments.map((s) => s.id);
    return segments.filter((s) => s.colorIndex === filterColorIndex).map((s) => s.id);
  }, [segments, filterColorIndex]);

  // Keep currentIndex valid when segments/filter change
  useEffect(() => {
    if (playableIndices.length === 0) {
      setCurrentIndex(0);
      setIsPlaying(false);
      return;
    }
    if (!playableIndices.includes(currentIndex)) {
      setCurrentIndex(playableIndices[0]);
    }
  }, [playableIndices, currentIndex]);

  const stepNext = useCallback(() => {
    if (playableIndices.length === 0) return;
    const pos = playableIndices.indexOf(currentIndex);
    if (pos === -1 || pos >= playableIndices.length - 1) {
      setIsPlaying(false);
      if (beatSound) {
        playWinFanfare(settingsRef.current.soundPreset, settingsRef.current.soundVolume * 0.85);
      }
      onNotify(isKm ? 'អានចប់អត្ថបទហើយ!' : 'Finished reading passage!');
      return;
    }
    const nextId = playableIndices[pos + 1];
    setCurrentIndex(nextId);
    const nextSeg = segments[nextId];
    if (beatSound) {
      playTickSound(settingsRef.current.soundPreset, settingsRef.current.soundVolume * 0.7);
    }
    if (nextSeg) {
      speakText(nextSeg.text);
    }
  }, [beatSound, currentIndex, isKm, onNotify, playableIndices, segments, speakText]);

  const stepPrev = useCallback(() => {
    if (playableIndices.length === 0) return;
    const pos = playableIndices.indexOf(currentIndex);
    const prevPos = pos <= 0 ? 0 : pos - 1;
    const prevId = playableIndices[prevPos];
    setCurrentIndex(prevId);
    if (beatSound) {
      playTickSound(settingsRef.current.soundPreset, settingsRef.current.soundVolume * 0.65);
    }
    if (segments[prevId]) {
      speakText(segments[prevId].text);
    }
  }, [beatSound, currentIndex, playableIndices, segments, speakText]);

  // Auto-follow timer for passage reading
  useEffect(() => {
    if (!isPlaying || activeTab !== 'passage') return;
    const timer = window.setInterval(() => {
      stepNext();
    }, Math.round(secondsPerStep * 1000));
    return () => window.clearInterval(timer);
  }, [activeTab, isPlaying, secondsPerStep, stepNext]);

  // Auto-advance timer for Stroop color word challenge
  useEffect(() => {
    if (!stroopAuto || activeTab !== 'stroop') return;
    const timer = window.setInterval(() => {
      setStroopReveal(false);
      setStroopPair((prev) => pickRandomStroopPair(prev.wordIdx, prev.inkIdx));
      setStroopRound((r) => r + 1);
      if (beatSound) {
        playAssignChime(settingsRef.current.soundPreset, settingsRef.current.soundVolume * 0.55);
      }
    }, Math.round(stroopSpeed * 1000));
    return () => window.clearInterval(timer);
  }, [activeTab, beatSound, stroopAuto, stroopSpeed]);

  // Scroll highlighted segment into view smoothly during playback
  useEffect(() => {
    if (!isPlaying) return;
    const el = segmentRefs.current[currentIndex];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [currentIndex, isPlaying]);

  // Keyboard navigation shortcuts inside Color Reader
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isInput || showEditor) return;

      if (activeTab === 'passage') {
        if (e.code === 'Space') {
          e.preventDefault();
          handleTogglePlay();
        } else if (e.code === 'ArrowRight') {
          e.preventDefault();
          stepNext();
        } else if (e.code === 'ArrowLeft') {
          e.preventDefault();
          stepPrev();
        }
      } else if (activeTab === 'stroop') {
        if (e.code === 'ArrowRight' || e.code === 'Space') {
          e.preventDefault();
          setStroopReveal(false);
          setStroopPair((prev) => pickRandomStroopPair(prev.wordIdx, prev.inkIdx));
          setStroopRound((r) => r + 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, showEditor, stepNext, stepPrev, playableIndices, currentIndex, isPlaying, beatSound, segments, speakText, stopSpeech]);

  const handleSelectPassage = (passage: ReadingPassage) => {
    setIsPlaying(false);
    stopSpeech();
    setActivePassageId(passage.id);
    setReadingText(passage.text);
    setSplitMode(passage.recommendedSplit);
    setManualOverrides({});
    setFilterColorIndex(-1);
    setCurrentIndex(0);
    setShowEditor(false);
  };

  const handleSaveCustomPassage = () => {
    const cleaned = readingText.trim();
    if (!cleaned) {
      onNotify(isKm ? 'សូមបញ្ចូលអត្ថបទជាមុនសិន!' : 'Please enter reading text first.');
      return;
    }
    const label =
      passageTitleDraft.trim() ||
      cleaned.split(/\r?\n/)[0].slice(0, 28) ||
      (isKm ? 'អត្ថបទផ្ទាល់ខ្លួន' : 'Custom Passage');
    const newId = `custom-${Date.now()}`;
    const hasKhmer = /[\u1780-\u17FF]/.test(cleaned);
    const created: ReadingPassage = {
      id: newId,
      titleKm: label,
      titleEn: label,
      lang: hasKhmer ? 'km' : 'en',
      recommendedSplit: splitMode,
      text: cleaned,
      isCustom: true,
    };
    setCustomPassages((prev) => [created, ...prev]);
    setActivePassageId(newId);
    setPassageTitleDraft('');
    setShowEditor(false);
    setManualOverrides({});
    setCurrentIndex(0);
    onNotify(isKm ? `បានរក្សាទុកអត្ថបទ "${label}"!` : `Saved "${label}" for offline use.`);
  };

  const handleDeleteCustomPassage = (id: string) => {
    setCustomPassages((prev) => prev.filter((p) => p.id !== id));
    if (activePassageId === id) {
      handleSelectPassage(DEFAULT_READING_PASSAGES[0]);
    }
  };

  const handleAssignStudents = () => {
    const pool = entries.filter((e) => !e.hidden).map((e) => e.label);
    const source = pool.length > 0 ? pool : entries.map((e) => e.label);
    if (source.length === 0) {
      onNotify(isKm ? 'មិនទាន់មានឈ្មោះសិស្សក្នុងបញ្ជីទេ!' : 'Add students in the Inputs panel first.');
      return;
    }
    const shuffled = [...source];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setAssignedStudents(shuffled.slice(0, colorCount));
    if (beatSound) {
      playAssignChime(settings.soundPreset, settings.soundVolume * 0.8);
    }
    onNotify(
      isKm
        ? `បានភ្ជាប់ឈ្មោះសិស្ស ${Math.min(colorCount, shuffled.length)} នាក់ទៅតាមពណ៌!`
        : `Assigned ${Math.min(colorCount, shuffled.length)} students to colors!`
    );
  };

  const handleTogglePlay = () => {
    if (playableIndices.length === 0) return;
    if (isPlaying) {
      setIsPlaying(false);
      stopSpeech();
    } else {
      const pos = playableIndices.indexOf(currentIndex);
      const startIdx = pos === playableIndices.length - 1 ? playableIndices[0] : currentIndex;
      setCurrentIndex(startIdx);
      setIsPlaying(true);
      if (beatSound) {
        playTickSound(settings.soundPreset, settings.soundVolume * 0.7);
      }
      if (segments[startIdx]) {
        speakText(segments[startIdx].text);
      }
    }
  };

  const handleSegmentClick = (seg: TextSegment) => {
    if (brushMode) {
      setManualOverrides((prev) => ({ ...prev, [seg.id]: activeBrushColor }));
      if (beatSound) {
        playTickSound(settings.soundPreset, settings.soundVolume * 0.45);
      }
      return;
    }
    setCurrentIndex(seg.id);
    if (beatSound) {
      playTickSound(settings.soundPreset, settings.soundVolume * 0.65);
    }
    speakText(seg.text);
  };

  const activeColorsSlice = READING_COLORS.slice(0, colorCount);
  const currentPositionNumber = Math.max(1, playableIndices.indexOf(currentIndex) + 1);
  const stroopWordItem = STROOP_COLORS[stroopPair.wordIdx];
  const stroopInkItem = STROOP_COLORS[stroopPair.inkIdx];
  const stroopAnswerItem = stroopMode === 'ink' ? stroopInkItem : stroopWordItem;

  return (
    <div className="w-full max-w-5xl flex flex-col gap-4">
      {/* Top Sub-Mode Segmented Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-[#CED7C6] rounded-lg">
          <button
            type="button"
            onClick={() => {
              setStroopAuto(false);
              setActiveTab('passage');
            }}
            className={`min-h-[40px] px-4 py-1.5 text-sm font-semibold rounded-md flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'passage'
                ? 'bg-[#245308] text-white shadow-sm'
                : 'text-[#2B3325] hover:text-[#181C16]'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>{isKm ? 'អានអត្ថបទតាមពណ៌' : 'Color-Guided Reading'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              stopSpeech();
              setActiveTab('stroop');
            }}
            className={`min-h-[40px] px-4 py-1.5 text-sm font-semibold rounded-md flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'stroop'
                ? 'bg-[#245308] text-white shadow-sm'
                : 'text-[#2B3325] hover:text-[#181C16]'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>{isKm ? 'ហ្គេមអានពណ៌' : 'Color Word Game'}</span>
          </button>
        </div>

        {/* Shared Surface Contrast & Audio toggles */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setBeatSound((v) => !v)}
            className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded border flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              beatSound
                ? 'bg-white text-[#245308] border-[#96A38C]'
                : 'bg-[#EEF2EA] text-[#64705B] border-[#CBD3C4]'
            }`}
            title={isKm ? 'សំឡេងចង្វាក់អាន' : 'Reading beat sound'}
          >
            {beatSound ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{isKm ? 'ចង្វាក់' : 'Beat'}</span>
          </button>

          <button
            type="button"
            onClick={() => setDarkBoard((v) => !v)}
            className="min-h-[40px] px-3 py-1.5 text-xs font-semibold bg-white hover:bg-[#F7FAF4] text-[#1E231B] border border-[#96A38C] rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {darkBoard ? <Sun className="w-4 h-4 text-[#D97706]" /> : <Moon className="w-4 h-4 text-[#37412F]" />}
            <span>
              {darkBoard
                ? isKm
                  ? 'ផ្ទៃស'
                  : 'Light Paper'
                : isKm
                  ? 'ក្តារខៀន'
                  : 'Chalkboard'}
            </span>
          </button>
        </div>
      </div>

      {activeTab === 'passage' ? (
        <>
          {/* Lesson Selector & Edit Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#CBD3C4] rounded-xl p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {allPassages.map((p) => {
                const isSelected = p.id === activePassageId;
                return (
                  <div key={p.id} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => handleSelectPassage(p)}
                      className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? 'bg-[#245308] text-white'
                          : 'bg-[#F2F5EE] text-[#2F3929] hover:bg-[#E4EBDC]'
                      }`}
                    >
                      {isKm ? p.titleKm : p.titleEn}
                    </button>
                    {p.isCustom && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomPassage(p.id)}
                        title={isKm ? 'លុបអត្ថបទ' : 'Delete custom passage'}
                        className="ml-0.5 p-1.5 text-[#991B1B] hover:bg-red-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                stopSpeech();
                setShowEditor((v) => !v);
              }}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-md border flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                showEditor
                  ? 'bg-[#F7B917] text-[#181C16] border-[#D99F0E]'
                  : 'bg-white text-[#245308] border-[#96A38C] hover:bg-[#F5F8F2]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showEditor ? (isKm ? 'បិទកន្លែងកែ' : 'Close Editor') : (isKm ? 'បញ្ចូល / កែអត្ថបទ' : 'Edit / Paste Text')}</span>
            </button>
          </div>

          {/* Inline Custom Text Editor */}
          {showEditor && (
            <div className="bg-white border border-[#96A38C] rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={passageTitleDraft}
                  onChange={(e) => setPassageTitleDraft(e.target.value)}
                  placeholder={isKm ? 'ចំណងជើងមេរៀន (ឧ. មេរៀនទី២)...' : 'Lesson title (optional)...'}
                  className="flex-1 min-w-[200px] px-3 py-2 text-sm bg-[#F8FAF6] border border-[#CBD3C4] rounded focus:outline-none focus:border-[#245308]"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomPassage}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#245308] hover:bg-[#1B4006] text-white rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isKm ? 'រក្សាទុកអត្ថបទ' : 'Save Offline'}</span>
                </button>
              </div>
              <textarea
                rows={5}
                value={readingText}
                onChange={(e) => {
                  setReadingText(e.target.value);
                  setManualOverrides({});
                  setCurrentIndex(0);
                }}
                placeholder={
                  isKm
                    ? 'បិទភ្ជាប់ ឬវាយអត្ថបទខ្មែរ ឬអង់គ្លេសនៅទីនេះ (១ ជួរ = ១ ពណ៌)...'
                    : 'Paste or type Khmer or English lesson text here...'
                }
                className="w-full p-3 text-base leading-relaxed bg-[#F8FAF6] border border-[#CBD3C4] rounded focus:outline-none focus:border-[#245308]"
              />
            </div>
          )}

          {/* Reading Controls Deck */}
          <div className="bg-white border border-[#CBD3C4] rounded-xl p-4 space-y-3.5">
            {/* Primary Playback Row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  disabled={playableIndices.length === 0}
                  className={`min-h-[42px] px-5 py-2 rounded-md font-semibold text-sm flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-45 ${
                    isPlaying
                      ? 'bg-[#DC2626] hover:bg-[#B91C1C] text-white'
                      : 'bg-[#245308] hover:bg-[#1B4006] text-white'
                  }`}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>
                    {isPlaying
                      ? isKm
                        ? 'ផ្អាក'
                        : 'Pause'
                      : isKm
                        ? 'ចាប់ផ្តើមអាន'
                        : 'Start Reading'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={stepPrev}
                  aria-label={isKm ? 'ថយក្រោយ' : 'Previous'}
                  className="min-h-[42px] min-w-[42px] px-2.5 bg-[#F2F5EE] hover:bg-[#E4EBDC] text-[#1E231B] rounded-md flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={stepNext}
                  aria-label={isKm ? 'បន្ទាប់' : 'Next'}
                  className="min-h-[42px] min-w-[42px] px-2.5 bg-[#F2F5EE] hover:bg-[#E4EBDC] text-[#1E231B] rounded-md flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    stopSpeech();
                    setCurrentIndex(playableIndices[0] ?? 0);
                  }}
                  title={isKm ? 'ចាប់ផ្តើមឡើងវិញ' : 'Restart'}
                  className="min-h-[42px] min-w-[42px] px-2.5 bg-[#F2F5EE] hover:bg-[#E4EBDC] text-[#1E231B] rounded-md flex items-center justify-center cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>

                {speechSupported && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextVal = !readAloud;
                      setReadAloud(nextVal);
                      if (!nextVal) stopSpeech();
                    }}
                    className={`min-h-[42px] px-3 py-2 text-xs font-semibold rounded-md border cursor-pointer whitespace-nowrap ${
                      readAloud
                        ? 'bg-[#F7B917] text-[#181C16] border-[#D99F0E]'
                        : 'bg-white text-[#4C5744] border-[#CBD3C4] hover:bg-[#F5F8F2]'
                    }`}
                  >
                    {readAloud
                      ? isKm
                        ? 'អានឮ៖ បើក'
                        : 'Voice: On'
                      : isKm
                        ? 'អានឮ៖ បិទ'
                        : 'Voice: Off'}
                  </button>
                )}
              </div>

              <div className="text-xs font-medium text-[#4C5744] font-mono-num whitespace-nowrap">
                {playableIndices.length > 0
                  ? `${currentPositionNumber} / ${playableIndices.length}`
                  : '0 / 0'}
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{isKm ? 'Arrow ← → ដើម្បីផ្លាស់ទី' : 'Use ← → keys'}</span>
              </div>
            </div>

            {/* Split Mode, Speed Slider & Font Size Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-[#E5EAE0] items-end">
              {/* Split Mode + Brush */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-[#4C5744]">
                  <span>{isKm ? 'បែងចែកពណ៌តាម' : 'Color By'}</span>
                  <button
                    type="button"
                    onClick={() => setBrushMode((v) => !v)}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                      brushMode
                        ? 'bg-[#F7B917] text-[#181C16]'
                        : 'text-[#245308] hover:bg-[#EEF3E8]'
                    }`}
                  >
                    <Paintbrush className="w-3 h-3" />
                    <span>{isKm ? 'លាបពណ៌ដោយដៃ' : 'Paint Brush'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2F5EE] rounded-md">
                  {([
                    { id: 'line', km: 'តាមជួរ', en: 'Line' },
                    { id: 'sentence', km: 'ប្រយោគ', en: 'Sentence' },
                    { id: 'word', km: 'តាមពាក្យ', en: 'Word' },
                  ] as const).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSplitMode(m.id);
                        setManualOverrides({});
                        setCurrentIndex(0);
                      }}
                      className={`py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                        splitMode === m.id
                          ? 'bg-white text-[#245308] shadow-xs'
                          : 'text-[#55614C] hover:text-[#181C16]'
                      }`}
                    >
                      {isKm ? m.km : m.en}
                    </button>
                  ))}
                </div>
              </div>

              {/* Speed Slider */}
              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-[#4C5744]">
                  <span>{isKm ? 'ល្បឿនអាន' : 'Reading Pace'}</span>
                  <span className="font-mono-num font-semibold text-[#181C16]">
                    {secondsPerStep.toFixed(1)}s
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={5.0}
                  step={0.1}
                  value={secondsPerStep}
                  onChange={(e) => setSecondsPerStep(Number(e.target.value))}
                  className="w-full accent-[#245308] cursor-pointer"
                />
                <div className="flex justify-between gap-1 text-[11px]">
                  {[
                    { label: isKm ? 'លឿន' : 'Fast', val: 0.9 },
                    { label: isKm ? 'មធ្យម' : 'Normal', val: 2.0 },
                    { label: isKm ? 'យឺត' : 'Slow', val: 3.4 },
                  ].map((p) => (
                    <button
                      key={p.val}
                      type="button"
                      onClick={() => setSecondsPerStep(p.val)}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        Math.abs(secondsPerStep - p.val) < 0.05
                          ? 'bg-[#EEF3E8] text-[#245308] font-semibold'
                          : 'text-[#64705B] hover:text-[#181C16]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </label>

              {/* Font Size Slider */}
              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-[#4C5744]">
                  <span>{isKm ? 'ទំហំអក្សរ' : 'Text Size'}</span>
                  <span className="font-mono-num font-semibold text-[#181C16]">
                    {fontSize}px
                  </span>
                </div>
                <input
                  type="range"
                  min={18}
                  max={52}
                  step={2}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-full accent-[#245308] cursor-pointer"
                />
                <div className="flex items-center justify-between text-[11px] text-[#64705B]">
                  <span>{isKm ? 'ចំនួនពណ៌' : 'Colors'}:</span>
                  <div className="flex gap-1">
                    {[2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          setColorCount(n);
                          if (filterColorIndex >= n) setFilterColorIndex(-1);
                          if (activeBrushColor >= n) setActiveBrushColor(0);
                        }}
                        className={`w-6 h-6 rounded text-xs font-mono-num font-semibold cursor-pointer ${
                          colorCount === n
                            ? 'bg-[#245308] text-white'
                            : 'bg-[#F2F5EE] text-[#37412F] hover:bg-[#E4EBDC]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </label>
            </div>

            {/* Color Legend / Filter / Student Assignment Bar */}
            <div className="pt-3 border-t border-[#E5EAE0] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilterColorIndex(-1)}
                  className={`min-h-[36px] px-3 py-1 text-xs font-semibold rounded-md border cursor-pointer whitespace-nowrap ${
                    filterColorIndex === -1
                      ? 'bg-[#181C16] text-white border-[#181C16]'
                      : 'bg-white text-[#37412F] border-[#CBD3C4] hover:bg-[#F5F8F2]'
                  }`}
                >
                  {isKm ? 'ទាំងអស់' : 'All'}
                </button>

                {activeColorsSlice.map((col, idx) => {
                  const isFiltered = filterColorIndex === idx;
                  const isBrushSelected = brushMode && activeBrushColor === idx;
                  const student = assignedStudents[idx];
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => {
                        if (brushMode) {
                          setActiveBrushColor(idx);
                        } else {
                          setFilterColorIndex((curr) => (curr === idx ? -1 : idx));
                        }
                      }}
                      className="min-h-[36px] px-3 py-1 text-xs font-semibold rounded-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-transform active:scale-95"
                      style={{
                        backgroundColor: isFiltered || isBrushSelected ? col.hex : col.tintBg,
                        color: isFiltered || isBrushSelected ? col.onSolid : col.hex,
                        border: `1.5px solid ${col.hex}`,
                        boxShadow: isBrushSelected ? `0 0 0 2px #F7B917` : undefined,
                      }}
                    >
                      <span>{isKm ? col.nameKm : col.nameEn}</span>
                      {student && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="max-w-[96px] truncate font-medium">{student}</span>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                {Object.keys(manualOverrides).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setManualOverrides({})}
                    className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-[#55614C] hover:bg-[#F2F5EE] rounded cursor-pointer whitespace-nowrap"
                  >
                    {isKm ? 'កំណត់ពណ៌ដើមវិញ' : 'Reset Colors'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAssignStudents}
                  className="min-h-[36px] px-3 py-1 text-xs font-semibold bg-[#F7B917] hover:bg-[#eab015] text-[#181C16] border border-[#D99F0E] rounded-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{isKm ? 'ភ្ជាប់ឈ្មោះសិស្ស' : 'Assign Students'}</span>
                </button>
              </div>
            </div>

            {brushMode && (
              <p className="text-xs text-[#245308] bg-[#EEF5E7] border border-[#C6D6B7] rounded-md px-3 py-2">
                {isKm
                  ? 'របៀបលាបពណ៌កំពុងបើក៖ ជ្រើសពណ៌ខាងលើ រួចចុចលើជួរ ឬពាក្យណាមួយដើម្បីផ្លាស់ប្តូរពណ៌។'
                  : 'Brush mode active: pick a color above, then click any line or word below to repaint it.'}
              </p>
            )}
          </div>

          {/* Primary Color-Coded Reading Stage */}
          <div
            className={`rounded-xl border p-6 sm:p-8 min-h-[320px] transition-colors ${
              darkBoard
                ? 'bg-[#16201A] border-[#2E3F35] text-[#F4F7F5]'
                : 'bg-white border-[#CBD3C4] text-[#181C16]'
            }`}
          >
            {segments.length === 0 ? (
              <div className="h-[240px] flex flex-col items-center justify-center text-center gap-3 text-sm opacity-75">
                <BookOpen className="w-8 h-8" />
                <p>
                  {isKm
                    ? 'មិនទាន់មានអត្ថបទទេ។ សូមចុច "បញ្ចូល / កែអត្ថបទ" ដើម្បីចាប់ផ្តើម។'
                    : 'No reading text yet. Click "Edit / Paste Text" above to begin.'}
                </p>
              </div>
            ) : splitMode === 'line' ? (
              <div className="flex flex-col gap-3">
                {segments.map((seg) => {
                  const col = activeColorsSlice[seg.colorIndex] || READING_COLORS[0];
                  const isCurrent = seg.id === currentIndex;
                  const isDimmed = filterColorIndex !== -1 && seg.colorIndex !== filterColorIndex;
                  const student = assignedStudents[seg.colorIndex];
                  return (
                    <button
                      key={seg.id}
                      type="button"
                      ref={(el) => {
                        segmentRefs.current[seg.id] = el;
                      }}
                      onClick={() => handleSegmentClick(seg)}
                      className={`text-left w-full rounded-lg px-4 py-3.5 transition-all cursor-pointer border ${
                        isDimmed ? 'opacity-20' : 'opacity-100'
                      }`}
                      style={{
                        backgroundColor: isCurrent
                          ? darkBoard
                            ? col.darkBg
                            : col.tintBg
                          : darkBoard
                            ? 'rgba(255,255,255,0.03)'
                            : '#FAFBF9',
                        borderColor: isCurrent
                          ? darkBoard
                            ? col.darkHex
                            : col.hex
                          : darkBoard
                            ? 'rgba(255,255,255,0.1)'
                            : '#E2E7DD',
                        boxShadow: isCurrent
                          ? `0 0 0 2px ${darkBoard ? col.darkHex : col.hex}`
                          : undefined,
                        color: darkBoard ? col.darkHex : col.hex,
                        fontSize: `${fontSize}px`,
                        lineHeight: 1.55,
                        transform: isCurrent ? 'scale(1.01)' : 'scale(1)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="font-semibold flex-1">{seg.text}</span>
                        <span
                          className="text-xs font-medium whitespace-nowrap shrink-0 mt-1.5 opacity-80"
                          style={{ color: darkBoard ? '#D1DDD6' : '#4C5744' }}
                        >
                          {isKm ? col.nameKm : col.nameEn}
                          {student ? ` · ${student}` : ''}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 leading-relaxed">
                {segments.map((seg) => {
                  const col = activeColorsSlice[seg.colorIndex] || READING_COLORS[0];
                  const isCurrent = seg.id === currentIndex;
                  const isDimmed = filterColorIndex !== -1 && seg.colorIndex !== filterColorIndex;
                  return (
                    <React.Fragment key={seg.id}>
                      {seg.lineBreakBefore && <div className="w-full h-1.5" aria-hidden="true" />}
                      <button
                        type="button"
                        ref={(el) => {
                          segmentRefs.current[seg.id] = el;
                        }}
                        onClick={() => handleSegmentClick(seg)}
                        className={`rounded-md px-3 py-1.5 font-semibold transition-all cursor-pointer border ${
                          isDimmed ? 'opacity-20' : 'opacity-100'
                        }`}
                        style={{
                          backgroundColor: isCurrent
                            ? col.hex
                            : darkBoard
                              ? col.darkBg
                              : col.tintBg,
                          color: isCurrent
                            ? col.onSolid
                            : darkBoard
                              ? col.darkHex
                              : col.hex,
                          borderColor: darkBoard ? col.darkHex : col.hex,
                          fontSize: `${fontSize}px`,
                          lineHeight: 1.45,
                          transform: isCurrent ? 'scale(1.06)' : 'scale(1)',
                          boxShadow: isCurrent ? `0 6px 16px rgba(0,0,0,0.16)` : undefined,
                        }}
                      >
                        {seg.text}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        /* ─── Stroop Color Word Warm-Up Game ─── */
        <div className="space-y-4">
          <div className="bg-white border border-[#CBD3C4] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-1 bg-[#F2F5EE] rounded-md gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setStroopMode('ink');
                    setStroopReveal(false);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                    stroopMode === 'ink'
                      ? 'bg-[#245308] text-white'
                      : 'text-[#4C5744] hover:text-[#181C16]'
                  }`}
                >
                  {isKm ? 'អានពណ៌ទឹកថ្នាំ' : 'Say Ink Color'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStroopMode('word');
                    setStroopReveal(false);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                    stroopMode === 'word'
                      ? 'bg-[#245308] text-white'
                      : 'text-[#4C5744] hover:text-[#181C16]'
                  }`}
                >
                  {isKm ? 'អានពាក្យ' : 'Read Word'}
                </button>
              </div>

              <div className="inline-flex p-1 bg-[#F2F5EE] rounded-md gap-1">
                <button
                  type="button"
                  onClick={() => setStroopLang('km')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                    stroopLang === 'km' ? 'bg-white text-[#245308] shadow-xs' : 'text-[#55614C]'
                  }`}
                >
                  ខ្មែរ
                </button>
                <button
                  type="button"
                  onClick={() => setStroopLang('en')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer whitespace-nowrap ${
                    stroopLang === 'en' ? 'bg-white text-[#245308] shadow-xs' : 'text-[#55614C]'
                  }`}
                >
                  EN
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs text-[#4C5744]">
                <span>{isKm ? 'ល្បឿន' : 'Pace'}</span>
                <input
                  type="range"
                  min={1.0}
                  max={5.0}
                  step={0.2}
                  value={stroopSpeed}
                  onChange={(e) => setStroopSpeed(Number(e.target.value))}
                  className="w-24 accent-[#245308] cursor-pointer"
                />
                <span className="font-mono-num font-semibold text-[#181C16]">
                  {stroopSpeed.toFixed(1)}s
                </span>
              </label>

              <span className="text-xs font-medium text-[#55614C] font-mono-num whitespace-nowrap">
                {isKm ? `ជុំទី ${stroopRound}` : `Round ${stroopRound}`}
              </span>
            </div>
          </div>

          <div
            className={`rounded-xl border min-h-[380px] p-8 flex flex-col items-center justify-center text-center gap-6 transition-colors ${
              darkBoard
                ? 'bg-[#16201A] border-[#2E3F35] text-white'
                : 'bg-white border-[#CBD3C4] text-[#181C16]'
            }`}
          >
            <p className={`text-sm font-medium ${darkBoard ? 'text-[#B9C7BE]' : 'text-[#55614C]'}`}>
              {stroopMode === 'ink'
                ? isKm
                  ? 'ប្រាប់ពណ៌អក្សរ (កុំអានពាក្យ!)'
                  : 'Say the ink color aloud (do not read the word!)'
                : isKm
                  ? 'អានពាក្យឱ្យបានលឿន (កុំច្រឡំពណ៌!)'
                  : 'Read the word aloud quickly!'}
            </p>

            <div
              className="font-display font-bold select-none leading-tight tracking-tight"
              style={{
                fontSize: 'clamp(3.2rem, 11vw, 7rem)',
                color: darkBoard ? stroopInkItem.darkHex : stroopInkItem.hex,
              }}
            >
              {stroopLang === 'km' ? stroopWordItem.nameKm : stroopWordItem.nameEn}
            </div>

            {stroopReveal && (
              <div
                className="text-lg font-semibold px-4 py-1.5 rounded-md border"
                style={{
                  borderColor: darkBoard ? stroopAnswerItem.darkHex : stroopAnswerItem.hex,
                  color: darkBoard ? stroopAnswerItem.darkHex : stroopAnswerItem.hex,
                }}
              >
                {isKm ? 'ចម្លើយ៖ ' : 'Answer: '}
                {stroopLang === 'km' ? stroopAnswerItem.nameKm : stroopAnswerItem.nameEn}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setStroopReveal(false);
                  setStroopPair((prev) => pickRandomStroopPair(prev.wordIdx, prev.inkIdx));
                  setStroopRound((r) => r + 1);
                  if (beatSound) {
                    playTickSound(settings.soundPreset, settings.soundVolume * 0.7);
                  }
                }}
                className="min-h-[44px] px-6 py-2.5 rounded-md font-semibold text-sm bg-[#245308] hover:bg-[#1B4006] text-white cursor-pointer whitespace-nowrap"
              >
                {isKm ? 'ពាក្យបន្ទាប់' : 'Next Word'}
              </button>

              <button
                type="button"
                onClick={() => setStroopAuto((v) => !v)}
                className={`min-h-[44px] px-5 py-2.5 rounded-md font-semibold text-sm border flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                  stroopAuto
                    ? 'bg-[#DC2626] text-white border-[#B91C1C]'
                    : 'bg-[#F7B917] hover:bg-[#eab015] text-[#181C16] border-[#D99F0E]'
                }`}
              >
                {stroopAuto ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>
                  {stroopAuto
                    ? isKm
                      ? 'បញ្ឈប់អូតូ'
                      : 'Stop Auto'
                    : isKm
                      ? 'ប្តូរអូតូ'
                      : 'Auto Cycle'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStroopReveal((v) => !v)}
                className="min-h-[44px] px-4 py-2.5 rounded-md font-semibold text-sm bg-[#F2F5EE] hover:bg-[#E4EBDC] text-[#1E231B] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Eye className="w-4 h-4" />
                <span>{stroopReveal ? (isKm ? 'លាក់ចម្លើយ' : 'Hide Answer') : (isKm ? 'បង្ហាញចម្លើយ' : 'Show Answer')}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStroopAuto(false);
                  setStroopRound(1);
                  setStroopReveal(false);
                  setStroopPair(pickRandomStroopPair());
                }}
                title={isKm ? 'ចាប់ផ្តើមឡើងវិញ' : 'Reset'}
                className="min-h-[44px] min-w-[44px] px-3 bg-[#F2F5EE] hover:bg-[#E4EBDC] text-[#1E231B] rounded-md flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
