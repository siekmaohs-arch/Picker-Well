export type FormQuestionType =
  | 'short'
  | 'paragraph'
  | 'mcq'
  | 'checkbox'
  | 'dropdown'
  | 'scale';

export type FormThemeId = 'forest' | 'purple' | 'blue' | 'teal' | 'amber';

export type FormBannerId = 'mountain' | 'classroom' | 'ocean' | 'minimal';

export type EmailMode = 'none' | 'optional' | 'required';

export type GraphMode = '2d' | '3d' | 'geometry';

export type GeometryShapeId =
  | 'right_triangle'
  | 'triangle'
  | 'circle'
  | 'rectangle'
  | 'trapezoid'
  | 'cube'
  | 'cylinder'
  | 'cone'
  | 'sphere'
  | 'pyramid';

export interface FormGraphFunction {
  id: string;
  expr: string;
  color: string;
}

export interface FormGraphPoint {
  id: string;
  x: number;
  y: number;
  label: string;
  color: string;
  dashed?: boolean;
}

export interface FormGraphSpec {
  mode: GraphMode;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  showGrid?: boolean;
  functions: FormGraphFunction[];
  points: FormGraphPoint[];
  surfaceExpr: string;
  rotX: number;
  rotZ: number;
  geometryShape: GeometryShapeId;
  geoLabelA: string;
  geoLabelB: string;
  geoLabelC: string;
  geoLabelH: string;
  geoTitle?: string;
}

export interface FormQuestion {
  id: string;
  prompt: string;
  description?: string;
  type: FormQuestionType;
  required: boolean;
  options: string[];
  scaleLowLabel?: string;
  scaleHighLabel?: string;
  mathLatex?: string;
  graph?: FormGraphSpec | null;
  imageDataUrl?: string;
}

export interface FormSettings {
  // Quiz mode
  isQuiz?: boolean;
  releaseGrade?: 'immediate' | 'manual';
  showMissedQuestions?: boolean;
  showCorrectAnswers?: boolean;
  showPointValues?: boolean;
  defaultPointValue?: number;
  // Responses
  sendResponseCopy?: 'off' | 'requested' | 'always';
  allowResponseEditing?: boolean;
  limitOneResponse?: boolean;
  // Presentation
  showProgressBar?: boolean;
  shuffleQuestions?: boolean;
  showSubmitAnother?: boolean;
  viewResultsSummary?: boolean;
  // Defaults
  defaultEmailMode?: EmailMode;
  defaultRequired?: boolean;
}

export const DEFAULT_FORM_SETTINGS: Required<FormSettings> = {
  isQuiz: false,
  releaseGrade: 'immediate',
  showMissedQuestions: true,
  showCorrectAnswers: true,
  showPointValues: true,
  defaultPointValue: 1,
  sendResponseCopy: 'off',
  allowResponseEditing: false,
  limitOneResponse: false,
  showProgressBar: false,
  shuffleQuestions: false,
  showSubmitAnother: true,
  viewResultsSummary: false,
  defaultEmailMode: 'none',
  defaultRequired: false,
};

export interface FormDraft {
  id: string;
  title: string;
  description: string;
  themeId: FormThemeId;
  bannerId: FormBannerId;
  confirmationMessage: string;
  isOpen: boolean;
  emailMode?: EmailMode;
  settings?: FormSettings;
  questions: FormQuestion[];
  titleBold?: boolean;
  titleItalic?: boolean;
  titleUnderline?: boolean;
  starred?: boolean;
  isLive?: boolean;
  ownerId?: string;
}

export interface FormResponseRecord {
  id: string;
  respondentName: string;
  respondentEmail?: string;
  answers: Record<string, string>;
  submittedAt: number;
}

export interface FormTheme {
  id: FormThemeId;
  name: string;
  nameKm: string;
  accent: string;
  accentDark: string;
  pageBg: string;
  tintBg: string;
  borderTint: string;
}

export const FORM_THEMES: FormTheme[] = [
  {
    id: 'forest',
    name: 'Forest Green',
    nameKm: 'បៃតងព្រៃភ្នំ',
    accent: '#1F6E0A',
    accentDark: '#165007',
    pageBg: '#EBF2E8',
    tintBg: '#F2F7F0',
    borderTint: '#C8DEC0',
  },
  {
    id: 'purple',
    name: 'Classic Purple',
    nameKm: 'ស្វាយទម្រង់ដើម',
    accent: '#673AB7',
    accentDark: '#512DA8',
    pageBg: '#F0EBF8',
    tintBg: '#F6F2FC',
    borderTint: '#D8C9F0',
  },
  {
    id: 'blue',
    name: 'Classroom Blue',
    nameKm: 'ខៀវថ្នាក់រៀន',
    accent: '#1D4ED8',
    accentDark: '#1E40AF',
    pageBg: '#EAF1FC',
    tintBg: '#F2F6FE',
    borderTint: '#C5D8F8',
  },
  {
    id: 'teal',
    name: 'Mint Teal',
    nameKm: 'បៃតងសមុទ្រ',
    accent: '#0F766E',
    accentDark: '#115E59',
    pageBg: '#E6F4F2',
    tintBg: '#EFF8F7',
    borderTint: '#BBE0DA',
  },
  {
    id: 'amber',
    name: 'Warm Amber',
    nameKm: 'លឿងកក់ក្តៅ',
    accent: '#B45309',
    accentDark: '#92400E',
    pageBg: '#FBF2E4',
    tintBg: '#FDF7EE',
    borderTint: '#EAD3B1',
  },
];

export const FORM_BANNERS: { id: FormBannerId; name: string; nameKm: string }[] = [
  { id: 'mountain', name: 'Hiking Trail', nameKm: 'ផ្លូវភ្នំ' },
  { id: 'classroom', name: 'Classroom Desk', nameKm: 'ថ្នាក់រៀន' },
  { id: 'ocean', name: 'Quiet Waves', nameKm: 'រលកសមុទ្រ' },
  { id: 'minimal', name: 'Solid Header', nameKm: 'គ្មានរូប' },
];

export function getFormTheme(themeId: FormThemeId): FormTheme {
  return FORM_THEMES.find((t) => t.id === themeId) || FORM_THEMES[0];
}

export function createFormId(): string {
  return 'q_' + Math.random().toString(36).slice(2, 9);
}

export function generateFormCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function getStarterExitTicket(lang: 'en' | 'km'): FormDraft {
  return {
    id: 'exit-ticket',
    title: 'Exit Ticket',
    description:
      lang === 'km'
        ? 'មុនពេលចាកចេញពីថ្នាក់ថ្ងៃនេះ សូមឆ្លើយសំណួរខាងក្រោម។'
        : 'Before you leave class today, answer the following questions.',
    themeId: 'forest',
    bannerId: 'mountain',
    confirmationMessage:
      lang === 'km'
        ? 'អរគុណ! ចម្លើយរបស់អ្នកត្រូវបានកត់ត្រារួចរាល់។'
        : 'Thank you! Your response has been recorded.',
    isOpen: true,
    starred: false,
    titleBold: false,
    titleItalic: false,
    titleUnderline: false,
    isLive: false,
    questions: [
      {
        id: 'q_name',
        prompt: lang === 'km' ? 'ឈ្មោះ (Name)' : 'Name',
        type: 'short',
        required: true,
        options: [],
      },
      {
        id: 'q_understand',
        prompt:
          lang === 'km'
            ? 'តើអ្នកយល់មេរៀនថ្ងៃនេះកម្រិតណា?'
            : 'How well did you understand today’s lesson?',
        type: 'scale',
        required: true,
        options: [],
        scaleLowLabel: lang === 'km' ? 'មិនទាន់យល់' : 'Need help',
        scaleHighLabel: lang === 'km' ? 'យល់ច្បាស់' : 'Very clear',
      },
      {
        id: 'q_learned',
        prompt:
          lang === 'km'
            ? 'ចំណុចសំខាន់មួយដែលអ្នកបានរៀនថ្ងៃនេះ'
            : 'One important thing you learned today',
        type: 'paragraph',
        required: true,
        options: [],
      },
      {
        id: 'q_question',
        prompt:
          lang === 'km'
            ? 'តើអ្នកមានសំណួរអ្វីផ្សេងទៀតទេ?'
            : 'Any question you still have?',
        type: 'short',
        required: false,
        options: [],
      },
    ],
  };
}

export function getFormTemplates(lang: 'en' | 'km'): {
  id: string;
  label: string;
  summary: string;
  build: () => FormDraft;
}[] {
  return [
    {
      id: 'classic-google-form',
      label:
        lang === 'km'
          ? 'Google Form ដើម (Untitled form)'
          : 'Classic Google Form (Untitled form)',
      summary:
        lang === 'km'
          ? 'ពណ៌ស្វាយដើម · Untitled Question · ពហុជ្រើសរើស · Add "Other"'
          : 'Classic purple layout · Untitled Question · Multiple choice · add "Other"',
      build: () => ({
        id: 'untitled-form',
        title: 'Untitled form',
        description: '',
        themeId: 'purple',
        bannerId: 'minimal',
        confirmationMessage:
          lang === 'km'
            ? 'អរគុណ! ចម្លើយរបស់អ្នកត្រូវបានកត់ត្រារួចរាល់។'
            : 'Your response has been recorded.',
        isOpen: true,
        emailMode: 'none',
        isLive: false,
        questions: [
          {
            id: createFormId(),
            prompt: 'Untitled Question',
            type: 'mcq',
            required: false,
            options: ['Option 1'],
          },
        ],
      }),
    },
    {
      id: 'exit-ticket',
      label: lang === 'km' ? 'សំបុត្រចេញពីថ្នាក់ (Exit Ticket)' : 'Exit Ticket',
      summary:
        lang === 'km'
          ? 'ឈ្មោះ កម្រិតយល់ដឹង និងចំណុចដែលបានរៀន'
          : 'Name, lesson clarity scale, takeaway & questions',
      build: () => getStarterExitTicket(lang),
    },
    {
      id: 'feedback',
      label: lang === 'km' ? 'មតិយោបល់សិក្ខាសាលា' : 'Session Feedback',
      summary:
        lang === 'km'
          ? 'វាយតម្លៃមេរៀន ជម្រើសប្រធានបទ និងយោបល់'
          : 'Rating, favorite activities & open suggestions',
      build: () => ({
        id: 'session-feedback',
        title: lang === 'km' ? 'មតិយោបល់ក្រោយមេរៀន' : 'Workshop Feedback',
        description:
          lang === 'km'
            ? 'សូមចែករំលែកមតិយោបល់ដើម្បីកែលម្អមេរៀនលើកក្រោយ។'
            : 'Share your feedback to help improve our next session.',
        themeId: 'purple',
        bannerId: 'classroom',
        confirmationMessage:
          lang === 'km'
            ? 'អរគុណសម្រាប់មតិយោបល់របស់អ្នក!'
            : 'Thanks for sharing your feedback!',
        isOpen: true,
        isLive: false,
        questions: [
          {
            id: createFormId(),
            prompt: lang === 'km' ? 'ឈ្មោះសិក្ខាកាម (ស្រេចចិត្ត)' : 'Your name (optional)',
            type: 'short',
            required: false,
            options: [],
          },
          {
            id: createFormId(),
            prompt: lang === 'km' ? 'តើអ្នកពេញចិត្តសកម្មភាពណាជាងគេ?' : 'Which activity did you enjoy most?',
            type: 'checkbox',
            required: true,
            options:
              lang === 'km'
                ? ['ការពន្យល់មេរៀន', 'ការងារជាក្រុម', 'ហ្គេមសំណួរ', 'ការអនុវត្តផ្ទាល់']
                : ['Presentation', 'Group activity', 'Quiz game', 'Hands-on practice'],
          },
          {
            id: createFormId(),
            prompt: lang === 'km' ? 'វាយតម្លៃរួមសម្រាប់វគ្គនេះ' : 'Overall session rating',
            type: 'scale',
            required: true,
            options: [],
            scaleLowLabel: lang === 'km' ? 'គួរកែលម្អ' : 'Needs work',
            scaleHighLabel: lang === 'km' ? 'ល្អប្រសើរ' : 'Excellent',
          },
          {
            id: createFormId(),
            prompt: lang === 'km' ? 'សំណូមពរ ឬមតិបន្ថែម' : 'Suggestions for next time',
            type: 'paragraph',
            required: false,
            options: [],
          },
        ],
      }),
    },
    {
      id: 'attendance',
      label: lang === 'km' ? 'ចុះឈ្មោះចូលរៀន (Check-In)' : 'Quick Check-In',
      summary:
        lang === 'km'
          ? 'ឈ្មោះ ថ្នាក់ និងស្ថានភាពចូលរួម'
          : 'Student name, class dropdown & attendance status',
      build: () => ({
        id: 'quick-checkin',
        title: lang === 'km' ? 'បញ្ជីវត្តមានប្រចាំថ្ងៃ' : 'Daily Check-In',
        description:
          lang === 'km'
            ? 'សូមបំពេញព័ត៌មានខាងក្រោមដើម្បីបញ្ជាក់វត្តមាន។'
            : 'Please submit your details to confirm attendance today.',
        themeId: 'blue',
        bannerId: 'ocean',
        confirmationMessage:
          lang === 'km'
            ? 'បានបញ្ជាក់វត្តមានរួចរាល់!'
            : 'Attendance recorded. Welcome!',
        isOpen: true,
        isLive: false,
        questions: [
          {
            id: createFormId(),
            prompt: lang === 'km' ? 'គោត្តនាម និងនាម' : 'Full Name',
            type: 'short',
            required: true,
            options: [],
          },
          {
            id: createFormId(),
            prompt: lang === 'km' ? 'ថ្នាក់ / ក្រុម' : 'Class / Group',
            type: 'dropdown',
            required: true,
            options: ['11 A', '11 B', '11 C', '11 D', '12 A'],
          },
          {
            id: createFormId(),
            prompt: lang === 'km' ? 'អារម្មណ៍ថ្ងៃនេះ' : 'How are you feeling today?',
            type: 'mcq',
            required: true,
            options:
              lang === 'km'
                ? ['រួចរាល់សម្រាប់រៀន', 'ធម្មតា', 'ហត់បន្តិច', 'ត្រូវការជំនួយ']
                : ['Ready to learn', 'Okay', 'A little tired', 'Need support'],
          },
        ],
      }),
    },
    {
      id: 'blank',
      label: lang === 'km' ? 'ទម្រង់ទទេ (Blank)' : 'Blank Form',
      summary: lang === 'km' ? 'ចាប់ផ្តើមពីសំណួរទី១' : 'Start fresh with a single question',
      build: () => ({
        id: 'blank-form',
        title: lang === 'km' ? 'ទម្រង់គ្មានចំណងជើង' : 'Untitled form',
        description: '',
        themeId: 'forest',
        bannerId: 'minimal',
        confirmationMessage:
          lang === 'km'
            ? 'អរគុណ! ចម្លើយរបស់អ្នកត្រូវបានកត់ត្រា។'
            : 'Your response has been recorded.',
        isOpen: true,
        emailMode: 'none',
        isLive: false,
        questions: [
          {
            id: createFormId(),
            prompt: lang === 'km' ? 'សំណួរទី១' : 'Untitled question',
            type: 'mcq',
            required: false,
            options: lang === 'km' ? ['ជម្រើសទី១', 'ជម្រើសទី២'] : ['Option 1', 'Option 2'],
          },
        ],
      }),
    },
    {
      id: 'math-quiz',
      label:
        lang === 'km'
          ? 'លំហាត់គណិតវិទ្យា · ក្រាប & រូបមន្ត'
          : 'Math Quiz (Graph & MathType)',
      summary:
        lang === 'km'
          ? 'ក្រាបប៉ារ៉ាបូល សមីការ LaTeX រូបវិទ្យា និងគីមីវិទ្យា'
          : 'Parabola + line graph, LaTeX equations, physics & chemistry',
      build: () => ({
        id: 'math-quiz',
        title: lang === 'km' ? 'លំហាត់គណិតវិទ្យា និងវិទ្យាសាស្ត្រ' : 'Math & Science Quiz',
        description:
          lang === 'km'
            ? 'សូមពិនិត្យក្រាប និងរូបមន្តខាងក្រោម រួចជ្រើសរើសចម្លើយដែលត្រឹមត្រូវ។'
            : 'Study the graph and equations below, then choose the best answer.',
        themeId: 'purple',
        bannerId: 'classroom',
        confirmationMessage:
          lang === 'km'
            ? 'អរគុណ! ចម្លើយគណិតវិទ្យារបស់អ្នកត្រូវបានកត់ត្រា។'
            : 'Thanks! Your math answers have been recorded.',
        isOpen: true,
        emailMode: 'none',
        isLive: false,
        questions: [
          {
            id: createFormId(),
            prompt: lang === 'km' ? 'ឈ្មោះសិស្ស (Name)' : 'Student Name',
            type: 'short',
            required: true,
            options: [],
          },
          {
            id: createFormId(),
            prompt:
              lang === 'km'
                ? 'ផ្អែកលើក្រាបខាងក្រោម តើកំពូល $I$ នៃប៉ារ៉ាបូល $y = x^{2} - 2x - 3$ មានកូអរដោនេអ្វី?'
                : 'From the graph below, what are the coordinates of vertex $I$ of $y = x^{2} - 2x - 3$?',
            type: 'mcq',
            required: true,
            options: ['$I(1, -4)$', '$I(-1, 0)$', '$I(3, 0)$', '$I(0, -3)$'],
            graph: getDefaultGraphSpec(),
          },
          {
            id: createFormId(),
            prompt:
              lang === 'km'
                ? 'គណនាតម្លៃលីមីតខាងក្រោម៖'
                : 'Evaluate the following limit:',
            mathLatex: '\\lim_{x \\to 0} \\frac{\\sin x}{x}',
            type: 'mcq',
            required: true,
            options: ['$0$', '$1$', '$\\infty$', '$-1$'],
          },
          {
            id: createFormId(),
            prompt:
              lang === 'km'
                ? 'តើរូបមន្តណាជារូបមន្តថាមពលស៊ីនេទិច ($E_{k}$) ក្នុងរូបវិទ្យា?'
                : 'Which formula represents kinetic energy ($E_{k}$)?',
            type: 'mcq',
            required: false,
            options: [
              '$E_{k} = \\frac{1}{2}mv^{2}$',
              '$E_{p} = mgh$',
              '$F = m \\cdot a$',
              '$U = I \\cdot R$',
            ],
          },
        ],
      }),
    },
  ];
}

export function getDefaultGraphSpec(): FormGraphSpec {
  return {
    mode: '2d',
    xMin: -7,
    xMax: 7,
    yMin: -5.5,
    yMax: 5.5,
    showGrid: true,
    functions: [
      { id: 'fn_1', expr: 'y = x^2 - 2*x - 3', color: '#2532F0' },
      { id: 'fn_2', expr: 'y = x + 1', color: '#E11D1D' },
    ],
    points: [
      { id: 'pt_1', x: 1, y: -4, label: 'I(1, -4)', color: '#059669', dashed: true },
    ],
    surfaceExpr: 'sin(sqrt(x^2 + y^2))',
    rotX: 28,
    rotZ: 42,
    geometryShape: 'right_triangle',
    geoLabelA: 'a = 3',
    geoLabelB: 'b = 4',
    geoLabelC: 'c = 5',
    geoLabelH: 'h',
    geoTitle: '',
  };
}
