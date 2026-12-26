import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  Cloud,
  Copy,
  Download,
  Link2,
  LogIn,
  LogOut,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Send,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  KAHOOT_CONSTRAINTS,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../../lib/firebase';
import {
  KAHOOT_ANSWER_STYLE,
  KahootPhase,
  KahootQuiz,
  calculateKahootScore,
  generateKahootPin,
} from '../../data/kahootPresets';
import { playAssignChime, playTickSound, playWinFanfare } from '../../utils/audio';

const STORAGE_PUBLIC_URL_KEY = 'pw_menti_public_url_v1';

interface LiveRoomDoc {
  id: string;
  title: string;
  ownerId: string;
  phase: KahootPhase;
  currentIndex: number;
  totalQuestions: number;
  currentPrompt: string;
  currentChoices: string[];
  currentTimeLimit: number;
  currentPoints: number;
  revealedCorrectIndex: number;
  questionStartedAtMs: number;
}

interface LivePlayerDoc {
  id: string;
  nickname: string;
  score: number;
  streak: number;
  correctCount: number;
  lastDelta: number;
  lastCorrect: boolean;
  lastAnsweredIndex: number;
}

interface LiveAnswerDoc {
  id: string;
  questionIndex: number;
  playerId: string;
  choiceIndex: number;
  elapsedMs: number;
}

interface OfflinePlayer {
  id: string;
  name: string;
  score: number;
  streak: number;
  correctCount: number;
  lastDelta: number;
  lastCorrect: boolean;
}

interface KahootGameStageProps {
  mode: 'play' | 'join';
  quizzes: KahootQuiz[];
  selectedQuizId: string;
  initialPin?: string | null;
  soundVolume: number;
  onSelectQuizId: (id: string) => void;
  onSwitchMode: (mode: 'play' | 'join') => void;
  onNotify: (msg: string) => void;
}

function getOrCreatePlayerId(pin: string): string {
  const key = `pw_kahoot_player_${pin}`;
  try {
    const existing = localStorage.getItem(key);
    if (existing && KAHOOT_CONSTRAINTS.ID_REGEX.test(existing)) return existing;
    const next = `kp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(key, next);
    return next;
  } catch {
    return `kp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export const KahootGameStage: React.FC<KahootGameStageProps> = ({
  mode,
  quizzes,
  selectedQuizId,
  initialPin,
  soundVolume,
  onSelectQuizId,
  onSwitchMode,
  onNotify,
}) => {
  const activeQuiz = quizzes.find((q) => q.id === selectedQuizId) || quizzes[0];

  // Auth state (only needed for Live Firebase Host)
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Host Mode Switch
  const [playEngine, setPlayEngine] = useState<'offline' | 'live'>('offline');

  // ─── Offline Classroom Game State ─────────────────────────────
  const [offlinePhase, setOfflinePhase] = useState<'setup' | 'question' | 'reveal' | 'leaderboard' | 'podium'>('setup');
  const [offlineRosterText, setOfflineRosterText] = useState('ក្រុម A\nក្រុម B\nក្រុម C');
  const [offlinePlayers, setOfflinePlayers] = useState<OfflinePlayer[]>([]);
  const [offlineTurnIdx, setOfflineTurnIdx] = useState(0);
  const [offlineQIndex, setOfflineQIndex] = useState(0);
  const [offlineChosen, setOfflineChosen] = useState<number | null>(null);
  const [offlineRemaining, setOfflineRemaining] = useState(20);
  const [offlinePaused, setOfflinePaused] = useState(false);
  const offlineStartRef = useRef<number>(0);
  const offlinePauseElapsedRef = useRef<number>(0);
  const lastBeepSecRef = useRef<number>(-1);

  // ─── Live Firebase Host State ─────────────────────────────────
  const [liveRoomPin, setLiveRoomPin] = useState<string | null>(null);
  const [liveRoom, setLiveRoom] = useState<LiveRoomDoc | null>(null);
  const [livePlayers, setLivePlayers] = useState<LivePlayerDoc[]>([]);
  const [liveAnswers, setLiveAnswers] = useState<LiveAnswerDoc[]>([]);
  const [liveBusy, setLiveBusy] = useState(false);
  const [liveRemaining, setLiveRemaining] = useState(20);
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedPin, setCopiedPin] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showUrlEditor, setShowUrlEditor] = useState(false);
  const [customPublicUrl, setCustomPublicUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_PUBLIC_URL_KEY) || '';
    } catch {
      return '';
    }
  });

  // ─── Student Join State ───────────────────────────────────────
  const [joinPinInput, setJoinPinInput] = useState<string>(() => {
    const raw = (initialPin || '').trim();
    if (!raw || raw.toLowerCase() === 'join') return '';
    return raw.replace(/[^0-9A-Za-z_-]/g, '').slice(0, 12);
  });
  const [nicknameInput, setNicknameInput] = useState('');
  const [joinedPin, setJoinedPin] = useState<string | null>(null);
  const [joinedPlayerId, setJoinedPlayerId] = useState<string | null>(null);
  const [joinedRoom, setJoinedRoom] = useState<LiveRoomDoc | null>(null);
  const [joinedMe, setJoinedMe] = useState<LivePlayerDoc | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinBusy, setJoinBusy] = useState(false);
  const [submittedQIdx, setSubmittedQIdx] = useState<number | null>(null);
  const [submittedChoice, setSubmittedChoice] = useState<number | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    try {
      const cleaned = customPublicUrl.trim();
      if (cleaned) localStorage.setItem(STORAGE_PUBLIC_URL_KEY, cleaned);
      else localStorage.removeItem(STORAGE_PUBLIC_URL_KEY);
    } catch {
      // Ignore storage errors
    }
  }, [customPublicUrl]);

  // QR URL builder for either active live room (?kahoot=PIN) or reusable join portal (?kahoot=join)
  const { joinUrl, isPrivatePreviewUrl } = useMemo(() => {
    if (typeof window === 'undefined') {
      return { joinUrl: '', isPrivatePreviewUrl: false };
    }
    const rawCustom = customPublicUrl.trim();
    let target: URL | null = null;
    if (rawCustom) {
      try {
        const candidate = /^https?:\/\//i.test(rawCustom) ? rawCustom : `https://${rawCustom}`;
        const parsed = new URL(candidate);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          parsed.search = '';
          parsed.hash = '';
          target = parsed;
        }
      } catch {
        target = null;
      }
    }
    if (!target) {
      target = new URL(`${window.location.origin}${window.location.pathname}`);
    }
    target.searchParams.set('kahoot', liveRoomPin || 'join');
    const host = target.hostname.toLowerCase();
    const isPrivate =
      host.startsWith('ais-dev-') ||
      host === 'aistudio.google.com' ||
      host === 'localhost' ||
      host === '127.0.0.1';
    return { joinUrl: target.toString(), isPrivatePreviewUrl: isPrivate };
  }, [liveRoomPin, customPublicUrl]);

  useEffect(() => {
    if (!joinUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(joinUrl, {
      width: 480,
      margin: 2,
      color: { dark: '#1F1235', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [joinUrl]);

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = liveRoomPin ? `kahoot-qr-${liveRoomPin}.png` : 'kahoot-join-qr.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    onNotify('បានទាញយករូប QR Code រួចរាល់!');
  };

  const handleCopyJoinLink = () => {
    if (!joinUrl) return;
    navigator.clipboard.writeText(joinUrl).then(() => {
      setCopiedUrl(true);
      onNotify('បានចម្លងតំណចូលលេង Kahoot!');
      setTimeout(() => setCopiedUrl(false), 1800);
    });
  };

  // ─── Offline Countdown Timer ──────────────────────────────────
  const offlineQ = activeQuiz?.questions[offlineQIndex];

  const handleOfflineChoose = useCallback(
    (choiceIdx: number | null) => {
      if (!offlineQ || offlinePhase !== 'question') return;
      const elapsedMs = Date.now() - offlineStartRef.current;
      const isCorrect = choiceIdx !== null && choiceIdx === offlineQ.correctIndex;
      setOfflineChosen(choiceIdx);
      setOfflinePhase('reveal');
      setOfflinePlayers((prev) =>
        prev.map((p, idx) => {
          if (idx !== offlineTurnIdx) return p;
          const { delta, nextStreak } = calculateKahootScore(
            isCorrect,
            elapsedMs,
            offlineQ.timeLimitSec,
            offlineQ.points,
            p.streak
          );
          return {
            ...p,
            score: p.score + delta,
            streak: nextStreak,
            correctCount: p.correctCount + (isCorrect ? 1 : 0),
            lastDelta: delta,
            lastCorrect: isCorrect,
          };
        })
      );
      if (isCorrect) playAssignChime('classic', soundVolume * 0.85);
      else playTickSound('wood', soundVolume * 0.7);
    },
    [offlinePhase, offlineQ, offlineTurnIdx, soundVolume]
  );

  useEffect(() => {
    if (mode !== 'play' || playEngine !== 'offline' || offlinePhase !== 'question' || offlinePaused || !offlineQ) {
      return;
    }
    const timer = window.setInterval(() => {
      const elapsedSec = (Date.now() - offlineStartRef.current) / 1000;
      const left = Math.max(0, offlineQ.timeLimitSec - elapsedSec);
      setOfflineRemaining(Math.ceil(left));
      const ceilLeft = Math.ceil(left);
      if (ceilLeft > 0 && ceilLeft <= 5 && ceilLeft !== lastBeepSecRef.current) {
        lastBeepSecRef.current = ceilLeft;
        playTickSound('classic', soundVolume * 0.5);
      }
      if (left <= 0) {
        window.clearInterval(timer);
        handleOfflineChoose(null);
      }
    }, 150);
    return () => window.clearInterval(timer);
  }, [handleOfflineChoose, mode, offlinePaused, offlinePhase, offlineQ, playEngine, soundVolume]);

  const startOfflineGame = () => {
    if (!activeQuiz || activeQuiz.questions.length === 0) return;
    const names = offlineRosterText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);
    const list: OfflinePlayer[] = (names.length > 0 ? names : ['អ្នកលេង']).map((name, i) => ({
      id: `op_${i}`,
      name,
      score: 0,
      streak: 0,
      correctCount: 0,
      lastDelta: 0,
      lastCorrect: false,
    }));
    setOfflinePlayers(list);
    setOfflineTurnIdx(0);
    setOfflineQIndex(0);
    setOfflineChosen(null);
    setOfflinePaused(false);
    offlineStartRef.current = Date.now();
    lastBeepSecRef.current = -1;
    setOfflineRemaining(activeQuiz.questions[0].timeLimitSec);
    setOfflinePhase('question');
    playAssignChime('bell', soundVolume * 0.7);
  };

  const nextOfflineStep = () => {
    if (!activeQuiz) return;
    if (offlinePhase === 'reveal') {
      if (offlinePlayers.length > 1) {
        setOfflinePhase('leaderboard');
        return;
      }
    }
    const nextIdx = offlineQIndex + 1;
    if (nextIdx >= activeQuiz.questions.length) {
      setOfflinePhase('podium');
      playWinFanfare('classic', soundVolume * 0.9);
      return;
    }
    setOfflineQIndex(nextIdx);
    setOfflineTurnIdx((prev) => (prev + 1) % Math.max(1, offlinePlayers.length));
    setOfflineChosen(null);
    setOfflinePaused(false);
    offlineStartRef.current = Date.now();
    lastBeepSecRef.current = -1;
    setOfflineRemaining(activeQuiz.questions[nextIdx].timeLimitSec);
    setOfflinePhase('question');
  };

  // ─── Live Host Firestore Subscriptions ────────────────────────
  useEffect(() => {
    if (!authReady || !user || !liveRoomPin) {
      return;
    }
    const roomUnsub = onSnapshot(
      doc(db, 'kahootRooms', liveRoomPin),
      (snap) => {
        if (!snap.exists()) {
          setLiveRoom(null);
          return;
        }
        const d = snap.data();
        setLiveRoom({
          id: snap.id,
          title: String(d.title || ''),
          ownerId: String(d.ownerId || ''),
          phase: (d.phase as KahootPhase) || 'lobby',
          currentIndex: Number(d.currentIndex ?? -1),
          totalQuestions: Number(d.totalQuestions ?? 1),
          currentPrompt: String(d.currentPrompt || ''),
          currentChoices: Array.isArray(d.currentChoices) ? d.currentChoices.map(String) : [],
          currentTimeLimit: Number(d.currentTimeLimit ?? 20),
          currentPoints: Number(d.currentPoints ?? 1000),
          revealedCorrectIndex: Number(d.revealedCorrectIndex ?? -1),
          questionStartedAtMs: Number(d.questionStartedAtMs ?? 0),
        });
      },
      (error) => handleFirestoreError(error, OperationType.GET, `kahootRooms/${liveRoomPin}`)
    );

    const playersUnsub = onSnapshot(
      query(collection(db, 'kahootRooms', liveRoomPin, 'players'), limit(120)),
      (snap) => {
        const list: LivePlayerDoc[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            nickname: String(data.nickname || ''),
            score: Number(data.score || 0),
            streak: Number(data.streak || 0),
            correctCount: Number(data.correctCount || 0),
            lastDelta: Number(data.lastDelta || 0),
            lastCorrect: Boolean(data.lastCorrect),
            lastAnsweredIndex: Number(data.lastAnsweredIndex ?? -1),
          };
        });
        setLivePlayers(list);
      },
      (error) =>
        handleFirestoreError(error, OperationType.LIST, `kahootRooms/${liveRoomPin}/players`)
    );

    const answersUnsub = onSnapshot(
      query(collection(db, 'kahootRooms', liveRoomPin, 'answers'), limit(500)),
      (snap) => {
        const list: LiveAnswerDoc[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            questionIndex: Number(data.questionIndex ?? 0),
            playerId: String(data.playerId || ''),
            choiceIndex: Number(data.choiceIndex ?? 0),
            elapsedMs: Number(data.elapsedMs ?? 0),
          };
        });
        setLiveAnswers(list);
      },
      (error) =>
        handleFirestoreError(error, OperationType.LIST, `kahootRooms/${liveRoomPin}/answers`)
    );

    return () => {
      roomUnsub();
      playersUnsub();
      answersUnsub();
    };
  }, [authReady, liveRoomPin, user]);

  // Live host question timer
  useEffect(() => {
    if (!liveRoom || liveRoom.phase !== 'question') return;
    const timer = window.setInterval(() => {
      const elapsedSec = (Date.now() - liveRoom.questionStartedAtMs) / 1000;
      const left = Math.max(0, liveRoom.currentTimeLimit - elapsedSec);
      setLiveRemaining(Math.ceil(left));
    }, 200);
    return () => window.clearInterval(timer);
  }, [liveRoom]);

  // ─── Student Join Subscriptions ───────────────────────────────
  useEffect(() => {
    if (!joinedPin || !joinedPlayerId) return;
    const roomUnsub = onSnapshot(
      doc(db, 'kahootRooms', joinedPin),
      (snap) => {
        if (!snap.exists()) {
          setJoinError('បន្ទប់នេះត្រូវបានបិទឬលុបហើយ។');
          return;
        }
        const d = snap.data();
        const nextRoom: LiveRoomDoc = {
          id: snap.id,
          title: String(d.title || ''),
          ownerId: String(d.ownerId || ''),
          phase: (d.phase as KahootPhase) || 'lobby',
          currentIndex: Number(d.currentIndex ?? -1),
          totalQuestions: Number(d.totalQuestions ?? 1),
          currentPrompt: String(d.currentPrompt || ''),
          currentChoices: Array.isArray(d.currentChoices) ? d.currentChoices.map(String) : [],
          currentTimeLimit: Number(d.currentTimeLimit ?? 20),
          currentPoints: Number(d.currentPoints ?? 1000),
          revealedCorrectIndex: Number(d.revealedCorrectIndex ?? -1),
          questionStartedAtMs: Number(d.questionStartedAtMs ?? 0),
        };
        setJoinedRoom(nextRoom);
      },
      (err) => {
        console.error('Student room listen error:', err);
      }
    );

    const meUnsub = onSnapshot(
      doc(db, 'kahootRooms', joinedPin, 'players', joinedPlayerId),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        setJoinedMe({
          id: snap.id,
          nickname: String(data.nickname || ''),
          score: Number(data.score || 0),
          streak: Number(data.streak || 0),
          correctCount: Number(data.correctCount || 0),
          lastDelta: Number(data.lastDelta || 0),
          lastCorrect: Boolean(data.lastCorrect),
          lastAnsweredIndex: Number(data.lastAnsweredIndex ?? -1),
        });
      },
      (err) => {
        console.error('Student player listen error:', err);
      }
    );

    return () => {
      roomUnsub();
      meUnsub();
    };
  }, [joinedPin, joinedPlayerId]);

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      onNotify('បានចូលគណនី Google ជោគជ័យ!');
    } catch {
      onNotify('មិនអាចចូលគណនី Google បានទេ។');
    }
  };

  const handleLaunchLiveRoom = async () => {
    if (!user) {
      await handleSignIn();
      return;
    }
    if (!activeQuiz || activeQuiz.questions.length === 0) {
      onNotify('សូមជ្រើសកម្រងសំណួរជាមុនសិន!');
      return;
    }
    setLiveBusy(true);
    const pin = generateKahootPin();
    try {
      await setDoc(doc(db, 'kahootRooms', pin), {
        title: activeQuiz.title.slice(0, KAHOOT_CONSTRAINTS.TITLE_MAX),
        ownerId: user.uid,
        phase: 'lobby',
        currentIndex: -1,
        totalQuestions: activeQuiz.questions.length,
        currentPrompt: '',
        currentChoices: [],
        currentTimeLimit: 20,
        currentPoints: 1000,
        revealedCorrectIndex: -1,
        questionStartedAtMs: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setLiveRoomPin(pin);
      setLivePlayers([]);
      setLiveAnswers([]);
      setShowQrModal(true);
      onNotify(`បានបើកបន្ទប់ Live PIN: ${pin}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `kahootRooms/${pin}`);
    } finally {
      setLiveBusy(false);
    }
  };

  const handleStartLiveQuestion = async (index: number) => {
    if (!liveRoomPin || !activeQuiz) return;
    const q = activeQuiz.questions[index];
    if (!q) return;
    setLiveBusy(true);
    try {
      await updateDoc(doc(db, 'kahootRooms', liveRoomPin), {
        phase: 'question',
        currentIndex: index,
        currentPrompt: q.prompt.slice(0, KAHOOT_CONSTRAINTS.PROMPT_MAX),
        currentChoices: q.choices.map((c) => c.slice(0, KAHOOT_CONSTRAINTS.CHOICE_MAX)),
        currentTimeLimit: q.timeLimitSec,
        currentPoints: q.points,
        revealedCorrectIndex: -1,
        questionStartedAtMs: Date.now(),
        updatedAt: serverTimestamp(),
      });
      setLiveRemaining(q.timeLimitSec);
      playAssignChime('bell', soundVolume * 0.7);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `kahootRooms/${liveRoomPin}`);
    } finally {
      setLiveBusy(false);
    }
  };

  const handleRevealLiveAnswer = async () => {
    if (!liveRoomPin || !liveRoom || !activeQuiz) return;
    const q = activeQuiz.questions[liveRoom.currentIndex];
    if (!q) return;
    setLiveBusy(true);
    try {
      const answersForQ = liveAnswers.filter((a) => a.questionIndex === liveRoom.currentIndex);
      const ansByPlayer = new Map(answersForQ.map((a) => [a.playerId, a]));

      const batch = writeBatch(db);
      livePlayers.forEach((p) => {
        if (p.lastAnsweredIndex === liveRoom.currentIndex) return;
        const ans = ansByPlayer.get(p.id);
        const isCorrect = Boolean(ans && ans.choiceIndex === q.correctIndex);
        const { delta, nextStreak } = calculateKahootScore(
          isCorrect,
          ans ? ans.elapsedMs : q.timeLimitSec * 1000,
          q.timeLimitSec,
          q.points,
          p.streak
        );
        batch.update(doc(db, 'kahootRooms', liveRoomPin, 'players', p.id), {
          score: p.score + delta,
          streak: nextStreak,
          correctCount: p.correctCount + (isCorrect ? 1 : 0),
          lastDelta: delta,
          lastCorrect: isCorrect,
          lastAnsweredIndex: liveRoom.currentIndex,
        });
      });

      batch.update(doc(db, 'kahootRooms', liveRoomPin), {
        phase: 'reveal',
        revealedCorrectIndex: q.correctIndex,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      playAssignChime('classic', soundVolume * 0.85);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `kahootRooms/${liveRoomPin}`);
    } finally {
      setLiveBusy(false);
    }
  };

  const handleSetLivePhase = async (phase: 'leaderboard' | 'ended') => {
    if (!liveRoomPin || !liveRoom) return;
    setLiveBusy(true);
    try {
      await updateDoc(doc(db, 'kahootRooms', liveRoomPin), {
        phase,
        revealedCorrectIndex: liveRoom.revealedCorrectIndex,
        updatedAt: serverTimestamp(),
      });
      if (phase === 'ended') {
        playWinFanfare('classic', soundVolume * 0.9);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `kahootRooms/${liveRoomPin}`);
    } finally {
      setLiveBusy(false);
    }
  };

  const handleCloseLiveRoom = async () => {
    if (!liveRoomPin) return;
    const pin = liveRoomPin;
    setLiveBusy(true);
    try {
      const playersSnap = await getDocs(query(collection(db, 'kahootRooms', pin, 'players'), limit(150)));
      const answersSnap = await getDocs(query(collection(db, 'kahootRooms', pin, 'answers'), limit(500)));
      const batch = writeBatch(db);
      playersSnap.docs.forEach((d) => batch.delete(d.ref));
      answersSnap.docs.forEach((d) => batch.delete(d.ref));
      batch.delete(doc(db, 'kahootRooms', pin));
      await batch.commit();
    } catch {
      try {
        await deleteDoc(doc(db, 'kahootRooms', pin));
      } catch {
        // Ignore cleanup failure
      }
    } finally {
      setLiveRoomPin(null);
      setLiveRoom(null);
      setLivePlayers([]);
      setLiveAnswers([]);
      setLiveBusy(false);
      onNotify('បានបិទបន្ទប់ Live រួចរាល់!');
    }
  };

  // Student Join handler
  const handleStudentJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const pin = joinPinInput.trim();
    const nickname = nicknameInput.trim().slice(0, KAHOOT_CONSTRAINTS.NICKNAME_MAX);
    setJoinError(null);
    if (!pin || !KAHOOT_CONSTRAINTS.ID_REGEX.test(pin)) {
      setJoinError('សូមបញ្ចូលលេខ PIN បន្ទប់ឱ្យបានត្រឹមត្រូវ (ឧ. 482910)');
      return;
    }
    if (!nickname) {
      setJoinError('សូមបញ្ចូលឈ្មោះហៅក្រៅរបស់អ្នក!');
      return;
    }
    setJoinBusy(true);
    try {
      const snap = await getDoc(doc(db, 'kahootRooms', pin));
      if (!snap.exists()) {
        setJoinError(`រកមិនឃើញបន្ទប់ PIN "${pin}" ទេ។`);
        return;
      }
      const data = snap.data();
      if (data.phase === 'ended') {
        setJoinError('ការប្រកួតក្នុងបន្ទប់នេះបានបញ្ចប់ហើយ។');
        return;
      }
      const playerId = getOrCreatePlayerId(pin);
      const existingPlayer = await getDoc(doc(db, 'kahootRooms', pin, 'players', playerId));
      if (!existingPlayer.exists()) {
        await setDoc(doc(db, 'kahootRooms', pin, 'players', playerId), {
          nickname,
          score: 0,
          streak: 0,
          correctCount: 0,
          lastDelta: 0,
          lastCorrect: false,
          lastAnsweredIndex: -1,
          joinedAt: serverTimestamp(),
        });
      }
      setJoinedPin(pin);
      setJoinedPlayerId(playerId);
      setSubmittedQIdx(null);
      setSubmittedChoice(null);
      onNotify(`បានចូលបន្ទប់ ${pin}!`);
    } catch (error) {
      console.error('Kahoot join error:', error);
      setJoinError('មិនអាចចូលបន្ទប់បានទេ — សូមពិនិត្យអ៊ីនធឺណិត។');
    } finally {
      setJoinBusy(false);
    }
  };

  const handleStudentAnswer = async (choiceIndex: number) => {
    if (!joinedPin || !joinedPlayerId || !joinedRoom || joinedRoom.phase !== 'question') return;
    if (submittedQIdx === joinedRoom.currentIndex) return;
    const answerId = `q${joinedRoom.currentIndex}_${joinedPlayerId}`;
    const elapsedMs = Math.max(0, Math.min(180000, Date.now() - joinedRoom.questionStartedAtMs));
    setSubmittedQIdx(joinedRoom.currentIndex);
    setSubmittedChoice(choiceIndex);
    try {
      await setDoc(doc(db, 'kahootRooms', joinedPin, 'answers', answerId), {
        questionIndex: joinedRoom.currentIndex,
        playerId: joinedPlayerId,
        choiceIndex,
        elapsedMs,
        submittedAt: serverTimestamp(),
      });
      playAssignChime('classic', soundVolume * 0.65);
    } catch {
      onNotify('មិនអាចផ្ញើចម្លើយបានទេ (ប្រហែលអស់ម៉ោងហើយ)។');
    }
  };

  // Current question counts for Live Reveal
  const liveAnswerCounts = useMemo(() => {
    const counts = [0, 0, 0, 0];
    if (!liveRoom) return counts;
    liveAnswers
      .filter((a) => a.questionIndex === liveRoom.currentIndex)
      .forEach((a) => {
        if (a.choiceIndex >= 0 && a.choiceIndex < 4) counts[a.choiceIndex] += 1;
      });
    return counts;
  }, [liveAnswers, liveRoom]);

  const sortedLivePlayers = useMemo(
    () => [...livePlayers].sort((a, b) => b.score - a.score),
    [livePlayers]
  );

  const sortedOfflinePlayers = useMemo(
    () => [...offlinePlayers].sort((a, b) => b.score - a.score),
    [offlinePlayers]
  );

  // ══════════════════════════════════════════════════════════════
  // RENDER: STUDENT JOIN VIEW
  // ══════════════════════════════════════════════════════════════
  if (mode === 'join') {
    if (!joinedPin || !joinedRoom) {
      return (
        <div className="max-w-md mx-auto bg-white border border-[#DCE1EA] rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="text-center space-y-1">
            <h2 className="font-display font-bold text-2xl text-[#46178F]">
              ចូលលេងហ្គេមសំណួរ
            </h2>
            <p className="text-sm text-[#4B5563]">
              បញ្ចូលលេខ PIN ៦ ខ្ទង់ និងឈ្មោះរបស់អ្នក (មិនបាច់ Login Google)
            </p>
          </div>
          <form onSubmit={handleStudentJoin} className="space-y-3">
            <input
              type="text"
              inputMode="numeric"
              value={joinPinInput}
              onChange={(e) => setJoinPinInput(e.target.value.replace(/[^0-9A-Za-z_-]/g, '').slice(0, 12))}
              placeholder="លេខ PIN (ឧ. 482910)"
              className="w-full px-4 py-3 text-center font-mono-num text-2xl font-bold tracking-widest bg-[#F8FAFC] border-2 border-[#CBD5E1] rounded-xl focus:outline-none focus:border-[#46178F]"
            />
            <input
              type="text"
              maxLength={KAHOOT_CONSTRAINTS.NICKNAME_MAX}
              value={nicknameInput}
              onChange={(e) => setNicknameInput(e.target.value)}
              placeholder="ឈ្មោះហៅក្រៅរបស់អ្នក"
              className="w-full px-4 py-3 text-center text-base font-semibold bg-[#F8FAFC] border-2 border-[#CBD5E1] rounded-xl focus:outline-none focus:border-[#46178F]"
            />
            {joinError && (
              <p className="text-xs text-[#B91C1C] bg-red-50 border border-red-200 rounded-lg p-2.5 text-center">
                {joinError}
              </p>
            )}
            <button
              type="submit"
              disabled={joinBusy}
              className="w-full min-h-[52px] py-3 bg-[#46178F] hover:bg-[#381272] disabled:opacity-50 text-white font-bold text-base rounded-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{joinBusy ? 'កំពុងចូល...' : 'ចូលបន្ទប់លេង'}</span>
            </button>
          </form>

          {/* Direct reusable QR / Link box for teachers to share with students/trainees */}
          <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleCopyJoinLink}
              className="flex-1 min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-[#F5F0FF] hover:bg-[#EAE0FF] text-[#46178F] rounded-lg flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedUrl ? 'បានចម្លងតំណ!' : 'ចម្លងតំណចូលលេង'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#1F242D] rounded-lg flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>QR Code</span>
            </button>
          </div>
        </div>
      );
    }

    const alreadyAnswered = submittedQIdx === joinedRoom.currentIndex;
    return (
      <div className="max-w-lg mx-auto bg-white border border-[#DCE1EA] rounded-2xl p-6 space-y-5 shadow-sm">
        <div className="flex items-center justify-between text-xs text-[#4B5563] border-b border-[#E5E7EB] pb-3">
          <div>
            <span className="font-bold text-[#46178F]">{joinedMe?.nickname || nicknameInput}</span>
            <span className="mx-1.5">·</span>
            <span className="font-mono-num">PIN {joinedPin}</span>
          </div>
          <div className="font-mono-num font-bold text-[#1F242D]">
            {joinedMe?.score ?? 0} ពិន្ទុ
          </div>
        </div>

        {joinedRoom.phase === 'lobby' && (
          <div className="py-12 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#F5F0FF] text-[#46178F] flex items-center justify-center">
              <Check className="w-7 h-7" />
            </div>
            <h3 className="font-display font-bold text-2xl text-[#1F242D]">
              អ្នកបានចូលក្នុងបន្ទប់ហើយ!
            </h3>
            <p className="text-sm text-[#4B5563]">
              សូមមើលអេក្រង់គ្រូ ហើយរង់ចាំការចាប់ផ្តើមសំណួរទី ១...
            </p>
          </div>
        )}

        {joinedRoom.phase === 'question' && (
          alreadyAnswered ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#EEF5E7] text-[#26890C] flex items-center justify-center">
                <Check className="w-7 h-7" />
              </div>
              <h3 className="font-display font-bold text-xl text-[#1F242D]">
                បានផ្ញើចម្លើយរួចរាល់!
              </h3>
              <p className="text-sm text-[#4B5563]">
                {submittedChoice !== null
                  ? `អ្នកបានជ្រើស ${KAHOOT_ANSWER_STYLE[submittedChoice].glyph} ${joinedRoom.currentChoices[submittedChoice] || ''}`
                  : 'រង់ចាំលទ្ធផលពីអេក្រង់គ្រូ...'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <div className="text-xs font-mono-num text-[#6B7280]">
                  សំណួរ {joinedRoom.currentIndex + 1} / {joinedRoom.totalQuestions}
                </div>
                <h3 className="font-display font-bold text-lg text-[#1F242D]">
                  {joinedRoom.currentPrompt}
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {KAHOOT_ANSWER_STYLE.map((st, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => void handleStudentAnswer(idx)}
                    className="min-h-[76px] p-4 rounded-xl text-white font-bold text-base flex items-center gap-3 text-left cursor-pointer active:scale-[0.98] transition-transform"
                    style={{ backgroundColor: st.bg }}
                  >
                    <span className="text-2xl shrink-0">{st.glyph}</span>
                    <span className="leading-snug">{joinedRoom.currentChoices[idx] || st.labelKm}</span>
                  </button>
                ))}
              </div>
            </div>
          )
        )}

        {(joinedRoom.phase === 'reveal' || joinedRoom.phase === 'leaderboard') && (
          <div
            className={`py-10 px-4 rounded-xl text-center space-y-2 text-white ${
              joinedMe?.lastCorrect ? 'bg-[#26890C]' : 'bg-[#E21B3C]'
            }`}
          >
            <div className="font-display font-bold text-3xl">
              {joinedMe?.lastCorrect ? 'ត្រឹមត្រូវ!' : 'មិនទាន់ត្រូវទេ'}
            </div>
            <div className="font-mono-num text-xl font-bold">
              +{joinedMe?.lastDelta ?? 0} ពិន្ទុ
            </div>
            <div className="text-sm opacity-90">
              ពិន្ទុសរុប៖ {joinedMe?.score ?? 0}
              {(joinedMe?.streak ?? 0) >= 2 && ` · ត្រូវជាប់គ្នា ${joinedMe?.streak} ដង!`}
            </div>
          </div>
        )}

        {joinedRoom.phase === 'ended' && (
          <div className="py-10 text-center space-y-4">
            <Trophy className="w-12 h-12 mx-auto text-[#D89E00]" />
            <h3 className="font-display font-bold text-2xl text-[#1F242D]">
              ការប្រកួតបានបញ្ចប់!
            </h3>
            <div className="font-mono-num text-3xl font-bold text-[#46178F]">
              {joinedMe?.score ?? 0} ពិន្ទុ
            </div>
            <div className="text-sm text-[#4B5563]">
              ឆ្លើយត្រូវ {joinedMe?.correctCount ?? 0} / {joinedRoom.totalQuestions} សំណួរ
            </div>
            <button
              type="button"
              onClick={() => {
                setJoinedPin(null);
                setJoinedRoom(null);
                setJoinedMe(null);
                setJoinPinInput('');
              }}
              className="min-h-[44px] px-6 py-2 bg-[#46178F] text-white font-bold rounded-xl cursor-pointer"
            >
              ចូលបន្ទប់ផ្សេង
            </button>
          </div>
        )}
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════
  // RENDER: HOST PLAY VIEW (OFFLINE & LIVE FIREBASE)
  // ══════════════════════════════════════════════════════════════
  return (
    <div className="space-y-4">
      {/* Mode Selector Bar */}
      <div className="bg-white border border-[#DCE1EA] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex p-1 bg-[#F1F5F9] rounded-lg">
            <button
              type="button"
              onClick={() => setPlayEngine('offline')}
              className={`min-h-[36px] px-3.5 py-1 text-xs font-bold rounded-md cursor-pointer whitespace-nowrap transition-colors ${
                playEngine === 'offline' ? 'bg-white text-[#46178F] shadow-xs' : 'text-[#4B5563]'
              }`}
            >
              Offline លើអេក្រង់តែមួយ
            </button>
            <button
              type="button"
              onClick={() => setPlayEngine('live')}
              className={`min-h-[36px] px-3.5 py-1 text-xs font-bold rounded-md cursor-pointer whitespace-nowrap transition-colors ${
                playEngine === 'live' ? 'bg-[#1368CE] text-white shadow-xs' : 'text-[#4B5563]'
              }`}
            >
              Live តាម Firebase PIN
            </button>
          </div>

          <select
            value={activeQuiz?.id || ''}
            disabled={Boolean(liveRoomPin)}
            onChange={(e) => {
              onSelectQuizId(e.target.value);
              setOfflinePhase('setup');
            }}
            className="min-h-[38px] px-3 py-1.5 text-sm font-semibold bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg"
          >
            {quizzes.map((q) => (
              <option key={q.id} value={q.id}>
                {q.title} ({q.questions.length})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSwitchMode('join')}
            className="min-h-[38px] px-3 py-1.5 text-xs font-bold bg-[#F5F0FF] text-[#46178F] hover:bg-[#EAE0FF] rounded-lg cursor-pointer whitespace-nowrap"
          >
            ផ្ទាំងសិស្ស (Join PIN)
          </button>
          {playEngine === 'live' && (
            user ? (
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-white border border-[#CBD5E1] hover:bg-red-50 text-[#374151] rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="max-w-[110px] truncate">{user.displayName || user.email}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="min-h-[38px] px-3.5 py-1.5 text-xs font-bold bg-[#26890C] hover:bg-[#1F7009] text-white rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>ចូល Google (Live)</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* ─── OFFLINE ENGINE ───────────────────────────────────── */}
      {playEngine === 'offline' && activeQuiz && (
        <div className="bg-white border border-[#DCE1EA] rounded-2xl p-5 sm:p-8 min-h-[420px] flex flex-col justify-between gap-6">
          {offlinePhase === 'setup' && (
            <div className="max-w-xl mx-auto w-full text-center space-y-5 py-4">
              <div className="space-y-1">
                <div className="text-xs font-mono-num text-[#6B7280]">
                  {activeQuiz.questions.length} សំណួរ
                </div>
                <h2 className="font-display font-bold text-3xl text-[#1F242D]">
                  {activeQuiz.title}
                </h2>
                <p className="text-sm text-[#4B5563]">{activeQuiz.description}</p>
              </div>
              <div className="text-left space-y-1.5">
                <label className="text-xs font-semibold text-[#374151]">
                  ឈ្មោះក្រុម ឬអ្នកលេង (មួយបន្ទាត់ម្នាក់ — ទុក ១ ឈ្មោះសម្រាប់លេងទោល)៖
                </label>
                <textarea
                  rows={4}
                  value={offlineRosterText}
                  onChange={(e) => setOfflineRosterText(e.target.value)}
                  className="w-full p-3 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl focus:outline-none focus:border-[#46178F]"
                />
              </div>
              <button
                type="button"
                onClick={startOfflineGame}
                className="min-h-[50px] px-8 py-3 bg-[#46178F] hover:bg-[#381272] text-white font-bold text-base rounded-xl inline-flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>ចាប់ផ្តើមប្រកួត</span>
              </button>
            </div>
          )}

          {(offlinePhase === 'question' || offlinePhase === 'reveal') && offlineQ && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm font-semibold text-[#4B5563]">
                  <span className="font-mono-num">សំណួរ {offlineQIndex + 1}/{activeQuiz.questions.length}</span>
                  <span className="mx-2">·</span>
                  <span>វេន៖ <strong className="text-[#46178F]">{offlinePlayers[offlineTurnIdx]?.name}</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <div
                    className={`w-12 h-12 rounded-full font-mono-num font-bold text-xl flex items-center justify-center text-white ${
                      offlineRemaining <= 5 && offlinePhase === 'question' ? 'bg-[#E21B3C]' : 'bg-[#46178F]'
                    }`}
                  >
                    {offlineRemaining}
                  </div>
                  {offlinePhase === 'question' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!offlinePaused) {
                          offlinePauseElapsedRef.current = Date.now() - offlineStartRef.current;
                          setOfflinePaused(true);
                        } else {
                          offlineStartRef.current = Date.now() - offlinePauseElapsedRef.current;
                          setOfflinePaused(false);
                        }
                      }}
                      className="min-h-[40px] px-3 py-1.5 text-xs font-bold bg-[#F3F4F6] hover:bg-[#E5E7EB] rounded-lg flex items-center gap-1 cursor-pointer"
                    >
                      {offlinePaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                      <span>{offlinePaused ? 'បន្ត' : 'ផ្អាក'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="text-center py-4 space-y-2">
                <h2 className="font-display font-bold text-2xl sm:text-4xl text-[#1F242D] leading-snug">
                  {offlineQ.prompt}
                </h2>
                {offlinePhase === 'reveal' && (
                  <div className="text-base font-bold text-[#26890C]">
                    {offlinePlayers[offlineTurnIdx]?.lastCorrect
                      ? `ត្រឹមត្រូវ! +${offlinePlayers[offlineTurnIdx]?.lastDelta} ពិន្ទុ`
                      : `មិនទាន់ត្រូវទេ — ចម្លើយគឺ ${KAHOOT_ANSWER_STYLE[offlineQ.correctIndex].glyph} ${offlineQ.choices[offlineQ.correctIndex]}`}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {KAHOOT_ANSWER_STYLE.map((st, idx) => {
                  const isCorrect = idx === offlineQ.correctIndex;
                  const isPicked = idx === offlineChosen;
                  const dimmed = offlinePhase === 'reveal' && !isCorrect;
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={offlinePhase !== 'question' || offlinePaused}
                      onClick={() => handleOfflineChoose(idx)}
                      className={`min-h-[78px] p-4 rounded-xl text-white font-bold text-lg flex items-center justify-between gap-3 text-left transition-all ${
                        offlinePhase === 'question' ? 'cursor-pointer hover:brightness-95 active:scale-[0.99]' : 'cursor-default'
                      } ${dimmed ? 'opacity-35' : ''} ${isPicked && offlinePhase === 'reveal' ? 'ring-4 ring-[#1F242D]' : ''}`}
                      style={{ backgroundColor: st.bg }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-2xl shrink-0">{st.glyph}</span>
                        <span className="leading-snug">{offlineQ.choices[idx]}</span>
                      </div>
                      {offlinePhase === 'reveal' && isCorrect && (
                        <Check className="w-7 h-7 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setOfflinePhase('setup')}
                  className="text-xs font-semibold text-[#6B7280] hover:underline cursor-pointer"
                >
                  បោះបង់
                </button>
                {offlinePhase === 'question' ? (
                  <button
                    type="button"
                    onClick={() => handleOfflineChoose(null)}
                    className="min-h-[42px] px-4 py-2 text-xs font-bold bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F242D] rounded-lg cursor-pointer"
                  >
                    រំលង / បង្ហាញចម្លើយ
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={nextOfflineStep}
                    className="min-h-[44px] px-6 py-2 text-sm font-bold bg-[#46178F] hover:bg-[#381272] text-white rounded-lg cursor-pointer"
                  >
                    {offlineQIndex + 1 >= activeQuiz.questions.length ? 'មើលលទ្ធផលចុងក្រោយ' : 'សំណួរបន្ទាប់ →'}
                  </button>
                )}
              </div>
            </>
          )}

          {offlinePhase === 'leaderboard' && (
            <div className="max-w-xl mx-auto w-full space-y-5 py-4">
              <h2 className="font-display font-bold text-2xl text-center text-[#1F242D]">
                តារាងពិន្ទុបណ្តោះអាសន្ន
              </h2>
              <div className="space-y-2">
                {sortedOfflinePlayers.map((p, idx) => (
                  <div
                    key={p.id}
                    className={`px-4 py-3 rounded-xl flex items-center justify-between font-bold ${
                      idx === 0 ? 'bg-[#46178F] text-white' : 'bg-[#F8FAFC] border border-[#DCE1EA] text-[#1F242D]'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono-num w-6">{idx + 1}.</span>
                      <span>{p.name}</span>
                    </div>
                    <span className="font-mono-num">{p.score} ព</span>
                  </div>
                ))}
              </div>
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = offlineQIndex + 1;
                    setOfflineQIndex(nextIdx);
                    setOfflineTurnIdx((prev) => (prev + 1) % Math.max(1, offlinePlayers.length));
                    setOfflineChosen(null);
                    offlineStartRef.current = Date.now();
                    lastBeepSecRef.current = -1;
                    setOfflineRemaining(activeQuiz.questions[nextIdx].timeLimitSec);
                    setOfflinePhase('question');
                  }}
                  className="min-h-[46px] px-7 py-2.5 bg-[#1368CE] hover:bg-[#0F56AC] text-white font-bold rounded-xl cursor-pointer"
                >
                  សំណួរបន្ទាប់ →
                </button>
              </div>
            </div>
          )}

          {offlinePhase === 'podium' && (
            <div className="text-center space-y-6 py-4">
              <div className="space-y-1">
                <Award className="w-12 h-12 mx-auto text-[#D89E00]" />
                <h2 className="font-display font-bold text-3xl text-[#1F242D]">
                  វេទិកាជ័យលាភី!
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto items-end">
                {sortedOfflinePlayers.slice(0, 3).map((p, idx) => (
                  <div
                    key={p.id}
                    className={`p-5 rounded-2xl border text-center space-y-1 ${
                      idx === 0
                        ? 'bg-[#46178F] text-white border-[#46178F] sm:order-2 sm:py-8'
                        : idx === 1
                          ? 'bg-[#E6F1FB] text-[#0A2D5E] border-[#B8CEE6] sm:order-1'
                          : 'bg-[#FFF7E6] text-[#78350F] border-[#F3D08B] sm:order-3'
                    }`}
                  >
                    <div className="font-mono-num text-sm font-bold">ចំណាត់ថ្នាក់ទី {idx + 1}</div>
                    <div className="font-display font-bold text-xl truncate">{p.name}</div>
                    <div className="font-mono-num text-2xl font-bold">{p.score} ព</div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={startOfflineGame}
                  className="min-h-[44px] px-6 py-2 bg-[#26890C] hover:bg-[#1F7009] text-white font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>លេងម្តងទៀត</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOfflinePhase('setup')}
                  className="min-h-[44px] px-6 py-2 bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F242D] font-bold rounded-xl cursor-pointer"
                >
                  កែក្រុម / ប្តូរសំណួរ
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── LIVE FIREBASE PIN ENGINE ─────────────────────────── */}
      {playEngine === 'live' && activeQuiz && (
        <div className="bg-white border border-[#DCE1EA] rounded-2xl p-5 sm:p-8 min-h-[420px] flex flex-col justify-between gap-6">
          {!liveRoomPin || !liveRoom ? (
            <div className="max-w-lg mx-auto text-center space-y-4 py-10">
              <Cloud className="w-12 h-12 mx-auto text-[#1368CE]" />
              <h2 className="font-display font-bold text-2xl text-[#1F242D]">
                បើកបន្ទប់លេងផ្ទាល់ (Live PIN)
              </h2>
              <p className="text-sm text-[#4B5563]">
                លោកគ្រូ អ្នកគ្រូចូលគណនី Google ម្តងដើម្បីបង្កើតលេខ PIN ៦ ខ្ទង់ និង QR Code។ សិស្សចូលលេងពីទូរស័ព្ទបានភ្លាមៗដោយមិនបាច់ Login Google។
              </p>
              <button
                type="button"
                disabled={liveBusy}
                onClick={() => void handleLaunchLiveRoom()}
                className="min-h-[48px] px-7 py-3 bg-[#1368CE] hover:bg-[#0F56AC] disabled:opacity-50 text-white font-bold rounded-xl inline-flex items-center gap-2 cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                <span>{user ? (liveBusy ? 'កំពុងបើក...' : 'បើកបន្ទប់ Live ឥឡូវ') : 'ចូល Google & បើក Live'}</span>
              </button>
            </div>
          ) : (
            <>
              {/* Live Top Strip */}
              <div className="bg-[#46178F] text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <div className="text-[11px] text-purple-200">លេខ PIN ចូលលេង</div>
                    <div className="font-mono-num text-3xl font-bold tracking-widest">
                      {liveRoomPin}
                    </div>
                  </div>
                  <div className="h-9 w-px bg-white/25 hidden sm:block" />
                  <div className="text-xs text-purple-100 space-y-0.5">
                    <div className="font-semibold flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      <span className="font-mono-num">{livePlayers.length} នាក់បានចូល</span>
                    </div>
                    <div>
                      {liveRoom.phase === 'question'
                        ? `បានឆ្លើយ ${liveAnswerCounts.reduce((a, b) => a + b, 0)}/${livePlayers.length}`
                        : liveRoom.title}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(liveRoomPin).then(() => {
                        setCopiedPin(true);
                        setTimeout(() => setCopiedPin(false), 1600);
                      });
                    }}
                    className="min-h-[36px] px-3 py-1.5 text-xs font-bold bg-white/15 hover:bg-white/25 rounded-lg flex items-center gap-1 cursor-pointer"
                  >
                    {copiedPin ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedPin ? 'បានចម្លង' : 'ចម្លង PIN'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQrModal(true)}
                    className="min-h-[36px] px-3 py-1.5 text-xs font-bold bg-[#F7B917] hover:bg-[#eab015] text-[#181C16] rounded-lg flex items-center gap-1 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCloseLiveRoom()}
                    className="min-h-[36px] px-3 py-1.5 text-xs font-bold bg-red-500/80 hover:bg-red-600 rounded-lg cursor-pointer"
                  >
                    បិទបន្ទប់
                  </button>
                </div>
              </div>

              {liveRoom.phase === 'lobby' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center py-2">
                  {/* Left: Always-Visible QR Code & Direct Join Link */}
                  <div className="lg:col-span-5 bg-[#FAF8FF] border border-[#DFD5F2] rounded-2xl p-5 flex flex-col items-center text-center space-y-3">
                    <div className="text-xs font-bold text-[#46178F]">
                      ស្កេន QR Code ឬចូលតាមតំណខាងក្រោម
                    </div>
                    {qrDataUrl && (
                      <img
                        src={qrDataUrl}
                        alt={`QR code for Kahoot PIN ${liveRoomPin}`}
                        className="w-48 h-48 rounded-xl border border-[#DCE1EA] bg-white"
                      />
                    )}
                    <div className="font-mono-num text-3xl font-bold tracking-widest text-[#46178F]">
                      {liveRoomPin}
                    </div>
                    <div className="w-full text-[11px] font-mono-num text-[#4B5563] bg-white border border-[#DCE1EA] rounded-lg px-2.5 py-1.5 truncate" title={joinUrl}>
                      {joinUrl}
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2 w-full">
                      <button
                        type="button"
                        onClick={handleCopyJoinLink}
                        className="flex-1 min-h-[38px] px-3 py-1.5 text-xs font-bold bg-[#26890C] hover:bg-[#1F7009] text-white rounded-lg flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedUrl ? 'បានចម្លង!' : 'ចម្លងតំណ'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadQr}
                        className="min-h-[38px] px-3 py-1.5 text-xs font-bold bg-white border border-[#CBD5E1] hover:bg-[#F3F4F6] text-[#1F242D] rounded-lg flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>ទាញយក QR</span>
                      </button>
                    </div>
                    {isPrivatePreviewUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowUrlEditor(true);
                          setShowQrModal(true);
                        }}
                        className="text-[11px] font-semibold text-[#B45309] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>តំណ Preview — ចុចដាក់តំណសាធារណៈ</span>
                      </button>
                    )}
                  </div>

                  {/* Right: Waiting Players & Start Button */}
                  <div className="lg:col-span-7 space-y-5 text-center">
                    <div className="space-y-1">
                      <h3 className="font-display font-bold text-2xl text-[#1F242D]">
                        រង់ចាំសិស្ស / សិក្ខាកាមចូលក្នុងបន្ទប់...
                      </h3>
                      <p className="text-sm text-[#4B5563]">
                        អ្នកបានចូល៖ <strong className="font-mono-num text-[#46178F]">{livePlayers.length} នាក់</strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-2 min-h-[120px] content-start p-3 rounded-xl bg-[#F8FAFC] border border-[#E5E7EB]">
                      {livePlayers.length === 0 ? (
                        <span className="text-sm text-[#6B7280] py-8">
                          មិនទាន់មានសិស្សចូលទេ — សូមស្កេន QR Code នៅខាងឆ្វេង!
                        </span>
                      ) : (
                        livePlayers.map((p) => (
                          <span
                            key={p.id}
                            className="px-4 py-2 rounded-lg bg-[#F5F0FF] border border-[#D4C4E8] text-sm font-bold text-[#46178F]"
                          >
                            {p.nickname}
                          </span>
                        ))
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={liveBusy}
                      onClick={() => void handleStartLiveQuestion(0)}
                      className="min-h-[50px] px-8 py-3 bg-[#26890C] hover:bg-[#1F7009] disabled:opacity-50 text-white font-bold text-base rounded-xl inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Play className="w-5 h-5 fill-current" />
                      <span>ចាប់ផ្តើមសំណួរទី ១</span>
                    </button>
                  </div>
                </div>
              )}

              {(liveRoom.phase === 'question' || liveRoom.phase === 'reveal') && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-mono-num font-bold text-[#4B5563]">
                      សំណួរ {liveRoom.currentIndex + 1} / {liveRoom.totalQuestions}
                    </span>
                    <span
                      className={`w-12 h-12 rounded-full font-mono-num font-bold text-xl flex items-center justify-center text-white ${
                        liveRemaining <= 5 && liveRoom.phase === 'question' ? 'bg-[#E21B3C]' : 'bg-[#46178F]'
                      }`}
                    >
                      {liveRoom.phase === 'reveal' ? '✓' : liveRemaining}
                    </span>
                  </div>
                  <h2 className="font-display font-bold text-2xl sm:text-4xl text-center text-[#1F242D]">
                    {liveRoom.currentPrompt}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {KAHOOT_ANSWER_STYLE.map((st, idx) => {
                      const isCorrect = liveRoom.revealedCorrectIndex === idx;
                      const count = liveAnswerCounts[idx];
                      return (
                        <div
                          key={idx}
                          className={`min-h-[76px] p-4 rounded-xl text-white font-bold flex items-center justify-between gap-3 ${
                            liveRoom.phase === 'reveal' && !isCorrect ? 'opacity-40' : ''
                          }`}
                          style={{ backgroundColor: st.bg }}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-2xl shrink-0">{st.glyph}</span>
                            <span className="text-base sm:text-lg leading-snug">
                              {liveRoom.currentChoices[idx]}
                            </span>
                          </div>
                          {liveRoom.phase === 'reveal' && (
                            <span className="font-mono-num text-xl shrink-0 flex items-center gap-1.5">
                              {isCorrect && <Check className="w-6 h-6" />}
                              {count}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-end gap-2">
                    {liveRoom.phase === 'question' ? (
                      <button
                        type="button"
                        disabled={liveBusy}
                        onClick={() => void handleRevealLiveAnswer()}
                        className="min-h-[44px] px-6 py-2 bg-[#46178F] hover:bg-[#381272] text-white font-bold rounded-xl cursor-pointer"
                      >
                        បង្ហាញចម្លើយ & គិតពិន្ទុ
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={liveBusy}
                        onClick={() =>
                          void handleSetLivePhase(
                            liveRoom.currentIndex + 1 >= liveRoom.totalQuestions ? 'ended' : 'leaderboard'
                          )
                        }
                        className="min-h-[44px] px-6 py-2 bg-[#1368CE] hover:bg-[#0F56AC] text-white font-bold rounded-xl cursor-pointer"
                      >
                        {liveRoom.currentIndex + 1 >= liveRoom.totalQuestions
                          ? 'មើលវេទិកាជ័យលាភី'
                          : 'មើលតារាងពិន្ទុ →'}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {liveRoom.phase === 'leaderboard' && (
                <div className="max-w-xl mx-auto w-full space-y-4">
                  <h3 className="font-display font-bold text-2xl text-center text-[#1F242D]">
                    តារាងពិន្ទុកំពូល
                  </h3>
                  <div className="space-y-2">
                    {sortedLivePlayers.slice(0, 8).map((p, idx) => (
                      <div
                        key={p.id}
                        className={`px-4 py-3 rounded-xl flex items-center justify-between font-bold ${
                          idx === 0 ? 'bg-[#46178F] text-white' : 'bg-[#F8FAFC] border border-[#DCE1EA]'
                        }`}
                      >
                        <span>{idx + 1}. {p.nickname}</span>
                        <span className="font-mono-num">{p.score} ព</span>
                      </div>
                    ))}
                  </div>
                  <div className="text-center">
                    <button
                      type="button"
                      disabled={liveBusy}
                      onClick={() => void handleStartLiveQuestion(liveRoom.currentIndex + 1)}
                      className="min-h-[46px] px-7 py-2.5 bg-[#26890C] hover:bg-[#1F7009] text-white font-bold rounded-xl cursor-pointer"
                    >
                      សំណួរបន្ទាប់ →
                    </button>
                  </div>
                </div>
              )}

              {liveRoom.phase === 'ended' && (
                <div className="text-center space-y-5 py-4">
                  <Award className="w-12 h-12 mx-auto text-[#D89E00]" />
                  <h3 className="font-display font-bold text-3xl text-[#1F242D]">
                    វេទិកាជ័យលាភី Live!
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto items-end">
                    {sortedLivePlayers.slice(0, 3).map((p, idx) => (
                      <div
                        key={p.id}
                        className={`p-5 rounded-2xl border text-center space-y-1 ${
                          idx === 0
                            ? 'bg-[#46178F] text-white border-[#46178F] sm:order-2 sm:py-8'
                            : idx === 1
                              ? 'bg-[#E6F1FB] text-[#0A2D5E] border-[#B8CEE6] sm:order-1'
                              : 'bg-[#FFF7E6] text-[#78350F] border-[#F3D08B] sm:order-3'
                        }`}
                      >
                        <div className="font-mono-num text-sm font-bold">ទី {idx + 1}</div>
                        <div className="font-display font-bold text-xl truncate">{p.nickname}</div>
                        <div className="font-mono-num text-2xl font-bold">{p.score} ព</div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCloseLiveRoom()}
                    className="min-h-[44px] px-6 py-2 bg-[#46178F] text-white font-bold rounded-xl cursor-pointer"
                  >
                    បញ្ចប់ និងបិទបន្ទប់
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* QR Code Modal (works both for Live PIN and general reusable Join Link) */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#1F242D]">
                {liveRoomPin
                  ? 'ស្កេនដើម្បីចូលលេង Kahoot'
                  : 'QR Code សម្រាប់សិស្ស/សិក្ខាកាមចូលលេង'}
              </span>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="p-1 text-[#6B7280] hover:text-[#1F242D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isPrivatePreviewUrl && (
              <div className="p-3 rounded-lg bg-[#FEF3C7] border border-[#F59E0B]/40 text-left text-xs text-[#78350F] space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
                  <span>តំណនេះអាចចេញ Error 403!</span>
                </div>
                <p>
                  តំណ Preview ឯកជន (ais-dev) ទាមទារគណនីម្ចាស់កម្មវិធី។ សូមបិទភ្ជាប់តំណសាធារណៈ (Share ឬ Vercel/Netlify) ខាងក្រោមដើម្បីបង្កើត QR ឱ្យសិស្សស្កេន។
                </p>
              </div>
            )}

            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={liveRoomPin ? `QR PIN ${liveRoomPin}` : 'Kahoot Join QR Code'}
                className="w-56 h-56 mx-auto rounded-xl border border-[#DCE1EA]"
              />
            )}

            {liveRoomPin && (
              <div>
                <div className="text-xs text-[#6B7280]">លេខ PIN</div>
                <div className="font-mono-num text-3xl font-bold tracking-widest text-[#46178F]">
                  {liveRoomPin}
                </div>
              </div>
            )}

            <div className="text-left space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B7280]">
                <span className="truncate font-mono-num">{joinUrl}</span>
                <button
                  type="button"
                  onClick={() => setShowUrlEditor((v) => !v)}
                  className="text-[#46178F] font-semibold hover:underline shrink-0 flex items-center gap-1 cursor-pointer"
                >
                  <Link2 className="w-3 h-3" />
                  <span>{showUrlEditor ? 'លាក់' : 'ប្តូរតំណ'}</span>
                </button>
              </div>
              {(showUrlEditor || isPrivatePreviewUrl) && (
                <input
                  type="url"
                  value={customPublicUrl}
                  onChange={(e) => setCustomPublicUrl(e.target.value)}
                  placeholder="បិទភ្ជាប់តំណសាធារណៈ (ឧ. https://your-app.vercel.app)"
                  className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#46178F]"
                />
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCopyJoinLink}
                className="flex-1 min-h-[42px] px-4 py-2 text-sm font-bold bg-[#26890C] hover:bg-[#1F7009] text-white rounded-xl flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {copiedUrl ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedUrl ? 'បានចម្លង!' : 'ចម្លងតំណ'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadQr}
                className="min-h-[42px] px-4 py-2 text-sm font-bold bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F242D] rounded-xl flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>PNG</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
