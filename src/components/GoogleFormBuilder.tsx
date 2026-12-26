import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Bold,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GripHorizontal,
  Image as ImageIcon,
  Italic,
  Link2,
  LogIn,
  LogOut,
  Mail,
  Orbit,
  Palette,
  Pencil,
  Play,
  Plus,
  QrCode,
  Redo2,
  RemoveFormatting,
  Send,
  Sigma,
  Star,
  Trash2,
  Type,
  Underline,
  Undo2,
  Upload,
  WifiOff,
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
  FORM_CONSTRAINTS,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../lib/firebase';
import {
  DEFAULT_FORM_SETTINGS,
  EmailMode,
  FORM_BANNERS,
  FORM_THEMES,
  FormBannerId,
  FormDraft,
  FormGraphSpec,
  FormQuestion,
  FormQuestionType,
  FormResponseRecord,
  FormSettings,
  FormThemeId,
  GeometryShapeId,
  GraphMode,
  createFormId,
  generateFormCode,
  getFormTemplates,
  getFormTheme,
  getStarterExitTicket,
} from '../data/formPresets';
import { WheelSettings } from '../types/wheel';
import { downloadTextFile } from '../utils/share';
import { playAssignChime, playWinFanfare } from '../utils/audio';
import {
  exportFormToExcel,
  exportFormToWord,
  importQuestionsFromFile,
} from '../utils/formImportExport';
import { FormBannerSvg } from './forms/FormBannerSvg';
import { MathFormula, MathText, hasLatexMath, normalizeLatexSnippet } from './forms/MathText';
import { MathTypeModal } from './forms/MathTypeModal';
import { GraphCanvasPreview } from './forms/GraphCanvasPreview';
import { GraphPlotterModal } from './forms/GraphPlotterModal';

interface GoogleFormBuilderProps {
  settings: WheelSettings;
  initialFormCode?: string | null;
  onNotify: (msg: string) => void;
}

type BuilderTab = 'questions' | 'responses' | 'settings';
type ResponseViewMode = 'summary' | 'individual';

const STORAGE_LOCAL_DRAFT_KEY = 'pw_form_draft_v1';
const STORAGE_LOCAL_RESPONSES_PREFIX = 'pw_form_responses_';
const STORAGE_PUBLIC_URL_KEY = 'pw_menti_public_url_v1';

function isPrivatePreviewUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname.includes('ais-dev-') ||
      parsed.hostname.includes('aistudio.google.com') ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

function getDefaultBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}${window.location.pathname}`;
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

function buildSafeFilename(title: string, ext: string): string {
  const cleaned = title
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${cleaned || 'exit-ticket'}.${ext}`;
}

function sanitizeGraphForFirestore(graph?: FormGraphSpec | null): FormGraphSpec | undefined {
  if (!graph) return undefined;
  const validMode: GraphMode =
    graph.mode === '3d' || graph.mode === 'geometry' ? graph.mode : '2d';
  const validShapes: GeometryShapeId[] = [
    'right_triangle',
    'triangle',
    'circle',
    'rectangle',
    'trapezoid',
    'cube',
    'cylinder',
    'cone',
    'sphere',
    'pyramid',
  ];
  return {
    mode: validMode,
    xMin: Number.isFinite(graph.xMin) ? graph.xMin : -7,
    xMax: Number.isFinite(graph.xMax) ? graph.xMax : 7,
    yMin: Number.isFinite(graph.yMin) ? graph.yMin : -6,
    yMax: Number.isFinite(graph.yMax) ? graph.yMax : 6,
    showGrid: graph.showGrid !== false,
    functions: (graph.functions || []).slice(0, 6).map((fn, i) => ({
      id: (fn.id || `fn_${i}`).slice(0, 40),
      expr: (fn.expr || '').slice(0, 120),
      color: (fn.color || '#2532F0').slice(0, 24),
    })),
    points: (graph.points || []).slice(0, 10).map((pt, i) => ({
      id: (pt.id || `pt_${i}`).slice(0, 40),
      x: Number.isFinite(pt.x) ? pt.x : 0,
      y: Number.isFinite(pt.y) ? pt.y : 0,
      label: (pt.label || 'P').slice(0, 32),
      color: (pt.color || '#059669').slice(0, 24),
      dashed: Boolean(pt.dashed),
    })),
    surfaceExpr: (graph.surfaceExpr || 'sin(sqrt(x^2 + y^2))').slice(0, 120),
    rotX: Number.isFinite(graph.rotX) ? graph.rotX : 0.65,
    rotZ: Number.isFinite(graph.rotZ) ? graph.rotZ : 0.72,
    geometryShape: validShapes.includes(graph.geometryShape)
      ? graph.geometryShape
      : 'right_triangle',
    geoLabelA: (graph.geoLabelA || '').slice(0, 32),
    geoLabelB: (graph.geoLabelB || '').slice(0, 32),
    geoLabelC: (graph.geoLabelC || '').slice(0, 32),
    geoLabelH: (graph.geoLabelH || '').slice(0, 32),
    geoTitle: (graph.geoTitle || '').slice(0, 60),
  };
}

function sanitizeQuestionsForFirestore(questions: FormQuestion[]) {
  return questions.slice(0, FORM_CONSTRAINTS.MAX_QUESTIONS).map((q) => {
    const cleanGraph = sanitizeGraphForFirestore(q.graph);
    const item: Record<string, unknown> = {
      id: q.id.slice(0, 64),
      prompt: (q.prompt || 'Untitled question').slice(0, FORM_CONSTRAINTS.QUESTION_PROMPT_MAX),
      description: (q.description || '').slice(0, 200),
      type: q.type,
      required: Boolean(q.required),
      options: (q.options || [])
        .map((o) => o.trim().slice(0, FORM_CONSTRAINTS.OPTION_MAX))
        .filter(Boolean)
        .slice(0, FORM_CONSTRAINTS.MAX_OPTIONS),
      scaleLowLabel: (q.scaleLowLabel || '').slice(0, 60),
      scaleHighLabel: (q.scaleHighLabel || '').slice(0, 60),
    };
    if (q.mathLatex && q.mathLatex.trim()) {
      item.mathLatex = q.mathLatex.trim().slice(0, 400);
    }
    if (cleanGraph) {
      item.graph = cleanGraph;
    }
    return item;
  });
}

function normalizeRemoteQuestions(raw: unknown): FormQuestion[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const rawGraph =
        item.graph && typeof item.graph === 'object'
          ? sanitizeGraphForFirestore(item.graph as FormGraphSpec)
          : undefined;
      return {
        id: typeof item.id === 'string' && item.id ? item.id : `q_${idx}`,
        prompt: typeof item.prompt === 'string' ? item.prompt : `Question ${idx + 1}`,
        description: typeof item.description === 'string' ? item.description : '',
        type: (['short', 'paragraph', 'mcq', 'checkbox', 'dropdown', 'scale'].includes(
          String(item.type)
        )
          ? String(item.type)
          : 'short') as FormQuestionType,
        required: Boolean(item.required),
        options: Array.isArray(item.options)
          ? item.options.map((o) => String(o)).filter(Boolean)
          : [],
        scaleLowLabel: typeof item.scaleLowLabel === 'string' ? item.scaleLowLabel : '',
        scaleHighLabel: typeof item.scaleHighLabel === 'string' ? item.scaleHighLabel : '',
        ...(typeof item.mathLatex === 'string' && item.mathLatex.trim()
          ? { mathLatex: item.mathLatex }
          : {}),
        ...(rawGraph ? { graph: rawGraph } : {}),
      };
    });
}

const QUESTION_TYPE_LABELS: Record<FormQuestionType, { en: string; km: string }> = {
  short: { en: 'Short answer', km: 'ចម្លើយខ្លី' },
  paragraph: { en: 'Paragraph', km: 'ចម្លើយវែង (កថាខណ្ឌ)' },
  mcq: { en: 'Multiple choice', km: 'ពហុជ្រើសរើស (១ ចម្លើយ)' },
  checkbox: { en: 'Checkboxes', km: 'ធីកច្រើនជម្រើស' },
  dropdown: { en: 'Dropdown', km: 'បញ្ជីទម្លាក់ចុះ' },
  scale: { en: 'Linear scale (1–5)', km: 'មាត្រដ្ឋាន (១–៥)' },
};

export const GoogleFormBuilder: React.FC<GoogleFormBuilderProps> = ({
  settings,
  initialFormCode,
  onNotify,
}) => {
  const isKm = settings.language === 'km';
  const templates = useMemo(() => getFormTemplates(settings.language), [settings.language]);

  // Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Draft & history state
  const [draft, setDraft] = useState<FormDraft>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_LOCAL_DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FormDraft;
        if (parsed && Array.isArray(parsed.questions) && parsed.questions.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return getStarterExitTicket(settings.language);
  });
  const [past, setPast] = useState<FormDraft[]>([]);
  const [future, setFuture] = useState<FormDraft[]>([]);

  // Active editor UI state
  const [tab, setTab] = useState<BuilderTab>('questions');
  const [activeCardId, setActiveCardId] = useState<string>('title');
  const [showThemePanel, setShowThemePanel] = useState(false);
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showMathToolbar, setShowMathToolbar] = useState(true);
  const [openSettingsSections, setOpenSettingsSections] = useState({
    responses: false,
    presentation: false,
    formDefaults: false,
    questionDefaults: false,
  });
  const [isPublishing, setIsPublishing] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  // Live vs local responses
  const [responses, setResponses] = useState<FormResponseRecord[]>([]);
  const [responseView, setResponseView] = useState<ResponseViewMode>('summary');
  const [individualIdx, setIndividualIdx] = useState(0);
  const [myPublishedForms, setMyPublishedForms] = useState<
    { id: string; title: string; isOpen: boolean; updatedAt?: Timestamp | null }[]
  >([]);

  // Respondent / preview fill state
  const isDeepLinkRespondent = Boolean(
    initialFormCode &&
      initialFormCode.toLowerCase() !== 'create' &&
      initialFormCode.toLowerCase() !== 'builder' &&
      initialFormCode.toLowerCase() !== 'exit-ticket' &&
      FORM_CONSTRAINTS.ID_REGEX.test(initialFormCode)
  );
  const [previewMode, setPreviewMode] = useState<boolean>(isDeepLinkRespondent);
  const [respondentForm, setRespondentForm] = useState<FormDraft | null>(
    isDeepLinkRespondent ? null : null
  );
  const [loadingRemote, setLoadingRemote] = useState<boolean>(isDeepLinkRespondent);
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [fillAnswers, setFillAnswers] = useState<Record<string, string | string[]>>({});
  const [fillEmail, setFillEmail] = useState<string>('');
  const [fillError, setFillError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // MathType, Graph Plotter & File Import/Image state
  const [mathModalTarget, setMathModalTarget] = useState<{
    questionId: string;
    optionIndex?: number;
  } | null>(null);
  const [graphModalQuestionId, setGraphModalQuestionId] = useState<string | null>(null);
  const [editingPromptId, setEditingPromptId] = useState<string | null>(null);
  const [editingOptionKey, setEditingOptionKey] = useState<string | null>(null);
  const importFileRef = useRef<HTMLInputElement>(null);
  const imageUploadRef = useRef<HTMLInputElement>(null);
  const imageUploadTargetIdRef = useRef<string | null>(null);

  // Public URL / QR state (shared storage key with Menti & Kahoot!)
  const [customPublicUrl, setCustomPublicUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_PUBLIC_URL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [publicUrlInput, setPublicUrlInput] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_PUBLIC_URL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [editingPublicUrl, setEditingPublicUrl] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const themeBtnRef = useRef<HTMLDivElement>(null);
  const templateBtnRef = useRef<HTMLDivElement>(null);

  const activeForm = previewMode && respondentForm ? respondentForm : draft;
  const theme = useMemo(() => getFormTheme(activeForm.themeId), [activeForm.themeId]);

  // Listen to Firebase Auth
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Persist local draft
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LOCAL_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore quota
    }
  }, [draft]);

  // Load local responses when not viewing a live published form
  useEffect(() => {
    if (draft.isLive) return;
    try {
      const raw = localStorage.getItem(`${STORAGE_LOCAL_RESPONSES_PREFIX}${draft.id}`);
      if (raw) {
        const parsed = JSON.parse(raw) as FormResponseRecord[];
        setResponses(Array.isArray(parsed) ? parsed : []);
      } else {
        setResponses([]);
      }
    } catch {
      setResponses([]);
    }
  }, [draft.id, draft.isLive]);

  // Live snapshot of responses when viewing own published form
  useEffect(() => {
    if (!draft.isLive || !user || !authReady) return;
    if (draft.ownerId && draft.ownerId !== user.uid) return;
    const q = query(collection(db, 'forms', draft.id, 'responses'), limit(250));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: FormResponseRecord[] = snap.docs.map((d) => {
          const data = d.data();
          const ts = data.submittedAt as Timestamp | undefined;
          return {
            id: d.id,
            respondentName: typeof data.respondentName === 'string' ? data.respondentName : '',
            respondentEmail: typeof data.respondentEmail === 'string' ? data.respondentEmail : '',
            answers:
              data.answers && typeof data.answers === 'object'
                ? (data.answers as Record<string, string>)
                : {},
            submittedAt: ts ? ts.toMillis() : Date.now(),
          };
        });
        rows.sort((a, b) => b.submittedAt - a.submittedAt);
        setResponses(rows);
      },
      (err) => {
        console.warn('Form responses listener error:', err);
      }
    );
    return () => unsub();
  }, [authReady, draft.id, draft.isLive, draft.ownerId, user]);

  // Load teacher's published forms list when opening Settings tab while signed in
  const loadMyPublishedForms = useCallback(async () => {
    if (!user) return;
    try {
      const q = query(
        collection(db, 'forms'),
        where('ownerId', '==', user.uid),
        limit(30)
      );
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          title: typeof data.title === 'string' ? data.title : d.id,
          isOpen: Boolean(data.isOpen),
          updatedAt: data.updatedAt as Timestamp | undefined,
        };
      });
      list.sort((a, b) => (b.updatedAt?.toMillis() || 0) - (a.updatedAt?.toMillis() || 0));
      setMyPublishedForms(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'forms');
    }
  }, [user]);

  useEffect(() => {
    if (tab === 'settings' && user && authReady) {
      void loadMyPublishedForms();
    }
  }, [authReady, loadMyPublishedForms, tab, user]);

  // Load remote form if opened via ?form=CODE
  useEffect(() => {
    if (!isDeepLinkRespondent || !initialFormCode) return;
    const code = initialFormCode.toUpperCase();
    let cancelled = false;
    setLoadingRemote(true);
    setRemoteError(null);
    getDoc(doc(db, 'forms', code))
      .then((snap) => {
        if (cancelled) return;
        if (!snap.exists()) {
          setRemoteError(
            isKm
              ? `រកមិនឃើញទម្រង់លេខកូដ "${code}" ទេ។ សូមពិនិត្យលីងម្តងទៀត។`
              : `Form "${code}" was not found. Please check the link.`
          );
          setLoadingRemote(false);
          return;
        }
        const data = snap.data();
        const loaded: FormDraft = {
          id: snap.id,
          title: typeof data.title === 'string' ? data.title : 'Form',
          description: typeof data.description === 'string' ? data.description : '',
          themeId: (['forest', 'purple', 'blue', 'teal', 'amber'].includes(String(data.themeId))
            ? String(data.themeId)
            : 'forest') as FormThemeId,
          bannerId: (['mountain', 'classroom', 'ocean', 'minimal'].includes(String(data.bannerId))
            ? String(data.bannerId)
            : 'mountain') as FormBannerId,
          confirmationMessage:
            typeof data.confirmationMessage === 'string'
              ? data.confirmationMessage
              : 'Your response has been recorded.',
          isOpen: Boolean(data.isOpen),
          emailMode: (['none', 'optional', 'required'].includes(String(data.emailMode))
            ? String(data.emailMode)
            : 'none') as EmailMode,
          settings:
            data.settings && typeof data.settings === 'object'
              ? { ...DEFAULT_FORM_SETTINGS, ...(data.settings as FormSettings) }
              : { ...DEFAULT_FORM_SETTINGS },
          questions: normalizeRemoteQuestions(data.questions),
          isLive: true,
          ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
        };
        setRespondentForm(loaded);
        setPreviewMode(true);
        setLoadingRemote(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn('Error loading remote form:', err);
        setRemoteError(
          isKm
            ? 'មិនអាចទាញទិន្នន័យទម្រង់បានទេ។ សូមព្យាយាមម្តងទៀត។'
            : 'Could not load this form right now. Please try again.'
        );
        setLoadingRemote(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialFormCode, isDeepLinkRespondent, isKm]);

  // Close popovers on outside click
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (themeBtnRef.current && !themeBtnRef.current.contains(e.target as Node)) {
        setShowThemePanel(false);
      }
      if (templateBtnRef.current && !templateBtnRef.current.contains(e.target as Node)) {
        setShowTemplateMenu(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  // Shareable URL & QR code generation
  const effectiveBaseUrl = useMemo(() => {
    const cleaned = customPublicUrl.trim().replace(/\/+$/, '');
    if (cleaned) {
      try {
        const parsed = new URL(cleaned.startsWith('http') ? cleaned : `https://${cleaned}`);
        return `${parsed.origin}${parsed.pathname}`;
      } catch {
        // Fallback
      }
    }
    return getDefaultBaseUrl();
  }, [customPublicUrl]);

  const shareUrl = useMemo(() => {
    const code = draft.isLive ? draft.id : 'exit-ticket';
    if (!effectiveBaseUrl) return `?form=${encodeURIComponent(code)}`;
    const url = new URL(effectiveBaseUrl);
    url.searchParams.set('form', code);
    return url.toString();
  }, [draft.id, draft.isLive, effectiveBaseUrl]);

  const isCurrentUrlPrivate = useMemo(() => isPrivatePreviewUrl(shareUrl), [shareUrl]);

  useEffect(() => {
    if (!showShareModal && !draft.isLive) return;
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 480,
      margin: 2,
      color: { dark: '#181C16', light: '#FFFFFF' },
    })
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [draft.isLive, shareUrl, showShareModal]);

  // History-aware draft updater
  const updateDraft = useCallback(
    (updater: (prev: FormDraft) => FormDraft, recordHistory = true) => {
      setDraft((prev) => {
        const next = updater(prev);
        if (recordHistory) {
          setPast((h) => [...h.slice(-24), prev]);
          setFuture([]);
        }
        return next;
      });
    },
    []
  );

  const handleUndo = () => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((h) => h.slice(0, -1));
    setFuture((f) => [draft, ...f.slice(0, 24)]);
    setDraft(previous);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((h) => [...h.slice(-24), draft]);
    setDraft(next);
  };

  // Question CRUD
  const handleAddQuestion = (type: FormQuestionType = 'short') => {
    if (draft.questions.length >= FORM_CONSTRAINTS.MAX_QUESTIONS) {
      onNotify(
        isKm
          ? `អាចបន្ថែមសំណួរបានច្រើនបំផុត ${FORM_CONSTRAINTS.MAX_QUESTIONS} សំណួរ`
          : `Maximum ${FORM_CONSTRAINTS.MAX_QUESTIONS} questions per form`
      );
      return;
    }
    const newQ: FormQuestion = {
      id: createFormId(),
      prompt: isKm ? 'សំណួរថ្មី' : 'Question',
      type,
      required: Boolean(draft.settings?.defaultRequired),
      options:
        type === 'mcq' || type === 'checkbox' || type === 'dropdown'
          ? isKm
            ? ['ជម្រើសទី១', 'ជម្រើសទី២']
            : ['Option 1', 'Option 2']
          : [],
      scaleLowLabel: type === 'scale' ? (isKm ? 'ទាប' : 'Low') : undefined,
      scaleHighLabel: type === 'scale' ? (isKm ? 'ខ្ពស់' : 'High') : undefined,
    };
    updateDraft((prev) => {
      const activeIdx = prev.questions.findIndex((q) => q.id === activeCardId);
      const copy = [...prev.questions];
      if (activeIdx >= 0) {
        copy.splice(activeIdx + 1, 0, newQ);
      } else {
        copy.push(newQ);
      }
      return { ...prev, questions: copy };
    });
    setActiveCardId(newQ.id);
    setTab('questions');
    setPreviewMode(false);
  };

  const handleUpdateQuestion = (id: string, patch: Partial<FormQuestion>) => {
    updateDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => {
        if (q.id !== id) return q;
        const merged = { ...q, ...patch };
        if (
          patch.type &&
          (patch.type === 'mcq' || patch.type === 'checkbox' || patch.type === 'dropdown') &&
          merged.options.length === 0
        ) {
          merged.options = isKm ? ['ជម្រើសទី១', 'ជម្រើសទី២'] : ['Option 1', 'Option 2'];
        }
        return merged;
      }),
    }), false);
  };

  const handleDuplicateQuestion = (q: FormQuestion) => {
    if (draft.questions.length >= FORM_CONSTRAINTS.MAX_QUESTIONS) return;
    const copyQ: FormQuestion = {
      ...q,
      id: createFormId(),
      options: [...q.options],
    };
    updateDraft((prev) => {
      const idx = prev.questions.findIndex((item) => item.id === q.id);
      const list = [...prev.questions];
      list.splice(idx + 1, 0, copyQ);
      return { ...prev, questions: list };
    });
    setActiveCardId(copyQ.id);
  };

  const handleDeleteQuestion = (id: string) => {
    if (draft.questions.length <= 1) {
      onNotify(isKm ? 'ទម្រង់ត្រូវមានយ៉ាងហោចណាស់ ១ សំណួរ' : 'A form needs at least 1 question.');
      return;
    }
    updateDraft((prev) => ({
      ...prev,
      questions: prev.questions.filter((q) => q.id !== id),
    }));
    setActiveCardId('title');
  };

  const handleMoveQuestion = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.questions.length) return;
    updateDraft((prev) => {
      const list = [...prev.questions];
      const [moved] = list.splice(idx, 1);
      list.splice(target, 0, moved);
      return { ...prev, questions: list };
    });
  };

  // Sign in / Sign out
  const handleSignIn = async () => {
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onNotify(isKm ? 'បានចូលគណនី Google រួចរាល់!' : 'Signed in with Google!');
    } catch (err) {
      console.warn('Sign-in cancelled or failed:', err);
      onNotify(isKm ? 'មិនអាចចូលគណនី Google បានទេ។' : 'Google sign-in could not be completed.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setMyPublishedForms([]);
    onNotify(isKm ? 'បានចាកចេញពីគណនី។' : 'Signed out.');
  };

  // Publish / Save Live to Firebase Firestore
  const handlePublish = async () => {
    if (!draft.title.trim()) {
      onNotify(isKm ? 'សូមបញ្ចូលចំណងជើងទម្រង់ជាមុនសិន' : 'Please enter a form title first.');
      return;
    }
    if (!user) {
      setIsSigningIn(true);
      try {
        const res = await signInWithPopup(auth, googleProvider);
        setUser(res.user);
        await publishWithUser(res.user);
      } catch {
        // Still open Share modal with local QR preview so teacher never hits a dead end
        setShowShareModal(true);
        onNotify(
          isKm
            ? 'ចូលគណនី Google ដើម្បី Publish Live (ឬចែករំលែកទម្រង់គំរូខាងក្រោម)។'
            : 'Sign in with Google to publish live, or share the template link.'
        );
      } finally {
        setIsSigningIn(false);
      }
      return;
    }
    await publishWithUser(user);
  };

  const publishWithUser = async (activeUser: User) => {
    setIsPublishing(true);
    const isUpdate = draft.isLive && draft.ownerId === activeUser.uid && FORM_CONSTRAINTS.ID_REGEX.test(draft.id);
    const formId = isUpdate ? draft.id : generateFormCode();
    const payload = {
      title: draft.title.trim().slice(0, FORM_CONSTRAINTS.TITLE_MAX),
      description: draft.description.trim().slice(0, FORM_CONSTRAINTS.DESCRIPTION_MAX),
      themeId: draft.themeId,
      bannerId: draft.bannerId,
      confirmationMessage: draft.confirmationMessage.trim().slice(0, FORM_CONSTRAINTS.CONFIRMATION_MAX),
      isOpen: draft.isOpen,
      emailMode: draft.emailMode || 'none',
      settings: {
        ...DEFAULT_FORM_SETTINGS,
        ...(draft.settings || {}),
      },
      questions: sanitizeQuestionsForFirestore(draft.questions),
    };
    try {
      if (isUpdate) {
        await updateDoc(doc(db, 'forms', formId), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'forms', formId), {
          ...payload,
          ownerId: activeUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setDraft((prev) => ({
        ...prev,
        id: formId,
        isLive: true,
        ownerId: activeUser.uid,
      }));
      playWinFanfare(settings.soundPreset, settings.soundVolume);
      setShowShareModal(true);
      onNotify(
        isUpdate
          ? isKm
            ? `បានធ្វើបច្ចុប្បន្នភាពទម្រង់ ${formId} រួចរាល់!`
            : `Updated live form ${formId}!`
          : isKm
            ? `បាន Publish ទម្រង់ ${formId}! ចែករំលែក QR ឬ Link បានហើយ។`
            : `Published form ${formId}! Ready to share QR & Link.`
      );
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, `forms/${formId}`);
    } finally {
      setIsPublishing(false);
    }
  };

  // Load one of the teacher's published forms into the editor
  const handleLoadPublishedForm = async (formId: string) => {
    try {
      const snap = await getDoc(doc(db, 'forms', formId));
      if (!snap.exists()) return;
      const data = snap.data();
      setDraft({
        id: snap.id,
        title: String(data.title || 'Form'),
        description: String(data.description || ''),
        themeId: (['forest', 'purple', 'blue', 'teal', 'amber'].includes(String(data.themeId))
          ? String(data.themeId)
          : 'forest') as FormThemeId,
        bannerId: (['mountain', 'classroom', 'ocean', 'minimal'].includes(String(data.bannerId))
          ? String(data.bannerId)
          : 'mountain') as FormBannerId,
        confirmationMessage: String(data.confirmationMessage || 'Your response has been recorded.'),
        isOpen: Boolean(data.isOpen),
        emailMode: (['none', 'optional', 'required'].includes(String(data.emailMode))
          ? String(data.emailMode)
          : 'none') as EmailMode,
        settings:
          data.settings && typeof data.settings === 'object'
            ? { ...DEFAULT_FORM_SETTINGS, ...(data.settings as FormSettings) }
            : { ...DEFAULT_FORM_SETTINGS },
        questions: normalizeRemoteQuestions(data.questions),
        isLive: true,
        ownerId: String(data.ownerId || ''),
      });
      setTab('questions');
      setPreviewMode(false);
      onNotify(isKm ? `បានបើកទម្រង់ ${formId}` : `Loaded form ${formId}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `forms/${formId}`);
    }
  };

  const handleDeletePublishedForm = async (formId: string) => {
    try {
      await deleteDoc(doc(db, 'forms', formId));
      setMyPublishedForms((prev) => prev.filter((f) => f.id !== formId));
      if (draft.isLive && draft.id === formId) {
        setDraft((prev) => ({ ...prev, isLive: false, id: 'exit-ticket' }));
      }
      onNotify(isKm ? `បានលុបទម្រង់ ${formId}` : `Deleted form ${formId}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `forms/${formId}`);
    }
  };

  // Toggle Open/Closed for live form
  const handleToggleAccepting = async () => {
    const nextOpen = !draft.isOpen;
    updateDraft((prev) => ({ ...prev, isOpen: nextOpen }), false);
    if (draft.isLive && user && draft.ownerId === user.uid) {
      try {
        await updateDoc(doc(db, 'forms', draft.id), {
          isOpen: nextOpen,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `forms/${draft.id}`);
      }
    }
  };

  // Submit response (works both locally in preview and live in Firestore without login!)
  const handleSubmitResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetForm = respondentForm || draft;
    if (!targetForm.isOpen) {
      setFillError(
        isKm
          ? 'ទម្រង់នេះត្រូវបានបិទការទទួលចម្លើយហើយ។'
          : 'This form is no longer accepting responses.'
      );
      return;
    }

    if (targetForm.settings?.limitOneResponse) {
      try {
        if (localStorage.getItem(`pw_form_submitted_${targetForm.id}`) === '1') {
          setFillError(
            isKm
              ? 'អ្នកបានបញ្ជូនចម្លើយរួចរាល់ហើយ (កំណត់ឱ្យឆ្លើយបានតែ ១ ដង)។'
              : 'You have already responded to this form (limited to 1 response).'
          );
          return;
        }
      } catch {
        // Ignore storage errors
      }
    }

    // Validate email when required
    const emailMode: EmailMode = targetForm.emailMode || 'none';
    const cleanEmail = fillEmail.trim().slice(0, 120);
    if (emailMode === 'required') {
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setFillError(
          isKm
            ? 'សូមបញ្ចូលអ៊ីមែល (Email) ឱ្យបានត្រឹមត្រូវ។'
            : 'Please enter a valid email address.'
        );
        return;
      }
    } else if (emailMode === 'optional' && cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFillError(
        isKm
          ? 'ទម្រង់អ៊ីមែល (Email) មិនត្រឹមត្រូវទេ។'
          : 'Please enter a valid email address or leave it blank.'
      );
      return;
    }

    // Validate required fields
    for (const q of targetForm.questions) {
      if (!q.required) continue;
      const val = fillAnswers[q.id];
      const empty =
        val === undefined ||
        (typeof val === 'string' && !val.trim()) ||
        (Array.isArray(val) && val.length === 0);
      if (empty) {
        setFillError(
          isKm
            ? `សូមឆ្លើយសំណួរចាំបាច់៖ "${q.prompt}"`
            : `Please answer the required question: "${q.prompt}"`
        );
        return;
      }
    }

    setFillError(null);
    setIsSubmitting(true);

    const formattedAnswers: Record<string, string> = {};
    let respondentName = '';
    targetForm.questions.forEach((q) => {
      const raw = fillAnswers[q.id];
      const text = Array.isArray(raw)
        ? raw.join(', ')
        : typeof raw === 'string'
          ? raw.trim()
          : '';
      formattedAnswers[q.id] = text.slice(0, FORM_CONSTRAINTS.ANSWER_MAX);
      if (
        !respondentName &&
        text &&
        /name|ឈ្មោះ/i.test(q.prompt)
      ) {
        respondentName = text.slice(0, FORM_CONSTRAINTS.RESPONDENT_NAME_MAX);
      }
    });

    try {
      const responseId = 'r_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      if (targetForm.isLive) {
        const remotePayload: Record<string, unknown> = {
          respondentName,
          answers: formattedAnswers,
          submittedAt: serverTimestamp(),
        };
        if (cleanEmail) {
          remotePayload.respondentEmail = cleanEmail;
        }
        await setDoc(doc(db, 'forms', targetForm.id, 'responses', responseId), remotePayload);
      } else {
        const record: FormResponseRecord = {
          id: responseId,
          respondentName,
          ...(cleanEmail ? { respondentEmail: cleanEmail } : {}),
          answers: formattedAnswers,
          submittedAt: Date.now(),
        };
        const updated = [record, ...responses];
        setResponses(updated);
        try {
          localStorage.setItem(
            `${STORAGE_LOCAL_RESPONSES_PREFIX}${targetForm.id}`,
            JSON.stringify(updated)
          );
        } catch {
          // Ignore quota
        }
      }
      playAssignChime(settings.soundPreset, settings.soundVolume);
      if (targetForm.settings?.limitOneResponse) {
        try {
          localStorage.setItem(`pw_form_submitted_${targetForm.id}`, '1');
        } catch {
          // Ignore quota
        }
      }
      setSubmitted(true);
      setFillAnswers({});
      setFillEmail('');
    } catch (err) {
      if (targetForm.isLive) {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `forms/${targetForm.id}/responses`
        );
      }
      setFillError(
        isKm
          ? 'មិនអាចបញ្ជូនចម្លើយបានទេ។ សូមព្យាយាមម្តងទៀត។'
          : 'Could not submit response. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete single response
  const handleDeleteResponse = async (respId: string) => {
    if (draft.isLive && user && draft.ownerId === user.uid) {
      try {
        await deleteDoc(doc(db, 'forms', draft.id, 'responses', respId));
        setIndividualIdx((i) => Math.max(0, Math.min(i, responses.length - 2)));
        return;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `forms/${draft.id}/responses/${respId}`);
      }
    }
    const next = responses.filter((r) => r.id !== respId);
    setResponses(next);
    setIndividualIdx((i) => Math.max(0, Math.min(i, next.length - 1)));
    try {
      localStorage.setItem(`${STORAGE_LOCAL_RESPONSES_PREFIX}${draft.id}`, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const handleClearResponses = async () => {
    if (responses.length === 0) return;
    if (draft.isLive && user && draft.ownerId === user.uid) {
      try {
        const batch = writeBatch(db);
        responses.slice(0, 400).forEach((r) => {
          batch.delete(doc(db, 'forms', draft.id, 'responses', r.id));
        });
        await batch.commit();
        onNotify(isKm ? 'បានលុបចម្លើយទាំងអស់។' : 'Cleared all responses.');
        return;
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `forms/${draft.id}/responses`);
      }
    }
    setResponses([]);
    setIndividualIdx(0);
    try {
      localStorage.removeItem(`${STORAGE_LOCAL_RESPONSES_PREFIX}${draft.id}`);
    } catch {
      // Ignore
    }
    onNotify(isKm ? 'បានលុបចម្លើយទាំងអស់។' : 'Cleared all responses.');
  };

  // Export responses to CSV with UTF-8 BOM for Khmer Excel support
  const handleExportCsv = () => {
    if (responses.length === 0) {
      onNotify(isKm ? 'មិនទាន់មានចម្លើយសម្រាប់ទាញយកទេ។' : 'No responses to export yet.');
      return;
    }
    const headers = [
      'Timestamp',
      'Respondent',
      ...draft.questions.map((q) => q.prompt || q.id),
    ];
    const rows = responses.map((r) => [
      new Date(r.submittedAt).toLocaleString(),
      r.respondentName || '',
      ...draft.questions.map((q) => r.answers[q.id] || ''),
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((line) => line.map((cell) => escapeCsvCell(String(cell))).join(','))
        .join('\r\n');
    downloadTextFile(
      buildSafeFilename(draft.title || 'exit-ticket', 'csv'),
      csv,
      'text/csv;charset=utf-8'
    );
    onNotify(
      isKm
        ? 'បានទាញយកឯកសារ CSV រួចរាល់!'
        : 'Exported responses to CSV!'
    );
  };

  const handleCopyShareLink = () => {
    navigator.clipboard.writeText(shareUrl).then(() => {
      setLinkCopied(true);
      onNotify(isKm ? 'បានចម្លង Link ទម្រង់!' : 'Form link copied!');
      setTimeout(() => setLinkCopied(false), 1800);
    });
  };

  const handleDownloadQrPng = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = buildSafeFilename(`${draft.title || 'form'}-${draft.id}-qr`, 'png');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    onNotify(isKm ? 'បានទាញយករូប QR Code (.png)!' : 'Downloaded QR Code PNG!');
  };

  const handleSavePublicUrl = () => {
    const cleaned = publicUrlInput.trim();
    if (cleaned) {
      const normalized = cleaned.startsWith('http') ? cleaned : `https://${cleaned}`;
      try {
        new URL(normalized);
        setCustomPublicUrl(normalized);
        localStorage.setItem(STORAGE_PUBLIC_URL_KEY, normalized);
        setEditingPublicUrl(false);
        onNotify(isKm ? 'បានរក្សាទុក Link សាធារណៈ!' : 'Saved public URL!');
      } catch {
        onNotify(isKm ? 'សូមបញ្ចូល URL ត្រឹមត្រូវ (ឧ. https://...)' : 'Please enter a valid URL.');
      }
    } else {
      setCustomPublicUrl('');
      localStorage.removeItem(STORAGE_PUBLIC_URL_KEY);
      setEditingPublicUrl(false);
    }
  };

  const handleApplyTemplate = (templateId: string) => {
    const found = templates.find((t) => t.id === templateId);
    if (!found) return;
    const next = found.build();
    updateDraft(() => next);
    if (templateId === 'classic-google-form' && next.questions[0]) {
      setActiveCardId(next.questions[0].id);
      setShowMathToolbar(false);
    } else {
      setActiveCardId('title');
      if (templateId === 'math-quiz') {
        setShowMathToolbar(true);
      }
    }
    setShowTemplateMenu(false);
    setPreviewMode(false);
    setTab('questions');
    onNotify(
      isKm
        ? `បានផ្ទុកគំរូ "${next.title}"`
        : `Loaded template "${next.title}"`
    );
  };

  // Resolve target question ID for top toolbar MathType / Graph buttons
  const getTargetQuestionId = (): string => {
    if (draft.questions.some((q) => q.id === activeCardId)) return activeCardId;
    return draft.questions[0]?.id || '';
  };

  const handleExportExcel = () => {
    try {
      exportFormToExcel(draft, responses);
      onNotify(
        isKm
          ? 'បានទាញយកឯកសារ Excel (.xlsx) រួចរាល់!'
          : 'Exported form to Excel (.xlsx)!'
      );
    } catch (err) {
      console.warn('Excel export error:', err);
      onNotify(isKm ? 'មិនអាចទាញយក Excel បានទេ។' : 'Could not export Excel file.');
    }
  };

  const handleExportWord = () => {
    try {
      exportFormToWord(draft);
      onNotify(
        isKm
          ? 'បានទាញយកឯកសារ Word (.doc) រួចរាល់!'
          : 'Exported form to Word (.doc)!'
      );
    } catch (err) {
      console.warn('Word export error:', err);
      onNotify(isKm ? 'មិនអាចទាញយក Word បានទេ។' : 'Could not export Word file.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const imported = await importQuestionsFromFile(file);
      if (imported.length === 0) {
        onNotify(
          isKm
            ? 'រកមិនឃើញសំណួរនៅក្នុងឯកសារនេះទេ។'
            : 'No questions were found in this file.'
        );
        return;
      }
      updateDraft((prev) => ({
        ...prev,
        questions: [...prev.questions, ...imported].slice(0, FORM_CONSTRAINTS.MAX_QUESTIONS),
      }));
      setTab('questions');
      onNotify(
        isKm
          ? `បាននាំចូល ${imported.length} សំណួរពីឯកសារ!`
          : `Imported ${imported.length} questions!`
      );
    } catch (err) {
      console.warn('Import file error:', err);
      onNotify(
        isKm
          ? 'មិនអាចអានឯកសារនេះបានទេ។ សូមប្រើ .xlsx, .csv, .txt ឬ .doc'
          : 'Could not read file. Use .xlsx, .csv, .txt, or .doc.'
      );
    }
  };

  const handleTriggerImageUpload = (questionId: string) => {
    imageUploadTargetIdRef.current = questionId;
    imageUploadRef.current?.click();
  };

  const handleImageFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = imageUploadTargetIdRef.current;
    e.target.value = '';
    if (!file || !targetId) return;
    if (!file.type.startsWith('image/')) {
      onNotify(isKm ? 'សូមជ្រើសរើសឯកសាររូបភាព។' : 'Please select an image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) return;
      const img = new Image();
      img.onload = () => {
        const maxW = 900;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
          handleUpdateQuestion(targetId, { imageDataUrl: dataUrl });
          onNotify(isKm ? 'បានបញ្ចូលរូបភាពក្នុងសំណួរ!' : 'Attached image to question!');
        }
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const handleInsertInlineMath = (latex: string) => {
    if (!mathModalTarget) return;
    const clean = normalizeLatexSnippet(latex);
    if (!clean) return;
    const token = `$${clean}$`;
    const targetQ = draft.questions.find((q) => q.id === mathModalTarget.questionId);
    if (!targetQ) return;
    const isDuplicateOf = (text: string) => {
      const stripped = normalizeLatexSnippet(text.replace(/\$+/g, ''));
      return stripped === clean;
    };
    if (typeof mathModalTarget.optionIndex === 'number') {
      const nextOpts = [...targetQ.options];
      const existing = (nextOpts[mathModalTarget.optionIndex] || '').trim();
      nextOpts[mathModalTarget.optionIndex] =
        !existing || isDuplicateOf(existing) || /^(option\s*\d+|ជម្រើសទី\s*[\d១-៩]+)$/i.test(existing)
          ? token
          : `${existing} ${token}`;
      handleUpdateQuestion(targetQ.id, { options: nextOpts });
      setEditingOptionKey(null);
    } else {
      const existing = (targetQ.prompt || '').trim();
      const isPlaceholder = /^(untitled question|question|សំណួរថ្មី|សំណួរទី\s*[\d១-៩]+)$/i.test(existing);
      handleUpdateQuestion(targetQ.id, {
        prompt: !existing || isPlaceholder || isDuplicateOf(existing) ? token : `${existing} ${token}`,
      });
      setEditingPromptId(null);
    }
    setActiveCardId(targetQ.id);
    setMathModalTarget(null);
    onNotify(isKm ? 'បានបញ្ចូលរូបមន្តគណិត!' : 'Inserted math formula!');
  };

  const handleInsertDisplayMath = (latex: string) => {
    if (!mathModalTarget) return;
    const clean = normalizeLatexSnippet(latex);
    handleUpdateQuestion(mathModalTarget.questionId, { mathLatex: clean });
    setEditingPromptId(null);
    setEditingOptionKey(null);
    setActiveCardId(mathModalTarget.questionId);
    setMathModalTarget(null);
    onNotify(isKm ? 'បានភ្ជាប់ប្លុករូបមន្ត!' : 'Attached formula block!');
  };

  const handleSaveGraph = (spec: FormGraphSpec) => {
    if (!graphModalQuestionId) return;
    handleUpdateQuestion(graphModalQuestionId, { graph: spec });
    setActiveCardId(graphModalQuestionId);
    setGraphModalQuestionId(null);
    onNotify(isKm ? 'បានភ្ជាប់ក្រាប/រូបធរណីមាត្រ!' : 'Attached graph / geometry figure!');
  };

  const titleStyleClass = `${draft.titleBold ? 'font-bold' : 'font-normal'} ${
    draft.titleItalic ? 'italic' : ''
  } ${draft.titleUnderline ? 'underline underline-offset-4' : ''}`;

  // ─── Respondent / Preview Fill Mode ──────────────────────────────────
  if (previewMode) {
    if (loadingRemote) {
      return (
        <div
          className="w-full max-w-[780px] mx-auto rounded-xl p-10 text-center border border-[#D4DCD0] bg-white shadow-sm"
        >
          <p className="text-sm text-[#4C5744]">
            {isKm ? 'កំពុងទាញទម្រង់សំណួរ...' : 'Loading form...'}
          </p>
        </div>
      );
    }

    if (remoteError) {
      return (
        <div className="w-full max-w-[640px] mx-auto rounded-xl p-8 bg-white border border-[#E2E8F0] shadow-sm text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-amber-600 mx-auto" />
          <p className="text-base font-medium text-[#1F2937]">{remoteError}</p>
          <button
            type="button"
            onClick={() => {
              setRemoteError(null);
              setPreviewMode(false);
            }}
            className="px-4 py-2 text-sm font-semibold text-white rounded-lg cursor-pointer"
            style={{ backgroundColor: theme.accent }}
          >
            {isKm ? 'ត្រឡប់ទៅបង្កើតទម្រង់' : 'Open Form Builder'}
          </button>
        </div>
      );
    }

    const fillTarget = respondentForm || draft;
    const fillTheme = getFormTheme(fillTarget.themeId);

    return (
      <div
        className="w-full rounded-xl py-5 px-3 sm:px-6 transition-colors"
        style={{ backgroundColor: fillTheme.pageBg }}
      >
        <div className="max-w-[720px] mx-auto space-y-3.5">
          {!isDeepLinkRespondent && (
            <div className="flex items-center justify-between gap-2 pb-1">
              <button
                type="button"
                onClick={() => {
                  setPreviewMode(false);
                  setSubmitted(false);
                  setFillError(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-[#CBD3C4] rounded-lg text-[#1E231B] hover:bg-[#F7FAF4] cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isKm ? 'ត្រឡប់ទៅកែសម្រួល' : 'Back to Editor'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded-lg cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: fillTheme.accent }}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{isKm ? 'QR & Link' : 'Share QR'}</span>
              </button>
            </div>
          )}

          <FormBannerSvg bannerId={fillTarget.bannerId} accent={fillTheme.accent} />

          {submitted ? (
            <div
              className="bg-white rounded-lg shadow-sm border border-[#DADCE0] overflow-hidden"
              style={{ borderTop: `10px solid ${fillTheme.accent}` }}
            >
              <div className="p-6 sm:p-8 space-y-4">
                <h2 className="text-2xl font-display font-semibold text-[#202124]">
                  {fillTarget.title}
                </h2>
                <p className="text-sm sm:text-base text-[#3C4043] leading-relaxed">
                  {fillTarget.confirmationMessage ||
                    (isKm
                      ? 'អរគុណ! ចម្លើយរបស់អ្នកត្រូវបានកត់ត្រា។'
                      : 'Your response has been recorded.')}
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  {fillTarget.settings?.showSubmitAnother !== false &&
                    !fillTarget.settings?.limitOneResponse && (
                      <button
                        type="button"
                        onClick={() => {
                          setSubmitted(false);
                          setFillAnswers({});
                        }}
                        className="text-sm font-medium underline underline-offset-4 cursor-pointer"
                        style={{ color: fillTheme.accent }}
                      >
                        {isKm ? 'ផ្ញើចម្លើយម្តងទៀត' : 'Submit another response'}
                      </button>
                    )}
                  {!isDeepLinkRespondent && (
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewMode(false);
                        setSubmitted(false);
                        setTab('responses');
                      }}
                      className="text-sm font-medium text-[#5F6368] hover:text-[#202124] cursor-pointer"
                    >
                      {isKm ? 'មើលលទ្ធផលចម្លើយ' : 'View responses'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitResponse} className="space-y-3.5">
              {/* Header card */}
              <div
                className="bg-white rounded-lg shadow-sm border border-[#DADCE0] p-5 sm:p-6 space-y-2"
                style={{ borderTop: `10px solid ${fillTheme.accent}` }}
              >
                <h1 className="text-2xl sm:text-3xl font-display font-medium text-[#202124]">
                  {fillTarget.title}
                </h1>
                {fillTarget.description && (
                  <p className="text-sm text-[#3C4043] leading-relaxed">{fillTarget.description}</p>
                )}
                {!fillTarget.isOpen ? (
                  <div className="pt-2 text-sm font-medium text-red-700">
                    {isKm
                      ? 'ទម្រង់នេះត្រូវបានបិទការទទួលចម្លើយ។'
                      : 'This form is no longer accepting responses.'}
                  </div>
                ) : (
                  <p className="pt-2 border-t border-[#E8EAED] text-xs text-[#D93025]">
                    {isKm ? '* សំណួរចាំបាច់ត្រូវឆ្លើយ' : '* Indicates required question'}
                  </p>
                )}
              </div>

              {fillTarget.isOpen && fillTarget.settings?.showProgressBar && (() => {
                const total = fillTarget.questions.length || 1;
                const answered = fillTarget.questions.filter((q) => {
                  const v = fillAnswers[q.id];
                  return Array.isArray(v) ? v.length > 0 : typeof v === 'string' && v.trim().length > 0;
                }).length;
                const pct = Math.round((answered / total) * 100);
                return (
                  <div className="bg-white rounded-lg border border-[#DADCE0] px-4 py-2.5 flex items-center gap-3">
                    <div className="flex-1 h-2 bg-[#E8EAED] rounded-full overflow-hidden">
                      <div
                        className="h-full transition-all duration-300 rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: fillTheme.accent }}
                      />
                    </div>
                    <span className="text-xs font-medium text-[#5F6368] whitespace-nowrap font-mono-num">
                      {answered} / {total} ({pct}%)
                    </span>
                  </div>
                );
              })()}

              {fillTarget.isOpen && (fillTarget.emailMode || 'none') !== 'none' && (
                <div className="bg-white rounded-lg shadow-sm border border-[#DADCE0] p-5 sm:p-6 space-y-2.5">
                  <label className="flex items-center gap-2 text-[15px] font-medium text-[#202124]">
                    <Mail className="w-4 h-4 shrink-0" style={{ color: fillTheme.accent }} />
                    <span>{isKm ? 'អ៊ីមែល (Email)' : 'Email'}</span>
                    {fillTarget.emailMode === 'required' && (
                      <span className="text-[#D93025]">*</span>
                    )}
                    {fillTarget.emailMode === 'optional' && (
                      <span className="text-xs font-normal text-[#5F6368]">
                        ({isKm ? 'ស្រេចចិត្ត' : 'Optional'})
                      </span>
                    )}
                  </label>
                  <input
                    type="email"
                    value={fillEmail}
                    onChange={(e) => setFillEmail(e.target.value)}
                    placeholder={isKm ? 'example@email.com' : 'Your email'}
                    className="w-full sm:w-2/3 border-b border-[#DADCE0] focus:border-b-2 py-2 text-sm text-[#202124] focus:outline-none bg-transparent"
                    style={{ borderColor: fillTheme.borderTint }}
                  />
                </div>
              )}

              {fillTarget.isOpen &&
                fillTarget.questions.map((q) => {
                  const val = fillAnswers[q.id];
                  return (
                    <div
                      key={q.id}
                      className="bg-white rounded-lg shadow-sm border border-[#DADCE0] p-5 sm:p-6 space-y-4"
                    >
                      <div className="space-y-1.5">
                        <label className="block text-[15px] font-medium text-[#202124]">
                          <MathText text={q.prompt} />
                          {q.required && <span className="text-[#D93025] ml-1">*</span>}
                        </label>
                        {q.description && (
                          <p className="text-xs text-[#5F6368]">{q.description}</p>
                        )}
                      </div>

                      {q.mathLatex && (
                        <div className="rounded-lg border border-[#E2E8F0] bg-[#FAF8FF] px-4 py-3 overflow-x-auto text-center text-[#1E1B4B]">
                          <MathFormula latex={q.mathLatex} displayMode />
                        </div>
                      )}

                      {q.graph && (
                        <div className="rounded-xl border border-[#CBD5E1] bg-white p-2 flex justify-center overflow-hidden">
                          <GraphCanvasPreview
                            spec={q.graph}
                            width={620}
                            height={340}
                            className="w-full h-auto max-w-[620px] rounded-lg"
                          />
                        </div>
                      )}

                      {q.imageDataUrl && (
                        <div className="rounded-xl border border-[#E2E8F0] bg-white p-2 flex justify-center">
                          <img
                            src={q.imageDataUrl}
                            alt={q.prompt}
                            className="max-h-72 w-auto rounded-lg object-contain"
                          />
                        </div>
                      )}

                      {q.type === 'short' && (
                        <input
                          type="text"
                          value={typeof val === 'string' ? val : ''}
                          onChange={(e) =>
                            setFillAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder={isKm ? 'ចម្លើយរបស់អ្នក' : 'Your answer'}
                          className="w-full sm:w-2/3 border-b border-[#DADCE0] focus:border-b-2 py-2 text-sm text-[#202124] focus:outline-none bg-transparent"
                          style={{ borderColor: fillTheme.borderTint }}
                        />
                      )}

                      {q.type === 'paragraph' && (
                        <textarea
                          rows={3}
                          value={typeof val === 'string' ? val : ''}
                          onChange={(e) =>
                            setFillAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder={isKm ? 'ចម្លើយរបស់អ្នក' : 'Your answer'}
                          className="w-full border-b border-[#DADCE0] focus:border-b-2 py-2 text-sm text-[#202124] focus:outline-none bg-transparent resize-y"
                        />
                      )}

                      {q.type === 'mcq' && (
                        <div className="space-y-2.5">
                          {q.options.map((opt) => (
                            <label
                              key={opt}
                              className="flex items-center gap-3 text-sm text-[#202124] cursor-pointer py-0.5"
                            >
                              <input
                                type="radio"
                                name={`fill_${q.id}`}
                                checked={val === opt}
                                onChange={() =>
                                  setFillAnswers((prev) => ({ ...prev, [q.id]: opt }))
                                }
                                className="w-4 h-4 cursor-pointer"
                                style={{ accentColor: fillTheme.accent }}
                              />
                              <span>
                                <MathText text={opt} />
                              </span>
                            </label>
                          ))}
                        </div>
                      )}

                      {q.type === 'checkbox' && (
                        <div className="space-y-2.5">
                          {q.options.map((opt) => {
                            const selected = Array.isArray(val) ? val : [];
                            const checked = selected.includes(opt);
                            return (
                              <label
                                key={opt}
                                className="flex items-center gap-3 text-sm text-[#202124] cursor-pointer py-0.5"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => {
                                    const next = checked
                                      ? selected.filter((item) => item !== opt)
                                      : [...selected, opt];
                                    setFillAnswers((prev) => ({ ...prev, [q.id]: next }));
                                  }}
                                  className="w-4 h-4 cursor-pointer rounded"
                                  style={{ accentColor: fillTheme.accent }}
                                />
                                <span>
                                  <MathText text={opt} />
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {q.type === 'dropdown' && (
                        <select
                          value={typeof val === 'string' ? val : ''}
                          onChange={(e) =>
                            setFillAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          className="w-full sm:w-64 px-3 py-2.5 text-sm bg-white border border-[#DADCE0] rounded text-[#202124] focus:outline-none"
                        >
                          <option value="">{isKm ? 'ជ្រើសរើស' : 'Choose'}</option>
                          {q.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      )}

                      {q.type === 'scale' && (
                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 pt-1">
                          {q.scaleLowLabel && (
                            <span className="text-xs text-[#5F6368] sm:w-24 sm:text-right">
                              {q.scaleLowLabel}
                            </span>
                          )}
                          <div className="flex items-center gap-3 sm:gap-6">
                            {['1', '2', '3', '4', '5'].map((num) => (
                              <label
                                key={num}
                                className="flex flex-col items-center gap-1.5 cursor-pointer"
                              >
                                <span className="text-xs text-[#3C4043] font-mono-num">
                                  {num}
                                </span>
                                <input
                                  type="radio"
                                  name={`scale_${q.id}`}
                                  checked={val === num}
                                  onChange={() =>
                                    setFillAnswers((prev) => ({ ...prev, [q.id]: num }))
                                  }
                                  className="w-5 h-5 cursor-pointer"
                                  style={{ accentColor: fillTheme.accent }}
                                />
                              </label>
                            ))}
                          </div>
                          {q.scaleHighLabel && (
                            <span className="text-xs text-[#5F6368] sm:w-24">
                              {q.scaleHighLabel}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

              {fillError && (
                <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">
                  {fillError}
                </div>
              )}

              {fillTarget.isOpen && (
                <div className="flex items-center justify-between pt-1 pb-4">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-6 py-2.5 text-sm font-semibold text-white rounded-md shadow-sm hover:opacity-95 transition-opacity cursor-pointer disabled:opacity-60"
                    style={{ backgroundColor: fillTheme.accent }}
                  >
                    {isSubmitting
                      ? isKm
                        ? 'កំពុងផ្ញើ...'
                        : 'Submitting...'
                      : isKm
                        ? 'ផ្ញើចម្លើយ'
                        : 'Submit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFillAnswers({});
                      setFillEmail('');
                      setFillError(null);
                    }}
                    className="text-sm font-medium text-[#5F6368] hover:text-[#202124] cursor-pointer"
                  >
                    {isKm ? 'សម្អាតទម្រង់' : 'Clear form'}
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    );
  }

  // ─── Builder Studio (Matches attached Google Forms Exit Ticket screenshot) ───
  return (
    <div
      className="w-full rounded-xl overflow-visible shadow-sm border border-[#D4DCD0] transition-colors"
      style={{ backgroundColor: theme.pageBg }}
    >
      {/* Top White Google Forms Header Bar */}
      <header className="bg-white rounded-t-xl border-b border-[#E0E4DD]">
        <div className="px-3 sm:px-5 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Purple Forms icon + editable title + template folder + star */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-md flex items-center justify-center shrink-0 text-white"
              style={{ backgroundColor: '#673AB7' }}
              aria-hidden="true"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <rect x="4" y="3" width="16" height="18" rx="2" fill="white" fillOpacity="0.2" />
                <circle cx="8" cy="8.5" r="1.4" fill="white" />
                <rect x="11" y="7.6" width="6.5" height="1.8" rx="0.9" fill="white" />
                <circle cx="8" cy="12.5" r="1.4" fill="white" />
                <rect x="11" y="11.6" width="6.5" height="1.8" rx="0.9" fill="white" />
                <circle cx="8" cy="16.5" r="1.4" fill="white" />
                <rect x="11" y="15.6" width="6.5" height="1.8" rx="0.9" fill="white" />
              </svg>
            </div>
            <input
              type="text"
              value={draft.title}
              onChange={(e) => updateDraft((p) => ({ ...p, title: e.target.value }), false)}
              aria-label="Form title"
              className="text-base sm:text-lg font-medium text-[#202124] bg-transparent border-b border-transparent hover:border-[#DADCE0] focus:border-[#202124] focus:outline-none px-1 py-0.5 min-w-[90px] max-w-[180px] sm:max-w-[260px] truncate"
            />

            {/* Template Folder Menu */}
            <div ref={templateBtnRef} className="relative">
              <button
                type="button"
                onClick={() => setShowTemplateMenu((v) => !v)}
                title={isKm ? 'ជ្រើសរើសគំរូទម្រង់' : 'Templates'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#5F6368] hover:bg-[#F1F3F4] border border-transparent hover:border-[#DADCE0] cursor-pointer whitespace-nowrap"
              >
                <FolderOpen className="w-[17px] h-[17px]" />
                <span className="hidden sm:inline">{isKm ? 'គំរូ' : 'Templates'}</span>
              </button>
              {showTemplateMenu && (
                <div className="absolute left-0 top-full mt-1.5 w-72 bg-white rounded-lg shadow-lg border border-[#DADCE0] py-2 z-50">
                  <div className="px-3.5 pb-1.5 text-xs font-semibold text-[#5F6368]">
                    {isKm ? 'ជ្រើសរើសគំរូទម្រង់' : 'Starter templates'}
                  </div>
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleApplyTemplate(tpl.id)}
                      className="w-full text-left px-3.5 py-2 hover:bg-[#F1F3F4] cursor-pointer transition-colors"
                    >
                      <div className="text-sm font-medium text-[#202124]">{tpl.label}</div>
                      <div className="text-xs text-[#5F6368]">{tpl.summary}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => updateDraft((p) => ({ ...p, starred: !p.starred }), false)}
              title={isKm ? 'ដាក់ផ្កាយ' : 'Star form'}
              className="hidden sm:inline-flex p-2 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
            >
              <Star
                className="w-[18px] h-[18px]"
                fill={draft.starred ? '#F7B917' : 'none'}
                stroke={draft.starred ? '#D99F0E' : 'currentColor'}
              />
            </button>
          </div>

          {/* Right: Math/Export toggle, Theme Palette, Preview Eye, Undo/Redo, Copy Link / QR, Publish */}
          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowMathToolbar((v) => !v)}
              title={
                isKm
                  ? 'បើក / បិទ របារ MathType, ក្រាប, Email & Export'
                  : 'Toggle MathType, Graph, Email & Export toolbar'
              }
              className={`p-2 rounded-full cursor-pointer transition-colors ${
                showMathToolbar
                  ? 'bg-[#EDE9FE] text-[#6D28D9]'
                  : 'text-[#5F6368] hover:bg-[#F1F3F4]'
              }`}
            >
              <Sigma className="w-[18px] h-[18px]" />
            </button>

            {/* Theme Palette Popover */}
            <div ref={themeBtnRef} className="relative">
              <button
                type="button"
                onClick={() => setShowThemePanel((v) => !v)}
                title={isKm ? 'ពណ៌ និងរូបក្បាល' : 'Customize theme'}
                className="p-2 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
              >
                <Palette className="w-[19px] h-[19px]" />
              </button>
              {showThemePanel && (
                <div className="absolute right-0 top-full mt-1.5 w-64 bg-white rounded-lg shadow-lg border border-[#DADCE0] p-4 z-50 space-y-4">
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#3C4043]">
                      {isKm ? 'ពណ៌ទម្រង់' : 'Theme color'}
                    </div>
                    <div className="flex items-center gap-2">
                      {FORM_THEMES.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => updateDraft((p) => ({ ...p, themeId: t.id }), false)}
                          title={isKm ? t.nameKm : t.name}
                          className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-transform ${
                            draft.themeId === t.id ? 'scale-110 ring-2 ring-offset-2 ring-[#202124]' : ''
                          }`}
                          style={{ backgroundColor: t.accent }}
                        >
                          {draft.themeId === t.id && <Check className="w-4 h-4 text-white" />}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#3C4043]">
                      {isKm ? 'រូបភាពក្បាលទម្រង់' : 'Header image'}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {FORM_BANNERS.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => updateDraft((p) => ({ ...p, bannerId: b.id }), false)}
                          className={`px-2 py-1.5 text-xs rounded border text-left cursor-pointer whitespace-nowrap truncate ${
                            draft.bannerId === b.id
                              ? 'border-[#202124] bg-[#F1F3F4] font-semibold text-[#202124]'
                              : 'border-[#DADCE0] text-[#5F6368] hover:bg-[#F8F9FA]'
                          }`}
                        >
                          {isKm ? b.nameKm : b.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setRespondentForm(null);
                setSubmitted(false);
                setFillError(null);
                setPreviewMode(true);
              }}
              title={isKm ? 'មើលសាកល្បង (Preview)' : 'Preview'}
              className="p-2 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
            >
              <Eye className="w-[19px] h-[19px]" />
            </button>

            <button
              type="button"
              onClick={handleUndo}
              disabled={past.length === 0}
              title={isKm ? 'ត្រឡប់ក្រោយ' : 'Undo'}
              className="hidden sm:inline-flex p-2 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] disabled:opacity-35 cursor-pointer disabled:cursor-default"
            >
              <Undo2 className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={handleRedo}
              disabled={future.length === 0}
              title={isKm ? 'ទៅមុខវិញ' : 'Redo'}
              className="hidden sm:inline-flex p-2 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] disabled:opacity-35 cursor-pointer disabled:cursor-default"
            >
              <Redo2 className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              title={isKm ? 'ចម្លង Link និង QR Code' : 'Copy link & QR Code'}
              className="p-2 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
            >
              <Link2 className="w-[19px] h-[19px]" />
            </button>

            <button
              type="button"
              onClick={() => void handlePublish()}
              disabled={isPublishing || isSigningIn}
              className="ml-1 px-4 py-2 text-sm font-semibold text-white rounded-md transition-opacity hover:opacity-95 cursor-pointer whitespace-nowrap disabled:opacity-60"
              style={{ backgroundColor: '#5B41E0' }}
            >
              {isPublishing
                ? isKm
                  ? 'កំពុងផ្សាយ...'
                  : 'Publishing...'
                : draft.isLive
                  ? isKm
                    ? 'អាប់ដេត'
                    : 'Update'
                  : isKm
                    ? 'Publish'
                    : 'Publish'}
            </button>
          </div>
        </div>

        {/* Centered Tab Strip: Questions | Responses | Settings */}
        <nav className="flex items-center justify-center gap-6 sm:gap-9 px-4">
          {(
            [
              { id: 'questions', label: isKm ? 'សំណួរ' : 'Questions' },
              {
                id: 'responses',
                label: isKm ? 'ចម្លើយ' : 'Responses',
                count: responses.length,
              },
              { id: 'settings', label: isKm ? 'ការកំណត់' : 'Settings' },
            ] as { id: BuilderTab; label: string; count?: number }[]
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  active ? 'font-semibold' : 'text-[#5F6368] hover:text-[#202124]'
                }`}
                style={active ? { color: theme.accent } : undefined}
              >
                <span>{item.label}</span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className="text-xs font-mono-num"
                    style={{ color: active ? theme.accent : '#5F6368' }}
                  >
                    ({item.count})
                  </span>
                )}
                {active && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-[3px] rounded-t-full"
                    style={{ backgroundColor: theme.accent }}
                  />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Stage */}
      <div className="px-3 sm:px-6 py-5 sm:py-6">
        {/* Live QR quick strip when form is already published */}
        {draft.isLive && (
          <div
            className="max-w-[780px] mx-auto mb-3.5 bg-white rounded-lg border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2"
            style={{ borderColor: theme.borderTint }}
          >
            <div className="flex items-center gap-2 text-xs sm:text-sm text-[#202124]">
              <Cloud className="w-4 h-4 shrink-0" style={{ color: theme.accent }} />
              <span>
                {isKm ? 'កូដទម្រង់ Live៖' : 'Live form code:'}{' '}
                <strong className="font-mono-num">{draft.id}</strong>
              </span>
              <span aria-hidden="true" className="text-[#9AA0A6]">·</span>
              <span className="text-[#5F6368]">
                {draft.isOpen
                  ? isKm
                    ? 'កំពុងទទួលចម្លើយ'
                    : 'Accepting responses'
                  : isKm
                    ? 'បានបិទការទទួល'
                    : 'Closed'}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="px-2.5 py-1 text-xs font-semibold rounded border border-[#DADCE0] hover:bg-[#F8F9FA] text-[#202124] flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                {linkCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{linkCopied ? (isKm ? 'បានចម្លង' : 'Copied') : isKm ? 'ចម្លង Link' : 'Copy Link'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowShareModal(true)}
                className="px-2.5 py-1 text-xs font-semibold rounded text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: theme.accent }}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>QR Code</span>
              </button>
            </div>
          </div>
        )}

        {/* ── Email Mode, Offline Fill & Math/Export Toolbar (toggleable via header Σ icon) ── */}
        {showMathToolbar && (
        <div className="max-w-[820px] mx-auto mb-4 bg-[#101828] text-white rounded-xl border border-[#243047] shadow-md p-3.5 sm:p-4 space-y-3">
          {/* Email collection mode strip */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-slate-300 font-medium pr-1">
              <Mail className="w-4 h-4 text-slate-300" />
              <span>Email:</span>
            </span>
            {(
              [
                { id: 'none', km: 'អត់ប្រើ Email', en: 'No Email' },
                { id: 'optional', km: 'Email ស្រេចចិត្ត', en: 'Optional Email' },
                { id: 'required', km: 'ប្រើ Email (ចាំបាច់)', en: 'Require Email' },
              ] as { id: EmailMode; km: string; en: string }[]
            ).map((opt) => {
              const active = (draft.emailMode || 'none') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateDraft((p) => ({ ...p, emailMode: opt.id }), false)}
                  className={`px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#7C3AED] border-[#8B5CF6] text-white shadow-sm'
                      : 'bg-[#182235] border-[#334155] text-slate-200 hover:bg-[#1E2B42]'
                  }`}
                >
                  {isKm ? opt.km : opt.en}
                </button>
              );
            })}
          </div>

          {/* Offline fill quick row */}
          <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-emerald-400">
              <WifiOff className="w-4 h-4" />
              <span>{isKm ? 'ប្រើ Offline បាន' : 'Works Offline'}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setRespondentForm(null);
                setSubmitted(false);
                setFillError(null);
                setPreviewMode(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-bold bg-white text-[#0F172A] rounded-lg hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{isKm ? 'បំពេញផ្ទាល់ Offline' : 'Fill Offline Now'}</span>
            </button>
          </div>

          {/* Export / Import & Math toolbar */}
          <div className="space-y-2 pt-2 border-t border-slate-700/70">
            <div className="text-xs sm:text-sm font-medium text-slate-300">
              {isKm ? 'ទាញចេញ / នាំចូលទិន្នន័យ Form៖' : 'Export / Import Form Data:'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border border-emerald-500/70 bg-emerald-950/50 text-emerald-300 hover:bg-emerald-900/60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{isKm ? 'ទាញជា Excel (.xlsx)' : 'Export Excel (.xlsx)'}</span>
              </button>

              <button
                type="button"
                onClick={handleExportWord}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border border-blue-500/70 bg-blue-950/50 text-blue-300 hover:bg-blue-900/60 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-4 h-4" />
                <span>{isKm ? 'ទាញជា Word (.docx)' : 'Export Word (.doc)'}</span>
              </button>

              <button
                type="button"
                onClick={() => importFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border border-slate-500/70 bg-slate-800/80 text-slate-100 hover:bg-slate-700/80 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-4 h-4" />
                <span>{isKm ? 'នាំចូល Excel / Word' : 'Import Excel / Word'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const targetId = getTargetQuestionId();
                  if (!targetId) return;
                  setActiveCardId(targetId);
                  setMathModalTarget({ questionId: targetId });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border border-purple-400/70 bg-purple-950/60 text-purple-200 hover:bg-purple-900/70 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Sigma className="w-4 h-4" />
                <span>{isKm ? 'MathType គណិត·រូប·គីមី·ជីវៈ' : 'MathType Math·Phys·Chem·Bio'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const targetId = getTargetQuestionId();
                  if (!targetId) return;
                  setActiveCardId(targetId);
                  setGraphModalQuestionId(targetId);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-semibold rounded-lg border border-indigo-400/70 bg-indigo-950/60 text-indigo-200 hover:bg-indigo-900/70 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Orbit className="w-4 h-4" />
                <span>{isKm ? 'សង់ក្រាប 2D/3D & ធរណីមាត្រ' : '2D/3D Graph & Geometry'}</span>
              </button>
            </div>
          </div>
        </div>
        )}

        {/* ── TAB 1: QUESTIONS ───────────────────────────────────────── */}
        {tab === 'questions' && (
          <div className="max-w-[820px] mx-auto flex flex-col md:flex-row items-start justify-center gap-3.5">
            {/* Form Stack */}
            <div className="w-full md:flex-1 max-w-[740px] space-y-3.5">
              <FormBannerSvg bannerId={draft.bannerId} accent={theme.accent} />

              {/* Form Title Card */}
              <div
                onClick={() => setActiveCardId('title')}
                className={`bg-white rounded-lg shadow-sm overflow-hidden transition-shadow cursor-text ${
                  activeCardId === 'title'
                    ? 'ring-2 ring-[#4285F4]/60 border border-[#CBD5E1]'
                    : 'border border-[#DADCE0] hover:border-[#BDC1C6]'
                }`}
                style={{ borderTop: `10px solid ${theme.accent}` }}
              >
                <div className="p-5 sm:p-6 space-y-3">
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) => updateDraft((p) => ({ ...p, title: e.target.value }), false)}
                    placeholder={isKm ? 'ចំណងជើងទម្រង់' : 'Form title'}
                    className={`w-full text-[28px] sm:text-[32px] leading-tight text-[#202124] bg-transparent border-b-2 pb-1.5 focus:outline-none ${titleStyleClass}`}
                    style={{
                      borderColor: activeCardId === 'title' ? theme.accent : '#E8EAED',
                    }}
                  />

                  {/* Formatting toolbar matching screenshot */}
                  <div className="flex items-center gap-1 text-[#5F6368]">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateDraft((p) => ({ ...p, titleBold: !p.titleBold }), false);
                      }}
                      title="Bold"
                      className={`p-1.5 rounded hover:bg-[#F1F3F4] cursor-pointer ${
                        draft.titleBold ? 'bg-[#E8EAED] text-[#202124]' : ''
                      }`}
                    >
                      <Bold className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateDraft((p) => ({ ...p, titleItalic: !p.titleItalic }), false);
                      }}
                      title="Italic"
                      className={`p-1.5 rounded hover:bg-[#F1F3F4] cursor-pointer ${
                        draft.titleItalic ? 'bg-[#E8EAED] text-[#202124]' : ''
                      }`}
                    >
                      <Italic className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateDraft((p) => ({ ...p, titleUnderline: !p.titleUnderline }), false);
                      }}
                      title="Underline"
                      className={`p-1.5 rounded hover:bg-[#F1F3F4] cursor-pointer ${
                        draft.titleUnderline ? 'bg-[#E8EAED] text-[#202124]' : ''
                      }`}
                    >
                      <Underline className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowShareModal(true);
                      }}
                      title={isKm ? 'បើក QR Code & Link' : 'Open QR & Link'}
                      className="p-1.5 rounded hover:bg-[#F1F3F4] cursor-pointer"
                    >
                      <Link2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateDraft(
                          (p) => ({
                            ...p,
                            titleBold: false,
                            titleItalic: false,
                            titleUnderline: false,
                          }),
                          false
                        );
                      }}
                      title="Clear formatting"
                      className="p-1.5 rounded hover:bg-[#F1F3F4] cursor-pointer"
                    >
                      <RemoveFormatting className="w-4 h-4" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={draft.description}
                    onChange={(e) =>
                      updateDraft((p) => ({ ...p, description: e.target.value }), false)
                    }
                    placeholder={isKm ? 'ការពិពណ៌នាទម្រង់' : 'Form description'}
                    className="w-full text-sm text-[#3C4043] bg-transparent border-b border-[#E8EAED] focus:border-[#5F6368] focus:outline-none py-1.5"
                  />
                </div>
              </div>

              {/* Question Cards */}
              {draft.questions.map((q, idx) => {
                const isActive = activeCardId === q.id;
                const isOptionType =
                  q.type === 'mcq' || q.type === 'checkbox' || q.type === 'dropdown';

                return (
                  <div
                    key={q.id}
                    onClick={() => setActiveCardId(q.id)}
                    className={`bg-white rounded-lg shadow-sm px-5 sm:px-6 pb-5 sm:pb-6 space-y-4 transition-shadow ${
                      isActive
                        ? 'pt-2.5 border border-[#DADCE0] border-l-[6px] border-l-[#4285F4]'
                        : 'pt-5 sm:pt-6 border border-[#DADCE0] hover:border-[#BDC1C6]'
                    }`}
                  >
                    {isActive && (
                      <div className="flex justify-center -mb-2 text-[#9AA0A6]" aria-hidden="true">
                        <GripHorizontal className="w-5 h-4" />
                      </div>
                    )}
                    {/* Prompt + Math/Graph/Image/Type Row */}
                    {isActive ? (
                      <div className="space-y-3">
                        {hasLatexMath(q.prompt) && editingPromptId !== q.id ? (
                          <div
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingPromptId(q.id);
                            }}
                            title={isKm ? 'ចុចដើម្បីកែសម្រួលសំណួរ' : 'Click to edit question text'}
                            className="w-full px-3.5 py-3 bg-[#FAF8FF] hover:bg-[#F3EEFF] border-b-2 rounded-t flex items-center justify-between gap-3 cursor-text transition-colors"
                            style={{ borderColor: theme.accent }}
                          >
                            <div className="flex-1 min-w-0 text-[15px] sm:text-base text-[#1E1B4B] leading-relaxed overflow-x-auto">
                              <MathText text={q.prompt} />
                            </div>
                            <span
                              aria-hidden="true"
                              className="p-1.5 rounded-md text-[#6D28D9] bg-white/80 border border-[#DDD6FE] shrink-0"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <input
                              type="text"
                              autoFocus={editingPromptId === q.id}
                              value={q.prompt}
                              onFocus={() => setEditingPromptId(q.id)}
                              onBlur={() => setEditingPromptId((cur) => (cur === q.id ? null : cur))}
                              onChange={(e) =>
                                handleUpdateQuestion(q.id, { prompt: e.target.value })
                              }
                              placeholder={
                                isKm
                                  ? 'វាយសំណួរ ឬចុចប៊ូតុង MathType ខាងក្រោម...'
                                  : 'Type question or click MathType below...'
                              }
                              className="w-full px-3.5 py-3 bg-[#F8F9FA] border-b-2 text-[15px] text-[#202124] focus:outline-none rounded-t"
                              style={{ borderColor: theme.accent }}
                            />
                            {hasLatexMath(q.prompt) && (
                              <div className="px-3.5 py-2.5 rounded-lg bg-[#FAF8FF] border border-[#DDD6FE] text-[15px] text-[#1E1B4B] overflow-x-auto">
                                <MathText text={q.prompt} />
                              </div>
                            )}
                          </div>
                        )}

                        {/* MathType | Graph | Image | Question Type Row matching screenshot */}
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMathModalTarget({ questionId: q.id });
                            }}
                            title={isKm ? 'សរសេររូបមន្តគណិត·រូប·គីមី·ជីវៈ' : 'Insert MathType equation (Math, Physics, Chemistry & Biology)'}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-bold rounded-lg bg-[#6D28D9] text-white hover:bg-[#5B21B6] transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                          >
                            <Sigma className="w-4 h-4" />
                            <span>MathType</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setGraphModalQuestionId(q.id);
                            }}
                            title={isKm ? 'សង់ក្រាប 2D/3D & ធរណីមាត្រ' : 'Plot 2D/3D graph or geometry'}
                            className="p-2 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] text-[#3730A3] hover:bg-[#E0E7FF] transition-colors cursor-pointer"
                          >
                            <Orbit className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleTriggerImageUpload(q.id);
                            }}
                            title={isKm ? 'បញ្ចូលរូបភាព' : 'Attach image'}
                            className="p-2 rounded-lg border border-[#DADCE0] bg-[#F8F9FA] text-[#3C4043] hover:bg-[#F1F3F4] transition-colors cursor-pointer"
                          >
                            <ImageIcon className="w-4 h-4" />
                          </button>

                          <select
                            value={q.type}
                            onChange={(e) =>
                              handleUpdateQuestion(q.id, {
                                type: e.target.value as FormQuestionType,
                              })
                            }
                            aria-label="Question type"
                            className="flex-1 min-w-[160px] px-3 py-2 text-xs sm:text-sm bg-white border border-[#DADCE0] rounded-lg text-[#202124] focus:outline-none cursor-pointer"
                          >
                            {(Object.keys(QUESTION_TYPE_LABELS) as FormQuestionType[]).map(
                              (tKey) => (
                                <option key={tKey} value={tKey}>
                                  {isKm
                                    ? QUESTION_TYPE_LABELS[tKey].km
                                    : QUESTION_TYPE_LABELS[tKey].en}
                                </option>
                              )
                            )}
                          </select>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-[15px] font-medium text-[#202124]">
                          {q.prompt ? (
                            <MathText text={q.prompt} />
                          ) : isKm ? (
                            'សំណួរគ្មានចំណងជើង'
                          ) : (
                            'Untitled question'
                          )}
                          {q.required && <span className="text-[#D93025] ml-1">*</span>}
                        </h3>
                      </div>
                    )}

                    {/* Attached Display Formula Block */}
                    {q.mathLatex && (
                      <div className="relative rounded-xl border border-[#DDD6FE] bg-[#FAF8FF] px-4 py-3 overflow-x-auto text-center text-[#1E1B4B]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleUpdateQuestion(q.id, { mathLatex: '' });
                          }}
                          title={isKm ? 'លុបរូបមន្ត' : 'Remove formula'}
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-600/85 text-white flex items-center justify-center hover:bg-red-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMathModalTarget({ questionId: q.id });
                          }}
                          className="cursor-pointer w-full"
                          title={isKm ? 'ចុចដើម្បីកែរូបមន្ត' : 'Click to edit formula'}
                        >
                          <MathFormula latex={q.mathLatex} displayMode />
                        </button>
                      </div>
                    )}

                    {/* Attached 2D / 3D Graph or Geometry Preview matching screenshot */}
                    {q.graph && (
                      <div className="relative rounded-xl border border-[#CBD5E1] bg-white p-2 flex justify-center overflow-hidden shadow-xs">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleUpdateQuestion(q.id, { graph: null });
                          }}
                          title={isKm ? 'លុបក្រាប' : 'Remove graph'}
                          aria-label="Remove graph"
                          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-slate-600/85 text-white flex items-center justify-center shadow hover:bg-red-600 transition-colors cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setGraphModalQuestionId(q.id);
                          }}
                          className="w-full flex justify-center cursor-pointer"
                          title={isKm ? 'ចុចដើម្បីកែសម្រួលក្រាប' : 'Click to edit graph'}
                        >
                          <GraphCanvasPreview
                            spec={q.graph}
                            width={620}
                            height={340}
                            className="w-full h-auto max-w-[620px] rounded-lg"
                          />
                        </button>
                      </div>
                    )}

                    {/* Attached Image Preview */}
                    {q.imageDataUrl && (
                      <div className="relative rounded-xl border border-[#DADCE0] bg-white p-2 flex justify-center overflow-hidden">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleUpdateQuestion(q.id, { imageDataUrl: '' });
                          }}
                          title={isKm ? 'លុបរូបភាព' : 'Remove image'}
                          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-slate-600/85 text-white flex items-center justify-center shadow hover:bg-red-600 transition-colors cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                        <img
                          src={q.imageDataUrl}
                          alt={q.prompt}
                          className="max-h-72 w-auto rounded-lg object-contain"
                        />
                      </div>
                    )}

                    {/* Question Preview / Options Body */}
                    {q.type === 'short' && (
                      <div className="w-full sm:w-1/2 border-b border-dotted border-[#9AA0A6] py-2 text-sm text-[#70757A]">
                        {isKm ? 'អត្ថបទចម្លើយខ្លី' : 'Short answer text'}
                      </div>
                    )}

                    {q.type === 'paragraph' && (
                      <div className="w-full sm:w-4/5 border-b border-dotted border-[#9AA0A6] py-2 text-sm text-[#70757A]">
                        {isKm ? 'អត្ថបទចម្លើយវែង' : 'Long answer text'}
                      </div>
                    )}

                    {isOptionType && (
                      <div className="space-y-2.5">
                        {q.options.map((opt, oIdx) => (
                          <div key={`${q.id}_opt_${oIdx}`} className="flex items-center gap-2.5">
                            {q.type === 'mcq' && (
                              <span className="w-4 h-4 rounded-full border-2 border-[#9AA0A6] shrink-0" />
                            )}
                            {q.type === 'checkbox' && (
                              <span className="w-4 h-4 rounded-[3px] border-2 border-[#9AA0A6] shrink-0" />
                            )}
                            {q.type === 'dropdown' && (
                              <span className="w-5 text-xs font-mono-num text-[#5F6368] shrink-0">
                                {oIdx + 1}.
                              </span>
                            )}
                            {isActive ? (
                              <>
                                <div className="flex-1 min-w-0 space-y-1">
                                  {hasLatexMath(opt) && editingOptionKey !== `${q.id}:${oIdx}` ? (
                                    <div
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingOptionKey(`${q.id}:${oIdx}`);
                                      }}
                                      title={isKm ? 'ចុចដើម្បីកែជម្រើស' : 'Click to edit option'}
                                      className="w-full px-2 py-1.5 rounded bg-[#FAF8FF] hover:bg-[#F3EEFF] border border-transparent hover:border-[#DDD6FE] text-sm text-[#1E1B4B] cursor-text overflow-x-auto"
                                    >
                                      <MathText text={opt} />
                                    </div>
                                  ) : (
                                    <>
                                      <input
                                        type="text"
                                        autoFocus={editingOptionKey === `${q.id}:${oIdx}`}
                                        value={opt}
                                        onFocus={() => setEditingOptionKey(`${q.id}:${oIdx}`)}
                                        onBlur={() =>
                                          setEditingOptionKey((cur) =>
                                            cur === `${q.id}:${oIdx}` ? null : cur
                                          )
                                        }
                                        onChange={(e) => {
                                          const nextOpts = [...q.options];
                                          nextOpts[oIdx] = e.target.value;
                                          handleUpdateQuestion(q.id, { options: nextOpts });
                                        }}
                                        className="w-full text-sm text-[#202124] border-b border-transparent hover:border-[#DADCE0] focus:border-[#202124] focus:outline-none py-1 bg-transparent"
                                      />
                                      {hasLatexMath(opt) && (
                                        <div className="text-xs text-[#312E81] px-2 py-1 rounded bg-[#FAF8FF] border border-[#DDD6FE] overflow-x-auto">
                                          <MathText text={opt} />
                                        </div>
                                      )}
                                    </>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setMathModalTarget({ questionId: q.id, optionIndex: oIdx });
                                  }}
                                  title={isKm ? 'បញ្ចូលរូបមន្តក្នុងជម្រើស' : 'Insert math in option'}
                                  className="p-1 text-[#6D28D9] hover:bg-purple-50 rounded cursor-pointer shrink-0"
                                >
                                  <Sigma className="w-3.5 h-3.5" />
                                </button>
                                {q.options.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateQuestion(q.id, {
                                        options: q.options.filter((_, i) => i !== oIdx),
                                      })
                                    }
                                    aria-label="Remove option"
                                    className="p-1 text-[#70757A] hover:text-red-600 cursor-pointer shrink-0"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                )}
                              </>
                            ) : (
                              <span className="text-sm text-[#3C4043]">
                                <MathText text={opt} />
                              </span>
                            )}
                          </div>
                        ))}
                        {isActive && q.options.length < FORM_CONSTRAINTS.MAX_OPTIONS && (
                          <div className="flex items-center gap-2.5 pt-1 text-sm text-[#5F6368]">
                            {q.type === 'mcq' && (
                              <span className="w-4 h-4 rounded-full border-2 border-[#BDC1C6] shrink-0" />
                            )}
                            {q.type === 'checkbox' && (
                              <span className="w-4 h-4 rounded-[3px] border-2 border-[#BDC1C6] shrink-0" />
                            )}
                            {q.type === 'dropdown' && (
                              <span className="w-5 text-xs font-mono-num text-[#9AA0A6] shrink-0">
                                {q.options.length + 1}.
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateQuestion(q.id, {
                                  options: [
                                    ...q.options,
                                    isKm
                                      ? `ជម្រើសទី${q.options.length + 1}`
                                      : `Option ${q.options.length + 1}`,
                                  ],
                                })
                              }
                              className="hover:text-[#202124] hover:underline underline-offset-2 cursor-pointer"
                            >
                              {isKm ? 'បន្ថែមជម្រើស' : 'Add option'}
                            </button>
                            {(q.type === 'mcq' || q.type === 'checkbox') &&
                              !q.options.some((o) => /^(other|ផ្សេងៗ)$/i.test(o.trim())) && (
                                <>
                                  <span className="text-[#5F6368]">
                                    {isKm ? 'ឬ' : 'or'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateQuestion(q.id, {
                                        options: [
                                          ...q.options,
                                          isKm ? 'ផ្សេងៗ' : 'Other',
                                        ],
                                      })
                                    }
                                    className="font-medium text-[#1A73E8] hover:underline underline-offset-2 cursor-pointer"
                                  >
                                    {isKm ? 'បន្ថែម "ផ្សេងៗ"' : 'add "Other"'}
                                  </button>
                                </>
                              )}
                          </div>
                        )}
                      </div>
                    )}

                    {q.type === 'scale' && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-4 text-xs text-[#5F6368] font-mono-num">
                          <span>1</span>
                          <div className="flex-1 flex items-center justify-around border-b border-[#E8EAED] pb-2">
                            {['1', '2', '3', '4', '5'].map((n) => (
                              <span
                                key={n}
                                className="w-4 h-4 rounded-full border-2 border-[#9AA0A6]"
                                aria-hidden="true"
                              />
                            ))}
                          </div>
                          <span>5</span>
                        </div>
                        {isActive && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <input
                              type="text"
                              value={q.scaleLowLabel || ''}
                              onChange={(e) =>
                                handleUpdateQuestion(q.id, { scaleLowLabel: e.target.value })
                              }
                              placeholder={isKm ? 'ស្លាកកម្រិត ១ (ស្រេចចិត្ត)' : 'Label for 1 (optional)'}
                              className="text-xs border-b border-[#DADCE0] py-1 focus:outline-none focus:border-[#202124]"
                            />
                            <input
                              type="text"
                              value={q.scaleHighLabel || ''}
                              onChange={(e) =>
                                handleUpdateQuestion(q.id, { scaleHighLabel: e.target.value })
                              }
                              placeholder={isKm ? 'ស្លាកកម្រិត ៥ (ស្រេចចិត្ត)' : 'Label for 5 (optional)'}
                              className="text-xs border-b border-[#DADCE0] py-1 focus:outline-none focus:border-[#202124]"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Active card footer controls */}
                    {isActive && (
                      <div className="pt-3 border-t border-[#E8EAED] flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleMoveQuestion(idx, -1)}
                          disabled={idx === 0}
                          title={isKm ? 'រំកិលឡើង' : 'Move up'}
                          className="p-2 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] disabled:opacity-30 cursor-pointer disabled:cursor-default"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveQuestion(idx, 1)}
                          disabled={idx === draft.questions.length - 1}
                          title={isKm ? 'រំកិលចុះ' : 'Move down'}
                          className="p-2 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] disabled:opacity-30 cursor-pointer disabled:cursor-default"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateQuestion(q)}
                          title={isKm ? 'ចម្លងសំណួរ' : 'Duplicate'}
                          className="p-2 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          title={isKm ? 'លុបសំណួរ' : 'Delete'}
                          className="p-2 rounded-full text-[#5F6368] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <div className="h-6 w-px bg-[#DADCE0] mx-1" aria-hidden="true" />
                        <label className="flex items-center gap-2 text-xs sm:text-sm text-[#3C4043] cursor-pointer select-none">
                          <span>{isKm ? 'ចាំបាច់' : 'Required'}</span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={q.required}
                            onClick={() =>
                              handleUpdateQuestion(q.id, { required: !q.required })
                            }
                            className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer ${
                              q.required ? '' : 'bg-[#BDC1C6]'
                            }`}
                            style={q.required ? { backgroundColor: theme.accent } : undefined}
                          >
                            <span
                              className={`block w-3.5 h-3.5 bg-white rounded-full shadow transition-transform ${
                                q.required ? 'translate-x-4.5' : 'translate-x-0.5'
                              }`}
                            />
                          </button>
                        </label>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Quick Add Button at bottom */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleAddQuestion('short')}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-white border border-[#DADCE0] rounded-lg text-[#202124] hover:bg-[#F8F9FA] shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isKm ? 'បន្ថែមសំណួរ' : 'Add question'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowShareModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white rounded-lg shadow-xs hover:opacity-95 cursor-pointer"
                  style={{ backgroundColor: theme.accent }}
                >
                  <QrCode className="w-4 h-4" />
                  <span>{isKm ? 'បង្កើត QR & Link' : 'QR Code & Link'}</span>
                </button>
              </div>
            </div>

            {/* Floating Mini Vertical Action Toolbar matching Google Forms screenshot */}
            <aside
              aria-label="Form tools"
              className="flex md:flex-col items-center gap-1 bg-white rounded-lg shadow-sm border border-[#DADCE0] p-1.5 md:sticky md:top-4 self-center md:self-start"
            >
              <button
                type="button"
                onClick={() => handleAddQuestion('mcq')}
                title={isKm ? 'បន្ថែមសំណួរ' : 'Add question'}
                className="p-2.5 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
              >
                <Plus className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => importFileRef.current?.click()}
                title={isKm ? 'នាំចូលសំណួរ Excel / Word' : 'Import questions'}
                className="p-2.5 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
              >
                <Upload className="w-[18px] h-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => handleAddQuestion('paragraph')}
                title={isKm ? 'បន្ថែមចម្លើយអត្ថបទ' : 'Add text question'}
                className="p-2.5 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
              >
                <Type className="w-[18px] h-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = getTargetQuestionId();
                  if (targetId) handleTriggerImageUpload(targetId);
                }}
                title={isKm ? 'បញ្ចូលរូបភាព' : 'Add image'}
                className="p-2.5 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
              >
                <ImageIcon className="w-[18px] h-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setRespondentForm(null);
                  setSubmitted(false);
                  setFillError(null);
                  setPreviewMode(true);
                }}
                title={isKm ? 'បំពេញផ្ទាល់ Offline / Preview' : 'Preview & Fill Offline'}
                className="p-2.5 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
              >
                <Play className="w-[18px] h-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetId = getTargetQuestionId();
                  if (!targetId) return;
                  setActiveCardId(targetId);
                  setGraphModalQuestionId(targetId);
                }}
                title={isKm ? 'សង់ក្រាប 2D/3D & ធរណីមាត្រ' : 'Plot 2D/3D graph or geometry'}
                className="p-2.5 rounded-full text-[#5F6368] hover:bg-[#F1F3F4] cursor-pointer"
              >
                <Orbit className="w-[18px] h-[18px]" />
              </button>
            </aside>
          </div>
        )}

        {/* ── TAB 2: RESPONSES ───────────────────────────────────────── */}
        {tab === 'responses' && (
          <div className="max-w-[740px] mx-auto space-y-3.5">
            {/* Summary Header Card */}
            <div className="bg-white rounded-lg shadow-sm border border-[#DADCE0] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl font-display font-medium text-[#202124] tabular-nums">
                  {responses.length}{' '}
                  {isKm ? 'ចម្លើយ' : responses.length === 1 ? 'response' : 'responses'}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-emerald-300 text-emerald-700 bg-emerald-50 rounded-md hover:bg-emerald-100 cursor-pointer whitespace-nowrap"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>{isKm ? 'Excel (.xlsx)' : 'Excel (.xlsx)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-md hover:bg-[#F7FAF4] cursor-pointer whitespace-nowrap"
                    style={{ borderColor: theme.borderTint, color: theme.accent }}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isKm ? 'CSV' : 'CSV'}</span>
                  </button>
                  {responses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleClearResponses()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#DADCE0] rounded-md text-[#B91C1C] hover:bg-red-50 cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isKm ? 'លុបទាំងអស់' : 'Clear all'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E8EAED]">
                <div className="inline-flex items-center gap-1 bg-[#F1F3F4] p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setResponseView('summary')}
                    className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                      responseView === 'summary'
                        ? 'bg-white text-[#202124] shadow-xs'
                        : 'text-[#5F6368] hover:text-[#202124]'
                    }`}
                  >
                    {isKm ? 'សង្ខេប' : 'Summary'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setResponseView('individual');
                      setIndividualIdx(0);
                    }}
                    className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                      responseView === 'individual'
                        ? 'bg-white text-[#202124] shadow-xs'
                        : 'text-[#5F6368] hover:text-[#202124]'
                    }`}
                  >
                    {isKm ? 'ម្នាក់ៗ' : 'Individual'}
                  </button>
                </div>

                <label className="flex items-center gap-2 text-xs sm:text-sm text-[#3C4043] cursor-pointer">
                  <span>{isKm ? 'ទទួលចម្លើយ' : 'Accepting responses'}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={draft.isOpen}
                    onClick={() => void handleToggleAccepting()}
                    className={`relative w-9 h-5 rounded-full transition-colors cursor-pointer ${
                      draft.isOpen ? '' : 'bg-[#BDC1C6]'
                    }`}
                    style={draft.isOpen ? { backgroundColor: theme.accent } : undefined}
                  >
                    <span
                      className={`block w-3.5 h-3.5 bg-white rounded-full shadow transition-transform ${
                        draft.isOpen ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </label>
              </div>
            </div>

            {responses.length === 0 ? (
              <div className="bg-white rounded-lg shadow-sm border border-[#DADCE0] p-10 text-center space-y-3">
                <p className="text-sm text-[#5F6368]">
                  {isKm
                    ? 'មិនទាន់មានចម្លើយនៅឡើយទេ។ សូមចុច Preview ដើម្បីសាកល្បង ឬចែករំលែក QR Code ឱ្យសិស្សបំពេញ!'
                    : 'Waiting for responses. Preview the form or share its QR Code with students.'}
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRespondentForm(null);
                      setSubmitted(false);
                      setPreviewMode(true);
                    }}
                    className="px-4 py-2 text-xs font-semibold border border-[#DADCE0] rounded-md text-[#202124] hover:bg-[#F8F9FA] cursor-pointer"
                  >
                    {isKm ? 'សាកល្បងបំពេញ' : 'Try Preview'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowShareModal(true)}
                    className="px-4 py-2 text-xs font-semibold text-white rounded-md cursor-pointer"
                    style={{ backgroundColor: theme.accent }}
                  >
                    {isKm ? 'QR Code & Link' : 'Share QR Code'}
                  </button>
                </div>
              </div>
            ) : responseView === 'summary' ? (
              draft.questions.map((q) => {
                const values = responses
                  .map((r) => (r.answers[q.id] || '').trim())
                  .filter(Boolean);

                const isChartType =
                  q.type === 'mcq' ||
                  q.type === 'dropdown' ||
                  q.type === 'checkbox' ||
                  q.type === 'scale';

                const counts = new Map<string, number>();
                if (q.type === 'scale') {
                  ['1', '2', '3', '4', '5'].forEach((n) => counts.set(n, 0));
                  values.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
                } else if (q.type === 'checkbox') {
                  q.options.forEach((o) => counts.set(o, 0));
                  values.forEach((v) =>
                    v
                      .split(',')
                      .map((part) => part.trim())
                      .filter(Boolean)
                      .forEach((part) => counts.set(part, (counts.get(part) || 0) + 1))
                  );
                } else if (q.type === 'mcq' || q.type === 'dropdown') {
                  q.options.forEach((o) => counts.set(o, 0));
                  values.forEach((v) => counts.set(v, (counts.get(v) || 0) + 1));
                }

                const maxCount = Math.max(1, ...Array.from(counts.values()));

                return (
                  <div
                    key={q.id}
                    className="bg-white rounded-lg shadow-sm border border-[#DADCE0] p-5 sm:p-6 space-y-3"
                  >
                    <div>
                      <h3 className="text-[15px] font-medium text-[#202124]">
                        <MathText text={q.prompt} />
                      </h3>
                      <p className="text-xs text-[#5F6368] tabular-nums">
                        {values.length} {isKm ? 'ចម្លើយ' : 'responses'}
                      </p>
                    </div>

                    {isChartType ? (
                      <div className="space-y-2 pt-1">
                        {Array.from(counts.entries()).map(([label, cnt]) => {
                          const pct =
                            values.length > 0 ? Math.round((cnt / values.length) * 100) : 0;
                          return (
                            <div key={label} className="space-y-1">
                              <div className="flex items-center justify-between text-xs text-[#3C4043]">
                                <span className="truncate pr-2">
                                  <MathText text={label} />
                                </span>
                                <span className="font-mono-num shrink-0">
                                  {cnt} ({pct}%)
                                </span>
                              </div>
                              <div className="w-full h-2.5 bg-[#F1F3F4] rounded overflow-hidden">
                                <div
                                  className="h-full rounded transition-all"
                                  style={{
                                    width: `${(cnt / maxCount) * 100}%`,
                                    backgroundColor: theme.accent,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-52 overflow-y-auto pw-scroll">
                        {values.length === 0 ? (
                          <p className="text-xs text-[#70757A]">
                            {isKm ? 'មិនទាន់មានទិន្នន័យ' : 'No answers yet'}
                          </p>
                        ) : (
                          values.map((v, idx) => (
                            <div
                              key={`${q.id}_ans_${idx}`}
                              className="px-3 py-2 bg-[#F8F9FA] rounded text-sm text-[#202124]"
                            >
                              {v}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              /* Individual response viewer */
              (() => {
                const safeIdx = Math.min(individualIdx, responses.length - 1);
                const cur = responses[safeIdx];
                return (
                  <div className="space-y-3.5">
                    <div className="bg-white rounded-lg shadow-sm border border-[#DADCE0] px-5 py-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setIndividualIdx((i) => Math.max(0, i - 1))}
                          disabled={safeIdx === 0}
                          className="p-1.5 rounded-full hover:bg-[#F1F3F4] disabled:opacity-30 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-sm font-mono-num text-[#202124]">
                          {safeIdx + 1} / {responses.length}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setIndividualIdx((i) => Math.min(responses.length - 1, i + 1))
                          }
                          disabled={safeIdx >= responses.length - 1}
                          className="p-1.5 rounded-full hover:bg-[#F1F3F4] disabled:opacity-30 cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-[#5F6368]">
                        <span className="hidden sm:inline font-mono-num">
                          {new Date(cur.submittedAt).toLocaleString()}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteResponse(cur.id)}
                          title={isKm ? 'លុបចម្លើយនេះ' : 'Delete response'}
                          className="p-1.5 rounded-full text-[#5F6368] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div
                      className="bg-white rounded-lg shadow-sm border border-[#DADCE0] p-5 sm:p-6 divide-y divide-[#E8EAED]"
                      style={{ borderTop: `8px solid ${theme.accent}` }}
                    >
                      {cur.respondentEmail && (
                        <div className="py-3.5 first:pt-0 space-y-1">
                          <div className="text-xs font-medium text-[#5F6368] flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5" />
                            <span>Email</span>
                          </div>
                          <div className="text-sm text-[#202124]">{cur.respondentEmail}</div>
                        </div>
                      )}
                      {draft.questions.map((q) => (
                        <div key={q.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                          <div className="text-xs font-medium text-[#5F6368]">
                            <MathText text={q.prompt} />
                          </div>
                          <div className="text-sm text-[#202124]">
                            {cur.answers[q.id] || '—'}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* ── TAB 3: SETTINGS (Classic Google Forms Layout) ──────────── */}
        {tab === 'settings' && (() => {
          const fs: Required<FormSettings> = {
            ...DEFAULT_FORM_SETTINGS,
            ...(draft.settings || {}),
          };
          const patchFormSettings = (patch: Partial<FormSettings>) => {
            updateDraft(
              (p) => ({
                ...p,
                settings: {
                  ...DEFAULT_FORM_SETTINGS,
                  ...(p.settings || {}),
                  ...patch,
                },
              }),
              false
            );
          };
          const toggleAccordion = (
            key: 'responses' | 'presentation' | 'formDefaults' | 'questionDefaults'
          ) => {
            setOpenSettingsSections((prev) => ({ ...prev, [key]: !prev[key] }));
          };
          const renderSwitch = (
            checked: boolean,
            onToggle: () => void,
            label: string
          ) => (
            <button
              type="button"
              role="switch"
              aria-label={label}
              aria-checked={checked}
              onClick={onToggle}
              className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer shrink-0 ${
                checked ? '' : 'bg-[#BDC1C6]'
              }`}
              style={checked ? { backgroundColor: theme.accent } : undefined}
            >
              <span
                className={`block w-4 h-4 bg-white rounded-full shadow transition-transform ${
                  checked ? 'translate-x-5.5' : 'translate-x-0.5'
                }`}
              />
            </button>
          );

          return (
            <div className="max-w-[760px] mx-auto space-y-3.5">
              {/* Card 1: Settings (Make this a quiz + Responses + Presentation) */}
              <div className="bg-white rounded-lg shadow-sm border border-[#DADCE0] px-5 sm:px-7 py-2 divide-y divide-[#E8EAED]">
                {/* Row 1: Make this a quiz */}
                <div className="py-5 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-[15px] font-medium text-[#202124]">
                        {isKm ? 'ធ្វើទម្រង់នេះជាកម្រងសំណួរ (Quiz)' : 'Make this a quiz'}
                      </div>
                      <div className="text-xs text-[#5F6368] mt-0.5">
                        {isKm
                          ? 'កំណត់ពិន្ទុ ចម្លើយត្រឹមត្រូវ និងផ្តល់មតិកែលម្អដោយស្វ័យប្រវត្តិ'
                          : 'Assign point values, set answers, and automatically provide feedback'}
                      </div>
                    </div>
                    {renderSwitch(
                      fs.isQuiz,
                      () => patchFormSettings({ isQuiz: !fs.isQuiz }),
                      isKm ? 'ធ្វើទម្រង់នេះជា Quiz' : 'Make this a quiz'
                    )}
                  </div>

                  {fs.isQuiz && (
                    <div className="pl-2 sm:pl-4 pt-2 space-y-4 border-l-2 border-[#E8EAED]">
                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-[#5F6368] uppercase tracking-wider">
                          {isKm ? 'ការបង្ហាញពិន្ទុ' : 'Release grade'}
                        </div>
                        <label className="flex items-center gap-2.5 text-sm text-[#202124] cursor-pointer">
                          <input
                            type="radio"
                            name="releaseGrade"
                            checked={fs.releaseGrade === 'immediate'}
                            onChange={() => patchFormSettings({ releaseGrade: 'immediate' })}
                            className="accent-[#5B41E0]"
                          />
                          <span>
                            {isKm
                              ? 'ភ្លាមៗបន្ទាប់ពីបញ្ជូនចម្លើយ'
                              : 'Immediately after each submission'}
                          </span>
                        </label>
                        <label className="flex items-center gap-2.5 text-sm text-[#202124] cursor-pointer">
                          <input
                            type="radio"
                            name="releaseGrade"
                            checked={fs.releaseGrade === 'manual'}
                            onChange={() => patchFormSettings({ releaseGrade: 'manual' })}
                            className="accent-[#5B41E0]"
                          />
                          <span>
                            {isKm
                              ? 'ក្រោយពេលគ្រូពិនិត្យដោយដៃ'
                              : 'Later, after manual review'}
                          </span>
                        </label>
                      </div>

                      <div className="space-y-2">
                        <div className="text-xs font-semibold text-[#5F6368] uppercase tracking-wider">
                          {isKm ? 'ការកំណត់សម្រាប់អ្នកឆ្លើយ' : 'Respondent settings'}
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm text-[#202124]">
                            {isKm ? 'បង្ហាញសំណួរដែលខុស' : 'Missed questions'}
                          </span>
                          {renderSwitch(
                            fs.showMissedQuestions,
                            () => patchFormSettings({ showMissedQuestions: !fs.showMissedQuestions }),
                            'Missed questions'
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm text-[#202124]">
                            {isKm ? 'បង្ហាញចម្លើយត្រឹមត្រូវ' : 'Correct answers'}
                          </span>
                          {renderSwitch(
                            fs.showCorrectAnswers,
                            () => patchFormSettings({ showCorrectAnswers: !fs.showCorrectAnswers }),
                            'Correct answers'
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-sm text-[#202124]">
                            {isKm ? 'បង្ហាញតម្លៃពិន្ទុ' : 'Point values'}
                          </span>
                          {renderSwitch(
                            fs.showPointValues,
                            () => patchFormSettings({ showPointValues: !fs.showPointValues }),
                            'Point values'
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1">
                        <div>
                          <div className="text-sm text-[#202124]">
                            {isKm ? 'ពិន្ទុលំនាំដើមក្នុងមួយសំណួរ' : 'Default question point value'}
                          </div>
                          <div className="text-xs text-[#5F6368]">
                            {isKm ? 'ប្រើសម្រាប់សំណួរថ្មីៗ' : 'Point values for every new question'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={fs.defaultPointValue}
                            onChange={(e) =>
                              patchFormSettings({
                                defaultPointValue: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                              })
                            }
                            className="w-16 px-2.5 py-1 text-sm text-center border border-[#DADCE0] rounded focus:outline-none focus:border-[#5B41E0] font-mono-num"
                          />
                          <span className="text-xs text-[#5F6368]">{isKm ? 'ពិន្ទុ' : 'pts'}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Row 2: Responses (Accordion) */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleAccordion('responses')}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer group"
                  >
                    <div className="min-w-0">
                      <div className="text-[15px] font-medium text-[#202124]">
                        {isKm ? 'ចម្លើយ (Responses)' : 'Responses'}
                      </div>
                      <div className="text-xs text-[#5F6368] mt-0.5">
                        {isKm
                          ? 'គ្រប់គ្រងរបៀបប្រមូល និងការពារចម្លើយរបស់សិស្ស'
                          : 'Manage how responses are collected and protected'}
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-[#5F6368] transition-transform shrink-0 ${
                        openSettingsSections.responses ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openSettingsSections.responses && (
                    <div className="pb-5 pl-2 sm:pl-4 space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="text-sm text-[#202124]">
                            {isKm ? 'អនុញ្ញាតឱ្យឆ្លើយទម្រង់' : 'Accepting responses'}
                          </div>
                          <div className="text-xs text-[#5F6368]">
                            {isKm
                              ? 'បិទនៅពេលចប់ម៉ោងដើម្បីឈប់ទទួលចម្លើយថ្មី'
                              : 'Turn off when class ends to close submissions'}
                          </div>
                        </div>
                        {renderSwitch(
                          draft.isOpen,
                          () => void handleToggleAccepting(),
                          isKm ? 'អនុញ្ញាតឱ្យឆ្លើយ' : 'Accepting responses'
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-sm text-[#202124]">
                            {isKm ? 'ប្រមូលអាសយដ្ឋានអ៊ីមែល' : 'Collect email addresses'}
                          </div>
                        </div>
                        <select
                          value={draft.emailMode || 'none'}
                          onChange={(e) =>
                            updateDraft(
                              (p) => ({ ...p, emailMode: e.target.value as EmailMode }),
                              false
                            )
                          }
                          className="px-3 py-1.5 text-sm border border-[#DADCE0] rounded bg-white text-[#202124] focus:outline-none focus:border-[#5B41E0]"
                        >
                          <option value="none">{isKm ? 'មិនប្រមូលទេ' : 'Do not collect'}</option>
                          <option value="optional">{isKm ? 'ស្រេចចិត្ត' : 'Optional'}</option>
                          <option value="required">{isKm ? 'ចាំបាច់ត្រូវបំពេញ' : 'Required'}</option>
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="text-sm text-[#202124]">
                          {isKm
                            ? 'ផ្ញើច្បាប់ចម្លងចម្លើយទៅអ្នកឆ្លើយ'
                            : 'Send responders a copy of their response'}
                        </div>
                        <select
                          value={fs.sendResponseCopy}
                          onChange={(e) =>
                            patchFormSettings({
                              sendResponseCopy: e.target.value as 'off' | 'requested' | 'always',
                            })
                          }
                          className="px-3 py-1.5 text-sm border border-[#DADCE0] rounded bg-white text-[#202124] focus:outline-none focus:border-[#5B41E0]"
                        >
                          <option value="off">{isKm ? 'បិទ' : 'Off'}</option>
                          <option value="requested">{isKm ? 'ពេលមានការស្នើ' : 'When requested'}</option>
                          <option value="always">{isKm ? 'ជានិច្ច' : 'Always'}</option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="text-sm text-[#202124]">
                            {isKm ? 'អនុញ្ញាតឱ្យកែចម្លើយ' : 'Allow response editing'}
                          </div>
                          <div className="text-xs text-[#5F6368]">
                            {isKm
                              ? 'អាចកែប្រែចម្លើយក្រោយពេលបញ្ជូន'
                              : 'Responses can be changed after being submitted'}
                          </div>
                        </div>
                        {renderSwitch(
                          fs.allowResponseEditing,
                          () => patchFormSettings({ allowResponseEditing: !fs.allowResponseEditing }),
                          'Allow response editing'
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="text-sm text-[#202124]">
                            {isKm ? 'កំណត់ឱ្យឆ្លើយបានតែ ១ ដង' : 'Limit to 1 response'}
                          </div>
                          <div className="text-xs text-[#5F6368]">
                            {isKm
                              ? 'រារាំងការផ្ញើចម្លើយច្រើនដងពីឧបករណ៍តែមួយ'
                              : 'Prevent duplicate submissions from the same device'}
                          </div>
                        </div>
                        {renderSwitch(
                          fs.limitOneResponse,
                          () => patchFormSettings({ limitOneResponse: !fs.limitOneResponse }),
                          'Limit to 1 response'
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Row 3: Presentation (Accordion) */}
                <div>
                  <button
                    type="button"
                    onClick={() => toggleAccordion('presentation')}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[15px] font-medium text-[#202124]">
                        {isKm ? 'ការបង្ហាញ (Presentation)' : 'Presentation'}
                      </div>
                      <div className="text-xs text-[#5F6368] mt-0.5">
                        {isKm
                          ? 'គ្រប់គ្រងរបៀបបង្ហាញទម្រង់ និងលទ្ធផលចម្លើយ'
                          : 'Manage how the form and responses are presented'}
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-5 h-5 text-[#5F6368] transition-transform shrink-0 ${
                        openSettingsSections.presentation ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openSettingsSections.presentation && (
                    <div className="pb-5 pl-2 sm:pl-4 space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <div className="text-sm text-[#202124]">
                          {isKm ? 'បង្ហាញរបារវឌ្ឍនភាព' : 'Show progress bar'}
                        </div>
                        {renderSwitch(
                          fs.showProgressBar,
                          () => patchFormSettings({ showProgressBar: !fs.showProgressBar }),
                          'Show progress bar'
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div className="text-sm text-[#202124]">
                          {isKm ? 'ច្របល់លំដាប់សំណួរ' : 'Shuffle question order'}
                        </div>
                        {renderSwitch(
                          fs.shuffleQuestions,
                          () => patchFormSettings({ shuffleQuestions: !fs.shuffleQuestions }),
                          'Shuffle question order'
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-sm text-[#202124]">
                          {isKm ? 'សារបញ្ជាក់ក្រោយពេលបញ្ជូន' : 'Confirmation message'}
                        </label>
                        <input
                          type="text"
                          value={draft.confirmationMessage}
                          onChange={(e) =>
                            updateDraft(
                              (p) => ({ ...p, confirmationMessage: e.target.value }),
                              false
                            )
                          }
                          className="w-full px-3 py-2 text-sm border border-[#DADCE0] rounded focus:outline-none focus:border-[#5B41E0]"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div className="text-sm text-[#202124]">
                          {isKm
                            ? 'បង្ហាញតំណភ្ជាប់ផ្ញើចម្លើយម្តងទៀត'
                            : 'Show link to submit another response'}
                        </div>
                        {renderSwitch(
                          fs.showSubmitAnother,
                          () => patchFormSettings({ showSubmitAnother: !fs.showSubmitAnother }),
                          'Show link to submit another response'
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-4">
                        <div className="text-sm text-[#202124]">
                          {isKm ? 'បង្ហាញសង្ខេបលទ្ធផល' : 'View results summary'}
                        </div>
                        {renderSwitch(
                          fs.viewResultsSummary,
                          () => patchFormSettings({ viewResultsSummary: !fs.viewResultsSummary }),
                          'View results summary'
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Card 2: Defaults */}
              <div className="bg-white rounded-lg shadow-sm border border-[#DADCE0] px-5 sm:px-7 py-2">
                <div className="pt-4 pb-2 text-base font-display font-medium text-[#202124]">
                  {isKm ? 'លំនាំដើម (Defaults)' : 'Defaults'}
                </div>

                <div className="divide-y divide-[#E8EAED]">
                  {/* Form defaults */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleAccordion('formDefaults')}
                      className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[15px] font-medium text-[#202124]">
                          {isKm ? 'លំនាំដើមទម្រង់ (Form defaults)' : 'Form defaults'}
                        </div>
                        <div className="text-xs text-[#5F6368] mt-0.5">
                          {isKm
                            ? 'ការកំណត់អនុវត្តចំពោះទម្រង់នេះ និងទម្រង់ថ្មីៗ'
                            : 'Settings applied to this form and new forms'}
                        </div>
                      </div>
                      <ChevronDown
                        className={`w-5 h-5 text-[#5F6368] transition-transform shrink-0 ${
                          openSettingsSections.formDefaults ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {openSettingsSections.formDefaults && (
                      <div className="pb-4 pl-2 sm:pl-4 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-sm text-[#202124]">
                          {isKm
                            ? 'ប្រមូលអ៊ីមែលតាមលំនាំដើម'
                            : 'Collect email addresses by default'}
                        </span>
                        <select
                          value={fs.defaultEmailMode}
                          onChange={(e) => {
                            const nextMode = e.target.value as EmailMode;
                            updateDraft(
                              (p) => ({
                                ...p,
                                emailMode: nextMode,
                                settings: {
                                  ...DEFAULT_FORM_SETTINGS,
                                  ...(p.settings || {}),
                                  defaultEmailMode: nextMode,
                                },
                              }),
                              false
                            );
                          }}
                          className="px-3 py-1.5 text-sm border border-[#DADCE0] rounded bg-white text-[#202124] focus:outline-none focus:border-[#5B41E0]"
                        >
                          <option value="none">{isKm ? 'មិនប្រមូលទេ' : 'Do not collect'}</option>
                          <option value="optional">{isKm ? 'ស្រេចចិត្ត' : 'Optional'}</option>
                          <option value="required">{isKm ? 'ចាំបាច់' : 'Required'}</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Question defaults */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleAccordion('questionDefaults')}
                      className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[15px] font-medium text-[#202124]">
                          {isKm ? 'លំនាំដើមសំណួរ (Question defaults)' : 'Question defaults'}
                        </div>
                        <div className="text-xs text-[#5F6368] mt-0.5">
                          {isKm
                            ? 'ការកំណត់អនុវត្តចំពោះសំណួរថ្មីទាំងអស់'
                            : 'Settings applied to all new questions'}
                        </div>
                      </div>
                      <ChevronDown
                        className={`w-5 h-5 text-[#5F6368] transition-transform shrink-0 ${
                          openSettingsSections.questionDefaults ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {openSettingsSections.questionDefaults && (
                      <div className="pb-4 pl-2 sm:pl-4 flex items-center justify-between gap-4">
                        <span className="text-sm text-[#202124]">
                          {isKm
                            ? 'កំណត់សំណួរថ្មីៗជាចាំបាច់តាមលំនាំដើម'
                            : 'Make questions required by default'}
                        </span>
                        {renderSwitch(
                          fs.defaultRequired,
                          () => patchFormSettings({ defaultRequired: !fs.defaultRequired }),
                          'Make questions required by default'
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Card 3: Theme Color & Header Banner */}
              <div className="bg-white rounded-lg shadow-sm border border-[#DADCE0] p-5 sm:p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div className="text-sm font-medium text-[#202124]">
                      {isKm ? 'ពណ៌ទម្រង់' : 'Theme color'}
                    </div>
                    <div className="flex items-center gap-2">
                      {FORM_THEMES.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => updateDraft((p) => ({ ...p, themeId: t.id }), false)}
                          title={isKm ? t.nameKm : t.name}
                          className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer ${
                            draft.themeId === t.id ? 'ring-2 ring-offset-2 ring-[#202124]' : ''
                          }`}
                          style={{ backgroundColor: t.accent }}
                        >
                          {draft.themeId === t.id && <Check className="w-4 h-4 text-white" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-sm font-medium text-[#202124]">
                      {isKm ? 'រូបក្បាលទម្រង់' : 'Header banner'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {FORM_BANNERS.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => updateDraft((p) => ({ ...p, bannerId: b.id }), false)}
                          className={`px-2.5 py-1.5 text-xs rounded border cursor-pointer ${
                            draft.bannerId === b.id
                              ? 'bg-[#202124] text-white border-[#202124]'
                              : 'bg-white text-[#3C4043] border-[#DADCE0] hover:bg-[#F8F9FA]'
                          }`}
                        >
                          {isKm ? b.nameKm : b.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

            {/* Cloud Account & My Published Forms */}
            <div className="bg-white rounded-lg shadow-sm border border-[#DADCE0] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-display font-semibold text-[#202124]">
                    {isKm ? 'ទម្រង់ដែលបាន Publish លើ Cloud' : 'Published Cloud Forms'}
                  </h3>
                  <p className="text-xs text-[#5F6368]">
                    {isKm
                      ? 'ចូលគណនី Google ដើម្បីរក្សាទុកទម្រង់ និងប្រមូលចម្លើយពីសិស្សគ្រប់ឧបករណ៍។'
                      : 'Sign in with Google to publish forms and collect student responses live.'}
                  </p>
                </div>
                {user ? (
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#DADCE0] rounded-md text-[#3C4043] hover:bg-[#F8F9FA] cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{isKm ? 'ចាកចេញ' : 'Sign out'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleSignIn()}
                    disabled={isSigningIn}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-md cursor-pointer disabled:opacity-60"
                    style={{ backgroundColor: '#5B41E0' }}
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{isKm ? 'ចូលដោយ Google' : 'Sign in with Google'}</span>
                  </button>
                )}
              </div>

              {user && (
                <div className="divide-y divide-[#E8EAED] border-t border-[#E8EAED]">
                  {myPublishedForms.length === 0 ? (
                    <p className="py-4 text-xs text-[#5F6368]">
                      {isKm
                        ? 'មិនទាន់មានទម្រង់ Live នៅឡើយទេ។ សូមចុចប៊ូតុង Publish ខាងលើ។'
                        : 'No published forms yet. Click Publish above to create your first live form.'}
                    </p>
                  ) : (
                    myPublishedForms.map((f) => (
                      <div
                        key={f.id}
                        className="py-3 flex flex-wrap items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => void handleLoadPublishedForm(f.id)}
                          className="text-left hover:underline cursor-pointer"
                        >
                          <div className="text-sm font-medium text-[#202124]">{f.title}</div>
                          <div className="text-xs text-[#5F6368] font-mono-num">
                            {f.id} · {f.isOpen ? (isKm ? 'បើក' : 'Open') : isKm ? 'បិទ' : 'Closed'}
                          </div>
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleLoadPublishedForm(f.id)}
                            className="px-2.5 py-1 text-xs font-medium border border-[#DADCE0] rounded hover:bg-[#F8F9FA] cursor-pointer"
                          >
                            {isKm ? 'បើក' : 'Open'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeletePublishedForm(f.id)}
                            className="p-1.5 rounded text-[#5F6368] hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            title={isKm ? 'លុបទម្រង់' : 'Delete form'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* ── QR Code & Direct Share Link Modal ──────────────────────── */}
      {showShareModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowShareModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-xl shadow-xl border border-[#DADCE0] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-5 py-3.5 flex items-center justify-between text-white"
              style={{ backgroundColor: theme.accent }}
            >
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5" />
                <h3 className="font-display font-semibold text-base">
                  {isKm ? 'QR Code និង Link ទម្រង់' : 'Form QR Code & Link'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="p-1 rounded-full hover:bg-white/20 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {!draft.isLive && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5 text-xs text-amber-900 space-y-1.5">
                  <div className="font-semibold">
                    {isKm
                      ? 'ទម្រង់នេះមិនទាន់ Publish Live ទេ'
                      : 'This form is currently a local draft'}
                  </div>
                  <p>
                    {isKm
                      ? 'ចុច Publish ដើម្បីបង្កើតកូដផ្ទាល់ខ្លួន និងប្រមូលចម្លើយពីសិស្សតាមអ៊ីនធឺណិត។'
                      : 'Click Publish to get a live room code and collect student responses online.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowShareModal(false);
                      void handlePublish();
                    }}
                    className="px-3 py-1 text-xs font-semibold text-white rounded cursor-pointer"
                    style={{ backgroundColor: '#5B41E0' }}
                  >
                    {isKm ? 'Publish ឥឡូវនេះ' : 'Publish now'}
                  </button>
                </div>
              )}

              {isCurrentUrlPrivate && (
                <div className="bg-amber-50 border border-amber-300 rounded-lg px-3.5 py-2.5 text-xs text-amber-900 space-y-1.5">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <p>
                      {isKm
                        ? 'Link បច្ចុប្បន្នជា Preview ឯកជន (ais-dev)។ សិស្សអាចជួប Google 403! សូមបិទភ្ជាប់ Link សាធារណៈ (ais-pre ឬ Vercel/Netlify) ខាងក្រោម។'
                        : 'This QR points to a private preview URL (ais-dev). Students may see Google 403. Paste your public/shared URL below.'}
                    </p>
                  </div>
                  {!editingPublicUrl && (
                    <button
                      type="button"
                      onClick={() => setEditingPublicUrl(true)}
                      className="text-xs font-semibold underline text-amber-900 cursor-pointer"
                    >
                      {isKm ? 'កំណត់ Link សាធារណៈ' : 'Set public URL'}
                    </button>
                  )}
                </div>
              )}

              {editingPublicUrl && (
                <div className="space-y-2 bg-[#F8F9FA] p-3 rounded-lg border border-[#DADCE0]">
                  <label className="block text-xs font-medium text-[#3C4043]">
                    {isKm ? 'URL សាធារណៈ (ឧ. ais-pre-... ឬ vercel.app)' : 'Public app URL'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={publicUrlInput}
                      onChange={(e) => setPublicUrlInput(e.target.value)}
                      placeholder="https://ais-pre-..."
                      className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#DADCE0] rounded focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSavePublicUrl}
                      className="px-3 py-1.5 text-xs font-semibold text-white rounded cursor-pointer"
                      style={{ backgroundColor: theme.accent }}
                    >
                      {isKm ? 'រក្សាទុក' : 'Save'}
                    </button>
                  </div>
                </div>
              )}

              {/* High-res QR preview */}
              <div className="flex flex-col items-center justify-center bg-[#F8FAF6] border border-[#DCE4D8] rounded-xl p-4 gap-2">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR code for ${draft.title}`}
                    className="w-52 h-52 rounded-lg bg-white p-1.5 border border-[#E2E8F0]"
                  />
                ) : (
                  <div className="w-52 h-52 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-xs text-[#70757A]">
                    QR
                  </div>
                )}
                {draft.isLive && (
                  <div className="text-xs text-[#3C4043] font-mono-num">
                    {isKm ? 'កូដទម្រង់៖' : 'Code:'} <strong>{draft.id}</strong>
                  </div>
                )}
              </div>

              {/* Direct Copy Link Box */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  aria-label="Form share link"
                  className="flex-1 px-3 py-2 text-xs bg-[#F8F9FA] border border-[#DADCE0] rounded text-[#202124] truncate font-mono-num"
                />
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white rounded cursor-pointer whitespace-nowrap"
                  style={{ backgroundColor: theme.accent }}
                >
                  {linkCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{linkCopied ? (isKm ? 'បានចម្លង' : 'Copied') : isKm ? 'ចម្លង' : 'Copy'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadQrPng}
                  disabled={!qrDataUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[#DADCE0] rounded-md text-[#202124] hover:bg-[#F8F9FA] cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  <span>{isKm ? 'ទាញយក QR (.png)' : 'Download QR PNG'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingPublicUrl((v) => !v)}
                  className="text-xs font-medium text-[#5F6368] hover:text-[#202124] cursor-pointer"
                >
                  {editingPublicUrl
                    ? isKm
                      ? 'បិទ'
                      : 'Cancel'
                    : isKm
                      ? 'ប្តូរ URL សាធារណៈ'
                      : 'Change public URL'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hidden File Inputs for Import (Excel/Word/CSV/TXT) & Question Image Upload */}
      <input
        ref={importFileRef}
        type="file"
        accept=".xlsx,.xls,.csv,.txt,.doc,.html"
        onChange={(e) => void handleImportFile(e)}
        className="hidden"
      />
      <input
        ref={imageUploadRef}
        type="file"
        accept="image/*"
        onChange={handleImageFileSelected}
        className="hidden"
      />

      {/* MathType Equation Editor Modal */}
      {mathModalTarget && (
        <MathTypeModal
          language={settings.language}
          initialLatex={
            typeof mathModalTarget.optionIndex === 'number'
              ? ''
              : draft.questions.find((q) => q.id === mathModalTarget.questionId)?.mathLatex || ''
          }
          targetLabel={
            typeof mathModalTarget.optionIndex === 'number'
              ? isKm
                ? `ជម្រើសទី ${mathModalTarget.optionIndex + 1}`
                : `Option ${mathModalTarget.optionIndex + 1}`
              : isKm
                ? 'សំណួរ'
                : 'Question'
          }
          onInsertInline={handleInsertInlineMath}
          onInsertDisplay={handleInsertDisplayMath}
          onClose={() => setMathModalTarget(null)}
        />
      )}

      {/* 2D/3D Graph & Geometry Plotter Modal */}
      {graphModalQuestionId && (
        <GraphPlotterModal
          language={settings.language}
          initialSpec={
            draft.questions.find((q) => q.id === graphModalQuestionId)?.graph || null
          }
          onSave={handleSaveGraph}
          onClose={() => setGraphModalQuestionId(null)}
        />
      )}
    </div>
  );
};
