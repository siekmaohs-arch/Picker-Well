import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Cloud,
  Copy,
  Download,
  Link2,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  Plus,
  QrCode,
  RotateCcw,
  Send,
  Star,
  Sun,
  Trash2,
  Unlock,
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
  Timestamp,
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
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  POLL_CONSTRAINTS,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import { WheelSettings } from '../types/wheel';
import { playAssignChime, playWinFanfare } from '../utils/audio';
import { downloadTextFile } from '../utils/share';

type PollType = 'mcq' | 'wordcloud' | 'scale' | 'open';
type MentiView = 'host' | 'join' | 'library';

interface PollRecord {
  id: string;
  title: string;
  question: string;
  type: PollType;
  options: string[];
  isOpen: boolean;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

interface VoteRecord {
  id: string;
  choiceIndex: number;
  textResponse: string;
  scaleValue: number;
  voterName: string;
  createdAt?: Timestamp | null;
}

interface MentiPollProps {
  settings: WheelSettings;
  initialJoinCode?: string | null;
  onNotify: (msg: string) => void;
}

const STORAGE_LOCAL_POLL_KEY = 'pw_menti_local_v1';
const STORAGE_VOTED_PREFIX = 'pw_menti_voted_';
const STORAGE_PUBLIC_URL_KEY = 'pw_menti_public_url_v1';

const BAR_COLORS = [
  '#245308',
  '#1D4ED8',
  '#D97706',
  '#DC2626',
  '#6D28D9',
  '#0F766E',
  '#BE185D',
  '#4D7C0F',
  '#0369A1',
  '#B45309',
];

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function getOrCreateDeviceVoteId(pollId: string): string {
  const key = `${STORAGE_VOTED_PREFIX}${pollId}_id`;
  try {
    const existing = localStorage.getItem(key);
    if (existing && POLL_CONSTRAINTS.CODE_REGEX.test(existing)) return existing;
    const generated = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem(key, generated);
    return generated;
  } catch {
    return `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export const MentiPoll: React.FC<MentiPollProps> = ({
  settings,
  initialJoinCode,
  onNotify,
}) => {
  const isKm = settings.language === 'km';

  // Auth readiness state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Navigation
  const [view, setView] = useState<MentiView>(initialJoinCode ? 'join' : 'host');
  const [darkBoard, setDarkBoard] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [customPublicUrl, setCustomPublicUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_PUBLIC_URL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [showUrlEditor, setShowUrlEditor] = useState(false);

  // Host Editor State (works both in Live Cloud Mode & Local Classroom Mode)
  const [activePollId, setActivePollId] = useState<string | null>(null);
  const [pollIsOpen, setPollIsOpen] = useState<boolean>(true);
  const [pollTitle, setPollTitle] = useState<string>(
    isKm ? 'ស្ទង់មតិថ្នាក់រៀន' : 'Classroom Poll'
  );
  const [question, setQuestion] = useState<string>(
    isKm
      ? 'តើអ្នកយល់មេរៀនថ្ងៃនេះកម្រិតណា?'
      : 'Which topic should we review next?'
  );
  const [pollType, setPollType] = useState<PollType>('mcq');
  const [options, setOptions] = useState<string[]>([
    isKm ? 'យល់ច្បាស់ណាស់' : 'Very clear',
    isKm ? 'យល់មធ្យម' : 'Mostly clear',
    isKm ? 'ត្រូវការពន្យល់បន្ថែម' : 'Need more examples',
    isKm ? 'សូមហ្វឹកហាត់រួមគ្នា' : 'Practice together',
  ]);
  const [savingPoll, setSavingPoll] = useState(false);

  // Local offline demo votes (used when no live cloud poll is launched)
  const [localVotes, setLocalVotes] = useState<VoteRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_LOCAL_POLL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as VoteRecord[];
      }
    } catch {
      // Ignore
    }
    return [];
  });
  const [quickTextInput, setQuickTextInput] = useState('');

  // Cloud live votes & saved library
  const [liveVotes, setLiveVotes] = useState<VoteRecord[]>([]);
  const [myPolls, setMyPolls] = useState<PollRecord[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);

  // Join & Vote (Student phone view)
  const [joinCodeInput, setJoinCodeInput] = useState<string>(
    (initialJoinCode || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12)
  );
  const [joinedPoll, setJoinedPoll] = useState<PollRecord | null>(null);
  const [joiningBusy, setJoiningBusy] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [voterName, setVoterName] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [textAnswer, setTextAnswer] = useState('');
  const [scaleAnswer, setScaleAnswer] = useState<number>(4);
  const [submittingVote, setSubmittingVote] = useState(false);
  const [hasVotedJoined, setHasVotedJoined] = useState(false);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const isLiveCloud = Boolean(activePollId && user);
  const displayedVotes = isLiveCloud ? liveVotes : localVotes;

  // Persist local classroom votes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LOCAL_POLL_KEY, JSON.stringify(localVotes));
    } catch {
      // Ignore quota
    }
  }, [localVotes]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Persist custom public base URL for student QR codes
  useEffect(() => {
    try {
      const cleaned = customPublicUrl.trim();
      if (cleaned) {
        localStorage.setItem(STORAGE_PUBLIC_URL_KEY, cleaned);
      } else {
        localStorage.removeItem(STORAGE_PUBLIC_URL_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [customPublicUrl]);

  // Generate clean QR code URL (preferring teacher's custom public URL when set)
  const { joinUrl, isPrivatePreviewUrl, customUrlInvalid } = useMemo(() => {
    if (!activePollId || typeof window === 'undefined') {
      return { joinUrl: '', isPrivatePreviewUrl: false, customUrlInvalid: false };
    }
    const rawCustom = customPublicUrl.trim();
    let targetUrl: URL | null = null;
    let invalid = false;

    if (rawCustom) {
      try {
        const candidate = /^https?:\/\//i.test(rawCustom) ? rawCustom : `https://${rawCustom}`;
        const parsed = new URL(candidate);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          parsed.search = '';
          parsed.hash = '';
          targetUrl = parsed;
        } else {
          invalid = true;
        }
      } catch {
        invalid = true;
      }
    }

    if (!targetUrl) {
      targetUrl = new URL(`${window.location.origin}${window.location.pathname}`);
    }

    targetUrl.searchParams.set('poll', activePollId);
    const host = targetUrl.hostname.toLowerCase();
    const isPrivate =
      host.startsWith('ais-dev-') ||
      host === 'aistudio.google.com' ||
      host === 'localhost' ||
      host === '127.0.0.1';

    return {
      joinUrl: targetUrl.toString(),
      isPrivatePreviewUrl: isPrivate,
      customUrlInvalid: invalid,
    };
  }, [activePollId, customPublicUrl]);

  useEffect(() => {
    if (!joinUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(joinUrl, {
      width: 280,
      margin: 2,
      color: { dark: '#181C16', light: '#FFFFFF' },
    })
      .then((dataUrl) => setQrDataUrl(dataUrl))
      .catch(() => setQrDataUrl(''));
  }, [joinUrl]);

  // Live subscription to votes for the active cloud poll (owner only)
  useEffect(() => {
    if (!authReady || !user || !activePollId) {
      setLiveVotes([]);
      return;
    }
    const votesPath = `polls/${activePollId}/votes`;
    const votesQuery = query(collection(db, votesPath), limit(300));
    const unsubscribe = onSnapshot(
      votesQuery,
      (snapshot) => {
        const next: VoteRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            choiceIndex: typeof data.choiceIndex === 'number' ? data.choiceIndex : -1,
            textResponse: typeof data.textResponse === 'string' ? data.textResponse : '',
            scaleValue: typeof data.scaleValue === 'number' ? data.scaleValue : 0,
            voterName: typeof data.voterName === 'string' ? data.voterName : '',
            createdAt: (data.createdAt as Timestamp) || null,
          };
        });
        setLiveVotes(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, votesPath);
      }
    );
    return unsubscribe;
  }, [authReady, user, activePollId]);

  // Load owner's saved polls list on demand (one-time getDocs, quota-friendly)
  const loadMyPolls = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setLoadingLibrary(true);
    const path = 'polls';
    try {
      const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
      const snap = await getDocs(q);
      const list: PollRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: String(data.title || ''),
          question: String(data.question || ''),
          type: (data.type as PollType) || 'mcq',
          options: Array.isArray(data.options) ? data.options.map(String) : [],
          isOpen: Boolean(data.isOpen),
          ownerId: String(data.ownerId || ''),
          createdAt: (data.createdAt as Timestamp) || null,
          updatedAt: (data.updatedAt as Timestamp) || null,
        };
      });
      list.sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
      setMyPolls(list);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    } finally {
      setLoadingLibrary(false);
    }
  }, []);

  useEffect(() => {
    if (view === 'library' && user) {
      void loadMyPolls();
    }
  }, [loadMyPolls, user, view]);

  // Join a poll by room code (single-doc getDoc, works for students without login)
  const handleLookupPoll = useCallback(
    async (rawCode?: string) => {
      const code = (rawCode ?? joinCodeInput).trim().toUpperCase();
      setJoinError(null);
      setJoinedPoll(null);
      setSelectedChoice(null);
      setTextAnswer('');
      setHasVotedJoined(false);

      if (!code || !POLL_CONSTRAINTS.CODE_REGEX.test(code)) {
        setJoinError(isKm ? 'សូមបញ្ចូលលេខកូដបន្ទប់ឱ្យបានត្រឹមត្រូវ (ឧ. A7B2C9)' : 'Enter a valid room code (4-12 characters).');
        return;
      }

      setJoiningBusy(true);
      const path = `polls/${code}`;
      try {
        const snap = await getDoc(doc(db, 'polls', code));
        if (!snap.exists()) {
          setJoinError(isKm ? `រកមិនឃើញបន្ទប់លេខកូដ "${code}" ទេ` : `Poll room "${code}" was not found.`);
          return;
        }
        const data = snap.data();
        setJoinedPoll({
          id: snap.id,
          title: String(data.title || ''),
          question: String(data.question || ''),
          type: (data.type as PollType) || 'mcq',
          options: Array.isArray(data.options) ? data.options.map(String) : [],
          isOpen: Boolean(data.isOpen),
          ownerId: String(data.ownerId || ''),
        });
        try {
          if (localStorage.getItem(`${STORAGE_VOTED_PREFIX}${code}_done`) === '1') {
            setHasVotedJoined(true);
          }
        } catch {
          // Ignore storage
        }
      } catch (error) {
        setJoinError(isKm ? 'មិនអាចទាញយកសំណួរបានទេ សូមពិនិត្យអ៊ីនធឺណិត' : 'Could not load poll. Check connection.');
        console.error('Poll lookup error:', error);
      } finally {
        setJoiningBusy(false);
      }
    },
    [isKm, joinCodeInput]
  );

  // Auto-lookup if opened via ?poll=CODE URL
  useEffect(() => {
    if (initialJoinCode && initialJoinCode.length >= 4) {
      void handleLookupPoll(initialJoinCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialJoinCode]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onNotify(isKm ? 'បានចូលគណនី Google ជោគជ័យ!' : 'Signed in with Google!');
    } catch (error) {
      console.error('Auth sign-in error:', error);
      onNotify(isKm ? 'មិនអាចចូលគណនីបានទេ សូមព្យាយាមម្តងទៀត' : 'Google sign-in canceled or failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActivePollId(null);
    setMyPolls([]);
    setLiveVotes([]);
    onNotify(isKm ? 'បានចាកចេញពីគណនី' : 'Signed out.');
  };

  const sanitizePollPayload = () => {
    const cleanTitle = (pollTitle.trim() || (isKm ? 'ស្ទង់មតិ' : 'Live Poll')).slice(
      0,
      POLL_CONSTRAINTS.TITLE_MAX
    );
    const cleanQuestion = question.trim().slice(0, POLL_CONSTRAINTS.QUESTION_MAX);
    const cleanOptions =
      pollType === 'mcq'
        ? options
            .map((o) => o.trim().slice(0, POLL_CONSTRAINTS.OPTION_MAX))
            .filter(Boolean)
            .slice(0, POLL_CONSTRAINTS.MAX_OPTIONS)
        : [];
    return { cleanTitle, cleanQuestion, cleanOptions };
  };

  const handleLaunchOrSaveLivePoll = async () => {
    if (!user) {
      await handleSignIn();
      return;
    }
    const { cleanTitle, cleanQuestion, cleanOptions } = sanitizePollPayload();
    if (!cleanQuestion) {
      onNotify(isKm ? 'សូមបញ្ចូលសំណួរជាមុនសិន!' : 'Please enter a poll question.');
      return;
    }
    if (pollType === 'mcq' && cleanOptions.length < POLL_CONSTRAINTS.MIN_MCQ_OPTIONS) {
      onNotify(isKm ? 'សូមបញ្ចូលយ៉ាងតិច ២ ជម្រើស!' : 'Please add at least 2 options.');
      return;
    }

    setSavingPoll(true);
    const code = activePollId || generateRoomCode();
    const pollPath = `polls/${code}`;
    try {
      if (activePollId) {
        await updateDoc(doc(db, 'polls', code), {
          title: cleanTitle,
          question: cleanQuestion,
          type: pollType,
          options: cleanOptions,
          isOpen: pollIsOpen,
          updatedAt: serverTimestamp(),
        });
        onNotify(isKm ? `បានធ្វើបច្ចុប្បន្នភាពបន្ទប់ ${code}!` : `Updated room ${code}!`);
      } else {
        await setDoc(doc(db, 'polls', code), {
          title: cleanTitle,
          question: cleanQuestion,
          type: pollType,
          options: cleanOptions,
          isOpen: true,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setActivePollId(code);
        setPollIsOpen(true);
        setShowQrModal(true);
        playWinFanfare(settingsRef.current.soundPreset, settingsRef.current.soundVolume * 0.7);
        onNotify(isKm ? `បានបើកបន្ទប់ Live: ${code}` : `Live room ready: ${code}`);
      }
    } catch (error) {
      handleFirestoreError(
        error,
        activePollId ? OperationType.UPDATE : OperationType.CREATE,
        pollPath
      );
    } finally {
      setSavingPoll(false);
    }
  };

  const handleTogglePollOpen = async () => {
    const nextOpen = !pollIsOpen;
    setPollIsOpen(nextOpen);
    if (!activePollId || !user) return;
    const pollPath = `polls/${activePollId}`;
    try {
      await updateDoc(doc(db, 'polls', activePollId), {
        isOpen: nextOpen,
        updatedAt: serverTimestamp(),
      });
      onNotify(
        nextOpen
          ? isKm
            ? 'បានបើកទទួលការបោះឆ្នោត!'
            : 'Voting reopened!'
          : isKm
            ? 'បានបិទការបោះឆ្នោត!'
            : 'Voting locked!'
      );
    } catch (error) {
      setPollIsOpen(!nextOpen);
      handleFirestoreError(error, OperationType.UPDATE, pollPath);
    }
  };

  const handleResetVotes = async () => {
    if (!isLiveCloud || !activePollId) {
      setLocalVotes([]);
      onNotify(isKm ? 'បានលុបសំឡេងឆ្នោតទាំងអស់!' : 'Votes cleared!');
      return;
    }
    const votesPath = `polls/${activePollId}/votes`;
    try {
      const snap = await getDocs(query(collection(db, votesPath), limit(300)));
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      onNotify(isKm ? 'បានកំណត់សំឡេងឆ្នោតឡើងវិញ!' : 'Live votes cleared!');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, votesPath);
    }
  };

  const handleDeletePoll = async (pollId: string) => {
    if (!user) return;
    try {
      // Clear up to 300 votes first, then remove poll doc
      const snap = await getDocs(query(collection(db, `polls/${pollId}/votes`), limit(300)));
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      await deleteDoc(doc(db, 'polls', pollId));
      setMyPolls((prev) => prev.filter((p) => p.id !== pollId));
      if (activePollId === pollId) {
        setActivePollId(null);
      }
      onNotify(isKm ? 'បានលុបការស្ទង់មតិ!' : 'Poll deleted.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `polls/${pollId}`);
    }
  };

  const handleSubmitStudentVote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinedPoll || !joinedPoll.isOpen || submittingVote) return;

    if (joinedPoll.type === 'mcq' && selectedChoice === null) {
      onNotify(isKm ? 'សូមជ្រើសរើសចម្លើយមួយ!' : 'Please choose an option.');
      return;
    }
    if (
      (joinedPoll.type === 'wordcloud' || joinedPoll.type === 'open') &&
      !textAnswer.trim()
    ) {
      onNotify(isKm ? 'សូមវាយចម្លើយរបស់អ្នក!' : 'Please type your answer.');
      return;
    }

    setSubmittingVote(true);
    const voteId = getOrCreateDeviceVoteId(joinedPoll.id);
    const votePath = `polls/${joinedPoll.id}/votes/${voteId}`;
    try {
      await setDoc(doc(db, 'polls', joinedPoll.id, 'votes', voteId), {
        choiceIndex: joinedPoll.type === 'mcq' ? (selectedChoice ?? -1) : -1,
        textResponse:
          joinedPoll.type === 'wordcloud' || joinedPoll.type === 'open'
            ? textAnswer.trim().slice(0, POLL_CONSTRAINTS.TEXT_RESPONSE_MAX)
            : '',
        scaleValue: joinedPoll.type === 'scale' ? Math.max(1, Math.min(5, scaleAnswer)) : 0,
        voterName: voterName.trim().slice(0, POLL_CONSTRAINTS.VOTER_NAME_MAX),
        createdAt: serverTimestamp(),
      });
      try {
        localStorage.setItem(`${STORAGE_VOTED_PREFIX}${joinedPoll.id}_done`, '1');
      } catch {
        // Ignore
      }
      setHasVotedJoined(true);
      playAssignChime(settingsRef.current.soundPreset, settingsRef.current.soundVolume * 0.85);
      onNotify(isKm ? 'អរគុណ! បានបញ្ជូនសំឡេងឆ្នោតរួចរាល់!' : 'Vote submitted!');
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.toLowerCase().includes('already exists') || msg.toLowerCase().includes('permission')) {
        setHasVotedJoined(true);
        onNotify(isKm ? 'បន្ទប់នេះបិទ ឬអ្នកបានបោះឆ្នោតរួចហើយ។' : 'Poll is closed or you already voted.');
      } else {
        handleFirestoreError(error, OperationType.CREATE, votePath);
      }
    } finally {
      setSubmittingVote(false);
    }
  };

  // Local instant tally helper (offline classroom mode)
  const addLocalVote = (vote: Omit<VoteRecord, 'id' | 'createdAt'>) => {
    if (!pollIsOpen) {
      onNotify(isKm ? 'ការបោះឆ្នោតត្រូវបានបិទ' : 'Voting is locked.');
      return;
    }
    setLocalVotes((prev) => [
      ...prev,
      {
        ...vote,
        id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: null,
      },
    ]);
    playAssignChime(settingsRef.current.soundPreset, settingsRef.current.soundVolume * 0.55);
  };

  const handleExportCsv = () => {
    const headers = ['Index', 'Type', 'Choice', 'TextResponse', 'ScaleValue', 'VoterName'];
    const rows = displayedVotes.map((v, i) => [
      i + 1,
      pollType,
      pollType === 'mcq' && v.choiceIndex >= 0 ? options[v.choiceIndex] || `Option ${v.choiceIndex + 1}` : '',
      `"${(v.textResponse || '').replace(/"/g, '""')}"`,
      v.scaleValue || '',
      `"${(v.voterName || '').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    downloadTextFile(`Menti-Poll-${activePollId || 'local'}.csv`, csv, 'text/csv;charset=utf-8');
    onNotify(isKm ? 'បានទាញយកលទ្ធផល CSV!' : 'Exported poll results CSV!');
  };

  // Aggregated analytics
  const totalVotes = displayedVotes.length;
  const mcqCounts = useMemo(() => {
    const counts = options.map(() => 0);
    displayedVotes.forEach((v) => {
      if (v.choiceIndex >= 0 && v.choiceIndex < counts.length) {
        counts[v.choiceIndex] += 1;
      }
    });
    return counts;
  }, [displayedVotes, options]);

  const wordCloudItems = useMemo(() => {
    const freq = new Map<string, { word: string; count: number }>();
    displayedVotes.forEach((v) => {
      const cleaned = v.textResponse.trim();
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      const prev = freq.get(key);
      if (prev) prev.count += 1;
      else freq.set(key, { word: cleaned, count: 1 });
    });
    return Array.from(freq.values()).sort((a, b) => b.count - a.count).slice(0, 60);
  }, [displayedVotes]);

  const scaleStats = useMemo(() => {
    const buckets = [0, 0, 0, 0, 0];
    let sum = 0;
    let cnt = 0;
    displayedVotes.forEach((v) => {
      if (v.scaleValue >= 1 && v.scaleValue <= 5) {
        buckets[v.scaleValue - 1] += 1;
        sum += v.scaleValue;
        cnt += 1;
      }
    });
    return {
      buckets,
      avg: cnt > 0 ? sum / cnt : 0,
      count: cnt,
    };
  }, [displayedVotes]);

  const openResponses = useMemo(
    () => displayedVotes.filter((v) => v.textResponse.trim()).slice().reverse(),
    [displayedVotes]
  );

  const handleCopy = (text: string, type: 'code' | 'link') => {
    navigator.clipboard.writeText(text).then(() => {
      if (type === 'code') {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      }
    });
  };

  return (
    <div className="w-full max-w-5xl flex flex-col gap-4">
      {/* Top Mode & Account Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-[#CED7C6] rounded-lg">
          <button
            type="button"
            onClick={() => setView('host')}
            className={`min-h-[40px] px-4 py-1.5 text-sm font-semibold rounded-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              view === 'host'
                ? 'bg-[#1D4ED8] text-white shadow-sm'
                : 'text-[#2B3325] hover:text-[#181C16]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>{isKm ? 'បង្ហាញការស្ទង់មតិ' : 'Host Poll'}</span>
          </button>
          <button
            type="button"
            onClick={() => setView('join')}
            className={`min-h-[40px] px-4 py-1.5 text-sm font-semibold rounded-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              view === 'join'
                ? 'bg-[#1D4ED8] text-white shadow-sm'
                : 'text-[#2B3325] hover:text-[#181C16]'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>{isKm ? 'ចូលបោះឆ្នោត' : 'Join & Vote'}</span>
          </button>
          {user && (
            <button
              type="button"
              onClick={() => setView('library')}
              className={`min-h-[40px] px-4 py-1.5 text-sm font-semibold rounded-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                view === 'library'
                  ? 'bg-[#1D4ED8] text-white shadow-sm'
                  : 'text-[#2B3325] hover:text-[#181C16]'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>{isKm ? 'បន្ទប់របស់ខ្ញុំ' : 'My Polls'}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDarkBoard((v) => !v)}
            className="min-h-[40px] px-3 py-1.5 text-xs font-semibold bg-white hover:bg-[#F7FAF4] text-[#1E231B] border border-[#96A38C] rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {darkBoard ? <Sun className="w-4 h-4 text-[#D97706]" /> : <Moon className="w-4 h-4 text-[#37412F]" />}
            <span>{darkBoard ? (isKm ? 'ផ្ទៃស' : 'Light') : (isKm ? 'ក្តារខៀន' : 'Dark')}</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-[40px] px-3 py-1.5 text-xs font-semibold bg-white hover:bg-red-50 text-[#37412F] border border-[#96A38C] rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title={user.email || ''}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="max-w-[120px] truncate">{user.displayName || user.email}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={handleSignIn}
              className="min-h-[40px] px-3.5 py-1.5 text-xs font-semibold bg-[#245308] hover:bg-[#1B4006] disabled:opacity-50 text-white rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{isKm ? 'ចូល Google (Live)' : 'Sign in (Live)'}</span>
            </button>
          )}
        </div>
      </div>

      {/* ─── HOST / PRESENTER VIEW ─── */}
      {view === 'host' && (
        <div className="space-y-4">
          {/* Live Room Banner (when hosted on Firestore) */}
          {isLiveCloud && activePollId ? (
            <div className="bg-[#1D4ED8] text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <div className="text-xs text-blue-100">
                    {isKm ? 'លេខកូដបន្ទប់ Live' : 'Live Room Code'}
                  </div>
                  <div className="font-mono-num text-2xl sm:text-3xl font-bold tracking-widest">
                    {activePollId}
                  </div>
                </div>
                <div className="h-9 w-px bg-white/25 hidden sm:block" />
                <div className="text-xs sm:text-sm text-blue-50 space-y-0.5">
                  <div>
                    {isKm
                      ? 'ឱ្យសិស្សស្កេន QR Code ឬចូល "ចូលបោះឆ្នោត"'
                      : 'Students scan QR or open "Join & Vote"'}
                  </div>
                  <div className="font-mono-num font-semibold">
                    {totalVotes} {isKm ? 'សំឡេងបានបោះ' : 'votes'}
                    <span className="mx-1.5">·</span>
                    {pollIsOpen ? (isKm ? 'កំពុងបើក' : 'Open') : (isKm ? 'បានបិទ' : 'Locked')}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(activePollId, 'code')}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-white/15 hover:bg-white/25 rounded-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? (isKm ? 'បានចម្លង' : 'Copied') : (isKm ? 'ចម្លងកូដ' : 'Copy Code')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowQrModal(true)}
                  className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold bg-[#F7B917] hover:bg-[#eab015] text-[#181C16] rounded-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>QR Code</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActivePollId(null)}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-white/15 hover:bg-white/25 rounded-md cursor-pointer whitespace-nowrap"
                >
                  {isKm ? 'បង្កើតថ្មី' : 'New Poll'}
                </button>
              </div>
              {isPrivatePreviewUrl && (
                <div className="w-full pt-2 mt-1 border-t border-white/20 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-100">
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-[#F7B917] shrink-0" />
                    <span>
                      {isKm
                        ? 'តំណ Preview ឯកជន៖ សិស្សស្កេន QR អាចចេញ 403។ សូម Publish កម្មវិធី ឬដាក់តំណសាធារណៈក្នុង QR Code។'
                        : 'Private preview link: students scanning QR may get 403. Publish the app or set a public URL in QR Code.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowUrlEditor(true);
                      setShowQrModal(true);
                    }}
                    className="px-2.5 py-1 bg-white/15 hover:bg-white/25 rounded font-semibold text-white cursor-pointer whitespace-nowrap"
                  >
                    {isKm ? 'កំណត់តំណសាធារណៈ' : 'Set Public URL'}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white border border-[#CBD3C4] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4C5744]">
              <span>
                {user
                  ? isKm
                    ? 'កំពុងប្រើរបៀប Offline សាកល្បង។ ចុច "បើកបន្ទប់ Live" ដើម្បីឱ្យសិស្សបោះឆ្នោតពីទូរស័ព្ទ។'
                    : 'Offline demo mode. Click "Go Live" so students can vote from their phones.'
                  : isKm
                    ? 'អាចប្រើ Offline លើម៉ាស៊ីននេះបានភ្លាមៗ ឬចូល Google ដើម្បីបើកបន្ទប់ Live ឱ្យសិស្សស្កេន QR។'
                    : 'Use instant offline classroom polling here, or sign in with Google for live phone QR voting.'}
              </span>
              <button
                type="button"
                disabled={savingPoll}
                onClick={handleLaunchOrSaveLivePoll}
                className="min-h-[36px] px-3.5 py-1.5 text-xs font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] text-white rounded-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>{user ? (isKm ? 'បើកបន្ទប់ Live' : 'Go Live') : (isKm ? 'ចូល Google & បើក Live' : 'Sign in & Go Live')}</span>
              </button>
            </div>
          )}

          {/* Live Results Presentation Stage */}
          <div
            className={`rounded-2xl border p-6 sm:p-8 space-y-6 transition-colors ${
              darkBoard
                ? 'bg-[#131C26] border-[#293748] text-[#F4F7FA]'
                : 'bg-white border-[#CBD3C4] text-[#181C16]'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 max-w-3xl">
                <div className={`text-xs font-medium ${darkBoard ? 'text-[#93A8C0]' : 'text-[#55614C]'}`}>
                  {pollTitle || (isKm ? 'ស្ទង់មតិ' : 'Poll')}
                  <span className="mx-1.5">·</span>
                  <span className="font-mono-num">
                    {totalVotes} {isKm ? 'សំឡេង' : 'votes'}
                  </span>
                </div>
                <h2 className="font-display font-bold text-2xl sm:text-3xl leading-snug">
                  {question || (isKm ? 'សូមបញ្ចូលសំណួរខាងក្រោម...' : 'Enter your poll question below...')}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleTogglePollOpen}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-md border flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    pollIsOpen
                      ? 'bg-[#EEF5E7] text-[#245308] border-[#96A38C]'
                      : 'bg-red-50 text-[#B91C1C] border-red-200'
                  }`}
                >
                  {pollIsOpen ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  <span>{pollIsOpen ? (isKm ? 'កំពុងបើក' : 'Open') : (isKm ? 'បានបិទ' : 'Locked')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={totalVotes === 0}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-[#F2F5EE] hover:bg-[#E4EBDC] disabled:opacity-45 text-[#1E231B] rounded-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetVotes}
                  disabled={totalVotes === 0}
                  title={isKm ? 'លុបសំឡេង' : 'Reset votes'}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-[#F2F5EE] hover:bg-red-50 disabled:opacity-45 text-[#B91C1C] rounded-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isKm ? 'លុបសំឡេង' : 'Reset'}</span>
                </button>
              </div>
            </div>

            {/* Chart Visualization by Poll Type */}
            {pollType === 'mcq' && (
              <div className="space-y-3.5">
                {options.map((opt, idx) => {
                  const count = mcqCounts[idx] || 0;
                  const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                  const color = BAR_COLORS[idx % BAR_COLORS.length];
                  return (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-sm sm:text-base font-semibold">
                        <span className="truncate">{opt || `${isKm ? 'ជម្រើស' : 'Option'} ${idx + 1}`}</span>
                        <div className="flex items-center gap-2 shrink-0 font-mono-num">
                          <span className={darkBoard ? 'text-[#A9BCD1]' : 'text-[#55614C]'}>{count}</span>
                          <span className="w-11 text-right">{pct}%</span>
                          {!isLiveCloud && (
                            <button
                              type="button"
                              onClick={() =>
                                addLocalVote({ choiceIndex: idx, textResponse: '', scaleValue: 0, voterName: '' })
                              }
                              className="px-2 py-0.5 text-xs font-semibold bg-[#F7B917] hover:bg-[#eab015] text-[#181C16] rounded cursor-pointer"
                            >
                              +1
                            </button>
                          )}
                        </div>
                      </div>
                      <div
                        className={`w-full h-9 rounded-lg overflow-hidden ${
                          darkBoard ? 'bg-white/10' : 'bg-[#EEF2EA]'
                        }`}
                      >
                        <div
                          className="h-full rounded-lg transition-all duration-300 ease-out"
                          style={{
                            width: `${Math.max(pct, count > 0 ? 4 : 0)}%`,
                            backgroundColor: color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {pollType === 'wordcloud' && (
              <div className="space-y-4">
                <div
                  className={`min-h-[220px] rounded-xl border border-dashed p-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 ${
                    darkBoard ? 'border-white/20 bg-white/5' : 'border-[#CBD3C4] bg-[#FAFBF9]'
                  }`}
                >
                  {wordCloudItems.length === 0 ? (
                    <p className={`text-sm ${darkBoard ? 'text-[#93A8C0]' : 'text-[#64705B]'}`}>
                      {isKm
                        ? 'មិនទាន់មានពាក្យផ្ញើមកនៅឡើយទេ...'
                        : 'Waiting for words to appear...'}
                    </p>
                  ) : (
                    wordCloudItems.map((item, idx) => {
                      const maxCount = wordCloudItems[0]?.count || 1;
                      const ratio = item.count / maxCount;
                      const fontSize = Math.round(18 + ratio * 34);
                      return (
                        <span
                          key={item.word}
                          className="font-display font-bold leading-tight transition-all"
                          style={{
                            fontSize: `${fontSize}px`,
                            color: darkBoard && idx % 4 === 0 ? '#93C5FD' : BAR_COLORS[idx % BAR_COLORS.length],
                          }}
                          title={`${item.word}: ${item.count}`}
                        >
                          {item.word}
                          {item.count > 1 && (
                            <sup className="text-xs font-mono-num opacity-70 ml-0.5">{item.count}</sup>
                          )}
                        </span>
                      );
                    })
                  )}
                </div>

                {!isLiveCloud && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!quickTextInput.trim()) return;
                      addLocalVote({
                        choiceIndex: -1,
                        textResponse: quickTextInput.trim().slice(0, POLL_CONSTRAINTS.TEXT_RESPONSE_MAX),
                        scaleValue: 0,
                        voterName: '',
                      });
                      setQuickTextInput('');
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={quickTextInput}
                      onChange={(e) => setQuickTextInput(e.target.value)}
                      placeholder={isKm ? 'បន្ថែមពាក្យសាកល្បង...' : 'Type a word to add...'}
                      className="flex-1 px-3 py-2 text-sm text-[#181C16] bg-[#F8FAF6] border border-[#CBD3C4] rounded-md focus:outline-none focus:border-[#1D4ED8]"
                    />
                    <button
                      type="submit"
                      className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-md cursor-pointer whitespace-nowrap"
                    >
                      {isKm ? 'បន្ថែម' : 'Add'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {pollType === 'scale' && (
              <div className="space-y-4">
                <div className="text-center">
                  <div className={`text-xs font-medium ${darkBoard ? 'text-[#93A8C0]' : 'text-[#55614C]'}`}>
                    {isKm ? 'មធ្យមភាគ' : 'Average Rating'}
                  </div>
                  <div className="font-mono-num font-bold text-5xl text-[#D97706]">
                    {scaleStats.avg.toFixed(1)}
                    <span className="text-xl opacity-60"> / 5</span>
                  </div>
                </div>
                <div className="grid grid-cols-5 gap-3 items-end h-44 pt-4">
                  {scaleStats.buckets.map((cnt, idx) => {
                    const maxB = Math.max(1, ...scaleStats.buckets);
                    const hPct = Math.round((cnt / maxB) * 100);
                    return (
                      <div key={idx} className="flex flex-col items-center gap-1.5 h-full justify-end">
                        <span className="font-mono-num text-xs font-semibold">{cnt}</span>
                        <div className={`w-full max-w-[70px] h-28 rounded-lg flex items-end overflow-hidden ${darkBoard ? 'bg-white/10' : 'bg-[#EEF2EA]'}`}>
                          <div
                            className="w-full rounded-t-lg transition-all duration-300"
                            style={{
                              height: `${cnt > 0 ? Math.max(10, hPct) : 0}%`,
                              backgroundColor: BAR_COLORS[idx % BAR_COLORS.length],
                            }}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            !isLiveCloud &&
                            addLocalVote({ choiceIndex: -1, textResponse: '', scaleValue: idx + 1, voterName: '' })
                          }
                          className="text-sm font-mono-num font-bold px-2 py-0.5 rounded hover:bg-[#FEF3C7] hover:text-[#92400E] cursor-pointer flex items-center gap-0.5"
                        >
                          <span>{idx + 1}</span>
                          <Star className="w-3.5 h-3.5 fill-[#F7B917] text-[#D97706]" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {pollType === 'open' && (
              <div className="space-y-4">
                {openResponses.length === 0 ? (
                  <div className={`py-12 text-center text-sm ${darkBoard ? 'text-[#93A8C0]' : 'text-[#64705B]'}`}>
                    {isKm
                      ? 'មិនទាន់មានចម្លើយផ្ញើមកនៅឡើយទេ...'
                      : 'Waiting for open-ended answers...'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-80 overflow-y-auto pw-scroll">
                    {openResponses.map((v) => (
                      <div
                        key={v.id}
                        className={`p-4 rounded-xl border space-y-2 ${
                          darkBoard ? 'bg-white/5 border-white/15' : 'bg-[#FAFBF9] border-[#DCE2D6]'
                        }`}
                      >
                        <p className="text-sm leading-relaxed">{v.textResponse}</p>
                        <div className={`text-[11px] flex items-center gap-1 ${darkBoard ? 'text-[#93A8C0]' : 'text-[#64705B]'}`}>
                          <MessageSquare className="w-3 h-3" />
                          <span>{v.voterName || (isKm ? 'អនាមិក' : 'Anonymous')}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!isLiveCloud && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!quickTextInput.trim()) return;
                      addLocalVote({
                        choiceIndex: -1,
                        textResponse: quickTextInput.trim().slice(0, POLL_CONSTRAINTS.TEXT_RESPONSE_MAX),
                        scaleValue: 0,
                        voterName: '',
                      });
                      setQuickTextInput('');
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={quickTextInput}
                      onChange={(e) => setQuickTextInput(e.target.value)}
                      placeholder={isKm ? 'បន្ថែមចម្លើយសាកល្បង...' : 'Type a response...'}
                      className="flex-1 px-3 py-2 text-sm text-[#181C16] bg-[#F8FAF6] border border-[#CBD3C4] rounded-md focus:outline-none focus:border-[#1D4ED8]"
                    />
                    <button
                      type="submit"
                      className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#1D4ED8] text-white rounded-md cursor-pointer whitespace-nowrap"
                    >
                      {isKm ? 'បន្ថែម' : 'Add'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Question & Options Editor Card */}
          <div className="bg-white border border-[#CBD3C4] rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {([
                  { id: 'mcq', km: 'ជម្រើសច្រើន', en: 'Multiple Choice' },
                  { id: 'wordcloud', km: 'ពពកពាក្យ', en: 'Word Cloud' },
                  { id: 'scale', km: 'ពិន្ទុ ១–៥', en: 'Rating 1–5' },
                  { id: 'open', km: 'ចម្លើយសេរី', en: 'Open-Ended' },
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPollType(t.id)}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                      pollType === t.id
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-[#F2F5EE] text-[#37412F] hover:bg-[#E4EBDC]'
                    }`}
                  >
                    {isKm ? t.km : t.en}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={savingPoll}
                onClick={handleLaunchOrSaveLivePoll}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold bg-[#245308] hover:bg-[#1B4006] disabled:opacity-50 text-white rounded-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>
                  {activePollId
                    ? isKm
                      ? 'រក្សាទុកការកែប្រែ Live'
                      : 'Update Live Poll'
                    : isKm
                      ? 'បើកបន្ទប់ Live'
                      : 'Go Live'}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs font-medium text-[#4C5744]">
                  {isKm ? 'ចំណងជើងបន្ទប់' : 'Poll Title'}
                </span>
                <input
                  type="text"
                  maxLength={POLL_CONSTRAINTS.TITLE_MAX}
                  value={pollTitle}
                  onChange={(e) => setPollTitle(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F8FAF6] border border-[#CBD3C4] rounded-md focus:outline-none focus:border-[#1D4ED8]"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-xs font-medium text-[#4C5744]">
                  {isKm ? 'សំណួរស្ទង់មតិ' : 'Question'}
                </span>
                <input
                  type="text"
                  maxLength={POLL_CONSTRAINTS.QUESTION_MAX}
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm bg-[#F8FAF6] border border-[#CBD3C4] rounded-md focus:outline-none focus:border-[#1D4ED8]"
                />
              </label>
            </div>

            {pollType === 'mcq' && (
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#4C5744]">
                  {isKm ? 'ជម្រើសចម្លើយ (អតិបរមា ១០)' : 'Answer Choices (max 10)'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {options.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <span
                        className="w-3 h-3 rounded-xs shrink-0"
                        style={{ backgroundColor: BAR_COLORS[idx % BAR_COLORS.length] }}
                      />
                      <input
                        type="text"
                        maxLength={POLL_CONSTRAINTS.OPTION_MAX}
                        value={opt}
                        onChange={(e) =>
                          setOptions((prev) =>
                            prev.map((item, i) => (i === idx ? e.target.value : item))
                          )
                        }
                        className="flex-1 px-3 py-1.5 text-sm bg-[#F8FAF6] border border-[#CBD3C4] rounded-md focus:outline-none focus:border-[#1D4ED8]"
                      />
                      {options.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 text-[#64705B] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                {options.length < POLL_CONSTRAINTS.MAX_OPTIONS && (
                  <button
                    type="button"
                    onClick={() =>
                      setOptions((prev) => [
                        ...prev,
                        `${isKm ? 'ជម្រើស' : 'Option'} ${prev.length + 1}`,
                      ])
                    }
                    className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-50 rounded-md flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isKm ? 'បន្ថែមជម្រើស' : 'Add Option'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── JOIN & VOTE VIEW (STUDENT PHONE) ─── */}
      {view === 'join' && (
        <div className="bg-white border border-[#CBD3C4] rounded-2xl p-6 sm:p-8 max-w-xl w-full mx-auto space-y-5">
          {!joinedPoll ? (
            <>
              <div className="text-center space-y-1">
                <h2 className="font-display font-bold text-2xl text-[#181C16]">
                  {isKm ? 'ចូលរួមស្ទង់មតិផ្ទាល់' : 'Join Live Poll'}
                </h2>
                <p className="text-sm text-[#55614C]">
                  {isKm
                    ? 'បញ្ចូលលេខកូដបន្ទប់ ៦ ខ្ទង់ ដែលគ្រូបង្ហាញលើក្តារ'
                    : 'Enter the 6-character room code shown by your presenter.'}
                </p>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleLookupPoll();
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) =>
                    setJoinCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12))
                  }
                  placeholder="ឧ. K7M4P2"
                  className="flex-1 px-4 py-3 text-center font-mono-num text-xl font-bold tracking-widest uppercase bg-[#F8FAF6] border-2 border-[#CBD3C4] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
                <button
                  type="submit"
                  disabled={joiningBusy}
                  className="min-h-[50px] px-6 py-3 bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 text-white font-semibold rounded-lg cursor-pointer whitespace-nowrap"
                >
                  {joiningBusy ? '...' : isKm ? 'ចូលបន្ទប់' : 'Join'}
                </button>
              </form>
              {joinError && (
                <p className="text-sm text-[#B91C1C] text-center bg-red-50 border border-red-200 rounded-lg p-2.5">
                  {joinError}
                </p>
              )}
            </>
          ) : hasVotedJoined ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#EEF5E7] text-[#245308] flex items-center justify-center">
                <Check className="w-7 h-7" />
              </div>
              <h2 className="font-display font-bold text-2xl text-[#181C16]">
                {isKm ? 'អរគុណសម្រាប់ការចូលរួម!' : 'Thank you for voting!'}
              </h2>
              <p className="text-sm text-[#55614C]">
                {isKm
                  ? 'មតិរបស់អ្នកត្រូវបានផ្ញើទៅអេក្រង់គ្រូរួចរាល់ហើយ។'
                  : 'Your response is now live on the presenter screen.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setJoinedPoll(null);
                  setJoinCodeInput('');
                  setHasVotedJoined(false);
                }}
                className="min-h-[42px] px-5 py-2 text-sm font-semibold bg-[#F2F5EE] hover:bg-[#E4EBDC] text-[#1E231B] rounded-lg cursor-pointer"
              >
                {isKm ? 'ចូលបន្ទប់ផ្សេងទៀត' : 'Join Another Poll'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitStudentVote} className="space-y-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-mono-num text-[#64705B]">
                    {joinedPoll.id} · {joinedPoll.title}
                  </div>
                  <h2 className="font-display font-bold text-xl sm:text-2xl text-[#181C16] mt-0.5">
                    {joinedPoll.question}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setJoinedPoll(null)}
                  className="text-xs text-[#55614C] hover:underline shrink-0 cursor-pointer"
                >
                  {isKm ? 'ប្តូរកូដ' : 'Change'}
                </button>
              </div>

              {!joinedPoll.isOpen ? (
                <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-[#B91C1C] text-center">
                  {isKm ? 'ការបោះឆ្នោតសម្រាប់សំណួរនេះត្រូវបានបិទហើយ។' : 'Voting for this poll is currently closed.'}
                </div>
              ) : (
                <>
                  {joinedPoll.type === 'mcq' && (
                    <div className="flex flex-col gap-2.5">
                      {joinedPoll.options.map((opt, idx) => {
                        const active = selectedChoice === idx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setSelectedChoice(idx)}
                            className={`w-full min-h-[50px] px-4 py-3 text-left text-base font-semibold rounded-lg border-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                                : 'bg-[#F8FAF6] text-[#181C16] border-[#CBD3C4] hover:border-[#1D4ED8]'
                            }`}
                          >
                            <span>{opt}</span>
                            {active && <Check className="w-5 h-5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {(joinedPoll.type === 'wordcloud' || joinedPoll.type === 'open') && (
                    <textarea
                      rows={joinedPoll.type === 'open' ? 4 : 2}
                      maxLength={POLL_CONSTRAINTS.TEXT_RESPONSE_MAX}
                      value={textAnswer}
                      onChange={(e) => setTextAnswer(e.target.value)}
                      placeholder={
                        joinedPoll.type === 'wordcloud'
                          ? isKm
                            ? 'វាយពាក្យខ្លី ១–៣ ពាក្យ...'
                            : 'Type 1–3 words...'
                          : isKm
                            ? 'សរសេរមតិយោបល់របស់អ្នក...'
                            : 'Share your answer...'
                      }
                      className="w-full p-3.5 text-base bg-[#F8FAF6] border-2 border-[#CBD3C4] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                    />
                  )}

                  {joinedPoll.type === 'scale' && (
                    <div className="flex justify-center gap-2 sm:gap-3 py-2">
                      {[1, 2, 3, 4, 5].map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setScaleAnswer(num)}
                          className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl border-2 font-mono-num text-xl font-bold flex flex-col items-center justify-center cursor-pointer transition-colors ${
                            scaleAnswer === num
                              ? 'bg-[#F7B917] border-[#D99F0E] text-[#181C16]'
                              : 'bg-[#F8FAF6] border-[#CBD3C4] text-[#4C5744]'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  )}

                  <input
                    type="text"
                    maxLength={POLL_CONSTRAINTS.VOTER_NAME_MAX}
                    value={voterName}
                    onChange={(e) => setVoterName(e.target.value)}
                    placeholder={isKm ? 'ឈ្មោះ (មិនបាច់ដាក់ក៏បាន)' : 'Your name (optional)'}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAF6] border border-[#CBD3C4] rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />

                  <button
                    type="submit"
                    disabled={submittingVote}
                    className="w-full min-h-[50px] py-3 bg-[#245308] hover:bg-[#1B4006] disabled:opacity-50 text-white font-semibold text-base rounded-lg flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{submittingVote ? '...' : isKm ? 'បញ្ជូនសំឡេង' : 'Submit Vote'}</span>
                  </button>
                </>
              )}
            </form>
          )}
        </div>
      )}

      {/* ─── TEACHER POLL LIBRARY ─── */}
      {view === 'library' && user && (
        <div className="bg-white border border-[#CBD3C4] rounded-xl overflow-hidden">
          <div className="px-4 py-3 bg-[#FAFBF9] border-b border-[#E5EAE0] flex items-center justify-between">
            <span className="text-sm font-semibold text-[#181C16]">
              {isKm ? `ការស្ទង់មតិរបស់ខ្ញុំ (${myPolls.length})` : `My Live Polls (${myPolls.length})`}
            </span>
            <button
              type="button"
              onClick={() => void loadMyPolls()}
              className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
            >
              {isKm ? 'ផ្ទុកឡើងវិញ' : 'Refresh'}
            </button>
          </div>
          {loadingLibrary ? (
            <div className="p-8 text-center text-sm text-[#64705B]">
              {isKm ? 'កំពុងទាញយក...' : 'Loading polls...'}
            </div>
          ) : myPolls.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#64705B]">
              {isKm
                ? 'មិនទាន់មានបន្ទប់ស្ទង់មតិ Live ទេ។ ចុច "បើកបន្ទប់ Live" ដើម្បីបង្កើត!'
                : 'No live polls yet. Launch one from the Host Poll tab.'}
            </div>
          ) : (
            <div className="divide-y divide-[#EEF1EB]">
              {myPolls.map((p) => (
                <div
                  key={p.id}
                  className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#FAFBF9]"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-mono-num text-[#64705B]">
                      {p.id} · {p.type.toUpperCase()} · {p.isOpen ? (isKm ? 'កំពុងបើក' : 'Open') : (isKm ? 'បានបិទ' : 'Locked')}
                    </div>
                    <div className="text-sm font-semibold text-[#181C16] truncate">
                      {p.question}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActivePollId(p.id);
                        setPollTitle(p.title);
                        setQuestion(p.question);
                        setPollType(p.type);
                        setOptions(p.options.length > 0 ? p.options : options);
                        setPollIsOpen(p.isOpen);
                        setView('host');
                      }}
                      className="min-h-[36px] px-3 py-1.5 text-xs font-semibold bg-[#1D4ED8] text-white rounded-md cursor-pointer"
                    >
                      {isKm ? 'បើកបង្ហាញ' : 'Present'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeletePoll(p.id)}
                      className="p-2 text-[#B91C1C] hover:bg-red-50 rounded-md cursor-pointer"
                      title={isKm ? 'លុប' : 'Delete'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── QR CODE MODAL ─── */}
      {showQrModal && activePollId && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#181C16]">
                {isKm ? 'ស្កេនដើម្បីបោះឆ្នោត' : 'Scan to Vote'}
              </span>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="p-1 text-[#55614C] hover:text-[#181C16] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {isPrivatePreviewUrl && (
              <div className="p-3 rounded-lg bg-[#FEF3C7] border border-[#F59E0B]/40 text-left text-xs text-[#78350F] space-y-1.5">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
                  <span>
                    {isKm
                      ? 'តំណនេះអាចចេញ Error 403 លើទូរស័ព្ទសិស្ស!'
                      : 'Students may see a Google 403 error!'}
                  </span>
                </div>
                <p className="leading-relaxed">
                  {isKm
                    ? 'តំណ AI Studio Preview (ais-dev) ទាមទារគណនីម្ចាស់កម្មវិធី។ សូម Publish កម្មវិធីជាមុន រួចបើកតំណសាធារណៈ ឬបិទភ្ជាប់តំណសាធារណៈខាងក្រោម។'
                    : 'The AI Studio preview URL (ais-dev) is private to your account. Publish the app first and open the live URL, or paste your public URL below.'}
                </p>
              </div>
            )}
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`QR code for poll ${activePollId}`}
                className="w-56 h-56 mx-auto rounded-lg border border-[#DCE2D6]"
              />
            )}
            <div>
              <div className="text-xs text-[#55614C]">
                {isKm ? 'លេខកូដបន្ទប់' : 'Room Code'}
              </div>
              <div className="font-mono-num text-3xl font-bold tracking-widest text-[#1D4ED8]">
                {activePollId}
              </div>
            </div>

            <div className="text-left space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#55614C]">
                <span className="truncate font-mono-num" title={joinUrl}>
                  {joinUrl}
                </span>
                <button
                  type="button"
                  onClick={() => setShowUrlEditor((v) => !v)}
                  className="text-[#1D4ED8] font-semibold hover:underline shrink-0 flex items-center gap-1 cursor-pointer"
                >
                  <Link2 className="w-3 h-3" />
                  <span>{isKm ? (showUrlEditor ? 'លាក់' : 'ប្តូរតំណ') : showUrlEditor ? 'Hide' : 'Edit URL'}</span>
                </button>
              </div>
              {(showUrlEditor || isPrivatePreviewUrl) && (
                <div className="space-y-1">
                  <input
                    type="url"
                    value={customPublicUrl}
                    onChange={(e) => setCustomPublicUrl(e.target.value)}
                    placeholder={
                      isKm
                        ? 'បិទភ្ជាប់តំណ Publish (ឧ. https://your-app.run.app)'
                        : 'Paste published URL (e.g. https://your-app.run.app)'
                    }
                    className="w-full px-3 py-2 text-xs bg-[#F8FAF6] border border-[#CBD3C4] rounded-md focus:outline-none focus:border-[#1D4ED8]"
                  />
                  {customUrlInvalid && (
                    <div className="text-[11px] text-[#B91C1C]">
                      {isKm ? 'សូមបញ្ចូល URL ឱ្យបានត្រឹមត្រូវ' : 'Please enter a valid http/https URL'}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleCopy(joinUrl, 'link')}
              className="w-full min-h-[42px] px-4 py-2 text-sm font-semibold bg-[#245308] hover:bg-[#1B4006] text-white rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedLink ? (isKm ? 'បានចម្លងតំណ!' : 'Link Copied!') : (isKm ? 'ចម្លងតំណបោះឆ្នោត' : 'Copy Join Link')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
