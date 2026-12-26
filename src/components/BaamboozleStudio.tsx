import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Gift,
  Globe,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  Pencil,
  Play,
  Plus,
  QrCode,
  Repeat,
  RotateCcw,
  Search,
  Sigma,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { WheelSettings } from '../types/wheel';
import {
  BAAMBOOZLE_CATEGORIES,
  BAAMBOOZLE_TILE_COLORS,
  BaamboozleCategory,
  BaamboozleGame,
  BaamboozleMode,
  BaamboozleQuestion,
  BaamboozleTeam,
  POWER_UP_DECK,
  PowerUpDefinition,
  STARTER_BAAMBOOZLE_GAMES,
  createBaamboozleId,
  decodeBaamboozleHash,
  encodeBaamboozleHash,
  generateBaamboozleCode,
} from '../data/baamboozleData';
import { FeatureMascot, StarburstBadge, TileSticker } from './baamboozle/BaamboozleArtwork';
import { MathText } from './forms/MathText';
import { MathTypeModal } from './forms/MathTypeModal';
import { playAssignChime, playTickSound, playWinFanfare } from '../utils/audio';
import dogMascotImg from '../assets/images/baamboozle_dog_mascot_1798272717660.jpg';
import rainbowCloudImg from '../assets/images/baamboozle_rainbow_cloud_1798272720402.jpg';

interface BaamboozleStudioProps {
  settings: WheelSettings;
  initialCode?: string | null;
  standalone?: boolean;
  onVictory?: () => void;
  onNotify: (msg: string) => void;
}

type BzView = 'home' | 'games' | 'create' | 'play';

interface BoardTile {
  number: number;
  color: string;
  stickerIndex: number;
  revealed: boolean;
  kind: 'question' | 'powerup';
  question?: BaamboozleQuestion;
  powerUp?: PowerUpDefinition;
}

const STORAGE_GAMES_KEY = 'pw_baamboozle_games_v1';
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

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getBlankGame(isKm: boolean): BaamboozleGame {
  return {
    id: createBaamboozleId('bz'),
    code: generateBaamboozleCode(),
    title: '',
    description: '',
    category: 'riddles',
    author: isKm ? 'គ្រូបង្រៀន' : 'Teacher',
    plays: 0,
    updatedAt: Date.now(),
    isCustom: true,
    questions: Array.from({ length: 6 }, (_, i) => ({
      id: createBaamboozleId(`q${i + 1}`),
      prompt: '',
      answer: '',
      points: 15,
    })),
  };
}

export const BaamboozleStudio: React.FC<BaamboozleStudioProps> = ({
  settings,
  initialCode,
  standalone = false,
  onVictory,
  onNotify,
}) => {
  const isKm = settings.language === 'km';

  // Custom saved games
  const [customGames, setCustomGames] = useState<BaamboozleGame[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_GAMES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [sharedHashGame] = useState<BaamboozleGame | null>(() => decodeBaamboozleHash());

  const allGames = useMemo(() => {
    const base = [...customGames, ...STARTER_BAAMBOOZLE_GAMES];
    if (sharedHashGame && !base.some((g) => g.code === sharedHashGame.code)) {
      return [sharedHashGame, ...base];
    }
    return base;
  }, [customGames, sharedHashGame]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GAMES_KEY, JSON.stringify(customGames));
    } catch {
      // ignore
    }
  }, [customGames]);

  // Navigation & filter state
  const [view, setView] = useState<BzView>(initialCode ? 'games' : 'home');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<BaamboozleCategory | 'all'>('all');
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Setup modal state
  const [setupGame, setSetupGame] = useState<BaamboozleGame | null>(null);
  const [teamCount, setTeamCount] = useState<2 | 3 | 4>(3);
  const [teamDraftNames, setTeamDraftNames] = useState<string[]>([
    'Team 1',
    'Team 2',
    'Team 3',
    'Team 4',
  ]);
  const [gameMode, setGameMode] = useState<BaamboozleMode>('classic');
  const [gridSize, setGridSize] = useState<9 | 12 | 16 | 24>(9);
  const [shuffleTiles, setShuffleTiles] = useState(true);

  // Active gameplay state
  const [activeGame, setActiveGame] = useState<BaamboozleGame | null>(null);
  const [teams, setTeams] = useState<BaamboozleTeam[]>([]);
  const [turnIndex, setTurnIndex] = useState(0);
  const [tiles, setTiles] = useState<BoardTile[]>([]);
  const [activeTile, setActiveTile] = useState<BoardTile | null>(null);
  const [answerRevealed, setAnswerRevealed] = useState(false);
  const [powerUpMessage, setPowerUpMessage] = useState<string | null>(null);
  const [showScoreEditor, setShowScoreEditor] = useState(false);
  const [gameFinished, setGameFinished] = useState(false);

  // Editor state
  const [editingGame, setEditingGame] = useState<BaamboozleGame>(() => getBlankGame(isKm));
  const [mathTarget, setMathTarget] = useState<{
    questionId: string;
    field: 'prompt' | 'answer';
  } | null>(null);

  // Share / QR state
  const [shareGame, setShareGame] = useState<BaamboozleGame | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [showProjectorQr, setShowProjectorQr] = useState(false);
  const [publicUrl, setPublicUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_PUBLIC_URL_KEY) || '';
    } catch {
      return '';
    }
  });

  // Auto-open setup if deep-linked with ?baamboozle=CODE
  useEffect(() => {
    if (!initialCode) return;
    const clean = initialCode.trim();
    const match = allGames.find((g) => g.code === clean);
    if (match) {
      setSetupGame(match);
      setGridSize(match.questions.length >= 16 ? 16 : match.questions.length >= 12 ? 12 : 9);
    }
  }, [allGames, initialCode]);

  const playSound = (kind: 'tick' | 'chime' | 'win') => {
    if (!soundEnabled) return;
    const preset = settings.soundPreset === 'mute' ? 'classic' : settings.soundPreset;
    try {
      if (kind === 'tick') playTickSound(preset, 0.35);
      else if (kind === 'chime') playAssignChime(preset, 0.45);
      else playWinFanfare(preset, 0.5);
    } catch {
      // ignore audio context errors
    }
  };

  // Filtered library
  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allGames.filter((g) => {
      if (categoryFilter !== 'all' && g.category !== categoryFilter) return false;
      if (!q) return true;
      return `${g.title} ${g.description} ${g.category} ${g.code}`.toLowerCase().includes(q);
    });
  }, [allGames, searchQuery, categoryFilter]);

  const openSetup = (game: BaamboozleGame) => {
    setSetupGame(game);
    const defaultSize: 9 | 12 | 16 | 24 =
      game.questions.length >= 16 ? 16 : game.questions.length >= 12 ? 12 : 9;
    setGridSize(defaultSize);
  };

  const buildBoardAndStart = (
    game: BaamboozleGame,
    tCount: 2 | 3 | 4,
    mode: BaamboozleMode,
    size: 9 | 12 | 16 | 24,
    doShuffle: boolean
  ) => {
    const initialTeams: BaamboozleTeam[] = Array.from({ length: tCount }, (_, i) => ({
      id: `team-${i + 1}`,
      name: (teamDraftNames[i] || `Team ${i + 1}`).trim() || `Team ${i + 1}`,
      score: 0,
    }));

    const baseQuestions = doShuffle ? shuffleArray(game.questions) : [...game.questions];
    const powerPool =
      mode === 'quiz'
        ? []
        : mode === 'jr'
          ? POWER_UP_DECK.filter((p) => p.friendly)
          : POWER_UP_DECK;

    const powerUpCount = mode === 'quiz' ? 0 : Math.max(2, Math.floor(size / 4));
    const questionCount = Math.max(1, size - powerUpCount);

    const tileContents: Array<{ kind: 'question'; question: BaamboozleQuestion } | { kind: 'powerup'; powerUp: PowerUpDefinition }> = [];
    for (let i = 0; i < questionCount; i += 1) {
      const q = baseQuestions[i % baseQuestions.length];
      tileContents.push({ kind: 'question', question: q });
    }
    const shuffledPowers = shuffleArray(powerPool);
    for (let i = 0; i < powerUpCount; i += 1) {
      const p = shuffledPowers[i % shuffledPowers.length];
      tileContents.push({ kind: 'powerup', powerUp: p });
    }

    const ordered = doShuffle ? shuffleArray(tileContents) : tileContents;
    const builtTiles: BoardTile[] = ordered.map((item, idx) => ({
      number: idx + 1,
      color: BAAMBOOZLE_TILE_COLORS[(idx + Math.floor(idx / 3)) % BAAMBOOZLE_TILE_COLORS.length],
      stickerIndex: idx,
      revealed: false,
      ...(item.kind === 'question'
        ? { kind: 'question' as const, question: item.question }
        : { kind: 'powerup' as const, powerUp: item.powerUp }),
    }));

    setActiveGame(game);
    setTeams(initialTeams);
    setTurnIndex(0);
    setTiles(builtTiles);
    setActiveTile(null);
    setAnswerRevealed(false);
    setPowerUpMessage(null);
    setGameFinished(false);
    setSetupGame(null);
    setView('play');
  };

  const advanceTurnAndCheckEnd = (updatedTiles: BoardTile[], keepTurn = false) => {
    setActiveTile(null);
    setAnswerRevealed(false);
    setPowerUpMessage(null);
    const allDone = updatedTiles.every((t) => t.revealed);
    if (allDone) {
      setGameFinished(true);
      playSound('win');
      onVictory?.();
      return;
    }
    if (!keepTurn && teams.length > 0) {
      setTurnIndex((prev) => (prev + 1) % teams.length);
    }
  };

  const handlePickTile = (tile: BoardTile) => {
    if (tile.revealed || activeTile || gameFinished) return;
    playSound('tick');
    setActiveTile(tile);
    setAnswerRevealed(false);
    setPowerUpMessage(null);
  };

  const handleRevealAnswer = () => {
    playSound('tick');
    setAnswerRevealed(true);
  };

  const handleScoreQuestion = (correct: boolean) => {
    if (!activeTile || activeTile.kind !== 'question' || !activeTile.question) return;
    const pts = activeTile.question.points || 15;
    if (correct) {
      playSound('chime');
      setTeams((prev) =>
        prev.map((t, idx) => (idx === turnIndex ? { ...t, score: t.score + pts } : t))
      );
    } else {
      playSound('tick');
    }
    const updated = tiles.map((t) =>
      t.number === activeTile.number ? { ...t, revealed: true } : t
    );
    setTiles(updated);
    advanceTurnAndCheckEnd(updated, false);
  };

  const handleApplyPowerUp = (targetTeamIdx?: number) => {
    if (!activeTile || activeTile.kind !== 'powerup' || !activeTile.powerUp) return;
    const p = activeTile.powerUp;
    const currentTeam = teams[turnIndex];
    if (!currentTeam) return;

    let keepTurn = false;
    setTeams((prev) => {
      const next = prev.map((t) => ({ ...t }));
      const me = next[turnIndex];
      const other = targetTeamIdx !== undefined ? next[targetTeamIdx] : undefined;
      if (!me) return prev;

      switch (p.type) {
        case 'bonus25':
          me.score += 25;
          playSound('chime');
          break;
        case 'bonus50':
          me.score += 50;
          playSound('win');
          break;
        case 'extraTurn':
          keepTurn = true;
          playSound('chime');
          break;
        case 'lose15':
          me.score = Math.max(0, me.score - 15);
          break;
        case 'reset':
          me.score = 0;
          break;
        case 'steal20':
          if (other) {
            const stolen = Math.min(20, Math.max(0, other.score));
            other.score -= stolen;
            me.score += stolen;
            playSound('chime');
          }
          break;
        case 'swap':
          if (other) {
            const tmp = me.score;
            me.score = other.score;
            other.score = tmp;
            playSound('chime');
          }
          break;
        case 'give15':
          if (other) {
            const gift = Math.min(15, Math.max(0, me.score));
            me.score -= gift;
            other.score += gift;
            playSound('chime');
          }
          break;
      }
      return next;
    });

    const updated = tiles.map((t) =>
      t.number === activeTile.number ? { ...t, revealed: true } : t
    );
    setTiles(updated);
    onNotify(isKm ? p.titleKm : p.title);
    advanceTurnAndCheckEnd(updated, keepTurn);
  };

  // Save custom game
  const handleSaveGame = () => {
    if (!editingGame.title.trim()) {
      onNotify(isKm ? 'សូមបញ្ចូលចំណងជើងហ្គេម!' : 'Please enter a game title.');
      return;
    }
    const cleanQs = editingGame.questions.filter((q) => q.prompt.trim() && q.answer.trim());
    if (cleanQs.length < 3) {
      onNotify(
        isKm ? 'សូមបញ្ចូលយ៉ាងតិច ៣ សំណួរ!' : 'Add at least 3 complete questions.'
      );
      return;
    }
    const saved: BaamboozleGame = {
      ...editingGame,
      title: editingGame.title.trim(),
      questions: cleanQs,
      updatedAt: Date.now(),
      isCustom: true,
    };
    setCustomGames((prev) => {
      const idx = prev.findIndex((g) => g.id === saved.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = saved;
        return copy;
      }
      return [saved, ...prev];
    });
    onNotify(isKm ? `បានរក្សាទុក "${saved.title}"!` : `Saved "${saved.title}"!`);
    setView('games');
  };

  const insertMath = (latex: string, display = false) => {
    if (!mathTarget) return;
    const wrapped = display ? `$$${latex}$$` : `$${latex}$`;
    setEditingGame((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => {
        if (q.id !== mathTarget.questionId) return q;
        const cur = q[mathTarget.field] || '';
        return { ...q, [mathTarget.field]: cur ? `${cur} ${wrapped}` : wrapped };
      }),
    }));
    setMathTarget(null);
  };

  // Share Link & QR helpers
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

  const getShareUrl = (game: BaamboozleGame | null, forQr = false) => {
    if (!game) return '';
    const base = getBaseShareUrl();
    const sep = base.includes('?') ? '&' : '?';
    const url = `${base}${sep}baamboozle=${game.code}`;
    if (game.isCustom) {
      const enc = encodeBaamboozleHash(game);
      if (enc) {
        const full = `${url}#bz=${enc}`;
        if (!forQr || full.length <= 1300) return full;
      }
    }
    return url;
  };

  const activeShareUrl = getShareUrl(shareGame, false);
  const activeQrUrl = getShareUrl(shareGame, true);
  const isSharePrivate = activeShareUrl ? isPrivatePreviewUrl(activeShareUrl) : false;

  useEffect(() => {
    if (!shareGame || !activeQrUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(activeQrUrl, {
      width: 520,
      margin: 2,
      color: { dark: '#4B28B5', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [shareGame, activeQrUrl]);

  const handleDownloadPoster = () => {
    if (!qrDataUrl || !shareGame) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = 900;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#FFC800';
      ctx.fillRect(0, 0, 720, 900);

      ctx.fillStyle = '#7B4EFF';
      ctx.font = 'bold 42px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Baamboozle', 360, 82);

      ctx.fillStyle = '#2D1B69';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(shareGame.title.slice(0, 32), 360, 130);

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(100, 165, 520, 520, 28);
      ctx.fill();
      ctx.drawImage(img, 120, 185, 480, 480);

      ctx.fillStyle = '#7B4EFF';
      ctx.font = 'bold 58px monospace';
      ctx.fillText(shareGame.code, 360, 768);

      ctx.fillStyle = '#2D1B69';
      ctx.font = '18px monospace';
      ctx.fillText(activeQrUrl.split('#')[0].slice(0, 56), 360, 835);

      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `baamboozle-${shareGame.code}-qr.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onNotify(isKm ? 'បានទាញយករូបភាព QR!' : 'Downloaded QR poster!');
    };
    img.src = qrDataUrl;
  };

  const gridColsClass =
    tiles.length <= 9
      ? 'grid-cols-3'
      : tiles.length <= 12
        ? 'grid-cols-3 sm:grid-cols-4'
        : tiles.length <= 16
          ? 'grid-cols-4'
          : 'grid-cols-4 sm:grid-cols-6';

  const rankedTeams = useMemo(
    () => [...teams].sort((a, b) => b.score - a.score),
    [teams]
  );

  return (
    <div
      className={
        standalone
          ? 'w-full min-h-screen flex flex-col bg-[#F3ECFF] text-[#2D1B69]'
          : 'w-full min-h-[calc(100vh-124px)] flex flex-col bg-[#F3ECFF] text-[#2D1B69]'
      }
    >
      {/* ── CLEAN 3-ZONE TOP BAR ─────────────────────────────────────── */}
      <header className="sticky top-0 z-30 bg-[#FFC800] border-b-2 border-[#EAB600]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setView('home')}
            className="text-2xl font-display font-black tracking-tight text-[#7B4EFF] cursor-pointer whitespace-nowrap shrink-0"
            style={{ textShadow: '2px 2px 0 #FFFFFF' }}
          >
            Baamboozle
          </button>

          {/* Zone 2: Concise nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-bold text-[#4B28B5]">
            <button
              type="button"
              onClick={() => setView('games')}
              className="hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isKm ? 'ហ្គេមទាំងអស់' : 'Games'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingGame(getBlankGame(isKm));
                setView('create');
              }}
              className="hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isKm ? 'បង្កើតហ្គេម' : 'Create'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShareGame(activeGame || allGames[0]);
                setCopiedLink(false);
                setShowProjectorQr(false);
              }}
              className="hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isKm ? 'ចែករំលែក QR' : 'Share QR'}
            </button>
            {standalone && (
              <a
                href={getBaseShareUrl() || '/'}
                className="hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                {isKm ? 'ទំព័រដើម' : 'Full Studio'}
              </a>
            )}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openSetup(STARTER_BAAMBOOZLE_GAMES[0])}
              className="px-5 py-2.5 rounded-full bg-[#7B4EFF] hover:bg-[#6538EB] text-white text-sm font-extrabold shadow-[0_3px_0_#4B28B5] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              {isKm ? 'លេងភ្លាមៗ' : 'Play Demo'}
            </button>
          </div>
        </div>
      </header>

      {/* ── VIEW 1: SUNNY YELLOW HERO + LAVENDER STARBURSTS ──────────── */}
      {view === 'home' && (
        <div className="flex-1">
          {/* Hero Section matching image_da8c87d4.png */}
          <section className="relative bg-[#FFC800] overflow-hidden px-4 sm:px-8 py-14 sm:py-20 lg:py-24">
            {/* Subtle floating confetti dashes */}
            <div className="pointer-events-none absolute inset-0" aria-hidden="true">
              <span className="hidden sm:block absolute top-10 left-[14%] w-5 h-2 rounded-full bg-[#FF785A] rotate-45" />
              <span className="hidden sm:block absolute top-14 left-[36%] w-6 h-2 rounded-full bg-[#FFF2A8] -rotate-12" />
              <span className="hidden sm:block absolute top-12 right-[28%] w-5 h-2 rounded-full bg-[#FF785A] -rotate-45" />
              <span className="hidden sm:block absolute top-20 right-[12%] w-7 h-2 rounded-full bg-[#FFF2A8] rotate-12" />
              <span className="hidden sm:block absolute bottom-16 left-[28%] w-5 h-2 rounded-full bg-[#FF785A] rotate-75" />
              <span className="hidden sm:block absolute bottom-12 right-[30%] w-6 h-2 rounded-full bg-[#FFF2A8] -rotate-30" />
            </div>

            <div className="relative z-10 max-w-[1220px] mx-auto grid grid-cols-1 lg:grid-cols-[230px_1fr_230px] items-center gap-8 text-center">
              {/* Left Mascot: Blue Dog WOW */}
              <div className="hidden lg:flex justify-center">
                <div className="relative w-52 h-52 rounded-3xl overflow-hidden -rotate-3">
                  <img
                    src={dogMascotImg}
                    alt="Playful blue dog mascot"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <span className="sr-only">Playful Baamboozle mascot</span>
                </div>
              </div>

              {/* Center Display Headline & CTA */}
              <div className="space-y-6">
                <h1
                  className="font-display font-black tracking-tight text-white text-4xl sm:text-5xl lg:text-[64px] leading-[1.05]"
                  style={{
                    textShadow:
                      '-3px -3px 0 #7B4EFF, 3px -3px 0 #7B4EFF, -3px 3px 0 #7B4EFF, 3px 3px 0 #7B4EFF, 0 7px 0 #6B3FE8',
                  }}
                >
                  {isKm ? (
                    <>
                      វិធីងាយៗធ្វើឱ្យ
                      <br />
                      ការបង្រៀនសប្បាយ
                    </>
                  ) : (
                    <>
                      The easy way to
                      <br />
                      make teaching fun
                    </>
                  )}
                </h1>

                <p className="text-base sm:text-xl font-bold text-[#6B3FE8] max-w-lg mx-auto leading-snug">
                  {isKm
                    ? 'លេងជាក្រុមលើអេក្រង់តែមួយ មិនបាច់ឱ្យសិស្សមានទូរស័ព្ទ ឬកុំព្យូទ័រ!'
                    : 'Join millions of teachers making fun classroom games!'}
                </p>

                <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
                  <button
                    type="button"
                    onClick={() => setView('games')}
                    className="px-9 py-4 rounded-full bg-[#7B4EFF] hover:bg-[#6538EB] text-white text-xl font-black shadow-[0_6px_0_#4B28B5] active:translate-y-1 active:shadow-[0_2px_0_#4B28B5] transition-all cursor-pointer"
                  >
                    {isKm ? 'ចាប់ផ្តើមលេងឥតគិតថ្លៃ' : 'Join for free'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingGame(getBlankGame(isKm));
                      setView('create');
                    }}
                    className="px-6 py-4 rounded-full bg-white hover:bg-[#F3ECFF] text-[#6B3FE8] text-base font-extrabold shadow-[0_5px_0_#D8C8FF] active:translate-y-1 transition-all cursor-pointer"
                  >
                    {isKm ? '+ បង្កើតហ្គេមថ្មី' : '+ Create a Game'}
                  </button>
                </div>
              </div>

              {/* Right Mascot: Smiling Rainbow Cloud */}
              <div className="hidden lg:flex justify-center">
                <div className="relative w-52 h-52 rounded-3xl overflow-hidden rotate-3">
                  <img
                    src={rainbowCloudImg}
                    alt="Smiling rainbow cloud mascot"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Lavender Feature Section matching image_e696488f.png */}
          <section className="relative bg-[#F3ECFF] px-4 sm:px-8 py-16 sm:py-20">
            <div className="max-w-[1160px] mx-auto text-center space-y-12">
              <h2
                className="font-display font-black tracking-tight text-[#FFC800] text-3xl sm:text-5xl leading-[1.08]"
                style={{
                  textShadow:
                    '-2px -2px 0 #7B4EFF, 2px -2px 0 #7B4EFF, -2px 2px 0 #7B4EFF, 2px 2px 0 #7B4EFF, 0 5px 0 #6B3FE8',
                }}
              >
                {isKm ? (
                  <>
                    មិនបាច់ត្រូវការឧបករណ៍
                    <br />
                    សម្រាប់សិស្សម្នាក់ៗទេ!
                  </>
                ) : (
                  <>
                    Kiss Chromebooks
                    <br />
                    goodbye for good!
                  </>
                )}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                {[
                  {
                    kind: 'tech' as const,
                    title: isKm ? 'បច្ចេកវិទ្យាតិច' : 'Less Tech',
                    desc: isKm
                      ? 'លេងពីអេក្រង់តែមួយ គ្មានទូរស័ព្ទក៏លេងបាន'
                      : 'Play from one screen, no devices needed',
                  },
                  {
                    kind: 'prep' as const,
                    title: isKm ? 'រៀបចំលឿន' : 'Less Prep',
                    desc: isKm
                      ? 'មានហ្គេមគំរូស្រាប់ៗ ចុចលេងបានភ្លាមៗ'
                      : 'Discover ready-made teacher classroom games',
                  },
                  {
                    kind: 'fun' as const,
                    title: isKm ? 'សប្បាយខ្លាំង' : 'More Fun',
                    desc: isKm
                      ? 'មាន Power-Ups ប្តូរពិន្ទុ និងស្ទីកគ័រគួរឱ្យស្រឡាញ់'
                      : 'Make engaging games for students of all ages',
                  },
                  {
                    kind: 'play' as const,
                    title: isKm ? 'លេងបានច្រើន' : 'More Play',
                    desc: isKm
                      ? 'ស័ក្តិសមសម្រាប់រំឭកមេរៀន និងប្រកួតក្រុម'
                      : 'Ideal for assessments, review, and more',
                  },
                ].map((item) => (
                  <div key={item.kind} className="space-y-4">
                    <StarburstBadge>
                      <FeatureMascot kind={item.kind} />
                    </StarburstBadge>
                    <h3 className="font-display font-black text-2xl text-[#7B4EFF]">
                      {item.title}
                    </h3>
                    <p className="text-sm font-bold text-[#6B3FE8]/85 max-w-[200px] mx-auto leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Ready-to-Play Games Showcase */}
          <section className="bg-white border-t border-[#E4D8FF] px-4 sm:px-8 py-14">
            <div className="max-w-[1160px] mx-auto space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-display font-black text-2xl sm:text-3xl text-[#2D1B69]">
                    {isKm ? 'ហ្គេមពេញនិយមអាចលេងបានភ្លាម' : 'Popular Classroom Games'}
                  </h2>
                  <p className="text-sm text-[#6B5B95] mt-1">
                    {isKm
                      ? 'ចុចលើហ្គេមណាមួយដើម្បីជ្រើសក្រុម និងចាប់ផ្តើមប្រកួត!'
                      : 'Pick any game to choose teams, grid size, and power-ups.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView('games')}
                  className="text-sm font-extrabold text-[#7B4EFF] hover:underline cursor-pointer"
                >
                  {isKm ? 'មើលហ្គេមទាំងអស់ →' : 'Browse all games →'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {allGames.slice(0, 6).map((game, idx) => {
                  const accent = BAAMBOOZLE_TILE_COLORS[idx % BAAMBOOZLE_TILE_COLORS.length];
                  return (
                    <div
                      key={game.id}
                      className="rounded-2xl bg-[#FAF7FF] border-2 border-[#E4D8FF] p-5 flex flex-col gap-3 hover:border-[#7B4EFF] transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-xs font-semibold text-[#6B5B95]">
                            {game.category}
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">
                              {game.questions.length} Q
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">{game.code}</span>
                          </div>
                          <h3 className="font-display font-black text-lg text-[#2D1B69]">
                            {game.title}
                          </h3>
                        </div>
                        <span
                          className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center text-white font-black text-sm shadow-sm"
                          style={{ backgroundColor: accent }}
                        >
                          {idx + 1}
                        </span>
                      </div>
                      <p className="text-sm text-[#584B7A] line-clamp-2 flex-1">
                        {game.description}
                      </p>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openSetup(game)}
                          className="flex-1 py-2.5 px-4 rounded-xl bg-[#7B4EFF] hover:bg-[#6538EB] text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          <span>{isKm ? 'លេង' : 'Play'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShareGame(game);
                            setCopiedLink(false);
                            setShowProjectorQr(false);
                          }}
                          className="p-2.5 rounded-xl bg-white border border-[#D8C8FF] text-[#6B3FE8] hover:bg-[#F3ECFF] cursor-pointer"
                          title={isKm ? 'QR & Link' : 'Share QR & Link'}
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ── VIEW 2: GAMES LIBRARY ────────────────────────────────────── */}
      {view === 'games' && (
        <section className="flex-1 max-w-[1160px] w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display font-black text-3xl text-[#2D1B69]">
                {isKm ? 'បណ្ណាល័យហ្គេម Baamboozle' : 'Baamboozle Game Library'}
              </h1>
              <p className="text-sm text-[#6B5B95] mt-1">
                {allGames.length} {isKm ? 'ហ្គេមរួចរាល់សម្រាប់លេងក្នុងថ្នាក់' : 'games ready for one-screen play'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingGame(getBlankGame(isKm));
                setView('create');
              }}
              className="px-5 py-2.5 rounded-full bg-[#7B4EFF] hover:bg-[#6538EB] text-white text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isKm ? 'បង្កើតហ្គេមថ្មី' : 'New Game'}</span>
            </button>
          </div>

          {/* Search & Category Filter */}
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#7B4EFF] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isKm ? 'ស្វែងរកហ្គេម ឬលេខកូដ...' : 'Search games or 6-digit code...'}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#D8C8FF] text-sm focus:outline-none focus:border-[#7B4EFF]"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                  categoryFilter === 'all'
                    ? 'bg-[#7B4EFF] text-white'
                    : 'bg-white text-[#584B7A] border border-[#E4D8FF] hover:bg-[#EDE5FF]'
                }`}
              >
                {isKm ? 'ទាំងអស់' : 'All'}
              </button>
              {BAAMBOOZLE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                    categoryFilter === cat.id
                      ? 'bg-[#7B4EFF] text-white'
                      : 'bg-white text-[#584B7A] border border-[#E4D8FF] hover:bg-[#EDE5FF]'
                  }`}
                >
                  {isKm ? cat.labelKm : cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredGames.map((game, idx) => {
              const tileColor = BAAMBOOZLE_TILE_COLORS[idx % BAAMBOOZLE_TILE_COLORS.length];
              return (
                <div
                  key={game.id}
                  className="bg-white rounded-2xl border-2 border-[#E4D8FF] overflow-hidden flex flex-col hover:border-[#7B4EFF] transition-colors"
                >
                  <div
                    className="h-3"
                    style={{ backgroundColor: tileColor }}
                  />
                  <div className="p-5 flex-1 flex flex-col gap-3">
                    <div className="text-xs font-semibold text-[#6B5B95]">
                      {game.category}
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">{game.questions.length} Q</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">{game.code}</span>
                    </div>
                    <h3 className="font-display font-black text-xl text-[#2D1B69]">
                      {game.title}
                    </h3>
                    <p className="text-sm text-[#584B7A] flex-1">{game.description}</p>
                    <div className="flex items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => openSetup(game)}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-[#7B4EFF] hover:bg-[#6538EB] text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>{isKm ? 'លេង' : 'Play'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShareGame(game);
                          setCopiedLink(false);
                          setShowProjectorQr(false);
                        }}
                        className="p-2.5 rounded-xl bg-[#F3ECFF] text-[#6B3FE8] hover:bg-[#E4D8FF] cursor-pointer"
                        title="QR & Link"
                      >
                        <QrCode className="w-4 h-4" />
                      </button>
                      {game.isCustom && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingGame(game);
                              setView('create');
                            }}
                            className="p-2.5 rounded-xl bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer"
                            title={isKm ? 'កែសម្រួល' : 'Edit'}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCustomGames((prev) => prev.filter((g) => g.id !== game.id));
                              onNotify(isKm ? 'បានលុបហ្គេម!' : 'Game deleted');
                            }}
                            className="p-2.5 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                            title={isKm ? 'លុប' : 'Delete'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── VIEW 3: CREATE / EDIT GAME (WITH MATHTYPE) ───────────────── */}
      {view === 'create' && (
        <section className="flex-1 max-w-[960px] w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setView('games')}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#6B3FE8] hover:underline cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isKm ? 'ត្រឡប់ទៅបណ្ណាល័យ' : 'Back to Games'}</span>
            </button>
            <button
              type="button"
              onClick={handleSaveGame}
              className="px-6 py-2.5 rounded-full bg-[#08C48C] hover:bg-[#059669] text-white text-sm font-extrabold shadow-sm cursor-pointer"
            >
              {isKm ? 'រក្សាទុកហ្គេម' : 'Save Game'}
            </button>
          </div>

          <div className="bg-white rounded-2xl border-2 border-[#E4D8FF] p-5 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#584B7A] mb-1">
                  {isKm ? 'ចំណងជើងហ្គេម' : 'Game Title'}
                </label>
                <input
                  type="text"
                  value={editingGame.title}
                  onChange={(e) => setEditingGame({ ...editingGame, title: e.target.value })}
                  placeholder={isKm ? 'ឧ. ប្រកួតសំណួរថ្នាក់ទី១១D...' : 'e.g. Animal Riddles'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8C8FF] text-sm font-semibold focus:outline-none focus:border-[#7B4EFF]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#584B7A] mb-1">
                  {isKm ? 'ប្រភេទ' : 'Category'}
                </label>
                <select
                  value={editingGame.category}
                  onChange={(e) =>
                    setEditingGame({
                      ...editingGame,
                      category: e.target.value as BaamboozleCategory,
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8C8FF] text-sm font-semibold bg-white focus:outline-none focus:border-[#7B4EFF]"
                >
                  {BAAMBOOZLE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {isKm ? c.labelKm : c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#584B7A] mb-1">
                {isKm ? 'ការពិពណ៌នាខ្លី' : 'Description'}
              </label>
              <input
                type="text"
                value={editingGame.description}
                onChange={(e) => setEditingGame({ ...editingGame, description: e.target.value })}
                placeholder={isKm ? 'ពិពណ៌នាអំពីហ្គេមនេះ...' : 'Short description for teachers...'}
                className="w-full px-3.5 py-2 rounded-xl border border-[#D8C8FF] text-sm focus:outline-none focus:border-[#7B4EFF]"
              />
            </div>
          </div>

          <div className="space-y-4">
            {editingGame.questions.map((q, idx) => (
              <div
                key={q.id}
                className="bg-white rounded-2xl border-2 border-[#E4D8FF] p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-black text-sm"
                      style={{
                        backgroundColor:
                          BAAMBOOZLE_TILE_COLORS[idx % BAAMBOOZLE_TILE_COLORS.length],
                      }}
                    >
                      {idx + 1}
                    </span>
                    <select
                      value={q.points}
                      onChange={(e) => {
                        const pts = Number(e.target.value);
                        setEditingGame((prev) => ({
                          ...prev,
                          questions: prev.questions.map((item) =>
                            item.id === q.id ? { ...item, points: pts } : item
                          ),
                        }));
                      }}
                      className="px-2.5 py-1 rounded-lg border border-[#D8C8FF] text-xs font-bold"
                    >
                      {[5, 10, 15, 20, 25].map((p) => (
                        <option key={p} value={p}>
                          {p} pts
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingGame((prev) => ({
                        ...prev,
                        questions: prev.questions.filter((item) => item.id !== q.id),
                      }))
                    }
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                    aria-label="Remove question"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-[#584B7A]">
                        {isKm ? 'សំណួរ' : 'Question'}
                      </label>
                      <button
                        type="button"
                        onClick={() => setMathTarget({ questionId: q.id, field: 'prompt' })}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#7B4EFF] hover:underline cursor-pointer"
                      >
                        <Sigma className="w-3 h-3" /> MathType
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={q.prompt}
                      onChange={(e) =>
                        setEditingGame((prev) => ({
                          ...prev,
                          questions: prev.questions.map((item) =>
                            item.id === q.id ? { ...item, prompt: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder={isKm ? 'វាយសំណួរទីនេះ...' : "e.g. I'm black and white..."}
                      className="w-full px-3 py-2 rounded-xl border border-[#D8C8FF] text-sm focus:outline-none focus:border-[#7B4EFF]"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-[#584B7A]">
                        {isKm ? 'ចម្លើយ' : 'Answer'}
                      </label>
                      <button
                        type="button"
                        onClick={() => setMathTarget({ questionId: q.id, field: 'answer' })}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0694A2] hover:underline cursor-pointer"
                      >
                        <Sigma className="w-3 h-3" /> MathType
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={q.answer}
                      onChange={(e) =>
                        setEditingGame((prev) => ({
                          ...prev,
                          questions: prev.questions.map((item) =>
                            item.id === q.id ? { ...item, answer: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder={isKm ? 'វាយចម្លើយទីនេះ...' : 'e.g. Zebra'}
                      className="w-full px-3 py-2 rounded-xl border border-[#D8C8FF] text-sm focus:outline-none focus:border-[#0694A2]"
                    />
                  </div>
                </div>

                {/* Optional image upload */}
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F3ECFF] text-[#6B3FE8] text-xs font-bold cursor-pointer hover:bg-[#E4D8FF]">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{isKm ? 'បញ្ចូលរូបភាព' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          setEditingGame((prev) => ({
                            ...prev,
                            questions: prev.questions.map((item) =>
                              item.id === q.id
                                ? { ...item, imageUrl: String(reader.result) }
                                : item
                            ),
                          }));
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                  {q.imageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingGame((prev) => ({
                          ...prev,
                          questions: prev.questions.map((item) =>
                            item.id === q.id ? { ...item, imageUrl: undefined } : item
                          ),
                        }))
                      }
                      className="text-xs font-semibold text-rose-500 hover:underline cursor-pointer"
                    >
                      {isKm ? 'ដករូបចេញ' : 'Remove image'}
                    </button>
                  )}
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                setEditingGame((prev) => ({
                  ...prev,
                  questions: [
                    ...prev.questions,
                    { id: createBaamboozleId('q'), prompt: '', answer: '', points: 15 },
                  ],
                }))
              }
              className="w-full py-3.5 rounded-2xl border-2 border-dashed border-[#7B4EFF]/50 text-[#6B3FE8] font-extrabold text-sm hover:bg-white cursor-pointer"
            >
              + {isKm ? 'បន្ថែមសំណួរ' : 'Add Question Tile'}
            </button>
          </div>
        </section>
      )}

      {/* ── VIEW 4: LIVE ONE-SCREEN BOARD (MATCHING SCREENSHOTS 3, 4, 5) ─ */}
      {view === 'play' && activeGame && (
        <section className="flex-1 max-w-[1160px] w-full mx-auto px-3 sm:px-6 py-5 sm:py-8 flex flex-col justify-center">
          {/* Outer signature purple game frame matching screenshots 3, 4, 5 */}
          <div className="w-full rounded-[28px] border-[8px] sm:border-[12px] border-[#7B4EFF] bg-[#EFEFEF] shadow-2xl overflow-hidden flex flex-col min-h-[540px]">
            {/* Golden Scoreboard Bar (#F7C552) */}
            <div className="relative bg-[#F7C552] px-4 sm:px-8 py-3 flex items-center justify-between gap-3 border-b-2 border-[#E3B23C]">
              <div className="flex-1 flex items-center justify-around gap-2 sm:gap-4">
                {teams.map((team, idx) => {
                  const isActive = idx === turnIndex && !gameFinished;
                  return (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => setTurnIndex(idx)}
                      className="flex flex-col items-center cursor-pointer transition-transform active:scale-95"
                      title={isKm ? 'ចុចដើម្បីប្តូរវេនក្រុម' : 'Click to set active turn'}
                    >
                      <span
                        className={`px-3 sm:px-5 py-1 rounded-md font-display font-black text-base sm:text-xl whitespace-nowrap transition-colors ${
                          isActive
                            ? 'bg-[#0694A2] text-white shadow-sm'
                            : 'text-[#3B3328]'
                        }`}
                      >
                        {team.name}
                      </span>
                      <span className="font-mono font-black tabular-nums text-2xl sm:text-3xl text-[#2F2A22] mt-0.5 leading-none">
                        {team.score}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right circular orange icon controls matching screenshots */}
              <div className="flex flex-col gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setView('games')}
                  title={isKm ? 'ចាកចេញ' : 'Exit Game'}
                  className="w-7 h-7 rounded-full bg-[#FF9F43] hover:bg-[#F58B27] text-white flex items-center justify-center shadow-sm cursor-pointer"
                >
                  <X className="w-4 h-4 stroke-[3]" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowScoreEditor(true)}
                  title={isKm ? 'កែពិន្ទុ' : 'Edit Scores'}
                  className="w-7 h-7 rounded-full bg-[#FF9F43] hover:bg-[#F58B27] text-white flex items-center justify-center shadow-sm cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSoundEnabled((v) => !v)}
                  title={isKm ? 'សំឡេង' : 'Toggle Sound'}
                  className="w-7 h-7 rounded-full bg-[#FF9F43] hover:bg-[#F58B27] text-white flex items-center justify-center shadow-sm cursor-pointer"
                >
                  {soundEnabled ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Stage Body: Tile Grid, Active Question Card, Power-Up Card, or Podium */}
            <div className="flex-1 p-4 sm:p-6 flex flex-col justify-center">
              {gameFinished ? (
                /* ── VICTORY PODIUM ── */
                <div className="max-w-xl mx-auto w-full bg-white rounded-2xl shadow-lg p-6 sm:p-8 text-center space-y-6">
                  <div className="w-16 h-16 mx-auto rounded-full bg-[#FFC800]/25 text-[#D97706] flex items-center justify-center">
                    <Trophy className="w-9 h-9" />
                  </div>
                  <div>
                    <h2 className="font-display font-black text-3xl text-[#2D1B69]">
                      {isKm ? 'អបអរសាទរអ្នកឈ្នះ!' : 'Game Complete!'}
                    </h2>
                    <p className="text-sm font-bold text-[#0694A2] mt-1">
                      {rankedTeams[0]?.name} — {rankedTeams[0]?.score} pts
                    </p>
                  </div>
                  <div className="space-y-2.5">
                    {rankedTeams.map((t, rank) => (
                      <div
                        key={t.id}
                        className={`flex items-center justify-between px-4 py-3 rounded-xl font-bold ${
                          rank === 0
                            ? 'bg-[#FFC800] text-[#2D1B69]'
                            : 'bg-[#F3ECFF] text-[#4B28B5]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <span className="font-mono font-black">#{rank + 1}</span>
                          <span>{t.name}</span>
                        </span>
                        <span className="font-mono font-black text-xl tabular-nums">
                          {t.score}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        buildBoardAndStart(
                          activeGame,
                          teamCount,
                          gameMode,
                          gridSize,
                          shuffleTiles
                        )
                      }
                      className="px-6 py-3 rounded-full bg-[#7B4EFF] hover:bg-[#6538EB] text-white font-extrabold text-sm inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{isKm ? 'លេងម្តងទៀត' : 'Play Again'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setView('games')}
                      className="px-6 py-3 rounded-full bg-white border-2 border-[#D8C8FF] text-[#4B28B5] font-extrabold text-sm cursor-pointer"
                    >
                      {isKm ? 'ជ្រើសហ្គេមផ្សេង' : 'Pick Another Game'}
                    </button>
                  </div>
                </div>
              ) : activeTile ? (
                /* ── ACTIVE QUESTION OR POWER-UP CARD (MATCHING SCREENSHOTS 3 & 5) ── */
                activeTile.kind === 'question' && activeTile.question ? (
                  <div className="max-w-3xl w-full mx-auto space-y-4">
                    <div className="rounded-xl overflow-hidden shadow-lg bg-white">
                      {/* Vivid blue tile number bar */}
                      <div className="bg-[#1D7BE8] text-white px-4 py-2 flex items-center justify-between">
                        <span className="text-xs font-bold opacity-85 font-mono">
                          +{activeTile.question.points} pts
                        </span>
                        <span className="font-display font-black text-xl text-[#FFC800] font-mono tabular-nums">
                          {activeTile.number}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTile(null);
                            setAnswerRevealed(false);
                          }}
                          className="p-1 rounded hover:bg-white/20 cursor-pointer"
                          aria-label="Close card"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Question Body */}
                      <div className="px-6 py-8 sm:py-10 text-center space-y-5">
                        {activeTile.question.imageUrl && (
                          <div className="max-w-md mx-auto rounded-xl overflow-hidden shadow-sm border border-slate-200 bg-slate-50">
                            <img
                              src={activeTile.question.imageUrl}
                              alt="Question illustration"
                              referrerPolicy="no-referrer"
                              className="w-full max-h-60 object-cover"
                            />
                          </div>
                        )}
                        <div className="font-serif font-bold text-2xl sm:text-4xl text-[#2D2D2D] leading-snug">
                          <MathText text={activeTile.question.prompt} />
                        </div>
                      </div>
                    </div>

                    {/* Revealed Answer Card (matching screenshot 3) */}
                    {answerRevealed ? (
                      <>
                        <div className="rounded-xl bg-white shadow-md px-6 py-4 text-center">
                          <div className="font-serif font-bold text-2xl sm:text-3xl text-[#0694A2]">
                            <MathText text={activeTile.question.answer} />
                          </div>
                        </div>
                        <div className="flex items-center justify-center gap-4 pt-1">
                          <button
                            type="button"
                            onClick={() => handleScoreQuestion(false)}
                            className="min-w-[130px] px-7 py-3 rounded-full bg-[#F5495C] hover:bg-[#E03549] text-white font-extrabold text-base shadow-[0_4px_0_#C82337] active:translate-y-0.5 cursor-pointer"
                          >
                            {isKm ? '✗ ខុស (Oops!)' : 'Oops!'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleScoreQuestion(true)}
                            className="min-w-[130px] px-7 py-3 rounded-full bg-[#08C48C] hover:bg-[#05A877] text-white font-extrabold text-base shadow-[0_4px_0_#04835D] active:translate-y-0.5 cursor-pointer"
                          >
                            {isKm ? '✓ ត្រូវ (Okay!)' : 'Okay!'}
                          </button>
                        </div>
                      </>
                    ) : (
                      /* Blue Check button (matching screenshot 5) */
                      <div className="flex justify-center pt-1">
                        <button
                          type="button"
                          onClick={handleRevealAnswer}
                          className="min-w-[150px] px-8 py-3 rounded-full bg-[#1D7BE8] hover:bg-[#1668C7] text-white font-extrabold text-base shadow-[0_4px_0_#13529E] inline-flex items-center justify-center gap-2 active:translate-y-0.5 cursor-pointer"
                        >
                          <Search className="w-4 h-4 stroke-[3]" />
                          <span>{isKm ? 'ពិនិត្យចម្លើយ' : 'Check'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  /* ── POWER-UP SURPRISE CARD ── */
                  activeTile.powerUp && (
                    <div className="max-w-lg w-full mx-auto rounded-2xl overflow-hidden shadow-xl bg-white text-center">
                      <div
                        className="px-6 py-4 text-white flex items-center justify-between"
                        style={{ backgroundColor: activeTile.powerUp.color }}
                      >
                        <span className="font-mono font-bold text-sm">
                          #{activeTile.number}
                        </span>
                        <span className="font-display font-black text-lg uppercase tracking-wide">
                          Power-Up!
                        </span>
                        <span className="w-5" />
                      </div>
                      <div className="p-8 space-y-5">
                        <div
                          className="w-20 h-20 mx-auto rounded-2xl flex items-center justify-center text-white shadow-md"
                          style={{ backgroundColor: activeTile.powerUp.color }}
                        >
                          {activeTile.powerUp.type === 'swap' ? (
                            <Repeat className="w-10 h-10" />
                          ) : activeTile.powerUp.type === 'give15' ? (
                            <Gift className="w-10 h-10" />
                          ) : (
                            <Zap className="w-10 h-10" />
                          )}
                        </div>
                        <div>
                          <h3 className="font-display font-black text-3xl text-[#2D1B69]">
                            {isKm ? activeTile.powerUp.titleKm : activeTile.powerUp.title}
                          </h3>
                          <p className="text-sm font-semibold text-[#584B7A] mt-1.5">
                            {isKm ? activeTile.powerUp.descKm : activeTile.powerUp.desc}
                          </p>
                        </div>

                        {activeTile.powerUp.needsTargetTeam ? (
                          <div className="space-y-2.5 pt-2">
                            <div className="text-xs font-bold uppercase tracking-wide text-[#6B5B95]">
                              {isKm ? 'ជ្រើសរើសក្រុមគោលដៅ៖' : 'Choose a team:'}
                            </div>
                            <div className="flex flex-wrap justify-center gap-2.5">
                              {teams.map((t, idx) =>
                                idx === turnIndex ? null : (
                                  <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => handleApplyPowerUp(idx)}
                                    className="px-5 py-2.5 rounded-xl bg-[#7B4EFF] hover:bg-[#6538EB] text-white font-bold text-sm cursor-pointer"
                                  >
                                    {t.name} ({t.score})
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleApplyPowerUp()}
                            className="px-8 py-3 rounded-full bg-[#08C48C] hover:bg-[#059669] text-white font-extrabold text-base shadow-[0_4px_0_#04835D] cursor-pointer"
                          >
                            {isKm ? 'យល់ព្រម!' : 'Apply!'}
                          </button>
                        )}
                      </div>
                    </div>
                  )
                )
              ) : (
                /* ── COLORFUL NUMBERED / STICKER TILE BOARD (MATCHING SCREENSHOT 4) ── */
                <div className={`grid ${gridColsClass} gap-3 sm:gap-4 h-full`}>
                  {tiles.map((tile) => (
                    <button
                      key={tile.number}
                      type="button"
                      disabled={tile.revealed}
                      onClick={() => handlePickTile(tile)}
                      style={{ backgroundColor: tile.color }}
                      className={`relative min-h-[110px] sm:min-h-[132px] rounded-2xl shadow-[0_5px_0_rgba(0,0,0,0.16)] flex items-center justify-center transition-transform ${
                        tile.revealed
                          ? 'opacity-90 cursor-default'
                          : 'hover:scale-[1.03] active:scale-[0.98] cursor-pointer'
                      }`}
                    >
                      {tile.revealed ? (
                        <TileSticker index={tile.stickerIndex} />
                      ) : (
                        <span className="font-display font-black text-4xl sm:text-5xl text-white drop-shadow-[0_2px_0_rgba(0,0,0,0.2)] tabular-nums">
                          {tile.number}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
              {powerUpMessage && (
                <div className="text-center text-sm font-bold text-[#7B4EFF] mt-3">
                  {powerUpMessage}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ── MODAL: PRE-GAME SETUP ────────────────────────────────────── */}
      {setupGame && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setSetupGame(null)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden text-[#2D1B69]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#7B4EFF] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-display font-black text-xl">{setupGame.title}</h3>
                <p className="text-xs text-white/80">
                  {setupGame.questions.length} {isKm ? 'សំណួរ' : 'questions'} · {setupGame.code}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSetupGame(null)}
                className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-5">
              {/* Team Count */}
              <div className="space-y-2">
                <label className="text-xs font-extrabold uppercase tracking-wide text-[#6B5B95]">
                  {isKm ? 'ចំនួនក្រុម' : 'Teams'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {([2, 3, 4] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setTeamCount(n)}
                      className={`py-2.5 rounded-xl font-black text-sm cursor-pointer ${
                        teamCount === n
                          ? 'bg-[#FFC800] text-[#2D1B69] shadow-[0_3px_0_#D9A500]'
                          : 'bg-[#F3ECFF] text-[#6B3FE8]'
                      }`}
                    >
                      {n} {isKm ? 'ក្រុម' : 'Teams'}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {Array.from({ length: teamCount }).map((_, idx) => (
                    <input
                      key={idx}
                      type="text"
                      value={teamDraftNames[idx]}
                      onChange={(e) => {
                        const copy = [...teamDraftNames];
                        copy[idx] = e.target.value;
                        setTeamDraftNames(copy);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#D8C8FF] text-xs font-bold focus:outline-none focus:border-[#7B4EFF]"
                    />
                  ))}
                </div>
              </div>

              {/* Game Mode */}
              <div className="space-y-2">
                <label className="text-xs font-extrabold uppercase tracking-wide text-[#6B5B95]">
                  {isKm ? 'ទម្រង់លេង' : 'Mode'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'classic' as BaamboozleMode, label: isKm ? 'Classic' : 'Classic' },
                    { id: 'jr' as BaamboozleMode, label: isKm ? 'Classic Jr' : 'Classic Jr' },
                    { id: 'quiz' as BaamboozleMode, label: isKm ? 'សំណួរសុទ្ធ' : 'Quiz Only' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setGameMode(m.id)}
                      className={`py-2.5 rounded-xl font-bold text-xs cursor-pointer ${
                        gameMode === m.id
                          ? 'bg-[#0694A2] text-white'
                          : 'bg-[#F3ECFF] text-[#584B7A]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grid Size */}
              <div className="space-y-2">
                <label className="text-xs font-extrabold uppercase tracking-wide text-[#6B5B95]">
                  {isKm ? 'ចំនួនក្រឡា' : 'Grid Size'}
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {([9, 12, 16, 24] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setGridSize(sz)}
                      className={`py-2 rounded-xl font-mono font-black text-sm cursor-pointer ${
                        gridSize === sz
                          ? 'bg-[#1D7BE8] text-white'
                          : 'bg-[#F3ECFF] text-[#584B7A]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-sm font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shuffleTiles}
                    onChange={(e) => setShuffleTiles(e.target.checked)}
                    className="accent-[#7B4EFF] w-4 h-4"
                  />
                  <span>{isKm ? 'ច្របល់ក្រឡា' : 'Shuffle tiles'}</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    buildBoardAndStart(setupGame, teamCount, gameMode, gridSize, shuffleTiles)
                  }
                  className="px-8 py-3 rounded-full bg-[#08C48C] hover:bg-[#059669] text-white font-black text-base shadow-[0_4px_0_#04835D] cursor-pointer"
                >
                  {isKm ? 'ចាប់ផ្តើម!' : 'Play!'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: SCORE EDITOR (✎) ─────────────────────────────────── */}
      {showScoreEditor && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setShowScoreEditor(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden text-[#2D1B69]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#F7C552] px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-display font-black text-lg">
                {isKm ? 'កែប្រែពិន្ទុ & ឈ្មោះក្រុម' : 'Edit Team Scores'}
              </h3>
              <button
                type="button"
                onClick={() => setShowScoreEditor(false)}
                className="p-1 rounded hover:bg-black/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              {teams.map((team, idx) => (
                <div
                  key={team.id}
                  className="flex items-center gap-2 bg-[#FAF7FF] border border-[#E4D8FF] rounded-xl p-2.5"
                >
                  <input
                    type="text"
                    value={team.name}
                    onChange={(e) =>
                      setTeams((prev) =>
                        prev.map((t, i) => (i === idx ? { ...t, name: e.target.value } : t))
                      )
                    }
                    className="flex-1 min-w-0 px-2 py-1 text-sm font-bold bg-white border border-[#D8C8FF] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setTeams((prev) =>
                        prev.map((t, i) =>
                          i === idx ? { ...t, score: Math.max(0, t.score - 5) } : t
                        )
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 font-black text-xs cursor-pointer"
                  >
                    -5
                  </button>
                  <input
                    type="number"
                    value={team.score}
                    onChange={(e) =>
                      setTeams((prev) =>
                        prev.map((t, i) =>
                          i === idx ? { ...t, score: Number(e.target.value) || 0 } : t
                        )
                      )
                    }
                    className="w-16 text-center py-1 font-mono font-black text-sm border border-[#D8C8FF] rounded-lg bg-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setTeams((prev) =>
                        prev.map((t, i) => (i === idx ? { ...t, score: t.score + 5 } : t))
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-700 font-black text-xs cursor-pointer"
                  >
                    +5
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setShowScoreEditor(false)}
                className="w-full py-2.5 rounded-xl bg-[#7B4EFF] text-white font-extrabold text-sm cursor-pointer"
              >
                {isKm ? 'រួចរាល់' : 'Done'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: STANDALONE QR CODE & SHARE LINK ───────────────────── */}
      {shareGame && !showProjectorQr && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShareGame(null)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden text-[#2D1B69]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#FFC800] px-5 py-4 flex items-center justify-between border-b border-[#EAB600]">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-[#7B4EFF]" />
                <h3 className="font-display font-black text-base">
                  {isKm ? 'Link & QR ដាច់ដោយឡែក' : 'Share Baamboozle Link & QR'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShareGame(null)}
                className="p-1 rounded hover:bg-black/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-center">
              <div>
                <select
                  value={shareGame.id}
                  onChange={(e) => {
                    const g = allGames.find((x) => x.id === e.target.value);
                    if (g) {
                      setShareGame(g);
                      setCopiedLink(false);
                    }
                  }}
                  className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-[#D8C8FF] bg-[#FAF7FF]"
                >
                  {allGames.map((g) => (
                    <option key={g.id} value={g.id}>
                      [{g.code}] {g.title}
                    </option>
                  ))}
                </select>
              </div>
              {isSharePrivate && (
                <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-left text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    {isKm
                      ? 'តំណ ais-dev ជា Private Preview។ សូមបិទភ្ជាប់ Link សាធារណៈ (ais-pre-...) ខាងក្រោម។'
                      : 'Private preview URL detected. Paste your shared/published public URL below.'}
                  </span>
                </div>
              )}
              <div className="text-3xl font-mono font-black tracking-[0.18em] text-[#7B4EFF]">
                {shareGame.code}
              </div>
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="Baamboozle QR"
                  className="w-48 h-48 mx-auto rounded-2xl border-2 border-[#E4D8FF] p-2 bg-white"
                />
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={activeShareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 px-3 py-2 text-xs font-mono bg-[#FAF7FF] border border-[#D8C8FF] rounded-lg"
                />
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(activeShareUrl).then(() => {
                      setCopiedLink(true);
                      onNotify(isKm ? 'បានចម្លង Link!' : 'Link copied!');
                      setTimeout(() => setCopiedLink(false), 1800);
                    });
                  }}
                  className="px-3 py-2 rounded-lg bg-[#7B4EFF] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? (isKm ? 'រួច' : 'Copied') : isKm ? 'ចម្លង' : 'Copy'}</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPoster}
                  className="py-2 px-2 rounded-xl bg-[#FFC800] text-[#2D1B69] text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isKm ? 'ទាញយក' : 'PNG'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowProjectorQr(true)}
                  className="py-2 px-2 rounded-xl bg-[#F3ECFF] text-[#6B3FE8] text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>{isKm ? 'បញ្ចាំងធំ' : 'Project'}</span>
                </button>
                <a
                  href={activeShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-2 rounded-xl border border-[#D8C8FF] text-[#4B28B5] text-xs font-extrabold inline-flex items-center justify-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{isKm ? 'បើក' : 'Open'}</span>
                </a>
              </div>
              <div className="space-y-1 text-left pt-2 border-t border-[#F0E6FF]">
                <label className="flex items-center gap-1 text-[11px] font-bold text-[#6B5B95]">
                  <Globe className="w-3 h-3" />
                  <span>{isKm ? 'Public App URL' : 'Public App URL'}</span>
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
                  className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-[#D8C8FF]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── FULLSCREEN PROJECTOR QR POSTER ───────────────────────────── */}
      {shareGame && showProjectorQr && (
        <div className="fixed inset-0 z-[60] bg-[#FFC800] text-[#2D1B69] flex flex-col items-center justify-center p-6 text-center">
          <button
            type="button"
            onClick={() => setShowProjectorQr(false)}
            className="absolute top-5 right-5 px-4 py-2 rounded-full bg-[#7B4EFF] text-white text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Minimize2 className="w-4 h-4" />
            <span>{isKm ? 'បិទ' : 'Exit'}</span>
          </button>
          <div className="text-4xl font-display font-black text-[#7B4EFF]">Baamboozle</div>
          <h2 className="font-display font-black text-3xl sm:text-5xl mt-3">{shareGame.title}</h2>
          <div className="mt-6 bg-white rounded-3xl p-5 shadow-2xl">
            {qrDataUrl && <img src={qrDataUrl} alt="QR" className="w-72 h-72 sm:w-80 sm:h-80" />}
          </div>
          <div className="mt-5 text-5xl sm:text-6xl font-mono font-black tracking-[0.2em] text-[#7B4EFF]">
            {shareGame.code}
          </div>
        </div>
      )}

      {/* ── MATHTYPE MODAL FOR EDITOR ────────────────────────────────── */}
      {mathTarget && (
        <MathTypeModal
          language={isKm ? 'km' : 'en'}
          targetLabel={isKm ? 'Baamboozle — រូបមន្ត' : 'Baamboozle Formula'}
          onInsertInline={(latex) => insertMath(latex, false)}
          onInsertDisplay={(latex) => insertMath(latex, true)}
          onClose={() => setMathTarget(null)}
        />
      )}
    </div>
  );
};
