import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, BookOpen, Check, ClipboardList, Eye, EyeOff, Fish, Gamepad2, Grid3x3, Layers, Pencil, Sparkles, Timer, Users } from 'lucide-react';
import {
  CLASS_11D_NAMES,
  DEFAULT_SETTINGS,
  TOOL_DEFINITIONS,
  WHEEL_THEMES,
  createEntryId,
  getDefaultWheelForTool,
  makeEntries,
} from './data/presets';
import {
  SavedWheel,
  SpinResult,
  ToolId,
  WheelEntry,
  WheelSettings,
} from './types/wheel';
import { TopBar } from './components/TopBar';
import { WheelCanvas } from './components/WheelCanvas';
import { SidePanel } from './components/SidePanel';
import { AutoSpinPace, TeamBoard, TeamGroup } from './components/TeamBoard';
import { FishingPond } from './components/FishingPond';
import { ColorReader } from './components/ColorReader';
import { StopwatchTimer } from './components/StopwatchTimer';
import { MentiPoll } from './components/MentiPoll';
import { KahootStudio } from './components/KahootStudio';
import { GoogleFormBuilder } from './components/GoogleFormBuilder';
import { CardFlipGame } from './components/CardFlipGame';
import { WaygroundStudio } from './components/WaygroundStudio';
import { BaamboozleStudio } from './components/BaamboozleStudio';
import {
  AllToolsModal,
  FileModal,
  NewWheelModal,
  SettingsModal,
  ShareModal,
  WinnerModal,
} from './components/Modals';
import { launchConfetti } from './utils/confetti';
import { decodeWheelFromUrl, downloadTextFile } from './utils/share';
import { TeamVideoRecorder } from './utils/videoRecorder';
import { OfflineIndicator } from './components/PWAStatus';
import { buildPortableOfflineHtml } from './utils/exportOfflineHtml';

const STORAGE_SETTINGS_KEY = 'pw_settings_v1';
const STORAGE_SAVED_WHEELS_KEY = 'pw_saved_wheels_v1';
const STORAGE_CURRENT_KEY = 'pw_current_state_v1';

function buildEmptyTeams(count: number, lang: 'en' | 'km', existingNames?: string[]): TeamGroup[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `team-${idx + 1}`,
    name: existingNames?.[idx] || (lang === 'km' ? `ក្រុម ${idx + 1}` : `Team ${idx + 1}`),
    members: [],
  }));
}

const PACE_CONFIG: Record<AutoSpinPace, { spinSec: number; spotlightMs: number }> = {
  fast: { spinSec: 0.9, spotlightMs: 380 },
  normal: { spinSec: 1.6, spotlightMs: 620 },
  dramatic: { spinSec: 2.6, spotlightMs: 880 },
};

export default function App() {
  // Initialize from URL share param first, else localStorage, else default 11 D class
  const initialData = useMemo(() => {
    const shared = decodeWheelFromUrl();
    if (shared) return shared;
    try {
      const raw = localStorage.getItem(STORAGE_CURRENT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.entries)) {
          return {
            title: String(parsed.title || '11 D'),
            toolId: (parsed.toolId as ToolId) || 'picker',
            entries: parsed.entries as WheelEntry[],
          };
        }
      }
    } catch {
      // Ignore storage error
    }
    return {
      title: '11 D',
      toolId: 'picker' as ToolId,
      entries: makeEntries(CLASS_11D_NAMES),
    };
  }, []);

  const initialPollCode = useMemo(() => {
    if (typeof window === 'undefined') return null;
    try {
      const code = new URLSearchParams(window.location.search).get('poll');
      return code ? code.trim().toUpperCase() : null;
    } catch {
      return null;
    }
  }, []);

  const initialKahootPin = useMemo(() => {
    if (typeof window === 'undefined') return null;
    try {
      const pin = new URLSearchParams(window.location.search).get('kahoot');
      return pin ? pin.trim() : null;
    } catch {
      return null;
    }
  }, []);

  const initialFormCode = useMemo(() => {
    if (typeof window === 'undefined') return null;
    try {
      const code = new URLSearchParams(window.location.search).get('form');
      return code ? code.trim() : null;
    } catch {
      return null;
    }
  }, []);

  const initialWaygroundCode = useMemo(() => {
    if (typeof window === 'undefined') return null;
    try {
      const code = new URLSearchParams(window.location.search).get('wayground');
      return code ? code.trim() : null;
    } catch {
      return null;
    }
  }, []);

  const initialBaamboozleCode = useMemo(() => {
    if (typeof window === 'undefined') return null;
    try {
      const code = new URLSearchParams(window.location.search).get('baamboozle');
      return code ? code.trim() : null;
    } catch {
      return null;
    }
  }, []);

  const [activeTool, setActiveTool] = useState<ToolId>(
    initialBaamboozleCode
      ? 'baamboozle'
      : initialWaygroundCode
        ? 'wayground'
        : initialFormCode
          ? 'forms'
          : initialKahootPin
            ? 'kahoot'
            : initialPollCode
              ? 'menti'
              : initialData.toolId
  );
  const [title, setTitle] = useState<string>(
    initialBaamboozleCode
      ? 'Baamboozle'
      : initialWaygroundCode
        ? 'Wayground'
        : initialFormCode
          ? 'Exit Ticket'
          : initialKahootPin
            ? 'ហ្គេមសំណួរ Kahoot!'
            : initialPollCode
              ? 'ស្ទង់មតិ Menti'
              : initialData.title
  );
  const [entries, setEntries] = useState<WheelEntry[]>(initialData.entries);
  const [editingTitle, setEditingTitle] = useState(false);

  const [settings, setSettings] = useState<WheelSettings>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (raw) return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      // Ignore
    }
    return DEFAULT_SETTINGS;
  });

  const [savedWheels, setSavedWheels] = useState<SavedWheel[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED_WHEELS_KEY);
      if (raw) return JSON.parse(raw) as SavedWheel[];
    } catch {
      // Ignore
    }
    return [];
  });

  const [results, setResults] = useState<SpinResult[]>([]);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinTrigger, setSpinTrigger] = useState(0);
  const [winner, setWinner] = useState<WheelEntry | null>(null);
  const [activeModal, setActiveModal] = useState<
    'none' | 'new' | 'file' | 'settings' | 'share' | 'allTools'
  >('none');
  const [isPanelOpen, setIsPanelOpen] = useState(!initialPollCode && !initialFormCode && !initialWaygroundCode && !initialBaamboozleCode);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [flagQuizScore, setFlagQuizScore] = useState({ correct: 0, total: 0 });
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Team Splitter & Video-style Sequential Auto-Spin State
  const [splitMode, setSplitMode] = useState<'byTeams' | 'bySize'>('byTeams');
  const [teamCount, setTeamCount] = useState<number>(4);
  const [teamSize, setTeamSize] = useState<number>(4);
  const [teams, setTeams] = useState<TeamGroup[]>(() =>
    buildEmptyTeams(4, settings.language)
  );
  const [nextTeamIndex, setNextTeamIndex] = useState<number>(0);
  const [lastAssignedTeamIndex, setLastAssignedTeamIndex] = useState<number | null>(null);
  const [lastAssignedMemberId, setLastAssignedMemberId] = useState<string | null>(null);
  const [autoSpinActive, setAutoSpinActive] = useState<boolean>(false);
  const [autoSpinPace, setAutoSpinPace] = useState<AutoSpinPace>('fast');
  const [isRecordingVideo, setIsRecordingVideo] = useState<boolean>(false);
  const [teamSpotlight, setTeamSpotlight] = useState<{
    name: string;
    teamName: string;
    color: string;
  } | null>(null);

  // Fishing Pond Mode State
  const [autoFishActive, setAutoFishActive] = useState<boolean>(false);
  const [hideCaughtFish, setHideCaughtFish] = useState<boolean>(true);
  const [fishingCastTrigger, setFishingCastTrigger] = useState<number>(0);
  const [fishingCatchCount, setFishingCatchCount] = useState<number>(0);
  const [fishingSpotlight, setFishingSpotlight] = useState<{
    name: string;
    catchNumber: number;
    color: string;
  } | null>(null);

  const autoFishActiveRef = useRef(autoFishActive);
  autoFishActiveRef.current = autoFishActive;
  const hideCaughtFishRef = useRef(hideCaughtFish);
  hideCaughtFishRef.current = hideCaughtFish;
  const fishingCatchCountRef = useRef(fishingCatchCount);
  fishingCatchCountRef.current = fishingCatchCount;
  const autoFishTimerRef = useRef<number | null>(null);

  const autoSpinActiveRef = useRef(autoSpinActive);
  autoSpinActiveRef.current = autoSpinActive;
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  const teamsRef = useRef(teams);
  teamsRef.current = teams;
  const nextTeamIndexRef = useRef(nextTeamIndex);
  nextTeamIndexRef.current = nextTeamIndex;
  const autoSpinTimerRef = useRef<number | null>(null);
  const confettiCanvasRef = useRef<HTMLCanvasElement>(null);
  const wheelCanvasElRef = useRef<HTMLCanvasElement | null>(null);
  const videoRecorderRef = useRef<TeamVideoRecorder | null>(null);
  const videoStateRef = useRef({
    title,
    teams,
    colors: WHEEL_THEMES[0].colors,
    spotlight: teamSpotlight,
    totalAssigned: 0,
    totalEntries: entries.length,
    nextTeamName: '',
  });

  const clearAutoSpinTimer = useCallback(() => {
    if (autoSpinTimerRef.current !== null) {
      window.clearTimeout(autoSpinTimerRef.current);
      autoSpinTimerRef.current = null;
    }
  }, []);

  const clearAutoFishTimer = useCallback(() => {
    if (autoFishTimerRef.current !== null) {
      window.clearTimeout(autoFishTimerRef.current);
      autoFishTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearAutoSpinTimer();
      clearAutoFishTimer();
      videoRecorderRef.current?.stop();
    };
  }, [clearAutoFishTimer, clearAutoSpinTimer]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 2400);
  }, []);

  useEffect(() => {
    const onOfflineReady = () => {
      showToast(
        settings.language === 'km'
          ? 'រួចរាល់សម្រាប់ប្រើ Offline ដោយគ្មានអ៊ីនធឺណិត!'
          : 'App cached — Ready for offline use!'
      );
    };
    window.addEventListener('pw-offline-ready', onOfflineReady);
    return () => window.removeEventListener('pw-offline-ready', onOfflineReady);
  }, [settings.language, showToast]);

  // Keep team slots synced with teamCount / teamSize
  const effectiveTeamCount = useMemo(() => {
    if (splitMode === 'byTeams') return teamCount;
    const poolLen = Math.max(1, entries.length);
    return Math.max(2, Math.ceil(poolLen / Math.max(1, teamSize)));
  }, [entries.length, splitMode, teamCount, teamSize]);

  useEffect(() => {
    setTeams((prev) => {
      if (prev.length === effectiveTeamCount) return prev;
      const existingNames = prev.map((t) => t.name);
      const next = buildEmptyTeams(effectiveTeamCount, settings.language, existingNames);
      const assigned = prev.flatMap((t) => t.members);
      assigned.forEach((m, i) => {
        next[i % next.length].members.push(m);
      });
      return next;
    });
  }, [effectiveTeamCount, settings.language]);

  // Persist current wheel state, settings, and saved wheels
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_CURRENT_KEY,
        JSON.stringify({ title, toolId: activeTool, entries })
      );
    } catch {
      // Ignore quota errors
    }
  }, [title, activeTool, entries]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_WHEELS_KEY, JSON.stringify(savedWheels));
    } catch {
      // Ignore
    }
  }, [savedWheels]);

  // Listen to fullscreen state changes
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Spacebar shortcut to spin when not typing or viewing modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isInput || activeModal !== 'none' || winner !== null || editingTitle) return;

      if (e.code === 'Space') {
        if (activeTool === 'reading' || activeTool === 'timer' || activeTool === 'menti' || activeTool === 'kahoot' || activeTool === 'forms' || activeTool === 'cards' || activeTool === 'wayground' || activeTool === 'baamboozle') return;
        e.preventDefault();
        if (activeTool === 'fishing') {
          if (!isSpinning && !autoFishActive && entries.some((item) => !item.hidden)) {
            setFishingCastTrigger((n) => n + 1);
          }
          return;
        }
        if (!isSpinning && !autoSpinActive && entries.some((item) => !item.hidden)) {
          if (activeTool === 'team') {
            setAutoSpinActive(true);
            autoSpinActiveRef.current = true;
          }
          setSpinTrigger((n) => n + 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, activeTool, autoFishActive, autoSpinActive, editingTitle, entries, isSpinning, winner]);

  const activeColors = useMemo(() => {
    const found = WHEEL_THEMES.find((t) => t.id === settings.themeId);
    return found ? found.colors : WHEEL_THEMES[0].colors;
  }, [settings.themeId]);

  videoStateRef.current = {
    title,
    teams,
    colors: activeColors,
    spotlight: teamSpotlight,
    totalAssigned: teams.reduce((acc, t) => acc + t.members.length, 0),
    totalEntries: entries.length,
    nextTeamName: teams[nextTeamIndex % Math.max(1, teams.length)]?.name || '',
  };

  const currentToolDef = useMemo(
    () => TOOL_DEFINITIONS.find((t) => t.id === activeTool) || TOOL_DEFINITIONS[0],
    [activeTool]
  );

  const handleSelectTool = useCallback(
    (toolId: ToolId) => {
      clearAutoSpinTimer();
      clearAutoFishTimer();
      setAutoSpinActive(false);
      setAutoFishActive(false);
      autoFishActiveRef.current = false;
      setTeamSpotlight(null);
      setFishingSpotlight(null);
      setWinner(null);
      setIsSpinning(false);
      if (toolId === 'team') {
        setActiveTool('team');
        const sourceEntries =
          entries.length > 0 ? entries : getDefaultWheelForTool('picker').entries;
        if (entries.length === 0) {
          const preset = getDefaultWheelForTool('picker');
          setTitle(preset.title);
          setEntries(sourceEntries.map((e) => ({ ...e, hidden: false })));
        } else {
          setEntries((prev) => prev.map((e) => ({ ...e, hidden: false })));
        }
        setTeams((prev) => prev.map((t) => ({ ...t, members: [] })));
        setNextTeamIndex(0);
        nextTeamIndexRef.current = 0;
        setLastAssignedTeamIndex(null);
        setLastAssignedMemberId(null);

        if (sourceEntries.length > 0) {
          setAutoSpinActive(true);
          autoSpinActiveRef.current = true;
          autoSpinTimerRef.current = window.setTimeout(() => {
            if (autoSpinActiveRef.current) {
              setSpinTrigger((n) => n + 1);
            }
          }, 180);
        }
        return;
      }
      if (toolId === 'fishing') {
        setActiveTool('fishing');
        setFishingCatchCount(0);
        fishingCatchCountRef.current = 0;
        const shouldPreserve =
          (activeTool === 'picker' || activeTool === 'team' || activeTool === 'reading' || activeTool === 'timer' || activeTool === 'menti') && entries.length > 0;
        if (shouldPreserve) {
          setEntries((prev) => prev.map((e) => ({ ...e, hidden: false })));
        } else {
          const preset = getDefaultWheelForTool('fishing');
          setTitle(preset.title);
          setEntries(preset.entries);
        }
        return;
      }
      if (toolId === 'reading') {
        setActiveTool('reading');
        const shouldPreserve =
          (activeTool === 'picker' || activeTool === 'team' || activeTool === 'fishing' || activeTool === 'timer' || activeTool === 'menti') && entries.length > 0;
        if (!shouldPreserve) {
          const preset = getDefaultWheelForTool('reading');
          setTitle(preset.title);
          setEntries(preset.entries);
        }
        return;
      }
      if (toolId === 'timer') {
        setActiveTool('timer');
        const shouldPreserve =
          (activeTool === 'picker' || activeTool === 'team' || activeTool === 'fishing' || activeTool === 'reading' || activeTool === 'menti') && entries.length > 0;
        if (!shouldPreserve) {
          const preset = getDefaultWheelForTool('timer');
          setTitle(preset.title);
          setEntries(preset.entries);
        }
        return;
      }
      if (toolId === 'menti') {
        setActiveTool('menti');
        const shouldPreserve =
          (activeTool === 'picker' || activeTool === 'team' || activeTool === 'fishing' || activeTool === 'reading' || activeTool === 'timer' || activeTool === 'kahoot' || activeTool === 'wayground') && entries.length > 0;
        if (!shouldPreserve) {
          const preset = getDefaultWheelForTool('menti');
          setTitle(preset.title);
          setEntries(preset.entries);
        }
        return;
      }
      if (toolId === 'kahoot') {
        setActiveTool('kahoot');
        const shouldPreserve =
          (activeTool === 'picker' || activeTool === 'team' || activeTool === 'fishing' || activeTool === 'reading' || activeTool === 'timer' || activeTool === 'menti' || activeTool === 'forms' || activeTool === 'wayground') && entries.length > 0;
        if (!shouldPreserve) {
          const preset = getDefaultWheelForTool('kahoot');
          setTitle(preset.title);
          setEntries(preset.entries);
        }
        return;
      }
      if (toolId === 'forms') {
        setActiveTool('forms');
        setIsPanelOpen(false);
        const shouldPreserve =
          (activeTool === 'picker' || activeTool === 'team' || activeTool === 'fishing' || activeTool === 'reading' || activeTool === 'timer' || activeTool === 'menti' || activeTool === 'kahoot' || activeTool === 'cards' || activeTool === 'wayground') && entries.length > 0;
        if (!shouldPreserve) {
          const preset = getDefaultWheelForTool('forms');
          setTitle(preset.title);
          setEntries(preset.entries);
        }
        return;
      }
      if (toolId === 'cards') {
        setActiveTool('cards');
        const shouldPreserve =
          (activeTool === 'picker' || activeTool === 'team' || activeTool === 'fishing' || activeTool === 'reading' || activeTool === 'timer' || activeTool === 'menti' || activeTool === 'kahoot' || activeTool === 'forms' || activeTool === 'wayground') && entries.length > 0;
        if (!shouldPreserve) {
          const preset = getDefaultWheelForTool('cards');
          setTitle(preset.title);
          setEntries(preset.entries);
        }
        return;
      }
      if (toolId === 'wayground') {
        setActiveTool('wayground');
        setIsPanelOpen(false);
        const shouldPreserve =
          (activeTool === 'picker' || activeTool === 'team' || activeTool === 'fishing' || activeTool === 'reading' || activeTool === 'timer' || activeTool === 'menti' || activeTool === 'kahoot' || activeTool === 'forms' || activeTool === 'cards' || activeTool === 'baamboozle') && entries.length > 0;
        if (!shouldPreserve) {
          const preset = getDefaultWheelForTool('wayground');
          setTitle(preset.title);
          setEntries(preset.entries);
        }
        return;
      }
      if (toolId === 'baamboozle') {
        setActiveTool('baamboozle');
        setIsPanelOpen(false);
        const shouldPreserve =
          (activeTool === 'picker' || activeTool === 'team' || activeTool === 'fishing' || activeTool === 'reading' || activeTool === 'timer' || activeTool === 'menti' || activeTool === 'kahoot' || activeTool === 'forms' || activeTool === 'cards' || activeTool === 'wayground') && entries.length > 0;
        if (!shouldPreserve) {
          const preset = getDefaultWheelForTool('baamboozle');
          setTitle(preset.title);
          setEntries(preset.entries);
        }
        return;
      }
      if (toolId === 'picker' && (activeTool === 'team' || activeTool === 'fishing' || activeTool === 'reading' || activeTool === 'timer' || activeTool === 'menti' || activeTool === 'kahoot' || activeTool === 'forms' || activeTool === 'cards' || activeTool === 'wayground' || activeTool === 'baamboozle')) {
        setActiveTool('picker');
        setEntries((prev) => prev.map((e) => ({ ...e, hidden: false })));
        return;
      }
      setActiveTool(toolId);
      const preset = getDefaultWheelForTool(toolId);
      setTitle(preset.title);
      setEntries(preset.entries);
    },
    [activeTool, clearAutoFishTimer, clearAutoSpinTimer, entries]
  );

  const handleResetTeams = useCallback(() => {
    clearAutoSpinTimer();
    videoRecorderRef.current?.stop();
    setIsRecordingVideo(false);
    setAutoSpinActive(false);
    setTeamSpotlight(null);
    setLastAssignedTeamIndex(null);
    setLastAssignedMemberId(null);
    setTeams((prev) => prev.map((t) => ({ ...t, members: [] })));
    setEntries((prev) => prev.map((e) => ({ ...e, hidden: false })));
    nextTeamIndexRef.current = 0;
    setNextTeamIndex(0);
  }, [clearAutoSpinTimer]);

  const handleStartAutoSpin = useCallback(() => {
    if (entries.length === 0 || isSpinning) return;
    clearAutoSpinTimer();

    // If everyone was already assigned, reset teams & unhide all before starting fresh sequence
    const hasRemaining = entries.some((e) => !e.hidden);
    if (!hasRemaining) {
      setTeams((prev) => prev.map((t) => ({ ...t, members: [] })));
      setEntries((prev) => prev.map((e) => ({ ...e, hidden: false })));
      nextTeamIndexRef.current = 0;
      setNextTeamIndex(0);
      setLastAssignedTeamIndex(null);
      setLastAssignedMemberId(null);
    }

    setAutoSpinActive(true);
    autoSpinActiveRef.current = true;
    autoSpinTimerRef.current = window.setTimeout(() => {
      setSpinTrigger((n) => n + 1);
    }, 60);
  }, [clearAutoSpinTimer, entries, isSpinning]);

  const handleStartRecordVideo = useCallback(() => {
    if (entries.length === 0 || isSpinning || isRecordingVideo) return;
    clearAutoSpinTimer();

    // Always start recording from a clean slate of all members
    setTeams((prev) => prev.map((t) => ({ ...t, members: [] })));
    setEntries((prev) => prev.map((e) => ({ ...e, hidden: false })));
    nextTeamIndexRef.current = 0;
    setNextTeamIndex(0);
    setLastAssignedTeamIndex(null);
    setLastAssignedMemberId(null);
    setTeamSpotlight(null);

    const recorder = new TeamVideoRecorder(
      () => ({
        ...videoStateRef.current,
        wheelCanvas: wheelCanvasElRef.current,
      }),
      (blob) => {
        setIsRecordingVideo(false);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(title || 'picker-wheel-teams').replace(/\s+/g, '-')}.webm`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast(
          settings.language === 'km'
            ? 'បានទាញយកវីដេអូចែកក្រុម (.webm) រួចរាល់!'
            : 'Team spin video (.webm) downloaded!'
        );
      }
    );

    videoRecorderRef.current = recorder;
    const started = recorder.start();
    if (!started) {
      showToast('Video recording is not supported in this browser.');
      return;
    }

    setIsRecordingVideo(true);
    setAutoSpinActive(true);
    autoSpinActiveRef.current = true;
    autoSpinTimerRef.current = window.setTimeout(() => {
      setSpinTrigger((n) => n + 1);
    }, 120);
  }, [clearAutoSpinTimer, entries.length, isRecordingVideo, isSpinning, settings.language, showToast, title]);

  const handleStopAutoSpin = useCallback(() => {
    clearAutoSpinTimer();
    setAutoSpinActive(false);
    autoSpinActiveRef.current = false;
    setTeamSpotlight(null);
    if (isRecordingVideo) {
      videoRecorderRef.current?.stop();
    }
  }, [clearAutoSpinTimer, isRecordingVideo]);

  const handleInstantSplit = useCallback(() => {
    clearAutoSpinTimer();
    setAutoSpinActive(false);
    setTeamSpotlight(null);
    const allPool = entries.map((e) => ({ ...e, hidden: false }));
    for (let i = allPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allPool[i], allPool[j]] = [allPool[j], allPool[i]];
    }
    const count = effectiveTeamCount;
    const nextTeams = buildEmptyTeams(
      count,
      settings.language,
      teams.map((t) => t.name)
    );
    allPool.forEach((member, idx) => {
      nextTeams[idx % count].members.push(member);
    });
    setTeams(nextTeams);
    setEntries(allPool);
    nextTeamIndexRef.current = 0;
    setNextTeamIndex(0);
    setLastAssignedTeamIndex(null);
    setLastAssignedMemberId(null);
    if (settings.confetti) {
      launchConfetti(confettiCanvasRef.current);
    }
    showToast(
      settings.language === 'km'
        ? `បានចែក ${allPool.length} នាក់ជា ${count} ក្រុមរួចរាល់!`
        : `Split ${allPool.length} members into ${count} teams!`
    );
  }, [
    clearAutoSpinTimer,
    effectiveTeamCount,
    entries,
    settings.confetti,
    settings.language,
    showToast,
    teams,
  ]);

  const handleSpinEnd = useCallback(
    (winEntry: WheelEntry) => {
      setIsSpinning(false);
      setResults((prev) => [
        {
          id: createEntryId(),
          entry: winEntry,
          timestamp: Date.now(),
          toolId: activeTool,
        },
        ...prev,
      ]);

      // In Team Picker mode, assign winner to the next team, highlight, and continue sequence if autoSpinActive
      if (activeTool === 'team') {
        const currentTeams = teamsRef.current;
        const currentNextIdx = nextTeamIndexRef.current;
        const targetIdx = currentNextIdx % Math.max(1, currentTeams.length);
        const targetTeamName = currentTeams[targetIdx]?.name || `Team ${targetIdx + 1}`;
        const teamColor = activeColors[targetIdx % activeColors.length] || '#245308';

        setTeams((prev) =>
          prev.map((team, idx) =>
            idx === targetIdx
              ? { ...team, members: [...team.members, winEntry] }
              : team
          )
        );
        nextTeamIndexRef.current = currentNextIdx + 1;
        setNextTeamIndex(currentNextIdx + 1);
        setLastAssignedTeamIndex(targetIdx);
        setLastAssignedMemberId(winEntry.id);
        setEntries((prev) =>
          prev.map((item) => (item.id === winEntry.id ? { ...item, hidden: true } : item))
        );

        const remainingCount = entriesRef.current.filter(
          (e) => !e.hidden && e.id !== winEntry.id
        ).length;

        setTeamSpotlight({
          name: winEntry.label,
          teamName: targetTeamName,
          color: teamColor,
        });

        if (remainingCount === 0) {
          setAutoSpinActive(false);
          autoSpinActiveRef.current = false;
          if (settings.confetti) {
            launchConfetti(confettiCanvasRef.current);
          }
          showToast(
            settings.language === 'km'
              ? 'ចែកក្រុមបានបញ្ចប់ទាំងស្រុង!'
              : 'All team members assigned!'
          );
          autoSpinTimerRef.current = window.setTimeout(() => {
            setTeamSpotlight(null);
            videoRecorderRef.current?.stop();
          }, 1600);
          return;
        }

        if (autoSpinActiveRef.current) {
          const { spotlightMs } = PACE_CONFIG[autoSpinPace];
          autoSpinTimerRef.current = window.setTimeout(() => {
            setTeamSpotlight(null);
            if (autoSpinActiveRef.current) {
              setSpinTrigger((n) => n + 1);
            }
          }, spotlightMs);
        } else {
          showToast(`${winEntry.label} → ${targetTeamName}`);
          autoSpinTimerRef.current = window.setTimeout(() => {
            setTeamSpotlight(null);
          }, 900);
        }
        return;
      }

      setWinner(winEntry);

      if (settings.confetti) {
        launchConfetti(confettiCanvasRef.current);
      }

      if (settings.autoHideWinner) {
        setEntries((prev) =>
          prev.map((item) => (item.id === winEntry.id ? { ...item, hidden: true } : item))
        );
      }
    },
    [
      activeColors,
      activeTool,
      autoSpinPace,
      entries,
      nextTeamIndex,
      settings.autoHideWinner,
      settings.confetti,
      settings.language,
      showToast,
      teams,
    ]
  );

  const handleReleaseAllFish = useCallback(() => {
    clearAutoFishTimer();
    setAutoFishActive(false);
    autoFishActiveRef.current = false;
    setFishingSpotlight(null);
    setFishingCatchCount(0);
    fishingCatchCountRef.current = 0;
    setEntries((prev) => prev.map((e) => ({ ...e, hidden: false })));
    showToast(
      settings.language === 'km'
        ? 'បានលែងត្រីទាំងអស់ចូលស្រះវិញហើយ!'
        : 'Released all fish back into the pond!'
    );
  }, [clearAutoFishTimer, settings.language, showToast]);

  const handleToggleAutoFish = useCallback(() => {
    if (autoFishActiveRef.current) {
      clearAutoFishTimer();
      setAutoFishActive(false);
      autoFishActiveRef.current = false;
      setFishingSpotlight(null);
      return;
    }
    if (entriesRef.current.length === 0) return;
    const hasRemaining = entriesRef.current.some((e) => !e.hidden);
    if (!hasRemaining) {
      setEntries((prev) => prev.map((e) => ({ ...e, hidden: false })));
      setFishingCatchCount(0);
      fishingCatchCountRef.current = 0;
    }
    setAutoFishActive(true);
    autoFishActiveRef.current = true;
    autoFishTimerRef.current = window.setTimeout(() => {
      if (autoFishActiveRef.current && !isSpinning) {
        setFishingCastTrigger((n) => n + 1);
      }
    }, 140);
  }, [clearAutoFishTimer, isSpinning]);

  const handleFishingCatchEnd = useCallback(
    (caughtEntry: WheelEntry) => {
      setIsSpinning(false);
      const nextCatchNum = fishingCatchCountRef.current + 1;
      fishingCatchCountRef.current = nextCatchNum;
      setFishingCatchCount(nextCatchNum);

      setResults((prev) => [
        {
          id: createEntryId(),
          entry: caughtEntry,
          timestamp: Date.now(),
          toolId: 'fishing',
        },
        ...prev,
      ]);

      const shouldHide = hideCaughtFishRef.current;
      if (shouldHide) {
        setEntries((prev) =>
          prev.map((item) => (item.id === caughtEntry.id ? { ...item, hidden: true } : item))
        );
      }

      if (settings.confetti) {
        launchConfetti(confettiCanvasRef.current);
      }

      const remainingCount = shouldHide
        ? entriesRef.current.filter((e) => !e.hidden && e.id !== caughtEntry.id).length
        : entriesRef.current.filter((e) => !e.hidden).length;

      if (autoFishActiveRef.current) {
        const badgeColor =
          activeColors[(nextCatchNum - 1) % activeColors.length] || '#F7B917';
        setFishingSpotlight({
          name: caughtEntry.label,
          catchNumber: nextCatchNum,
          color: badgeColor,
        });

        if (shouldHide && remainingCount === 0) {
          setAutoFishActive(false);
          autoFishActiveRef.current = false;
          showToast(
            settings.language === 'km'
              ? 'ស្ទូចបានត្រីទាំងអស់រួចរាល់!'
              : 'All fish caught!'
          );
          autoFishTimerRef.current = window.setTimeout(() => {
            setFishingSpotlight(null);
          }, 1600);
          return;
        }

        autoFishTimerRef.current = window.setTimeout(() => {
          setFishingSpotlight(null);
          if (autoFishActiveRef.current) {
            setFishingCastTrigger((n) => n + 1);
          }
        }, 520);
        return;
      }

      setWinner(caughtEntry);
    },
    [activeColors, settings.confetti, settings.language, showToast]
  );

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleSaveCurrentWheel = () => {
    const newSaved: SavedWheel = {
      id: createEntryId(),
      title: title || 'Untitled Wheel',
      toolId: activeTool,
      entries,
      updatedAt: Date.now(),
    };
    setSavedWheels((prev) => [newSaved, ...prev]);
    showToast(
      settings.language === 'km'
        ? `បានរក្សាទុក "${newSaved.title}"`
        : `Saved "${newSaved.title}" to browser`
    );
  };

  const handleDownloadOfflineHtml = useCallback(() => {
    const html = buildPortableOfflineHtml({
      title,
      entries,
      settings,
      activeTool,
    });
    const safeName = (title || 'PickerWheel').replace(/[^\p{L}\p{N}_-]+/gu, '-');
    downloadTextFile(`${safeName}-Offline.html`, html, 'text/html;charset=utf-8');
    showToast(
      settings.language === 'km'
        ? 'បានទាញយកឯកសារ HTML Offline រួចរាល់!'
        : 'Downloaded portable Offline HTML file!'
    );
  }, [activeTool, entries, settings, showToast, title]);

  const activeEntryCount = entries.filter((e) => !e.hidden).length;
  const hiddenEntryCount = entries.length - activeEntryCount;

  // Standalone participant mode when opened via separate Wayground Link or QR (?wayground=join or ?wayground=CODE)
  if (initialWaygroundCode) {
    return (
      <div className="min-h-screen w-full bg-[#2B0D20]">
        <WaygroundStudio
          settings={settings}
          initialCode={initialWaygroundCode}
          standalone
          onNotify={showToast}
        />
        {toastMessage && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#1E201D] text-white text-sm font-semibold px-4 py-2.5 rounded shadow-lg">
            {toastMessage}
          </div>
        )}
        <OfflineIndicator language={settings.language} />
      </div>
    );
  }

  // Standalone Baamboozle classroom game mode when opened via ?baamboozle=CODE
  if (initialBaamboozleCode) {
    return (
      <div className="min-h-screen w-full bg-[#F3ECFF]">
        <canvas
          ref={confettiCanvasRef}
          className="pointer-events-none fixed inset-0 w-full h-full z-40"
        />
        <BaamboozleStudio
          settings={settings}
          initialCode={initialBaamboozleCode}
          standalone
          onVictory={() => {
            if (settings.confetti) launchConfetti(confettiCanvasRef.current);
          }}
          onNotify={showToast}
        />
        {toastMessage && (
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#1E201D] text-white text-sm font-semibold px-4 py-2.5 rounded shadow-lg">
            {toastMessage}
          </div>
        )}
        <OfflineIndicator language={settings.language} />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#E2E6DE] text-[#181C16]">
      <TopBar
        activeTool={activeTool}
        language={settings.language}
        isMuted={settings.soundPreset === 'mute' || settings.soundVolume === 0}
        isFullscreen={isFullscreen}
        isPanelOpen={isPanelOpen}
        activeModal={activeModal}
        onSelectTool={handleSelectTool}
        onOpenModal={setActiveModal}
        onToggleLanguage={() =>
          setSettings((s) => ({ ...s, language: s.language === 'en' ? 'km' : 'en' }))
        }
        onToggleMute={() =>
          setSettings((s) => ({
            ...s,
            soundPreset: s.soundPreset === 'mute' ? 'classic' : 'mute',
          }))
        }
        onToggleFullscreen={handleToggleFullscreen}
        onTogglePanel={() => setIsPanelOpen((v) => !v)}
        onDownloadOfflineHtml={handleDownloadOfflineHtml}
      />

      {/* Sub-header olive band matching screenshot */}
      <section className="bg-[#B9C4B0] border-b border-[#A6B29C]">
        <div className="flex flex-wrap items-start justify-between gap-4 pr-4">
          <div>
            {/* Top-left dark forest mode indicator tag */}
            <div className="inline-block bg-[#2B5B0B] text-white text-xs font-semibold px-3 py-1">
              {settings.language === 'km' ? currentToolDef.nameKm : currentToolDef.name}
            </div>

            {/* Editable Wheel Title */}
            <div className="px-4 py-2.5 flex items-center gap-2.5">
              {editingTitle ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setEditingTitle(false);
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    autoFocus
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    onBlur={() => setEditingTitle(false)}
                    className="font-display font-semibold text-2xl sm:text-3xl text-[#181C16] bg-white/90 px-2.5 py-0.5 rounded border border-[#245308] focus:outline-none max-w-xs sm:max-w-md"
                  />
                  <button
                    type="submit"
                    className="p-1.5 bg-[#245308] text-white rounded cursor-pointer"
                    aria-label="Save title"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingTitle(true)}
                  className="group flex items-center gap-2 text-left cursor-pointer"
                  title="Click to edit wheel title"
                >
                  <h1 className="font-display font-semibold text-2xl sm:text-3xl tracking-tight text-[#1A1E17]">
                    {title || 'Untitled Wheel'}
                  </h1>
                  <Pencil className="w-4 h-4 text-[#3F4A37] opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              )}
            </div>
          </div>

          {/* Right side clean metadata, Mode quick toggles & panel toggle */}
          <div className="self-center flex flex-wrap items-center gap-2 sm:gap-2.5 py-2 pl-4 sm:pl-0">
            <div className="hidden md:flex items-center gap-2 text-xs font-medium text-[#343E2D] font-mono-num">
              <span>{activeEntryCount} active</span>
              {hiddenEntryCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{hiddenEntryCount} hidden</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                handleSelectTool(activeTool === 'team' ? 'picker' : 'team')
              }
              className={`px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
                activeTool === 'team'
                  ? 'bg-[#245308] text-white border-[#245308]'
                  : 'bg-[#F7B917] hover:bg-[#eab015] text-[#181C16] border-[#D99F0E]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                {activeTool === 'team'
                  ? settings.language === 'km'
                    ? 'ត្រឡប់ទៅកង់ធម្មតា'
                    : 'Standard Wheel'
                  : settings.language === 'km'
                    ? 'ចែកក្រុម'
                    : 'Divide Teams'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSelectTool(activeTool === 'fishing' ? 'picker' : 'fishing')
              }
              className={`px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
                activeTool === 'fishing'
                  ? 'bg-[#0E4D64] text-white border-[#0E4D64]'
                  : 'bg-[#DCEEF4] hover:bg-[#CBE5EE] text-[#0E4D64] border-[#8FB9C8]'
              }`}
            >
              <Fish className="w-3.5 h-3.5" />
              <span>
                {activeTool === 'fishing'
                  ? settings.language === 'km'
                    ? 'ត្រឡប់ទៅកង់ធម្មតា'
                    : 'Standard Wheel'
                  : settings.language === 'km'
                    ? 'ស្ទូចត្រី'
                    : 'Fishing'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSelectTool(activeTool === 'reading' ? 'picker' : 'reading')
              }
              className={`px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
                activeTool === 'reading'
                  ? 'bg-[#6D28D9] text-white border-[#6D28D9]'
                  : 'bg-[#F3EEFE] hover:bg-[#E7DDFD] text-[#5B21B6] border-[#C4B5FD]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>
                {activeTool === 'reading'
                  ? settings.language === 'km'
                    ? 'ត្រឡប់ទៅកង់ធម្មតា'
                    : 'Standard Wheel'
                  : settings.language === 'km'
                    ? 'អានតាមពណ៌'
                    : 'Color Reading'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSelectTool(activeTool === 'timer' ? 'picker' : 'timer')
              }
              className={`px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
                activeTool === 'timer'
                  ? 'bg-[#B45309] text-white border-[#B45309]'
                  : 'bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] border-[#F59E0B]'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              <span>
                {activeTool === 'timer'
                  ? settings.language === 'km'
                    ? 'ត្រឡប់ទៅកង់ធម្មតា'
                    : 'Standard Wheel'
                  : settings.language === 'km'
                    ? 'នាឡិកា'
                    : 'Stopwatch'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSelectTool(activeTool === 'menti' ? 'picker' : 'menti')
              }
              className={`px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
                activeTool === 'menti'
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                  : 'bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] border-[#93C5FD]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>
                {activeTool === 'menti'
                  ? settings.language === 'km'
                    ? 'ត្រឡប់ទៅកង់ធម្មតា'
                    : 'Standard Wheel'
                  : settings.language === 'km'
                    ? 'ស្ទង់មតិ Menti'
                    : 'Menti Poll'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSelectTool(activeTool === 'kahoot' ? 'picker' : 'kahoot')
              }
              className={`px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
                activeTool === 'kahoot'
                  ? 'bg-[#46178F] text-white border-[#46178F]'
                  : 'bg-[#F5F0FF] hover:bg-[#EAE0FF] text-[#46178F] border-[#C9B3EC]'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>
                {activeTool === 'kahoot'
                  ? settings.language === 'km'
                    ? 'ត្រឡប់ទៅកង់ធម្មតា'
                    : 'Standard Wheel'
                  : 'Kahoot!'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSelectTool(activeTool === 'forms' ? 'picker' : 'forms')
              }
              className={`px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
                activeTool === 'forms'
                  ? 'bg-[#1F6E0A] text-white border-[#1F6E0A]'
                  : 'bg-[#EBF2E8] hover:bg-[#DCE8D8] text-[#1F6E0A] border-[#A7C79E]'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span>
                {activeTool === 'forms'
                  ? settings.language === 'km'
                    ? 'ត្រឡប់ទៅកង់ធម្មតា'
                    : 'Standard Wheel'
                  : settings.language === 'km'
                    ? 'Google Form'
                    : 'Google Form'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSelectTool(activeTool === 'cards' ? 'picker' : 'cards')
              }
              className={`px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
                activeTool === 'cards'
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] border-[#93C5FD]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>
                {activeTool === 'cards'
                  ? settings.language === 'km'
                    ? 'ត្រឡប់ទៅកង់ធម្មតា'
                    : 'Standard Wheel'
                  : settings.language === 'km'
                    ? 'បើកសន្លឹកបៀរ'
                    : 'Card Flip'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSelectTool(activeTool === 'wayground' ? 'picker' : 'wayground')
              }
              className={`px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
                activeTool === 'wayground'
                  ? 'bg-[#361329] text-[#F4F1DF] border-[#361329]'
                  : 'bg-[#FFF0F8] hover:bg-[#FFE0F1] text-[#C80F78] border-[#F5C6E0]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {activeTool === 'wayground'
                  ? settings.language === 'km'
                    ? 'ត្រឡប់ទៅកង់ធម្មតា'
                    : 'Standard Wheel'
                  : 'Wayground'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                handleSelectTool(activeTool === 'baamboozle' ? 'picker' : 'baamboozle')
              }
              className={`px-3 py-1.5 text-xs font-semibold rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border ${
                activeTool === 'baamboozle'
                  ? 'bg-[#7B4EFF] text-[#FFC800] border-[#7B4EFF]'
                  : 'bg-[#FFF8D6] hover:bg-[#FFEEA8] text-[#5B21B6] border-[#F0C946]'
              }`}
            >
              <Grid3x3 className="w-3.5 h-3.5" />
              <span>
                {activeTool === 'baamboozle'
                  ? settings.language === 'km'
                    ? 'ត្រឡប់ទៅកង់ធម្មតា'
                    : 'Standard Wheel'
                  : 'Baamboozle'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsPanelOpen((v) => !v)}
              className="px-3 py-1.5 text-xs font-semibold bg-white/85 hover:bg-white text-[#1E231B] border border-[#96A38C] rounded flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isPanelOpen ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>{settings.language === 'km' ? 'លាក់បញ្ជី' : 'Hide Inputs'}</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span>{settings.language === 'km' ? 'បង្ហាញបញ្ជី' : 'Show Inputs'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Main Split Stage */}
      <main className="relative flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Confetti overlay canvas */}
        <canvas
          ref={confettiCanvasRef}
          className="pointer-events-none fixed inset-0 w-full h-full z-40"
        />

        {/* Wheel / Fishing Pond / Color Reading / Stopwatch / Menti Stage */}
        <div
          className={`flex-1 flex ${
            activeTool === 'team'
              ? 'flex-col xl:flex-row items-center xl:items-start justify-center gap-5 p-3 sm:p-5'
              : activeTool === 'wayground' || activeTool === 'baamboozle'
                ? 'items-stretch justify-start p-0 overflow-y-auto'
                : activeTool === 'reading' || activeTool === 'timer' || activeTool === 'menti' || activeTool === 'kahoot' || activeTool === 'forms' || activeTool === 'cards'
                  ? 'items-start justify-center p-3 sm:p-5 overflow-y-auto'
                  : 'items-center justify-center p-2 sm:p-4'
          } min-h-[400px]`}
        >
          {activeTool === 'fishing' ? (
            <FishingPond
              entries={entries}
              colors={activeColors}
              settings={settings}
              castTrigger={fishingCastTrigger}
              autoFish={autoFishActive}
              hideCaught={hideCaughtFish}
              spotlight={fishingSpotlight}
              onCastStart={() => setIsSpinning(true)}
              onCatchEnd={handleFishingCatchEnd}
              onToggleAutoFish={handleToggleAutoFish}
              onToggleHideCaught={() => setHideCaughtFish((v) => !v)}
              onReleaseAll={handleReleaseAllFish}
            />
          ) : activeTool === 'reading' ? (
            <ColorReader
              entries={entries}
              settings={settings}
              onNotify={showToast}
            />
          ) : activeTool === 'timer' ? (
            <StopwatchTimer
              settings={settings}
              onNotify={showToast}
              onTimerFinished={() => {
                if (settings.confetti) {
                  launchConfetti(confettiCanvasRef.current);
                }
              }}
            />
          ) : activeTool === 'menti' ? (
            <MentiPoll
              settings={settings}
              initialJoinCode={initialPollCode}
              onNotify={showToast}
            />
          ) : activeTool === 'kahoot' ? (
            <KahootStudio
              settings={settings}
              initialPin={initialKahootPin}
              onNotify={showToast}
            />
          ) : activeTool === 'forms' ? (
            <GoogleFormBuilder
              settings={settings}
              initialFormCode={initialFormCode}
              onNotify={showToast}
            />
          ) : activeTool === 'cards' ? (
            <CardFlipGame
              entries={entries}
              settings={settings}
              onHideEntry={(id) =>
                setEntries((prev) =>
                  prev.map((item) =>
                    item.id === id ? { ...item, hidden: true } : item
                  )
                )
              }
              onAllMatched={() => {
                if (settings.confetti) {
                  launchConfetti(confettiCanvasRef.current);
                }
              }}
              onNotify={showToast}
            />
          ) : activeTool === 'wayground' ? (
            <WaygroundStudio
              settings={settings}
              initialCode={initialWaygroundCode}
              onNotify={showToast}
            />
          ) : activeTool === 'baamboozle' ? (
            <BaamboozleStudio
              settings={settings}
              initialCode={initialBaamboozleCode}
              onVictory={() => {
                if (settings.confetti) launchConfetti(confettiCanvasRef.current);
              }}
              onNotify={showToast}
            />
          ) : (
            <div className={activeTool === 'team' ? 'w-full xl:w-[48%] flex justify-center' : 'w-full flex justify-center'}>
              <WheelCanvas
                entries={entries}
                colors={activeColors}
                settings={settings}
                isSpinning={isSpinning}
                onSpinStart={() => {
                  setIsSpinning(true);
                  if (activeTool === 'team') {
                    setAutoSpinActive(true);
                    autoSpinActiveRef.current = true;
                  }
                }}
                onSpinEnd={handleSpinEnd}
                spinTrigger={spinTrigger}
                spinDurationOverride={
                  activeTool === 'team'
                    ? PACE_CONFIG[autoSpinPace].spinSec
                    : undefined
                }
                useAssignChime={activeTool === 'team'}
                spotlight={activeTool === 'team' ? teamSpotlight : null}
                onCanvasReady={(el) => {
                  wheelCanvasElRef.current = el;
                }}
              />
            </div>
          )}

          {activeTool === 'team' && (
            <div className="w-full xl:w-[52%] self-stretch flex items-start">
              <TeamBoard
                title={title}
                language={settings.language}
                colors={activeColors}
                teams={teams}
                nextTeamIndex={nextTeamIndex}
                lastAssignedTeamIndex={lastAssignedTeamIndex}
                lastAssignedMemberId={lastAssignedMemberId}
                splitMode={splitMode}
                teamCount={teamCount}
                teamSize={teamSize}
                totalActivePool={activeEntryCount}
                totalEntries={entries.length}
                autoSpinActive={autoSpinActive}
                isSpinning={isSpinning}
                isRecordingVideo={isRecordingVideo}
                videoSupported={TeamVideoRecorder.isSupported()}
                autoSpinPace={autoSpinPace}
                onChangeSplitMode={setSplitMode}
                onChangeTeamCount={setTeamCount}
                onChangeTeamSize={setTeamSize}
                onChangeAutoSpinPace={setAutoSpinPace}
                onRenameTeam={(teamId, newName) =>
                  setTeams((prev) =>
                    prev.map((t) => (t.id === teamId ? { ...t, name: newName } : t))
                  )
                }
                onStartAutoSpin={handleStartAutoSpin}
                onStartRecordVideo={handleStartRecordVideo}
                onStopAutoSpin={handleStopAutoSpin}
                onInstantSplit={handleInstantSplit}
                onResetTeams={handleResetTeams}
                onNotify={showToast}
              />
            </div>
          )}
        </div>

        {/* Collapsible Right Inputs & Results Panel */}
        {isPanelOpen && (
          <div className="w-full lg:w-[360px] xl:w-[390px] shrink-0 lg:h-[calc(100vh-124px)] lg:sticky lg:top-0">
            <SidePanel
              activeTool={activeTool}
              entries={entries}
              results={results}
              language={settings.language}
              colors={activeColors}
              flagQuizScore={flagQuizScore}
              onChangeEntries={setEntries}
              onClearResults={() => setResults([])}
              onResetDefaultTool={() => {
                const preset = getDefaultWheelForTool(
                  activeTool === 'team' ? 'picker' : activeTool
                );
                setTitle(preset.title);
                setEntries(preset.entries);
                if (activeTool === 'team') handleResetTeams();
                if (activeTool === 'fishing') {
                  clearAutoFishTimer();
                  setAutoFishActive(false);
                  autoFishActiveRef.current = false;
                  setFishingCatchCount(0);
                  fishingCatchCountRef.current = 0;
                  setFishingSpotlight(null);
                }
              }}
            />
          </div>
        )}
      </main>

      {/* Subtle feedback toast */}
      {toastMessage && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#1E201D] text-white text-sm font-semibold px-4 py-2.5 rounded shadow-lg">
          {toastMessage}
        </div>
      )}

      {/* Interactive Modals */}
      <WinnerModal
        winner={winner}
        activeTool={activeTool}
        language={settings.language}
        onClose={() => setWinner(null)}
        onHideWinner={(id) =>
          setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, hidden: true } : e)))
        }
        onRemoveWinner={(id) =>
          setEntries((prev) => prev.filter((e) => e.id !== id))
        }
        onSpinAgain={() =>
          activeTool === 'fishing'
            ? setFishingCastTrigger((n) => n + 1)
            : setSpinTrigger((n) => n + 1)
        }
        onFlagQuizAnswer={(ok) =>
          setFlagQuizScore((s) => ({
            correct: s.correct + (ok ? 1 : 0),
            total: s.total + 1,
          }))
        }
      />

      <SettingsModal
        open={activeModal === 'settings'}
        settings={settings}
        onChangeSettings={setSettings}
        onClose={() => setActiveModal('none')}
      />

      <FileModal
        open={activeModal === 'file'}
        title={title}
        activeTool={activeTool}
        entries={entries}
        savedWheels={savedWheels}
        onSaveCurrent={handleSaveCurrentWheel}
        onLoadWheel={(w) => {
          setActiveTool(w.toolId);
          setTitle(w.title);
          setEntries(w.entries);
        }}
        onDeleteSaved={(id) =>
          setSavedWheels((prev) => prev.filter((w) => w.id !== id))
        }
        onImportEntries={(importedTitle, importedEntries) => {
          setTitle(importedTitle);
          setEntries(importedEntries);
        }}
        onDownloadOfflineHtml={handleDownloadOfflineHtml}
        onClose={() => setActiveModal('none')}
      />

      <NewWheelModal
        open={activeModal === 'new'}
        onCreateBlank={() => {
          setActiveTool('picker');
          setTitle('New Wheel');
          setEntries(makeEntries(['Choice 1', 'Choice 2', 'Choice 3', 'Choice 4']));
        }}
        onLoadClass11D={() => {
          setActiveTool('picker');
          setTitle('11 D');
          setEntries(makeEntries(CLASS_11D_NAMES));
        }}
        onSelectTool={handleSelectTool}
        onClose={() => setActiveModal('none')}
      />

      <ShareModal
        open={activeModal === 'share'}
        title={title}
        activeTool={activeTool}
        entries={entries}
        onClose={() => setActiveModal('none')}
      />

      <AllToolsModal
        open={activeModal === 'allTools'}
        activeTool={activeTool}
        language={settings.language}
        onSelectTool={handleSelectTool}
        onClose={() => setActiveModal('none')}
      />

      <OfflineIndicator language={settings.language} />
    </div>
  );
}
