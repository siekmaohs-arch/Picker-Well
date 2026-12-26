import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Globe,
  Layers,
  LogOut,
  Maximize2,
  Minimize2,
  Menu,
  Play,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Sigma,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { WheelSettings } from '../types/wheel';
import {
  STARTER_WAYGROUND_LESSONS,
  WAYGROUND_SUBJECTS,
  WaygroundDemoRequest,
  WaygroundLesson,
  WaygroundQuestion,
  WaygroundQuestionType,
  WaygroundSessionReport,
  WaygroundSubject,
  createWaygroundId,
  generateWaygroundCode,
} from '../data/waygroundData';
import { MathText } from './forms/MathText';
import { MathTypeModal } from './forms/MathTypeModal';
import { playAssignChime, playTickSound, playWinFanfare } from '../utils/audio';

interface WaygroundStudioProps {
  settings: WheelSettings;
  initialCode?: string | null;
  standalone?: boolean;
  onNotify: (msg: string) => void;
}

type WgView =
  | 'home'
  | 'library'
  | 'create'
  | 'join'
  | 'play'
  | 'flashcards'
  | 'reports'
  | 'plans'
  | 'schools'
  | 'resources'
  | 'business';

interface TeacherProfile {
  name: string;
  email: string;
  school: string;
}

const STORAGE_LESSONS_KEY = 'pw_wayground_lessons_v1';
const STORAGE_REPORTS_KEY = 'pw_wayground_reports_v1';
const STORAGE_DEMO_KEY = 'pw_wayground_demos_v1';
const STORAGE_USER_KEY = 'pw_wayground_user_v1';
const STORAGE_PUBLIC_URL_KEY = 'pw_menti_public_url_v1';

function isPrivatePreviewUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return (
      host.startsWith('ais-dev-') ||
      host === 'aistudio.google.com' ||
      host === 'localhost' ||
      host === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

function encodeLessonForHash(lesson: WaygroundLesson): string {
  try {
    const json = JSON.stringify({
      t: lesson.title,
      d: lesson.description,
      s: lesson.subject,
      g: lesson.grade,
      c: lesson.code,
      q: lesson.questions.map((q) => ({
        i: q.id,
        y: q.type,
        p: q.prompt,
        o: q.choices,
        a: q.correctIndex,
        x: q.correctText,
        e: q.explanation,
        l: q.timeLimit,
        k: q.points,
      })),
    });
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    bytes.forEach((b) => {
      bin += String.fromCharCode(b);
    });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

function decodeLessonFromHash(): WaygroundLesson | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash || '';
  const match = hash.match(/wg=([A-Za-z0-9\-_]+)/);
  if (!match) return null;
  try {
    const b64 = match[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (!data || !Array.isArray(data.q) || data.q.length === 0) return null;
    return {
      id: `shared-${data.c || 'quiz'}`,
      code: String(data.c || '000000'),
      title: String(data.t || 'Wayground Quiz'),
      description: String(data.d || ''),
      subject: (data.s || 'math') as WaygroundSubject,
      grade: String(data.g || ''),
      difficulty: 'medium',
      author: 'Shared Teacher',
      plays: 0,
      updatedAt: Date.now(),
      isCustom: true,
      questions: data.q.map((q: Record<string, unknown>, idx: number) => ({
        id: String(q.i || `sq-${idx}`),
        type: (q.y || 'mcq') as WaygroundQuestionType,
        prompt: String(q.p || ''),
        choices: Array.isArray(q.o) ? q.o.map(String) : [],
        correctIndex: typeof q.a === 'number' ? q.a : 0,
        correctText: q.x ? String(q.x) : undefined,
        explanation: q.e ? String(q.e) : '',
        timeLimit: typeof q.l === 'number' ? q.l : 25,
        points: typeof q.k === 'number' ? q.k : 1000,
      })),
    };
  } catch {
    return null;
  }
}

const WaygroundLogo: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <span className="inline-flex items-center gap-2 select-none shrink-0">
    {/* Geometric slanted magenta bars matching Wayground brand mark */}
    <svg
      width={compact ? 22 : 26}
      height={compact ? 18 : 22}
      viewBox="0 0 28 22"
      fill="none"
      aria-hidden="true"
    >
      <path d="M1 3L5.5 3L8.5 19H4L1 3Z" fill="#FF1E9B" />
      <path d="M8.5 3L13 3L14.5 19H10L8.5 3Z" fill="#FF1E9B" opacity="0.88" />
      <path d="M16 3L20.5 3L18.5 19H14L16 3Z" fill="#FF1E9B" opacity="0.72" />
      <path d="M23 3L27.5 3L23.5 19H19L23 3Z" fill="#FF1E9B" />
    </svg>
    <span
      className={`font-display font-black tracking-tight uppercase text-[#FF1E9B] ${
        compact ? 'text-base' : 'text-lg sm:text-[19px]'
      }`}
    >
      WAYGROUND
    </span>
  </span>
);

function getBlankLesson(author = 'Teacher'): WaygroundLesson {
  return {
    id: createWaygroundId('wg'),
    code: generateWaygroundCode(),
    title: '',
    description: '',
    subject: 'math',
    grade: 'Grade 12',
    difficulty: 'medium',
    author,
    plays: 0,
    updatedAt: Date.now(),
    isCustom: true,
    questions: [
      {
        id: createWaygroundId('q'),
        type: 'mcq',
        prompt: '',
        choices: ['', '', '', ''],
        correctIndex: 0,
        explanation: '',
        timeLimit: 25,
        points: 1000,
      },
    ],
  };
}

export const WaygroundStudio: React.FC<WaygroundStudioProps> = ({
  settings,
  initialCode,
  standalone = false,
  onNotify,
}) => {
  const isKm = settings.language === 'km';

  // Persistent state
  const [customLessons, setCustomLessons] = useState<WaygroundLesson[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_LESSONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [reports, setReports] = useState<WaygroundSessionReport[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_REPORTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [demoRequests, setDemoRequests] = useState<WaygroundDemoRequest[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_DEMO_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [teacher, setTeacher] = useState<TeacherProfile | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_USER_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return null;
  });

  const [sharedHashLesson] = useState<WaygroundLesson | null>(() => decodeLessonFromHash());

  const allLessons = useMemo(() => {
    const base = [...customLessons, ...STARTER_WAYGROUND_LESSONS];
    if (sharedHashLesson && !base.some((l) => l.code === sharedHashLesson.code)) {
      return [sharedHashLesson, ...base];
    }
    return base;
  }, [customLessons, sharedHashLesson]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LESSONS_KEY, JSON.stringify(customLessons));
    } catch {
      // ignore
    }
  }, [customLessons]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_REPORTS_KEY, JSON.stringify(reports));
    } catch {
      // ignore
    }
  }, [reports]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DEMO_KEY, JSON.stringify(demoRequests));
    } catch {
      // ignore
    }
  }, [demoRequests]);

  useEffect(() => {
    try {
      if (teacher) localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(teacher));
      else localStorage.removeItem(STORAGE_USER_KEY);
    } catch {
      // ignore
    }
  }, [teacher]);

  // Navigation & UI state
  const [view, setView] = useState<WgView>(initialCode ? 'join' : 'home');
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<WaygroundSubject | 'all'>('all');
  const navRef = useRef<HTMLDivElement>(null);

  // Modals
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [demoSubmitted, setDemoSubmitted] = useState(false);
  const [demoForm, setDemoForm] = useState({
    fullName: '',
    email: '',
    organization: '',
    role: 'School Admin',
    learnersCount: '100 - 500',
  });

  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup' | null>(null);
  const [authForm, setAuthForm] = useState({ name: '', email: '', school: '' });

  const [shareLesson, setShareLesson] = useState<WaygroundLesson | null>(null);
  const [shareMode, setShareMode] = useState<'lesson' | 'portal'>('lesson');
  const [showProjectorQr, setShowProjectorQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [publicUrl, setPublicUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_PUBLIC_URL_KEY) || '';
    } catch {
      return '';
    }
  });

  // Editor state
  const [editingLesson, setEditingLesson] = useState<WaygroundLesson>(() =>
    getBlankLesson(teacher?.name || (isKm ? 'គ្រូបង្រៀន' : 'Teacher'))
  );
  const [mathTarget, setMathTarget] = useState<{
    questionId: string;
    choiceIndex?: number;
    field: 'prompt' | 'choice' | 'explanation';
  } | null>(null);

  // Join by code state
  const normalizedInitialCode =
    initialCode && initialCode.toLowerCase() !== 'join' ? initialCode.replace(/\D/g, '') : '';
  const [joinCodeInput, setJoinCodeInput] = useState(normalizedInitialCode);
  const [studentNameInput, setStudentNameInput] = useState('');
  const [joinError, setJoinError] = useState('');

  // Gameplay state
  const [activeLesson, setActiveLesson] = useState<WaygroundLesson | null>(null);
  const [playQuestions, setPlayQuestions] = useState<WaygroundQuestion[]>([]);
  const [playMode, setPlayMode] = useState<'solo' | 'live' | 'assigned'>('solo');
  const [playerName, setPlayerName] = useState('');
  const [qIdx, setQIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(25);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [fillValue, setFillValue] = useState('');
  const [answered, setAnswered] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [hiddenChoices, setHiddenChoices] = useState<number[]>([]);
  const [powerup5050Used, setPowerup5050Used] = useState(false);
  const [powerupTimeUsed, setPowerupTimeUsed] = useState(false);
  const [sessionResults, setSessionResults] = useState<
    { questionId: string; prompt: string; correct: boolean }[]
  >([]);
  const [gameFinished, setGameFinished] = useState(false);

  // Flashcards state
  const [flashIdx, setFlashIdx] = useState(0);
  const [flashFlipped, setFlashFlipped] = useState(false);
  const [flashKnownIds, setFlashKnownIds] = useState<string[]>([]);

  // Close dropdown menus on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Build QR code & shareable URL (direct lesson link or reusable portal link)
  const getBaseShareUrl = () => {
    const raw = publicUrl.trim();
    if (raw) {
      try {
        const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
        const parsed = new URL(candidate);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          parsed.search = '';
          parsed.hash = '';
          return parsed.toString();
        }
      } catch {
        // fallback below
      }
    }
    return typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';
  };

  const getShareUrl = (
    lesson: WaygroundLesson | null,
    mode: 'lesson' | 'portal' = shareMode,
    forQr = false
  ) => {
    const base = getBaseShareUrl();
    const sep = base.includes('?') ? '&' : '?';
    if (mode === 'portal' || !lesson) {
      return `${base}${sep}wayground=join`;
    }
    const codeUrl = `${base}${sep}wayground=${lesson.code}`;
    if (lesson.isCustom) {
      const encoded = encodeLessonForHash(lesson);
      if (encoded) {
        const fullUrl = `${codeUrl}#wg=${encoded}`;
        if (!forQr || fullUrl.length <= 1300) return fullUrl;
      }
    }
    return codeUrl;
  };

  const activeShareUrl = shareLesson ? getShareUrl(shareLesson, shareMode, false) : '';
  const activeQrUrl = shareLesson ? getShareUrl(shareLesson, shareMode, true) : '';
  const isShareUrlPrivate = activeShareUrl ? isPrivatePreviewUrl(activeShareUrl) : false;
  const isCustomPayloadTooLongForQr = Boolean(
    shareLesson?.isCustom && shareMode === 'lesson' && activeShareUrl !== activeQrUrl
  );

  const openShareModal = (lesson?: WaygroundLesson, mode: 'lesson' | 'portal' = 'lesson') => {
    const target = lesson || allLessons[0] || STARTER_WAYGROUND_LESSONS[0];
    setShareLesson(target);
    setShareMode(mode);
    setCopiedLink(false);
    setShowProjectorQr(false);
  };

  useEffect(() => {
    if (!shareLesson || !activeQrUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(activeQrUrl, {
      width: 520,
      margin: 2,
      color: { dark: '#361329', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [shareLesson, activeQrUrl]);

  const handleDownloadQrPoster = () => {
    if (!qrDataUrl || !shareLesson) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = 900;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Burgundy poster background
      ctx.fillStyle = '#361329';
      ctx.fillRect(0, 0, 720, 900);

      // Header text
      ctx.fillStyle = '#FF1E9B';
      ctx.font = 'bold 38px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WAYGROUND', 360, 78);

      ctx.fillStyle = '#F4F1DF';
      ctx.font = 'bold 28px sans-serif';
      const titleText =
        shareMode === 'portal'
          ? isKm
            ? 'ស្កេនដើម្បីចូលរួម'
            : 'Scan to Join'
          : shareLesson.title;
      ctx.fillText(titleText.slice(0, 34), 360, 128);

      // White QR card
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(100, 165, 520, 520, 28);
      ctx.fill();
      ctx.drawImage(img, 120, 185, 480, 480);

      // Code badge
      if (shareMode === 'lesson') {
        ctx.fillStyle = '#FF1E9B';
        ctx.font = 'bold 62px monospace';
        ctx.fillText(shareLesson.code, 360, 770);
      } else {
        ctx.fillStyle = '#F4F1DF';
        ctx.font = 'bold 30px sans-serif';
        ctx.fillText(
          isKm ? 'បញ្ចូលកូដ ៦ ខ្ទង់ពីគ្រូ' : 'Enter 6-digit code',
          360,
          758
        );
      }

      // Short URL footer
      ctx.fillStyle = '#D8C7D2';
      ctx.font = '18px monospace';
      const shortUrl = activeQrUrl.split('#')[0];
      ctx.fillText(shortUrl.slice(0, 58), 360, 835);

      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download =
        shareMode === 'portal'
          ? 'wayground-portal-qr.png'
          : `wayground-${shareLesson.code}-qr.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onNotify(isKm ? 'បានទាញយករូបភាព QR Poster!' : 'Downloaded QR poster PNG!');
    };
    img.src = qrDataUrl;
  };

  // Countdown timer during active quiz
  useEffect(() => {
    if (view !== 'play' || gameFinished || answered || !playQuestions[qIdx]) return;
    if (timeLeft <= 0) {
      handleRevealAnswer(null, '');
      return;
    }
    const id = window.setTimeout(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, gameFinished, answered, timeLeft, qIdx, playQuestions]);

  // Auto-open matching lesson when deep-linked ?wayground=CODE
  useEffect(() => {
    if (!initialCode || initialCode.toLowerCase() === 'join') return;
    const match = allLessons.find((l) => l.code === initialCode.trim());
    if (match) {
      setJoinCodeInput(match.code);
    }
  }, [allLessons, initialCode]);

  const directMatchedLesson = useMemo(() => {
    if (!normalizedInitialCode) return null;
    return allLessons.find((l) => l.code === normalizedInitialCode) || null;
  }, [allLessons, normalizedInitialCode]);

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allLessons.filter((lesson) => {
      if (subjectFilter !== 'all' && lesson.subject !== subjectFilter) return false;
      if (!q) return true;
      return `${lesson.title} ${lesson.description} ${lesson.grade} ${lesson.code} ${lesson.subject}`
        .toLowerCase()
        .includes(q);
    });
  }, [allLessons, searchQuery, subjectFilter]);

  const startLessonPlay = (
    lesson: WaygroundLesson,
    mode: 'solo' | 'live' | 'assigned' = 'solo',
    subset?: WaygroundQuestion[],
    customName?: string
  ) => {
    const qList = subset && subset.length > 0 ? subset : lesson.questions;
    if (qList.length === 0) return;
    setActiveLesson(lesson);
    setPlayQuestions(qList);
    setPlayMode(mode);
    setPlayerName(customName?.trim() || teacher?.name || (isKm ? 'សិស្ស' : 'Learner'));
    setQIdx(0);
    setTimeLeft(qList[0].timeLimit || 25);
    setSelectedChoice(null);
    setFillValue('');
    setAnswered(false);
    setIsCorrect(false);
    setScore(0);
    setStreak(0);
    setHiddenChoices([]);
    setPowerup5050Used(false);
    setPowerupTimeUsed(false);
    setSessionResults([]);
    setGameFinished(false);
    setView('play');
  };

  const handleRevealAnswer = (choiceIdx: number | null, textVal: string) => {
    const q = playQuestions[qIdx];
    if (!q || answered) return;

    let correct = false;
    if (q.type === 'mcq') {
      correct = choiceIdx === q.correctIndex;
      setSelectedChoice(choiceIdx);
    } else if (q.type === 'fill') {
      const cleanUser = textVal.trim().toLowerCase();
      const cleanAns = (q.correctText || '').trim().toLowerCase();
      correct = Boolean(cleanUser && cleanAns && cleanUser === cleanAns);
    } else {
      // Poll / open-ended always count as completed
      correct = true;
      setSelectedChoice(choiceIdx);
    }

    setAnswered(true);
    setIsCorrect(correct);

    let gained = 0;
    if (correct && q.type !== 'poll' && q.type !== 'open') {
      const speedBonus = Math.round((timeLeft / Math.max(1, q.timeLimit)) * 400);
      const streakBonus = Math.min(streak, 5) * 100;
      gained = (q.points || 1000) + speedBonus + streakBonus;
      setScore((s) => s + gained);
      setStreak((st) => st + 1);
      playAssignChime(settings.soundPreset, settings.soundVolume);
    } else if (!correct) {
      setStreak(0);
      playTickSound(settings.soundPreset, settings.soundVolume);
    }

    setSessionResults((prev) => [
      ...prev,
      { questionId: q.id, prompt: q.prompt, correct },
    ]);
  };

  const handleNextQuestion = () => {
    if (qIdx + 1 >= playQuestions.length) {
      const total = playQuestions.length;
      const correctCount = sessionResults.filter((r) => r.correct).length;
      const accuracy = Math.round((correctCount / Math.max(1, total)) * 100);
      if (activeLesson) {
        const rep: WaygroundSessionReport = {
          id: createWaygroundId('rep'),
          lessonId: activeLesson.id,
          lessonTitle: activeLesson.title,
          studentName: playerName || (isKm ? 'សិស្ស' : 'Learner'),
          score,
          correctCount,
          totalQuestions: total,
          accuracy,
          mode: playMode,
          missedPrompts: sessionResults.filter((r) => !r.correct).map((r) => r.prompt),
          questionResults: sessionResults,
          completedAt: Date.now(),
        };
        setReports((prev) => [rep, ...prev]);
        setCustomLessons((prev) =>
          prev.map((l) => (l.id === activeLesson.id ? { ...l, plays: l.plays + 1 } : l))
        );
      }
      setGameFinished(true);
      playWinFanfare(settings.soundPreset, settings.soundVolume);
      return;
    }

    const nextIdx = qIdx + 1;
    setQIdx(nextIdx);
    setTimeLeft(playQuestions[nextIdx].timeLimit || 25);
    setSelectedChoice(null);
    setFillValue('');
    setAnswered(false);
    setIsCorrect(false);
    setHiddenChoices([]);
  };

  const handleUse5050 = () => {
    const q = playQuestions[qIdx];
    if (!q || q.type !== 'mcq' || answered || powerup5050Used) return;
    const wrongIndices = q.choices
      .map((_, i) => i)
      .filter((i) => i !== q.correctIndex);
    setHiddenChoices(wrongIndices.slice(0, 2));
    setPowerup5050Used(true);
  };

  const handleUseTimeBoost = () => {
    if (answered || powerupTimeUsed) return;
    setTimeLeft((t) => t + 10);
    setPowerupTimeUsed(true);
  };

  const openFlashcards = (lesson: WaygroundLesson) => {
    setActiveLesson(lesson);
    setFlashIdx(0);
    setFlashFlipped(false);
    setFlashKnownIds([]);
    setView('flashcards');
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCodeInput.replace(/\s+/g, '');
    const match = allLessons.find((l) => l.code === clean);
    if (!match) {
      setJoinError(
        isKm
          ? 'រកមិនឃើញកូដមេរៀននេះទេ។ សូមពិនិត្យកូដ ៦ ខ្ទង់ម្តងទៀត (ឧ. 482910)។'
          : 'Game code not found. Try a 6-digit code like 482910.'
      );
      return;
    }
    setJoinError('');
    startLessonPlay(match, 'live', undefined, studentNameInput);
  };

  const handleSaveLesson = () => {
    if (!editingLesson.title.trim()) {
      onNotify(isKm ? 'សូមបញ្ចូលចំណងជើងមេរៀន!' : 'Please enter a lesson title.');
      return;
    }
    const cleanQs = editingLesson.questions.filter((q) => q.prompt.trim());
    if (cleanQs.length === 0) {
      onNotify(isKm ? 'សូមបន្ថែមយ៉ាងតិច ១ សំណួរ!' : 'Add at least 1 question.');
      return;
    }
    const saved: WaygroundLesson = {
      ...editingLesson,
      title: editingLesson.title.trim(),
      questions: cleanQs,
      updatedAt: Date.now(),
      isCustom: true,
    };
    setCustomLessons((prev) => {
      const idx = prev.findIndex((l) => l.id === saved.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = saved;
        return copy;
      }
      return [saved, ...prev];
    });
    onNotify(isKm ? `បានរក្សាទុក "${saved.title}" រួចរាល់!` : `Saved "${saved.title}"!`);
    setView('library');
  };

  const handleDeleteCustomLesson = (id: string) => {
    setCustomLessons((prev) => prev.filter((l) => l.id !== id));
    onNotify(isKm ? 'បានលុបមេរៀន' : 'Lesson deleted');
  };

  const handleExportReportsCsv = () => {
    if (reports.length === 0) return;
    const header = ['Student', 'Lesson', 'Mode', 'Score', 'Correct', 'Total', 'Accuracy%', 'Date'];
    const rows = reports.map((r) => [
      `"${r.studentName.replace(/"/g, '""')}"`,
      `"${r.lessonTitle.replace(/"/g, '""')}"`,
      r.mode,
      r.score,
      r.correctCount,
      r.totalQuestions,
      r.accuracy,
      `"${new Date(r.completedAt).toLocaleString()}"`,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'wayground-reports.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    onNotify(isKm ? 'បានទាញយករបាយការណ៍ CSV!' : 'Exported CSV report!');
  };

  const handleSubmitDemo = (e: React.FormEvent) => {
    e.preventDefault();
    const entry: WaygroundDemoRequest = {
      id: createWaygroundId('demo'),
      ...demoForm,
      submittedAt: Date.now(),
    };
    setDemoRequests((prev) => [entry, ...prev]);
    setDemoSubmitted(true);
    onNotify(isKm ? 'បានផ្ញើសំណើ Book a demo រួចរាល់!' : 'Demo request submitted!');
  };

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authForm.email.trim()) return;
    const nextTeacher: TeacherProfile = {
      name: authForm.name.trim() || authForm.email.split('@')[0],
      email: authForm.email.trim(),
      school: authForm.school.trim() || (isKm ? 'សាលារៀនរបស់ខ្ញុំ' : 'My School'),
    };
    setTeacher(nextTeacher);
    setAuthModalMode(null);
    onNotify(
      isKm
        ? `ស្វាគមន៍ ${nextTeacher.name}!`
        : `Welcome to Wayground, ${nextTeacher.name}!`
    );
    setView('library');
  };

  const insertMathIntoEditor = (latex: string, display = false) => {
    if (!mathTarget) return;
    const wrapped = display ? `$$${latex}$$` : `$${latex}$`;
    setEditingLesson((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => {
        if (q.id !== mathTarget.questionId) return q;
        if (mathTarget.field === 'prompt') {
          return { ...q, prompt: q.prompt ? `${q.prompt} ${wrapped}` : wrapped };
        }
        if (mathTarget.field === 'explanation') {
          return {
            ...q,
            explanation: q.explanation ? `${q.explanation} ${wrapped}` : wrapped,
          };
        }
        if (mathTarget.field === 'choice' && mathTarget.choiceIndex !== undefined) {
          const choices = [...q.choices];
          const cur = choices[mathTarget.choiceIndex] || '';
          choices[mathTarget.choiceIndex] = cur ? `${cur} ${wrapped}` : wrapped;
          return { ...q, choices };
        }
        return q;
      }),
    }));
    setMathTarget(null);
  };

  const navigate = (next: WgView) => {
    setView(next);
    setOpenMenu(null);
    setMobileMenuOpen(false);
  };

  // Mastery analytics for Reports view
  const reportStats = useMemo(() => {
    if (reports.length === 0) {
      return { avgAcc: 0, totalSessions: 0, topScore: 0, weakTopics: [] as { prompt: string; missRate: number }[] };
    }
    const avgAcc = Math.round(reports.reduce((s, r) => s + r.accuracy, 0) / reports.length);
    const topScore = Math.max(...reports.map((r) => r.score));
    const map = new Map<string, { total: number; missed: number }>();
    for (const r of reports) {
      for (const qr of r.questionResults) {
        const cur = map.get(qr.prompt) || { total: 0, missed: 0 };
        cur.total += 1;
        if (!qr.correct) cur.missed += 1;
        map.set(qr.prompt, cur);
      }
    }
    const weakTopics = Array.from(map.entries())
      .map(([prompt, d]) => ({ prompt, missRate: Math.round((d.missed / d.total) * 100) }))
      .sort((a, b) => b.missRate - a.missRate)
      .slice(0, 6);
    return { avgAcc, totalSessions: reports.length, topScore, weakTopics };
  }, [reports]);

  return (
    <div
      className={
        standalone
          ? 'w-full min-h-screen flex flex-col bg-[#2B0D20] text-[#24101D]'
          : 'w-full rounded-2xl overflow-hidden shadow-xl border border-[#4D1E3B] bg-[#FAF7F2] text-[#24101D]'
      }
    >
      {/* ── STANDALONE PARTICIPANT HEADER (NO TEACHER CLUTTER) ──────── */}
      {standalone ? (
        <div className="sticky top-0 z-30 bg-[#361329] text-[#F4F1DF] border-b border-white/10">
          <div className="max-w-[960px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate('join')}
              className="cursor-pointer shrink-0"
              aria-label="Wayground Join"
            >
              <WaygroundLogo compact />
            </button>
            <div className="flex items-center gap-2">
              {view !== 'join' && (
                <button
                  type="button"
                  onClick={() => navigate('join')}
                  className="px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-xs font-bold text-[#F4F1DF] cursor-pointer whitespace-nowrap"
                >
                  {isKm ? 'បញ្ចូលកូដផ្សេង' : 'Join another'}
                </button>
              )}
              <a
                href={getBaseShareUrl() || '/'}
                className="px-2.5 py-1.5 rounded-md text-xs font-semibold text-[#F4F1DF]/75 hover:text-white transition-colors whitespace-nowrap"
              >
                {isKm ? 'ទំព័រដើម' : 'Full Studio'}
              </a>
            </div>
          </div>
        </div>
      ) : (
      /* ── EXACT WAYGROUND BURGUNDY TOP NAVBAR ──────────────────────── */
      <div
        ref={navRef}
        className="sticky top-0 z-30 bg-[#361329] text-[#F4F1DF] border-b border-white/10"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Left: Logo + Nav Links */}
          <div className="flex items-center gap-5 lg:gap-7 min-w-0">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="cursor-pointer flex items-center shrink-0"
            >
              <WaygroundLogo />
            </button>

            <nav className="hidden xl:flex items-center gap-5 text-[13.5px] font-medium text-[#F4F1DF]/95">
              {/* For educators dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'educators' ? null : 'educators')}
                  className="inline-flex items-center gap-1 hover:text-[#FF78C2] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{isKm ? 'សម្រាប់គ្រូបង្រៀន' : 'For educators'}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {openMenu === 'educators' && (
                  <div className="absolute left-0 top-full mt-2 w-60 rounded-xl bg-white text-[#24101D] shadow-xl border border-[#E5D8DF] py-2 z-40">
                    <button
                      type="button"
                      onClick={() => navigate('library')}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-[#FAF0F5] flex items-center gap-2.5 cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4 text-[#FF1E9B]" />
                      <span>{isKm ? 'បណ្ណាល័យមេរៀន & សំណួរ' : 'Explore Library'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLesson(getBlankLesson(teacher?.name));
                        navigate('create');
                      }}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-[#FAF0F5] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4 text-[#FF1E9B]" />
                      <span>{isKm ? 'បង្កើត Quiz / មេរៀនថ្មី' : 'Create Quiz & Lesson'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('reports')}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-[#FAF0F5] flex items-center gap-2.5 cursor-pointer"
                    >
                      <BarChart3 className="w-4 h-4 text-[#FF1E9B]" />
                      <span>{isKm ? 'របាយការណ៍ & លទ្ធផលសិស្ស' : 'Mastery Reports'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* For schools dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'schools' ? null : 'schools')}
                  className="inline-flex items-center gap-1 hover:text-[#FF78C2] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{isKm ? 'សាលា និងមន្ទីរអប់រំ' : 'For schools and districts'}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {openMenu === 'schools' && (
                  <div className="absolute left-0 top-full mt-2 w-60 rounded-xl bg-white text-[#24101D] shadow-xl border border-[#E5D8DF] py-2 z-40">
                    <button
                      type="button"
                      onClick={() => navigate('schools')}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-[#FAF0F5] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Building2 className="w-4 h-4 text-[#FF1E9B]" />
                      <span>{isKm ? 'ដំណោះស្រាយសម្រាប់សាលា' : 'School & District Suite'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('reports')}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-[#FAF0F5] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Users className="w-4 h-4 text-[#FF1E9B]" />
                      <span>{isKm ? 'ការវិភាគទិន្នន័យសិស្ស' : 'Administrator Insights'}</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => navigate('plans')}
                className="hover:text-[#FF78C2] transition-colors cursor-pointer whitespace-nowrap"
              >
                {isKm ? 'កញ្ចប់តម្លៃ' : 'Plans'}
              </button>

              {/* Resources dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'resources' ? null : 'resources')}
                  className="inline-flex items-center gap-1 hover:text-[#FF78C2] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{isKm ? 'ធនធាន' : 'Resources'}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {openMenu === 'resources' && (
                  <div className="absolute left-0 top-full mt-2 w-56 rounded-xl bg-white text-[#24101D] shadow-xl border border-[#E5D8DF] py-2 z-40">
                    <button
                      type="button"
                      onClick={() => navigate('resources')}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-[#FAF0F5] cursor-pointer"
                    >
                      {isKm ? 'មគ្គុទ្ទេសក៍គ្រូបង្រៀន' : 'Teacher Guides'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openFlashcards(STARTER_WAYGROUND_LESSONS[0])}
                      className="w-full px-4 py-2 text-left text-sm hover:bg-[#FAF0F5] cursor-pointer"
                    >
                      {isKm ? 'ប័ណ្ណពាក្យ Flashcards' : 'Flashcards Studio'}
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => navigate('business')}
                className="hover:text-[#FF78C2] transition-colors cursor-pointer whitespace-nowrap"
              >
                {isKm ? 'សម្រាប់ស្ថាប័ន' : 'For Business'}
              </button>
            </nav>
          </div>

          {/* Right: QR & Link, Enter code, Log in, Sign up free, Book a demo */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openShareModal(undefined, 'portal')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-[13px] font-bold text-[#F4F1DF] cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5 text-[#FF78C2]" />
              <span className="hidden sm:inline">{isKm ? 'QR & Link' : 'QR & Link'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('join')}
              className="hidden sm:inline-flex items-center px-2.5 py-1.5 text-[13.5px] font-semibold text-[#F4F1DF] hover:text-[#FF78C2] cursor-pointer whitespace-nowrap"
            >
              {isKm ? 'បញ្ចូលកូដ' : 'Enter code'}
            </button>

            {teacher ? (
              <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-white/20">
                <button
                  type="button"
                  onClick={() => navigate('library')}
                  className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#F4F1DF] text-[#2B0D20] cursor-pointer whitespace-nowrap"
                >
                  {teacher.name}
                </button>
                <button
                  type="button"
                  onClick={() => setTeacher(null)}
                  title={isKm ? 'ចាកចេញ' : 'Log out'}
                  className="p-1.5 text-[#F4F1DF]/80 hover:text-white cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setAuthModalMode('login')}
                  className="hidden md:inline-flex items-center px-2.5 py-1.5 text-[13.5px] font-semibold text-[#F4F1DF] hover:text-white cursor-pointer whitespace-nowrap"
                >
                  {isKm ? 'ចូលគណនី' : 'Log in'}
                </button>
                <span className="hidden md:inline-block h-6 w-px bg-white/20" />
                <button
                  type="button"
                  onClick={() => setAuthModalMode('signup')}
                  className="hidden sm:inline-flex items-center px-3.5 py-2 text-[13px] font-bold rounded-md bg-[#F4F1DF] text-[#2B0D20] hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isKm ? 'ចុះឈ្មោះឥតគិតថ្លៃ' : 'Sign up free'}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setDemoSubmitted(false);
                setShowDemoModal(true);
              }}
              className="px-3.5 py-2 text-[13px] font-bold rounded-md bg-[#FF1E9B] text-white hover:bg-[#E01186] transition-colors cursor-pointer whitespace-nowrap"
            >
              {isKm ? 'ស្នើសាកល្បង' : 'Book a demo'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="xl:hidden p-1.5 rounded-md text-[#F4F1DF] hover:bg-white/10 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="xl:hidden px-4 pb-4 pt-2 border-t border-white/10 bg-[#2B0D20] grid grid-cols-2 gap-2 text-sm">
            {[
              { id: 'library' as WgView, label: isKm ? 'បណ្ណាល័យ' : 'Library' },
              { id: 'create' as WgView, label: isKm ? 'បង្កើតថ្មី' : 'Create Quiz' },
              { id: 'join' as WgView, label: isKm ? 'បញ្ចូលកូដ' : 'Enter code' },
              { id: 'reports' as WgView, label: isKm ? 'របាយការណ៍' : 'Reports' },
              { id: 'plans' as WgView, label: isKm ? 'កញ្ចប់តម្លៃ' : 'Plans' },
              { id: 'schools' as WgView, label: isKm ? 'សាលារៀន' : 'Schools' },
              { id: 'resources' as WgView, label: isKm ? 'ធនធាន' : 'Resources' },
              { id: 'business' as WgView, label: isKm ? 'ស្ថាប័ន' : 'For Business' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'create') setEditingLesson(getBlankLesson(teacher?.name));
                  navigate(item.id);
                }}
                className="px-3 py-2 rounded-md bg-white/10 text-[#F4F1DF] text-left font-medium hover:bg-white/15 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>
      )}

      {/* ── VIEW 1: HOME (EXACT HERO MATCH + FEATURE LIBRARY) ────────── */}
      {view === 'home' && (
        <div>
          {/* Hero Section matching screenshot */}
          <section className="relative bg-gradient-to-b from-[#3A142C] via-[#361329] to-[#2B0D20] px-5 py-16 sm:py-24 lg:py-28 text-center">
            <div className="max-w-[820px] mx-auto space-y-6">
              <h1 className="font-display font-black tracking-tight text-[#F4F1DF] text-4xl sm:text-5xl lg:text-[62px] leading-[1.06]">
                {isKm ? (
                  <>
                    ធ្វើឱ្យគ្រប់មេរៀនរស់រវើក។
                    <br />
                    យល់ច្បាស់ពីសិស្សគ្រប់រូប។
                  </>
                ) : (
                  <>
                    Activate every lesson.
                    <br />
                    Know every learner.
                  </>
                )}
              </h1>

              <p className="text-[15.5px] sm:text-lg text-[#E9E0DA] max-w-[680px] mx-auto leading-relaxed">
                {isKm
                  ? 'Wayground ប្រែក្លាយកម្មវិធីសិក្សា និងមេរៀនរបស់អ្នកឱ្យក្លាយជាសកម្មភាពដែលសិស្សគ្រប់រូបអាចចូលរួម និងចង់បញ្ចប់ ព្រមទាំងបង្ហាញគ្រូ និងសាលាឱ្យដឹងពីអ្វីដែលសិស្សម្នាក់ៗត្រូវការបន្ត។'
                  : 'Wayground turns your curriculum, and anything else you teach, into something every student can access and wants to finish, then shows teachers, schools, and districts what each student needs next.'}
              </p>

              {/* Exact Dual CTA Cards from screenshot */}
              <div className="pt-3 flex flex-wrap items-stretch justify-center gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setDemoSubmitted(false);
                    setShowDemoModal(true);
                  }}
                  className="min-w-[180px] px-6 py-3.5 rounded-lg bg-[#FF1E9B] hover:bg-[#E01186] text-white text-left transition-transform active:scale-[0.98] shadow-lg cursor-pointer"
                >
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/90">
                    {isKm ? 'អ្នកគ្រប់គ្រងសាលា' : 'ADMINS'}
                  </div>
                  <div className="text-[17px] font-extrabold leading-tight mt-0.5">
                    {isKm ? 'ស្នើសាកល្បង' : 'Book a demo'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('library')}
                  className="min-w-[180px] px-6 py-3.5 rounded-lg bg-[#F4F1DF] hover:bg-white text-[#2B0D20] text-left transition-transform active:scale-[0.98] shadow-lg cursor-pointer"
                >
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#5A3E4D]">
                    {isKm ? 'គ្រូបង្រៀន' : 'TEACHERS'}
                  </div>
                  <div className="text-[17px] font-extrabold leading-tight mt-0.5">
                    {isKm ? 'ចាប់ផ្តើមឥតគិតថ្លៃ' : 'Sign up free'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => openShareModal(undefined, 'portal')}
                  className="min-w-[180px] px-6 py-3.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/25 text-[#F4F1DF] text-left transition-transform active:scale-[0.98] shadow-lg cursor-pointer"
                >
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#FF78C2] inline-flex items-center gap-1">
                    <QrCode className="w-3 h-3" />
                    {isKm ? 'សិក្ខាកាម' : 'PARTICIPANTS'}
                  </div>
                  <div className="text-[17px] font-extrabold leading-tight mt-0.5">
                    {isKm ? 'Link & QR ចូលរួម' : 'Share QR & Link'}
                  </div>
                </button>
              </div>
            </div>
          </section>

          {/* Compact Action Strip */}
          <section className="max-w-[1200px] mx-auto px-4 sm:px-6 -mt-7 relative z-10">
            <div className="bg-white rounded-xl shadow-md border border-[#E6DCE2] p-3 sm:p-4 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {[
                {
                  icon: Play,
                  title: isKm ? 'បញ្ចូលកូដលេងផ្ទាល់' : 'Join with Code',
                  desc: isKm ? 'កូដ ៦ ខ្ទង់ & QR Code' : '6-digit code & QR scan',
                  action: () => navigate('join'),
                },
                {
                  icon: Plus,
                  title: isKm ? 'បង្កើតមេរៀន & Quiz' : 'Create Quiz & Lesson',
                  desc: isKm ? 'គាំទ្រ MathType គណិត-វិទ្យា' : 'MathType equations ready',
                  action: () => {
                    setEditingLesson(getBlankLesson(teacher?.name));
                    navigate('create');
                  },
                },
                {
                  icon: Layers,
                  title: isKm ? 'ប័ណ្ណពាក្យ Flashcards' : 'Study Flashcards',
                  desc: isKm ? 'រំលឹកមេរៀនបែប 3D Flip' : 'Interactive 3D flip cards',
                  action: () => openFlashcards(STARTER_WAYGROUND_LESSONS[0]),
                },
                {
                  icon: BarChart3,
                  title: isKm ? 'របាយការណ៍លទ្ធផល' : 'Mastery Reports',
                  desc: isKm ? 'តាមដានពិន្ទុ និងទាញយក CSV' : 'Accuracy insights & CSV',
                  action: () => navigate('reports'),
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={item.action}
                    className="p-3 rounded-lg hover:bg-[#FAF0F5] border border-transparent hover:border-[#F5C6E0] transition-colors flex items-start gap-3 text-left cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-lg bg-[#361329] text-[#FF1E9B] flex items-center justify-center shrink-0">
                      <Icon className="w-4.5 h-4.5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#2B0D20] truncate">{item.title}</div>
                      <div className="text-xs text-[#6B5461] truncate">{item.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Featured Curriculum Library Preview */}
          <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display font-black text-2xl sm:text-3xl text-[#2B0D20]">
                  {isKm ? 'មេរៀន និងកម្រងសំណួរគំរូ' : 'Featured Curriculum Library'}
                </h2>
                <p className="text-sm text-[#6B5461] mt-1">
                  {isKm
                    ? 'ជ្រើសរើសមុខវិជ្ជាដើម្បីលេងផ្ទាល់ បង្ហាញ QR Code ឬរៀនជា Flashcards'
                    : 'Launch any ready-to-teach lesson live, share its QR code, or study with flashcards.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('library')}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#C80F78] hover:underline cursor-pointer"
              >
                <span>{isKm ? 'មើលបណ្ណាល័យទាំងអស់' : 'Open full library'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {allLessons.slice(0, 6).map((lesson) => {
                const subj = WAYGROUND_SUBJECTS.find((s) => s.id === lesson.subject);
                return (
                  <div
                    key={lesson.id}
                    className="bg-white rounded-xl border border-[#E6DCE2] shadow-xs hover:shadow-md transition-shadow p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span
                          className="text-white px-2.5 py-0.5 rounded-full"
                          style={{ backgroundColor: subj?.color || '#361329' }}
                        >
                          {isKm ? subj?.km : subj?.en}
                        </span>
                        <span className="font-mono text-[#6B5461]">#{lesson.code}</span>
                      </div>
                      <h3 className="font-display font-bold text-lg text-[#24101D] leading-snug">
                        {lesson.title}
                      </h3>
                      <p className="text-xs text-[#6B5461] line-clamp-2">{lesson.description}</p>
                      <div className="flex items-center gap-3 text-[11px] font-medium text-[#7A6170]">
                        <span>{lesson.grade}</span>
                        <span>·</span>
                        <span>
                          {lesson.questions.length} {isKm ? 'សំណួរ' : 'questions'}
                        </span>
                        <span>·</span>
                        <span>
                          {lesson.plays.toLocaleString()} {isKm ? 'ដង' : 'plays'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-3 border-t border-[#F1E9EE]">
                      <button
                        type="button"
                        onClick={() => startLessonPlay(lesson, 'solo')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-[#361329] text-[#F4F1DF] hover:bg-[#4D1E3B] cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>{isKm ? 'លេងផ្ទាល់' : 'Play'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openFlashcards(lesson)}
                        className="px-3 py-2 text-xs font-bold rounded-lg border border-[#E0CFD9] text-[#361329] hover:bg-[#FAF0F5] cursor-pointer"
                        title="Flashcards"
                      >
                        <Layers className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openShareModal(lesson, 'lesson')}
                        className="px-3 py-2 text-xs font-bold rounded-lg border border-[#F5C6E0] bg-[#FFF0F8] text-[#C80F78] hover:bg-[#FFE0F1] cursor-pointer"
                        title={isKm ? 'QR Code & Link' : 'Share QR & Link'}
                      >
                        <QrCode className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ── VIEW 2: FULL LIBRARY ─────────────────────────────────────── */}
      {view === 'library' && (
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-black text-2xl sm:text-3xl text-[#2B0D20]">
                {isKm ? 'បណ្ណាល័យ Wayground' : 'Wayground Library'}
              </h2>
              <p className="text-sm text-[#6B5461]">
                {isKm
                  ? `${allLessons.length} មេរៀនរួចរាល់សម្រាប់បង្រៀន ឬបង្កើតមេរៀនផ្ទាល់ខ្លួន។`
                  : `${allLessons.length} lessons ready to launch, assign, or customize.`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('reports')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg border border-[#D7C4CF] bg-white text-[#361329] hover:bg-[#FAF0F5] cursor-pointer"
              >
                <BarChart3 className="w-4 h-4" />
                <span>{isKm ? 'របាយការណ៍' : 'Reports'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingLesson(getBlankLesson(teacher?.name));
                  navigate('create');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-[#FF1E9B] text-white hover:bg-[#E01186] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isKm ? 'បង្កើត Quiz / មេរៀនថ្មី' : 'Create Quiz / Lesson'}</span>
              </button>
            </div>
          </div>

          {/* Search & Subject Filters */}
          <div className="bg-white rounded-xl border border-[#E6DCE2] p-4 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8C7080] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isKm ? 'ស្វែងរកមេរៀន មុខវិជ្ជា ឬកូដ...' : 'Search lessons, subjects, or 6-digit code...'}
                className="w-full pl-9 pr-4 py-2.5 text-sm rounded-lg border border-[#DFD1D9] focus:outline-none focus:border-[#FF1E9B]"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WAYGROUND_SUBJECTS.map((subj) => {
                const active = subjectFilter === subj.id;
                return (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => setSubjectFilter(subj.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-full cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#361329] text-[#F4F1DF]'
                        : 'bg-[#F5EEF2] text-[#4C3141] hover:bg-[#EBDCE5]'
                    }`}
                  >
                    {isKm ? subj.km : subj.en}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredLessons.map((lesson) => {
              const subj = WAYGROUND_SUBJECTS.find((s) => s.id === lesson.subject);
              return (
                <div
                  key={lesson.id}
                  className="bg-white rounded-xl border border-[#E6DCE2] p-5 flex flex-col justify-between gap-4 shadow-xs"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                      <span
                        className="text-white px-2.5 py-0.5 rounded-full"
                        style={{ backgroundColor: subj?.color || '#361329' }}
                      >
                        {isKm ? subj?.km : subj?.en}
                      </span>
                      <span className="font-mono text-[#6B5461]">Code: {lesson.code}</span>
                    </div>
                    <h3 className="font-display font-bold text-lg text-[#24101D]">{lesson.title}</h3>
                    <p className="text-xs text-[#6B5461]">{lesson.description}</p>
                    <div className="text-[11px] font-medium text-[#7A6170] flex flex-wrap gap-2 pt-1">
                      <span>{lesson.grade}</span>
                      <span>· {lesson.questions.length} Qs</span>
                      <span>· {lesson.author}</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#F1E9EE]">
                    <button
                      type="button"
                      onClick={() => startLessonPlay(lesson, 'live')}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-bold rounded-lg bg-[#361329] text-[#F4F1DF] hover:bg-[#4D1E3B] cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{isKm ? 'ចាប់ផ្តើម Live' : 'Start Live'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startLessonPlay(lesson, 'assigned')}
                      className="px-2.5 py-2 text-xs font-bold rounded-lg border border-[#D7C4CF] text-[#361329] hover:bg-[#FAF0F5] cursor-pointer"
                    >
                      {isKm ? 'ដាក់កិច្ចការ' : 'Assign'}
                    </button>
                    <button
                      type="button"
                      onClick={() => openFlashcards(lesson)}
                      className="p-2 rounded-lg border border-[#D7C4CF] text-[#361329] hover:bg-[#FAF0F5] cursor-pointer"
                      title="Flashcards"
                    >
                      <Layers className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openShareModal(lesson, 'lesson')}
                      className="p-2 rounded-lg border border-[#F5C6E0] bg-[#FFF0F8] text-[#C80F78] hover:bg-[#FFE0F1] cursor-pointer"
                      title="QR & Share Link"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                    </button>
                    {lesson.isCustom && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLesson(JSON.parse(JSON.stringify(lesson)));
                            navigate('create');
                          }}
                          className="px-2 py-2 text-xs font-bold text-[#361329] hover:underline cursor-pointer"
                        >
                          {isKm ? 'កែ' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomLesson(lesson.id)}
                          className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── VIEW 3: CREATE / EDIT QUIZ & LESSON (WITH MATHTYPE) ───────── */}
      {view === 'create' && (
        <div className="max-w-[920px] mx-auto px-4 sm:px-6 py-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate('library')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#5A3E4D] hover:text-[#2B0D20] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isKm ? 'ត្រឡប់ទៅបណ្ណាល័យ' : 'Back to Library'}</span>
            </button>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-[#6B5461] bg-white border border-[#E6DCE2] px-2.5 py-1.5 rounded-lg">
                Code: {editingLesson.code}
              </span>
              <button
                type="button"
                onClick={handleSaveLesson}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-bold rounded-lg bg-[#FF1E9B] text-white hover:bg-[#E01186] cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{isKm ? 'រក្សាទុកមេរៀន' : 'Save Lesson'}</span>
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E6DCE2] p-5 sm:p-6 space-y-4">
            <input
              type="text"
              value={editingLesson.title}
              onChange={(e) => setEditingLesson((p) => ({ ...p, title: e.target.value }))}
              placeholder={isKm ? 'ចំណងជើងមេរៀន ឬកម្រងសំណួរ...' : 'Lesson or quiz title...'}
              className="w-full text-xl sm:text-2xl font-display font-bold text-[#24101D] border-b-2 border-[#E6DCE2] focus:border-[#FF1E9B] pb-2 focus:outline-none"
            />
            <textarea
              rows={2}
              value={editingLesson.description}
              onChange={(e) => setEditingLesson((p) => ({ ...p, description: e.target.value }))}
              placeholder={isKm ? 'សេចក្តីពិពណ៌នាខ្លី...' : 'Short description for learners...'}
              className="w-full text-sm px-3 py-2 rounded-lg border border-[#E6DCE2] focus:outline-none focus:border-[#FF1E9B]"
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block text-xs font-semibold text-[#5A3E4D]">
                {isKm ? 'មុខវិជ្ជា' : 'Subject'}
                <select
                  value={editingLesson.subject}
                  onChange={(e) =>
                    setEditingLesson((p) => ({
                      ...p,
                      subject: e.target.value as WaygroundSubject,
                    }))
                  }
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E6DCE2] bg-white"
                >
                  {WAYGROUND_SUBJECTS.filter((s) => s.id !== 'all').map((s) => (
                    <option key={s.id} value={s.id}>
                      {isKm ? s.km : s.en}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-[#5A3E4D]">
                {isKm ? 'កម្រិតថ្នាក់' : 'Grade'}
                <input
                  type="text"
                  value={editingLesson.grade}
                  onChange={(e) => setEditingLesson((p) => ({ ...p, grade: e.target.value }))}
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E6DCE2]"
                />
              </label>
              <label className="block text-xs font-semibold text-[#5A3E4D]">
                {isKm ? 'កម្រិតពិបាក' : 'Difficulty'}
                <select
                  value={editingLesson.difficulty}
                  onChange={(e) =>
                    setEditingLesson((p) => ({
                      ...p,
                      difficulty: e.target.value as 'easy' | 'medium' | 'hard',
                    }))
                  }
                  className="mt-1 w-full px-3 py-2 text-sm rounded-lg border border-[#E6DCE2] bg-white"
                >
                  <option value="easy">{isKm ? 'ងាយ' : 'Easy'}</option>
                  <option value="medium">{isKm ? 'មធ្យម' : 'Medium'}</option>
                  <option value="hard">{isKm ? 'ពិបាក' : 'Hard'}</option>
                </select>
              </label>
            </div>
          </div>

          {/* Question Cards */}
          <div className="space-y-4">
            {editingLesson.questions.map((q, idx) => (
              <div
                key={q.id}
                className="bg-white rounded-xl border border-[#E6DCE2] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold px-2.5 py-1 rounded bg-[#361329] text-[#F4F1DF]">
                    {isKm ? `សំណួរទី ${idx + 1}` : `Question ${idx + 1}`}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={q.type}
                      onChange={(e) => {
                        const t = e.target.value as WaygroundQuestionType;
                        setEditingLesson((p) => ({
                          ...p,
                          questions: p.questions.map((it) =>
                            it.id === q.id
                              ? {
                                  ...it,
                                  type: t,
                                  choices:
                                    t === 'mcq' || t === 'poll'
                                      ? it.choices.length >= 2
                                        ? it.choices
                                        : ['', '', '', '']
                                      : [],
                                  correctIndex: t === 'mcq' ? 0 : -1,
                                }
                              : it
                          ),
                        }));
                      }}
                      className="px-2.5 py-1 text-xs rounded border border-[#DFD1D9] bg-white font-semibold"
                    >
                      <option value="mcq">{isKm ? 'ពហុជ្រើសរើស' : 'Multiple Choice'}</option>
                      <option value="fill">{isKm ? 'បំពេញចន្លោះ' : 'Fill in the Blank'}</option>
                      <option value="poll">{isKm ? 'ស្ទង់មតិ' : 'Poll'}</option>
                      <option value="open">{isKm ? 'សរសេរចម្លើយ' : 'Open-Ended'}</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setMathTarget({ questionId: q.id, field: 'prompt' })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded bg-[#6D28D9] text-white hover:bg-[#5B21B6] cursor-pointer"
                    >
                      <Sigma className="w-3.5 h-3.5" />
                      <span>MathType</span>
                    </button>
                    <select
                      value={q.timeLimit}
                      onChange={(e) =>
                        setEditingLesson((p) => ({
                          ...p,
                          questions: p.questions.map((it) =>
                            it.id === q.id ? { ...it, timeLimit: Number(e.target.value) } : it
                          ),
                        }))
                      }
                      className="px-2 py-1 text-xs rounded border border-[#DFD1D9] bg-white"
                    >
                      {[15, 20, 25, 30, 45, 60].map((sec) => (
                        <option key={sec} value={sec}>
                          {sec}s
                        </option>
                      ))}
                    </select>
                    {editingLesson.questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingLesson((p) => ({
                            ...p,
                            questions: p.questions.filter((it) => it.id !== q.id),
                          }))
                        }
                        className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <input
                  type="text"
                  value={q.prompt}
                  onChange={(e) =>
                    setEditingLesson((p) => ({
                      ...p,
                      questions: p.questions.map((it) =>
                        it.id === q.id ? { ...it, prompt: e.target.value } : it
                      ),
                    }))
                  }
                  placeholder={isKm ? 'វាយសំណួរនៅទីនេះ...' : 'Enter your question...'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DFD1D9] focus:outline-none focus:border-[#FF1E9B]"
                />
                {q.prompt.includes('$') && (
                  <div className="px-3 py-2 rounded-lg bg-[#FAF7FF] border border-[#E4D7FB] text-sm text-[#1E1B4B]">
                    <MathText text={q.prompt} />
                  </div>
                )}

                {(q.type === 'mcq' || q.type === 'poll') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.choices.map((ch, cIdx) => (
                      <div key={cIdx} className="flex items-center gap-2">
                        {q.type === 'mcq' && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingLesson((p) => ({
                                ...p,
                                questions: p.questions.map((it) =>
                                  it.id === q.id ? { ...it, correctIndex: cIdx } : it
                                ),
                              }))
                            }
                            className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer ${
                              q.correctIndex === cIdx
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-[#CBD5E1] text-transparent hover:border-emerald-500'
                            }`}
                            title={isKm ? 'កំណត់ជាចម្លើយត្រឹមត្រូវ' : 'Mark correct'}
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        <input
                          type="text"
                          value={ch}
                          onChange={(e) =>
                            setEditingLesson((p) => ({
                              ...p,
                              questions: p.questions.map((it) =>
                                it.id === q.id
                                  ? {
                                      ...it,
                                      choices: it.choices.map((old, i) =>
                                        i === cIdx ? e.target.value : old
                                      ),
                                    }
                                  : it
                              ),
                            }))
                          }
                          placeholder={`${isKm ? 'ជម្រើស' : 'Option'} ${cIdx + 1}`}
                          className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-[#DFD1D9]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setMathTarget({
                              questionId: q.id,
                              field: 'choice',
                              choiceIndex: cIdx,
                            })
                          }
                          className="p-1.5 rounded border border-[#D8C9F0] text-[#6D28D9] hover:bg-[#FAF7FF] cursor-pointer"
                          title="Insert MathType"
                        >
                          <Sigma className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {q.type === 'fill' && (
                  <input
                    type="text"
                    value={q.correctText || ''}
                    onChange={(e) =>
                      setEditingLesson((p) => ({
                        ...p,
                        questions: p.questions.map((it) =>
                          it.id === q.id ? { ...it, correctText: e.target.value } : it
                        ),
                      }))
                    }
                    placeholder={isKm ? 'ចម្លើយត្រឹមត្រូវ...' : 'Expected exact answer...'}
                    className="w-full sm:w-1/2 px-3 py-2 text-sm rounded-lg border border-emerald-400 bg-emerald-50/40"
                  />
                )}

                <input
                  type="text"
                  value={q.explanation || ''}
                  onChange={(e) =>
                    setEditingLesson((p) => ({
                      ...p,
                      questions: p.questions.map((it) =>
                        it.id === q.id ? { ...it, explanation: e.target.value } : it
                      ),
                    }))
                  }
                  placeholder={isKm ? 'ការពន្យល់ចម្លើយ (បង្ហាញក្រោយឆ្លើយ)...' : 'Answer explanation (optional)...'}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#E6DCE2] bg-[#FAF7F2]"
                />
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                setEditingLesson((p) => ({
                  ...p,
                  questions: [
                    ...p.questions,
                    {
                      id: createWaygroundId('q'),
                      type: 'mcq',
                      prompt: '',
                      choices: ['', '', '', ''],
                      correctIndex: 0,
                      explanation: '',
                      timeLimit: 25,
                      points: 1000,
                    },
                  ],
                }))
              }
              className="w-full py-3 rounded-xl border-2 border-dashed border-[#D2BBC9] text-sm font-bold text-[#361329] hover:border-[#FF1E9B] hover:bg-[#FFF5FA] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isKm ? 'បន្ថែមសំណួរថ្មី' : 'Add Question'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ── VIEW 4: ENTER CODE (STUDENT JOIN / STANDALONE PORTAL) ────── */}
      {view === 'join' && (
        <div
          className={`bg-gradient-to-b from-[#3A142C] to-[#2B0D20] px-4 text-center flex items-center justify-center ${
            standalone ? 'flex-1 py-10 sm:py-16' : 'py-16'
          }`}
        >
          <div className="w-full max-w-md mx-auto bg-white rounded-2xl shadow-2xl p-6 sm:p-8 text-left space-y-5">
            <div className="text-center space-y-1.5">
              <WaygroundLogo />
              <h2 className="font-display font-bold text-xl text-[#24101D] pt-2">
                {directMatchedLesson && joinCodeInput === directMatchedLesson.code
                  ? directMatchedLesson.title
                  : isKm
                    ? 'ចូលរួមមេរៀនដោយកូដ'
                    : 'Join a Wayground Activity'}
              </h2>
              {directMatchedLesson && joinCodeInput === directMatchedLesson.code ? (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#FFF0F8] text-[#C80F78] text-xs font-bold font-mono">
                    {directMatchedLesson.code}
                  </span>
                  <span className="text-xs text-[#6B5461]">
                    {directMatchedLesson.questions.length}{' '}
                    {isKm ? 'សំណួរ' : 'questions'}
                  </span>
                  {directMatchedLesson.grade && (
                    <span className="text-xs text-[#6B5461]">
                      · {directMatchedLesson.grade}
                    </span>
                  )}
                </div>
              ) : (
                <p className="text-xs text-[#6B5461]">
                  {isKm
                    ? 'បញ្ចូលកូដ ៦ ខ្ទង់ពីគ្រូរបស់អ្នក (សាកល្បង៖ 482910, 591024, 634218, 719503)'
                    : 'Enter a 6-digit code (try: 482910, 591024, 634218, 719503)'}
                </p>
              )}
            </div>
            <form onSubmit={handleJoinByCode} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-[#6B5461] mb-1">
                  {isKm ? 'លេខកូដ ៦ ខ្ទង់' : '6-digit Code'}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="482910"
                  className="w-full px-4 py-3 text-center text-2xl font-mono font-bold tracking-[0.25em] rounded-xl border-2 border-[#E2D2DC] focus:outline-none focus:border-[#FF1E9B]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wide text-[#6B5461] mb-1">
                  {isKm ? 'ឈ្មោះសិក្ខាកាម / សិស្ស' : 'Your Name'}
                </label>
                <input
                  type="text"
                  autoFocus={Boolean(directMatchedLesson)}
                  value={studentNameInput}
                  onChange={(e) => setStudentNameInput(e.target.value)}
                  placeholder={isKm ? 'សូមបញ្ចូលឈ្មោះរបស់អ្នក...' : 'Enter your name...'}
                  className="w-full px-4 py-2.5 text-sm rounded-xl border border-[#E2D2DC] focus:outline-none focus:border-[#FF1E9B]"
                />
              </div>
              {joinError && <p className="text-xs font-medium text-rose-600">{joinError}</p>}
              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#FF1E9B] hover:bg-[#E01186] text-white font-extrabold text-sm cursor-pointer transition-colors"
              >
                {isKm ? 'ចូលលេងឥឡូវនេះ' : 'Join Game'}
              </button>
              {directMatchedLesson && joinCodeInput === directMatchedLesson.code && (
                <button
                  type="button"
                  onClick={() => openFlashcards(directMatchedLesson)}
                  className="w-full py-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#F1E8EC] border border-[#E2D2DC] text-[#361329] font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5 text-[#FF1E9B]" />
                  <span>{isKm ? 'ហាត់រៀនប័ណ្ណពាក្យ Flashcards' : 'Practice with Flashcards'}</span>
                </button>
              )}
            </form>
            {!standalone && (
              <div className="pt-2 border-t border-[#F0E6EC] flex justify-center">
                <button
                  type="button"
                  onClick={() => openShareModal(directMatchedLesson || undefined, 'portal')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C80F78] hover:underline cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>
                    {isKm ? 'បង្ហាញ QR & Link ដាច់ដោយឡែកសម្រាប់សិក្ខាកាម' : 'Get standalone QR & Link for participants'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── VIEW 5: INTERACTIVE QUIZ PLAYER ──────────────────────────── */}
      {view === 'play' && activeLesson && (
        <div className="bg-gradient-to-b from-[#3A142C] via-[#2F1024] to-[#210A19] text-[#F4F1DF] min-h-[540px] p-4 sm:p-8">
          {!gameFinished && playQuestions[qIdx] ? (() => {
            const q = playQuestions[qIdx];
            const pct = Math.round(((qIdx + 1) / playQuestions.length) * 100);
            const optionColors = ['#7C3AED', '#2563EB', '#059669', '#D97706'];
            return (
              <div className="max-w-[820px] mx-auto space-y-5">
                {/* HUD */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => navigate(standalone ? 'join' : 'library')}
                      className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                    >
                      ✕
                    </button>
                    <span>
                      {qIdx + 1} / {playQuestions.length}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300">
                      <Flame className="w-3.5 h-3.5" /> {streak}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/10 font-mono">
                      <Clock className="w-3.5 h-3.5 text-[#FF78C2]" /> {timeLeft}s
                    </span>
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FF1E9B]/25 text-[#FFAED9] font-mono">
                      <Trophy className="w-3.5 h-3.5" /> {score}
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-[#FF1E9B] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {/* Question card */}
                <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-2xl p-6 sm:p-9 text-center space-y-3">
                  <div className="text-lg sm:text-2xl font-bold leading-relaxed text-[#F4F1DF]">
                    <MathText text={q.prompt} />
                  </div>
                </div>

                {/* Power-ups */}
                {!answered && (
                  <div className="flex items-center justify-center gap-2.5">
                    {q.type === 'mcq' && (
                      <button
                        type="button"
                        disabled={powerup5050Used}
                        onClick={handleUse5050}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-full border border-[#FF78C2]/50 bg-[#FF1E9B]/15 text-[#FFCAE8] hover:bg-[#FF1E9B]/30 disabled:opacity-35 cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5" /> 50 / 50
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={powerupTimeUsed}
                      onClick={handleUseTimeBoost}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-full border border-amber-300/40 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25 disabled:opacity-35 cursor-pointer"
                    >
                      <Clock className="w-3.5 h-3.5" /> +10s
                    </button>
                  </div>
                )}

                {/* Answer Area */}
                {(q.type === 'mcq' || q.type === 'poll') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {q.choices.map((ch, i) => {
                      const isHidden = hiddenChoices.includes(i);
                      if (isHidden) {
                        return <div key={i} className="min-h-[68px] rounded-xl bg-white/5 border border-dashed border-white/10" />;
                      }
                      const isRight = answered && q.type === 'mcq' && i === q.correctIndex;
                      const isWrongPick = answered && q.type === 'mcq' && selectedChoice === i && i !== q.correctIndex;
                      return (
                        <button
                          key={i}
                          type="button"
                          disabled={answered}
                          onClick={() => handleRevealAnswer(i, '')}
                          className={`min-h-[68px] px-5 py-4 rounded-xl text-left font-bold text-white transition-all flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${
                            isRight
                              ? 'ring-4 ring-emerald-300 scale-[1.01]'
                              : isWrongPick
                                ? 'opacity-70 ring-4 ring-rose-400'
                                : answered
                                  ? 'opacity-50'
                                  : 'hover:brightness-110 active:scale-[0.98]'
                          }`}
                          style={{
                            backgroundColor: isRight
                              ? '#059669'
                              : isWrongPick
                                ? '#E11D48'
                                : optionColors[i % optionColors.length],
                          }}
                        >
                          <span className="text-sm sm:text-base">
                            <MathText text={ch} />
                          </span>
                          {isRight && <CheckCircle2 className="w-5 h-5 shrink-0" />}
                          {isWrongPick && <XCircle className="w-5 h-5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}

                {(q.type === 'fill' || q.type === 'open') && (
                  <div className="flex flex-col sm:flex-row gap-2.5 max-w-lg mx-auto">
                    <input
                      type="text"
                      disabled={answered}
                      value={fillValue}
                      onChange={(e) => setFillValue(e.target.value)}
                      placeholder={isKm ? 'វាយចម្លើយរបស់អ្នក...' : 'Type your answer...'}
                      className="flex-1 px-4 py-3 rounded-xl bg-white text-[#24101D] font-semibold focus:outline-none focus:ring-2 focus:ring-[#FF1E9B]"
                    />
                    {!answered && (
                      <button
                        type="button"
                        onClick={() => handleRevealAnswer(null, fillValue)}
                        className="px-6 py-3 rounded-xl bg-[#FF1E9B] hover:bg-[#E01186] text-white font-bold cursor-pointer"
                      >
                        {isKm ? 'ផ្ញើចម្លើយ' : 'Submit'}
                      </button>
                    )}
                  </div>
                )}

                {/* Instant feedback & explanation */}
                {answered && (
                  <div
                    className={`rounded-xl p-4 sm:p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isCorrect
                        ? 'bg-emerald-950/60 border-emerald-400/50'
                        : 'bg-rose-950/60 border-rose-400/50'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-base">
                        {isCorrect
                          ? isKm
                            ? '🎉 ត្រឹមត្រូវ!'
                            : '🎉 Correct!'
                          : isKm
                            ? '❌ មិនទាន់ត្រូវទេ'
                            : '❌ Not quite yet'}
                      </div>
                      {q.type === 'fill' && !isCorrect && q.correctText && (
                        <div className="text-xs text-emerald-200">
                          {isKm ? 'ចម្លើយត្រឹមត្រូវ៖ ' : 'Correct answer: '}
                          <strong>{q.correctText}</strong>
                        </div>
                      )}
                      {q.explanation && (
                        <p className="text-xs sm:text-sm text-[#F4F1DF]/90">
                          <MathText text={q.explanation} />
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="px-5 py-2.5 rounded-lg bg-[#F4F1DF] text-[#2B0D20] font-extrabold text-sm hover:bg-white cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {qIdx + 1 >= playQuestions.length
                        ? isKm
                          ? 'មើលលទ្ធផល'
                          : 'See Summary'
                        : isKm
                          ? 'សំណួរបន្ទាប់ →'
                          : 'Next Question →'}
                    </button>
                  </div>
                )}
              </div>
            );
          })() : (
            /* End-of-game Mastery Breakdown */
            (() => {
              const total = playQuestions.length;
              const right = sessionResults.filter((r) => r.correct).length;
              const acc = Math.round((right / Math.max(1, total)) * 100);
              const missedQs = playQuestions.filter((q) =>
                sessionResults.some((r) => r.questionId === q.id && !r.correct)
              );
              return (
                <div className="max-w-xl mx-auto bg-white text-[#24101D] rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6 text-center">
                  <div className="w-16 h-16 mx-auto rounded-full bg-[#FFF0F8] text-[#FF1E9B] flex items-center justify-center">
                    <Trophy className="w-8 h-8" />
                  </div>
                  <div>
                    <h2 className="font-display font-black text-2xl sm:text-3xl text-[#2B0D20]">
                      {isKm ? 'បញ្ចប់ដោយជោគជ័យ!' : 'Session Complete!'}
                    </h2>
                    <p className="text-sm text-[#6B5461] mt-1">{activeLesson.title}</p>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-xl bg-[#FAF7F2] p-3.5 border border-[#E6DCE2]">
                      <div className="text-2xl font-black text-[#361329] font-mono">{score}</div>
                      <div className="text-[11px] font-semibold text-[#6B5461]">
                        {isKm ? 'ពិន្ទុ' : 'Score'}
                      </div>
                    </div>
                    <div className="rounded-xl bg-emerald-50 p-3.5 border border-emerald-200">
                      <div className="text-2xl font-black text-emerald-700 font-mono">{acc}%</div>
                      <div className="text-[11px] font-semibold text-emerald-700">
                        {isKm ? 'ភាពត្រឹមត្រូវ' : 'Accuracy'}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#FFF0F8] p-3.5 border border-[#F5C6E0]">
                      <div className="text-2xl font-black text-[#C80F78] font-mono">
                        {right}/{total}
                      </div>
                      <div className="text-[11px] font-semibold text-[#C80F78]">
                        {isKm ? 'ត្រូវ' : 'Correct'}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    {missedQs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => startLessonPlay(activeLesson, 'solo', missedQs, playerName)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#FF1E9B] text-white font-bold text-sm hover:bg-[#E01186] cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>
                          {isKm ? `រៀនឡើងវិញ (${missedQs.length})` : `Retry Missed (${missedQs.length})`}
                        </span>
                      </button>
                    )}
                    {standalone ? (
                      <>
                        <button
                          type="button"
                          onClick={() => startLessonPlay(activeLesson, 'live', undefined, playerName)}
                          className="px-4 py-2.5 rounded-lg bg-[#361329] text-[#F4F1DF] font-bold text-sm cursor-pointer"
                        >
                          {isKm ? 'លេងម្តងទៀត' : 'Play Again'}
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('join')}
                          className="px-4 py-2.5 rounded-lg border border-[#D7C4CF] text-[#361329] font-bold text-sm cursor-pointer"
                        >
                          {isKm ? 'ចូលកូដផ្សេង' : 'Enter Another Code'}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => navigate('reports')}
                          className="px-4 py-2.5 rounded-lg bg-[#361329] text-[#F4F1DF] font-bold text-sm cursor-pointer"
                        >
                          {isKm ? 'មើលរបាយការណ៍' : 'View Reports'}
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('library')}
                          className="px-4 py-2.5 rounded-lg border border-[#D7C4CF] text-[#361329] font-bold text-sm cursor-pointer"
                        >
                          {isKm ? 'បណ្ណាល័យ' : 'Library'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* ── VIEW 6: 3D FLASHCARDS ────────────────────────────────────── */}
      {view === 'flashcards' && activeLesson && (() => {
        const card = activeLesson.questions[flashIdx] || activeLesson.questions[0];
        if (!card) return null;
        const answerText =
          card.type === 'mcq'
            ? card.choices[card.correctIndex] || ''
            : card.correctText || card.explanation || '';
        return (
          <div className="max-w-xl mx-auto px-4 py-12 space-y-6">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => navigate('library')}
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#5A3E4D] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isKm ? 'បណ្ណាល័យ' : 'Library'}</span>
              </button>
              <span className="text-xs font-bold text-[#6B5461]">
                {flashIdx + 1} / {activeLesson.questions.length} ·{' '}
                {isKm ? `ចេះហើយ ${flashKnownIds.length}` : `Mastered ${flashKnownIds.length}`}
              </span>
            </div>

            <div className="pw-card-scene h-[270px]">
              <button
                type="button"
                onClick={() => setFlashFlipped((f) => !f)}
                className={`pw-card-inner w-full h-full cursor-pointer text-left ${
                  flashFlipped ? 'is-flipped' : ''
                }`}
              >
                <div className="pw-card-face bg-white rounded-2xl border-2 border-[#E6DCE2] shadow-lg p-7 flex flex-col items-center justify-center text-center gap-3">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#FF1E9B]">
                    {isKm ? 'សំណួរ (ចុចដើម្បីមើលចម្លើយ)' : 'Prompt (Click to flip)'}
                  </span>
                  <div className="text-lg sm:text-xl font-bold text-[#24101D]">
                    <MathText text={card.prompt} />
                  </div>
                </div>
                <div className="pw-card-face pw-card-front bg-[#361329] text-[#F4F1DF] rounded-2xl shadow-lg p-7 flex flex-col items-center justify-center text-center gap-3">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#FF78C2]">
                    {isKm ? 'ចម្លើយ' : 'Answer'}
                  </span>
                  <div className="text-xl sm:text-2xl font-bold">
                    <MathText text={answerText} />
                  </div>
                  {card.explanation && (
                    <p className="text-xs text-[#E6DFDB] mt-1">
                      <MathText text={card.explanation} />
                    </p>
                  )}
                </div>
              </button>
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setFlashFlipped(false);
                  setFlashIdx((i) => (i + 1) % activeLesson.questions.length);
                }}
                className="px-5 py-2.5 rounded-lg border border-[#D7C4CF] bg-white text-[#361329] font-bold text-sm cursor-pointer"
              >
                {isKm ? 'រៀនម្តងទៀត' : 'Study Again'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFlashKnownIds((prev) =>
                    prev.includes(card.id) ? prev : [...prev, card.id]
                  );
                  setFlashFlipped(false);
                  setFlashIdx((i) => (i + 1) % activeLesson.questions.length);
                }}
                className="px-5 py-2.5 rounded-lg bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 cursor-pointer"
              >
                {isKm ? '✓ ចេះហើយ' : '✓ Got It'}
              </button>
            </div>
          </div>
        );
      })()}

      {/* ── VIEW 7: REPORTS & MASTERY INSIGHTS ───────────────────────── */}
      {view === 'reports' && (
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-black text-2xl sm:text-3xl text-[#2B0D20]">
                {isKm ? 'របាយការណ៍ & ការយល់ដឹងសិស្ស' : 'Reports & Mastery Insights'}
              </h2>
              <p className="text-sm text-[#6B5461]">
                {isKm
                  ? 'មើលថាអ្វីដែលសិស្សយល់ច្បាស់ និងចំណុចណាដែលត្រូវពន្យល់បន្ថែម'
                  : 'See what every student mastered and what each learner needs next.'}
              </p>
            </div>
            <button
              type="button"
              disabled={reports.length === 0}
              onClick={handleExportReportsCsv}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-[#361329] text-[#F4F1DF] hover:bg-[#4D1E3B] disabled:opacity-40 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{isKm ? 'ទាញយក CSV' : 'Export CSV'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-[#E6DCE2] p-5">
              <div className="text-xs font-semibold text-[#6B5461]">
                {isKm ? 'វគ្គសរុប' : 'Completed Sessions'}
              </div>
              <div className="text-3xl font-black text-[#361329] mt-1 font-mono">
                {reportStats.totalSessions}
              </div>
            </div>
            <div className="bg-white rounded-xl border border-[#E6DCE2] p-5">
              <div className="text-xs font-semibold text-[#6B5461]">
                {isKm ? 'ភាពត្រឹមត្រូវមធ្យម' : 'Class Accuracy'}
              </div>
              <div className="text-3xl font-black text-emerald-700 mt-1 font-mono">
                {reportStats.avgAcc}%
              </div>
            </div>
            <div className="bg-white rounded-xl border border-[#E6DCE2] p-5">
              <div className="text-xs font-semibold text-[#6B5461]">
                {isKm ? 'ពិន្ទុខ្ពស់បំផុត' : 'Top Score'}
              </div>
              <div className="text-3xl font-black text-[#FF1E9B] mt-1 font-mono">
                {reportStats.topScore}
              </div>
            </div>
          </div>

          {reports.length === 0 ? (
            <div className="bg-white rounded-xl border border-[#E6DCE2] p-10 text-center space-y-3">
              <BarChart3 className="w-10 h-10 text-[#C9B3C1] mx-auto" />
              <p className="text-sm text-[#6B5461]">
                {isKm
                  ? 'មិនទាន់មានលទ្ធផលទេ។ សូមលេងមេរៀនមួយដើម្បីបង្កើតរបាយការណ៍។'
                  : 'No session data yet. Launch a lesson to populate mastery insights.'}
              </p>
              <button
                type="button"
                onClick={() => navigate('library')}
                className="px-4 py-2 text-xs font-bold rounded-lg bg-[#FF1E9B] text-white cursor-pointer"
              >
                {isKm ? 'ទៅបណ្ណាល័យ' : 'Open Library'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border border-[#E6DCE2] p-5 space-y-3">
                <h3 className="font-display font-bold text-base text-[#24101D]">
                  {isKm ? 'ចំណុចដែលសិស្សត្រូវហ្វឹកហាត់បន្ថែម' : 'Needs Review (Highest Miss Rate)'}
                </h3>
                {reportStats.weakTopics.map((wt, i) => (
                  <div key={i} className="space-y-1">
                    <div className="flex justify-between text-xs gap-2">
                      <span className="truncate font-medium text-[#24101D]">
                        <MathText text={wt.prompt} />
                      </span>
                      <span className="font-mono font-bold text-rose-600 shrink-0">
                        {wt.missRate}% miss
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F1E9EE] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, wt.missRate)}%`,
                          backgroundColor: wt.missRate >= 50 ? '#E11D48' : wt.missRate >= 25 ? '#F59E0B' : '#10B981',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-xl border border-[#E6DCE2] p-5 space-y-3">
                <h3 className="font-display font-bold text-base text-[#24101D]">
                  {isKm ? 'ប្រវត្តិវគ្គថ្មីៗ' : 'Recent Sessions'}
                </h3>
                <div className="divide-y divide-[#F1E9EE] max-h-72 overflow-y-auto pw-scroll">
                  {reports.map((r) => (
                    <div key={r.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-[#24101D] truncate">{r.studentName}</div>
                        <div className="text-[#6B5461] truncate">{r.lessonTitle}</div>
                      </div>
                      <div className="text-right shrink-0 font-mono">
                        <div className="font-bold text-emerald-700">{r.accuracy}%</div>
                        <div className="text-[#6B5461]">{r.score} pts</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── VIEW 8: PLANS ────────────────────────────────────────────── */}
      {view === 'plans' && (
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 py-12 space-y-8">
          <div className="text-center space-y-2">
            <h2 className="font-display font-black text-3xl sm:text-4xl text-[#2B0D20]">
              {isKm ? 'ជ្រើសរើសកញ្ចប់សមស្រប' : 'Plans for every classroom & school'}
            </h2>
            <p className="text-sm text-[#6B5461]">
              {isKm
                ? 'ចាប់ផ្តើមដោយឥតគិតថ្លៃ ឬពង្រីកសម្រាប់សាលាទាំងមូល'
                : 'Start free as a teacher, or scale curriculum mastery across every school.'}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                name: isKm ? 'ឥតគិតថ្លៃ (Starter)' : 'Starter Free',
                price: '$0',
                sub: isKm ? 'សម្រាប់គ្រូបង្រៀនទូទៅ' : 'For individual educators',
                features: isKm
                  ? ['បង្កើត Quiz និង Flashcards មិនកំណត់', 'គាំទ្រ MathType គណិត·រូប·គីមី·ជីវៈ', 'កូដចូលរួម ៦ ខ្ទង់ & QR Code', 'ប្រើបានទាំង Offline']
                  : ['Unlimited quizzes & flashcards', 'MathType equations included', '6-digit join codes & QR sharing', 'Full offline browser support'],
                cta: isKm ? 'ចាប់ផ្តើមឥតគិតថ្លៃ' : 'Get Started',
                accent: false,
                onClick: () => navigate('library'),
              },
              {
                name: isKm ? 'Super Teacher' : 'Super Teacher',
                price: '$8/mo',
                sub: isKm ? 'សម្រាប់ការបង្រៀនកម្រិតខ្ពស់' : 'Advanced mastery & reports',
                features: isKm
                  ? ['របាយការណ៍សិស្សលម្អិត & CSV', 'Power-Ups និងរបៀបហ្វឹកហាត់ឡើងវិញ', 'មេរៀនគំរូគ្រប់មុខវិជ្ជា', 'គ្មានដែនកំណត់សិស្ស']
                  : ['Detailed mastery heatmaps & CSV', 'Power-ups & retry missed mode', 'Full curriculum template pack', 'Unlimited student sessions'],
                cta: isKm ? 'សាកល្បងឥតគិតថ្លៃ' : 'Try Free',
                accent: true,
                onClick: () => setAuthModalMode('signup'),
              },
              {
                name: isKm ? 'School & District' : 'School & District',
                price: isKm ? 'ទំនាក់ទំនង' : 'Custom',
                sub: isKm ? 'សម្រាប់សាលារៀន និងមន្ទីរអប់រំ' : 'For schools, districts & ministries',
                features: isKm
                  ? ['គ្រប់គ្រងគណនីគ្រូទាំងសាលា', 'របាយការណ៍វិភាគរួមទូទាំងសាលា', 'បណ្តុះបណ្តាលគ្រូបង្រៀន', 'ជំនួយបច្ចេកទេសអាទិភាព']
                  : ['School-wide teacher admin console', 'District mastery analytics', 'Teacher onboarding & PD', 'Priority support & SSO'],
                cta: isKm ? 'ស្នើសាកល្បង' : 'Book a demo',
                accent: false,
                onClick: () => {
                  setDemoSubmitted(false);
                  setShowDemoModal(true);
                },
              },
            ].map((plan) => (
              <div
                key={plan.name}
                className={`rounded-2xl p-6 flex flex-col justify-between gap-6 border ${
                  plan.accent
                    ? 'bg-[#361329] text-[#F4F1DF] border-[#FF1E9B] shadow-xl'
                    : 'bg-white text-[#24101D] border-[#E6DCE2]'
                }`}
              >
                <div className="space-y-4">
                  <div>
                    <div className="font-display font-bold text-lg">{plan.name}</div>
                    <div className={`text-xs ${plan.accent ? 'text-[#E6DFDB]' : 'text-[#6B5461]'}`}>
                      {plan.sub}
                    </div>
                  </div>
                  <div className="font-display font-black text-4xl">{plan.price}</div>
                  <ul className="space-y-2 text-sm">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#FF1E9B] shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={plan.onClick}
                  className={`w-full py-2.5 rounded-lg font-bold text-sm cursor-pointer ${
                    plan.accent
                      ? 'bg-[#FF1E9B] text-white hover:bg-[#E01186]'
                      : 'bg-[#361329] text-[#F4F1DF] hover:bg-[#4D1E3B]'
                  }`}
                >
                  {plan.cta}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── VIEW 9: SCHOOLS / RESOURCES / BUSINESS ───────────────────── */}
      {(view === 'schools' || view === 'resources' || view === 'business') && (
        <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-12 space-y-8">
          <div className="bg-[#361329] text-[#F4F1DF] rounded-2xl p-8 sm:p-10 space-y-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FF78C2]">
              <Sparkles className="w-4 h-4" />
              {view === 'schools'
                ? 'For Schools & Districts'
                : view === 'resources'
                  ? 'Teacher Resources'
                  : 'For Business & Training'}
            </span>
            <h2 className="font-display font-black text-3xl sm:text-4xl">
              {view === 'schools'
                ? isKm
                  ? 'លើកកម្ពស់គុណភាពបង្រៀនទូទាំងសាលា'
                  : 'Measurable mastery across every classroom.'
                : view === 'resources'
                  ? isKm
                    ? 'ធនធាន និងមគ្គុទ្ទេសក៍បង្រៀន'
                    : 'Ready-to-use classroom guides & templates.'
                  : isKm
                    ? 'បណ្តុះបណ្តាលបុគ្គលិកប្រកបដោយប្រសិទ្ធភាព'
                    : 'Interactive onboarding & workforce training.'}
            </h2>
            <p className="text-sm sm:text-base text-[#E6DFDB] max-w-2xl">
              {isKm
                ? 'បង្កើតមេរៀនសកម្មភាព តាមដានវឌ្ឍនភាពជាក់ស្តែង និងចែករំលែកងាយស្រួលតាម QR Code ឬ Link ផ្ទាល់។'
                : 'Turn standards, slides, and SOPs into interactive practice that gives instant feedback and real mastery visibility.'}
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setDemoSubmitted(false);
                  setShowDemoModal(true);
                }}
                className="px-5 py-2.5 rounded-lg bg-[#FF1E9B] text-white font-bold text-sm hover:bg-[#E01186] cursor-pointer"
              >
                {isKm ? 'ស្នើសាកល្បង' : 'Book a demo'}
              </button>
              <button
                type="button"
                onClick={() => navigate('library')}
                className="px-5 py-2.5 rounded-lg bg-[#F4F1DF] text-[#2B0D20] font-bold text-sm hover:bg-white cursor-pointer"
              >
                {isKm ? 'បើកបណ្ណាល័យ' : 'Explore Library'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                title: isKm ? 'គាំទ្រ MathType ពេញលេញ' : 'STEM & MathType Ready',
                body: isKm
                  ? 'សរសេរ និងបង្ហាញរូបមន្តគណិត រូប គីមី និងជីវៈ ស្អាតច្បាស់ដូចសៀវភៅពុម្ព។'
                  : 'Render clean fractions, limits, integrals, chemical arrows, and biology equations.',
              },
              {
                title: isKm ? 'QR Code & Link ផ្ទាល់' : 'Instant QR & Link Access',
                body: isKm
                  ? 'សិស្សស្កេន QR Code ឬវាយកូដ ៦ ខ្ទង់ចូលរួមភ្លាមៗដោយមិនបាច់ចុះឈ្មោះ។'
                  : 'Students scan a QR code or type a 6-digit code with zero friction.',
              },
              {
                title: isKm ? 'ទាញយក CSV & តាមដានពិន្ទុ' : 'Actionable Insights',
                body: isKm
                  ? 'មើលចំណុចខ្សោយរបស់សិស្សភ្លាមៗ និងទាញយករបាយការណ៍ជា CSV។'
                  : 'Pinpoint missed concepts and export session mastery reports to CSV.',
              },
            ].map((card) => (
              <div
                key={card.title}
                className="bg-white rounded-xl border border-[#E6DCE2] p-5 space-y-2"
              >
                <h3 className="font-display font-bold text-base text-[#24101D]">{card.title}</h3>
                <p className="text-xs text-[#6B5461] leading-relaxed">{card.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── MODAL: BOOK A DEMO ───────────────────────────────────────── */}
      {showDemoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowDemoModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden text-[#24101D]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#361329] text-[#F4F1DF] flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                {isKm ? 'ស្នើសាកល្បង (Book a demo)' : 'Book a Wayground demo'}
              </h3>
              <button
                type="button"
                onClick={() => setShowDemoModal(false)}
                className="p-1 rounded hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {demoSubmitted ? (
              <div className="p-6 text-center space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h4 className="font-display font-bold text-lg">
                  {isKm ? 'បានទទួលសំណើរបស់អ្នក!' : 'Request received!'}
                </h4>
                <p className="text-xs text-[#6B5461]">
                  {isKm
                    ? `សំណើត្រូវបានកត់ត្រា (${demoRequests.length} សំណើ)។`
                    : `Saved locally (${demoRequests.length} total demo requests).`}
                </p>
                <button
                  type="button"
                  onClick={() => setShowDemoModal(false)}
                  className="px-5 py-2 rounded-lg bg-[#361329] text-[#F4F1DF] text-sm font-bold cursor-pointer"
                >
                  {isKm ? 'យល់ព្រម' : 'Done'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitDemo} className="p-5 space-y-3">
                <input
                  required
                  type="text"
                  value={demoForm.fullName}
                  onChange={(e) => setDemoForm((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder={isKm ? 'ឈ្មោះពេញ' : 'Full name'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DFD1D9]"
                />
                <input
                  required
                  type="email"
                  value={demoForm.email}
                  onChange={(e) => setDemoForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder={isKm ? 'អ៊ីមែលសាលា ឬការងារ' : 'Work or school email'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DFD1D9]"
                />
                <input
                  required
                  type="text"
                  value={demoForm.organization}
                  onChange={(e) => setDemoForm((p) => ({ ...p, organization: e.target.value }))}
                  placeholder={isKm ? 'ឈ្មោះសាលា / ស្ថាប័ន' : 'School or organization'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DFD1D9]"
                />
                <select
                  value={demoForm.learnersCount}
                  onChange={(e) => setDemoForm((p) => ({ ...p, learnersCount: e.target.value }))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DFD1D9] bg-white"
                >
                  <option value="Under 100">Under 100 learners</option>
                  <option value="100 - 500">100 - 500 learners</option>
                  <option value="500 - 2000">500 - 2,000 learners</option>
                  <option value="2000+">2,000+ learners</option>
                </select>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#FF1E9B] hover:bg-[#E01186] text-white font-bold text-sm cursor-pointer"
                >
                  {isKm ? 'ផ្ញើសំណើ' : 'Request demo'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ── MODAL: LOG IN / SIGN UP FREE ─────────────────────────────── */}
      {authModalMode && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setAuthModalMode(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl shadow-2xl overflow-hidden text-[#24101D]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#361329] text-[#F4F1DF] flex items-center justify-between">
              <h3 className="font-display font-bold text-base">
                {authModalMode === 'signup'
                  ? isKm
                    ? 'ចុះឈ្មោះគ្រូឥតគិតថ្លៃ'
                    : 'Sign up free'
                  : isKm
                    ? 'ចូលគណនី Wayground'
                    : 'Log in to Wayground'}
              </h3>
              <button
                type="button"
                onClick={() => setAuthModalMode(null)}
                className="p-1 rounded hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAuthSubmit} className="p-5 space-y-3">
              {authModalMode === 'signup' && (
                <input
                  required
                  type="text"
                  value={authForm.name}
                  onChange={(e) => setAuthForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder={isKm ? 'ឈ្មោះគ្រូបង្រៀន' : 'Teacher name'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DFD1D9]"
                />
              )}
              <input
                required
                type="email"
                value={authForm.email}
                onChange={(e) => setAuthForm((p) => ({ ...p, email: e.target.value }))}
                placeholder={isKm ? 'អ៊ីមែល' : 'Email address'}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#DFD1D9]"
              />
              {authModalMode === 'signup' && (
                <input
                  type="text"
                  value={authForm.school}
                  onChange={(e) => setAuthForm((p) => ({ ...p, school: e.target.value }))}
                  placeholder={isKm ? 'សាលារៀន (ស្រេចចិត្ត)' : 'School (optional)'}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#DFD1D9]"
                />
              )}
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#361329] hover:bg-[#4D1E3B] text-[#F4F1DF] font-bold text-sm cursor-pointer"
              >
                {authModalMode === 'signup'
                  ? isKm
                    ? 'បង្កើតគណនី'
                    : 'Create account'
                  : isKm
                    ? 'ចូលប្រើ'
                    : 'Continue'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: STANDALONE QR CODE & DIRECT SHARE LINK ────────────── */}
      {shareLesson && !showProjectorQr && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShareLesson(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden text-[#24101D] max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#361329] text-[#F4F1DF] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[#FF1E9B]" />
                <h3 className="font-display font-bold text-base">
                  {isKm ? 'Link & QR ដាច់ដោយឡែកសម្រាប់សិក្ខាកាម' : 'Standalone Participant Link & QR'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShareLesson(null)}
                className="p-1 rounded hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Mode tabs: Direct Lesson vs Reusable Portal */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F4ECF1]">
                <button
                  type="button"
                  onClick={() => {
                    setShareMode('lesson');
                    setCopiedLink(false);
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    shareMode === 'lesson'
                      ? 'bg-[#361329] text-[#F4F1DF] shadow-sm'
                      : 'text-[#5A3E4D] hover:bg-white/60'
                  }`}
                >
                  {isKm ? 'តំណផ្ទាល់មេរៀន' : 'Direct Lesson'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShareMode('portal');
                    setCopiedLink(false);
                  }}
                  className={`py-2 px-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                    shareMode === 'portal'
                      ? 'bg-[#361329] text-[#F4F1DF] shadow-sm'
                      : 'text-[#5A3E4D] hover:bg-white/60'
                  }`}
                >
                  {isKm ? 'តំណទូទៅ (បញ្ចូលកូដ)' : 'Portal (Enter Code)'}
                </button>
              </div>

              {/* Lesson selector when sharing a specific lesson */}
              {shareMode === 'lesson' ? (
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wide text-[#6B5461]">
                    {isKm ? 'ជ្រើសរើសមេរៀន' : 'Choose Lesson'}
                  </label>
                  <select
                    value={shareLesson.id}
                    onChange={(e) => {
                      const picked = allLessons.find((l) => l.id === e.target.value);
                      if (picked) {
                        setShareLesson(picked);
                        setCopiedLink(false);
                      }
                    }}
                    className="w-full px-3 py-2 text-sm font-semibold rounded-lg border border-[#E2D2DC] bg-[#FAF7F2] focus:outline-none focus:border-[#FF1E9B]"
                  >
                    {allLessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        [{l.code}] {l.title} ({l.questions.length} Q)
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className="text-xs text-[#6B5461] text-center bg-[#FAF7F2] border border-[#E6DCE2] rounded-lg px-3 py-2">
                  {isKm
                    ? 'តំណ & QR នេះដាក់បានលើស្លាយជាអចិន្ត្រៃយ៍ — សិក្ខាកាមគ្រាន់តែស្កេន រួចបញ្ចូលកូដ ៦ ខ្ទង់ណាមួយ!'
                    : 'Reusable workshop link & QR — participants scan and enter any 6-digit code.'}
                </p>
              )}

              {/* Private preview warning */}
              {isShareUrlPrivate && (
                <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-left text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold">
                      {isKm ? 'តំណនេះជា Private Preview (ais-dev)' : 'Private Preview URL detected'}
                    </div>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      {isKm
                        ? 'សិក្ខាកាមអាចបើកមិនបានទេ។ សូមបិទភ្ជាប់ Link សាធារណៈ (ais-pre- ឬ Link ដែល Publish រួច) នៅខាងក្រោម។'
                        : 'Participants may not access this preview URL. Paste your shared/published public URL below.'}
                    </p>
                  </div>
                </div>
              )}

              {/* Custom lesson too long for QR hint */}
              {isCustomPayloadTooLongForQr && (
                <div className="rounded-xl bg-[#FFF0F8] border border-[#F5C6E0] px-3 py-2 text-[11px] text-[#9A0C5C]">
                  {isKm
                    ? 'មេរៀនផ្ទាល់ខ្លួននេះមានសំណួរច្រើន — សូមប្រើប៊ូតុង "ចម្លង Link" ផ្ញើតាម Telegram/Chat ដើម្បីឱ្យសិក្ខាកាមបើកបានគ្រប់សំណួរ។'
                    : 'This custom quiz is large — use "Copy Link" so participants receive all questions.'}
                </div>
              )}

              {/* QR Display */}
              <div className="text-center space-y-2">
                {shareMode === 'lesson' && (
                  <div className="text-3xl font-mono font-black tracking-[0.2em] text-[#FF1E9B]">
                    {shareLesson.code}
                  </div>
                )}
                {qrDataUrl && (
                  <div className="inline-block rounded-2xl border-2 border-[#E6DCE2] p-2.5 bg-white shadow-sm">
                    <img
                      src={qrDataUrl}
                      alt="Wayground QR Code"
                      className="w-52 h-52 mx-auto"
                    />
                  </div>
                )}
              </div>

              {/* Direct Link Box */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={activeShareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 px-3 py-2 text-xs font-mono bg-[#FAF7F2] border border-[#E6DCE2] rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(activeShareUrl).then(() => {
                      setCopiedLink(true);
                      onNotify(isKm ? 'បានចម្លង Link រួចរាល់!' : 'Link copied!');
                      setTimeout(() => setCopiedLink(false), 1800);
                    });
                  }}
                  className="px-3 py-2 rounded-lg bg-[#361329] hover:bg-[#4B1A39] text-[#F4F1DF] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? (isKm ? 'រួច' : 'Copied') : isKm ? 'ចម្លង' : 'Copy'}</span>
                </button>
              </div>

              {/* Action buttons: Download Poster, Project Fullscreen, Open Link */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadQrPoster}
                  className="py-2.5 px-2 rounded-xl bg-[#FF1E9B] hover:bg-[#E01186] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isKm ? 'ទាញយក QR' : 'Save PNG'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowProjectorQr(true)}
                  className="py-2.5 px-2 rounded-xl bg-[#F4F1DF] hover:bg-[#EAE3C9] text-[#2B0D20] border border-[#DDD4BC] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{isKm ? 'បញ្ចាំងធំ' : 'Projector'}</span>
                </button>
                <a
                  href={activeShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-2 rounded-xl bg-white hover:bg-[#FAF7F2] text-[#361329] border border-[#D7C4CF] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isKm ? 'បើកមើល' : 'Open'}</span>
                </a>
              </div>

              {/* Public Base URL override (synced with Menti/Kahoot/Forms) */}
              <div className="space-y-1 pt-2 border-t border-[#F0E6EC]">
                <label className="flex items-center gap-1 text-[11px] font-bold text-[#6B5461]">
                  <Globe className="w-3 h-3" />
                  <span>
                    {isKm ? 'Link សាធារណៈរបស់កម្មវិធី (រក្សាទុកស្វ័យប្រវត្តិ)' : 'Public app URL (saved across tools)'}
                  </span>
                </label>
                <input
                  type="url"
                  value={publicUrl}
                  onChange={(e) => {
                    setPublicUrl(e.target.value);
                    try {
                      localStorage.setItem(STORAGE_PUBLIC_URL_KEY, e.target.value);
                    } catch {
                      // ignore
                    }
                  }}
                  placeholder="https://ais-pre-...run.app"
                  className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-[#E6DCE2] focus:outline-none focus:border-[#FF1E9B]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── FULLSCREEN PROJECTOR QR POSTER OVERLAY ─────────────────────── */}
      {shareLesson && showProjectorQr && (
        <div className="fixed inset-0 z-[60] bg-[#361329] text-[#F4F1DF] flex flex-col items-center justify-center p-6 sm:p-10 text-center">
          <button
            type="button"
            onClick={() => setShowProjectorQr(false)}
            className="absolute top-5 right-5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Minimize2 className="w-4 h-4" />
            <span>{isKm ? 'បិទ' : 'Exit Projector'}</span>
          </button>

          <WaygroundLogo />
          <h2 className="font-display font-black text-3xl sm:text-5xl mt-4 max-w-3xl leading-tight">
            {shareMode === 'portal'
              ? isKm
                ? 'ស្កេន QR ដើម្បីចូលរួមសកម្មភាព'
                : 'Scan QR to Join Activity'
              : shareLesson.title}
          </h2>

          <div className="mt-7 bg-white rounded-3xl p-4 sm:p-6 shadow-2xl">
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt="Wayground Projector QR"
                className="w-64 h-64 sm:w-80 sm:h-80 md:w-96 md:h-96"
              />
            )}
          </div>

          {shareMode === 'lesson' ? (
            <div className="mt-6">
              <div className="text-xs sm:text-sm uppercase tracking-widest text-[#F4F1DF]/75 font-bold">
                {isKm ? 'កូដចូលរួម' : 'JOIN CODE'}
              </div>
              <div className="text-5xl sm:text-7xl font-mono font-black tracking-[0.2em] text-[#FF1E9B] mt-1">
                {shareLesson.code}
              </div>
            </div>
          ) : (
            <div className="mt-6 text-xl sm:text-2xl font-bold text-[#F4F1DF]">
              {isKm ? 'ស្កេន រួចបញ្ចូលកូដ ៦ ខ្ទង់ពីគ្រូ' : 'Scan & enter your 6-digit code'}
            </div>
          )}

          <div className="mt-4 px-4 py-2 rounded-xl bg-black/25 font-mono text-xs sm:text-sm text-[#F4F1DF]/90 break-all max-w-2xl">
            {activeQrUrl.split('#')[0]}
          </div>
        </div>
      )}

      {/* ── MODAL: MATHTYPE BUILDER FOR WAYGROUND EDITOR ─────────────── */}
      {mathTarget && (
        <MathTypeModal
          language={isKm ? 'km' : 'en'}
          targetLabel={isKm ? 'Wayground — សំណួរ' : 'Wayground Question'}
          onInsertInline={(latex) => insertMathIntoEditor(latex, false)}
          onInsertDisplay={(latex) => insertMathIntoEditor(latex, true)}
          onClose={() => setMathTarget(null)}
        />
      )}
    </div>
  );
};
