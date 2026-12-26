export type WaygroundQuestionType = 'mcq' | 'fill' | 'poll' | 'open';

export type WaygroundSubject =
  | 'math'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'khmer'
  | 'english'
  | 'history';

export interface WaygroundQuestion {
  id: string;
  type: WaygroundQuestionType;
  prompt: string;
  choices: string[];
  correctIndex: number; // for mcq; -1 for poll/open
  correctText?: string; // for fill
  explanation?: string;
  timeLimit: number; // seconds
  points: number;
}

export interface WaygroundLesson {
  id: string;
  code: string;
  title: string;
  description: string;
  subject: WaygroundSubject;
  grade: string;
  difficulty: 'easy' | 'medium' | 'hard';
  author: string;
  plays: number;
  updatedAt: number;
  questions: WaygroundQuestion[];
  isCustom?: boolean;
}

export interface WaygroundSessionReport {
  id: string;
  lessonId: string;
  lessonTitle: string;
  studentName: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  accuracy: number;
  mode: 'solo' | 'live' | 'assigned';
  missedPrompts: string[];
  questionResults: { questionId: string; prompt: string; correct: boolean }[];
  completedAt: number;
}

export interface WaygroundDemoRequest {
  id: string;
  fullName: string;
  email: string;
  organization: string;
  role: string;
  learnersCount: string;
  submittedAt: number;
}

export const WAYGROUND_SUBJECTS: {
  id: WaygroundSubject | 'all';
  en: string;
  km: string;
  color: string;
}[] = [
  { id: 'all', en: 'All Subjects', km: 'គ្រប់មុខវិជ្ជា', color: '#361329' },
  { id: 'math', en: 'Mathematics', km: 'គណិតវិទ្យា', color: '#7C3AED' },
  { id: 'physics', en: 'Physics', km: 'រូបវិទ្យា', color: '#2563EB' },
  { id: 'chemistry', en: 'Chemistry', km: 'គីមីវិទ្យា', color: '#0891B2' },
  { id: 'biology', en: 'Biology', km: 'ជីវវិទ្យា', color: '#059669' },
  { id: 'khmer', en: 'Khmer Lit.', km: 'អក្សរសាស្ត្រខ្មែរ', color: '#D97706' },
  { id: 'english', en: 'English', km: 'ភាសាអង់គ្លេស', color: '#E11D48' },
  { id: 'history', en: 'History', km: 'ប្រវត្តិវិទ្យា', color: '#92400E' },
];

export function generateWaygroundCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function createWaygroundId(prefix = 'wg'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
}

export const STARTER_WAYGROUND_LESSONS: WaygroundLesson[] = [
  {
    id: 'wg-math-limits',
    code: '482910',
    title: 'លីមីត និងដេរីវេ (ថ្នាក់ទី១២)',
    description: 'រំលឹកលីមីតត្រីកោណមាត្រ និងដេរីវេអនុគមន៍សម្រាប់ត្រៀមប្រឡងបាក់ឌុប។',
    subject: 'math',
    grade: 'Grade 12',
    difficulty: 'medium',
    author: 'គ្រូ សៀក ម៉ៅ',
    plays: 1420,
    updatedAt: Date.now() - 86400000 * 2,
    questions: [
      {
        id: 'q-ml-1',
        type: 'mcq',
        prompt: 'តើតម្លៃនៃ $\\lim_{x \\to 0} \\frac{\\sin x}{x}$ ស្មើប៉ុន្មាន?',
        choices: ['0', '1', '-1', '$\\infty$'],
        correctIndex: 1,
        explanation: 'នេះជាលីមីតគ្រឹះត្រីកោណមាត្រ៖ $\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1$។',
        timeLimit: 25,
        points: 1000,
      },
      {
        id: 'q-ml-2',
        type: 'mcq',
        prompt: 'ដេរីវេនៃអនុគមន៍ $f(x) = x^{3} - 3x + 2$ គឺ៖',
        choices: ['$3x^{2} - 3$', '$x^{2} - 3$', '$3x^{2} + 2$', '$6x$'],
        correctIndex: 0,
        explanation: 'ប្រើរូបមន្ត $(x^{n})\' = nx^{n-1}$ នាំឱ្យ $f\'(x) = 3x^{2} - 3$។',
        timeLimit: 30,
        points: 1000,
      },
      {
        id: 'q-ml-3',
        type: 'mcq',
        prompt: 'ដេរីវេនៃ $g(x) = e^{x} + \\ln(x)$ (ចំពោះ $x > 0$) គឺ៖',
        choices: [
          '$e^{x} + \\frac{1}{x}$',
          '$xe^{x-1} + \\frac{1}{x}$',
          '$e^{x} + x$',
          '$\\frac{1}{e^{x}} + \\frac{1}{x}$',
        ],
        correctIndex: 0,
        explanation: '$(e^{x})\' = e^{x}$ និង $(\\ln x)\' = \\frac{1}{x}$។',
        timeLimit: 30,
        points: 1000,
      },
      {
        id: 'q-ml-4',
        type: 'fill',
        prompt: 'គណនាតម្លៃ $\\int_{0}^{2} 2x\\,dx = ?$',
        choices: [],
        correctIndex: -1,
        correctText: '4',
        explanation: '$[x^{2}]_{0}^{2} = 2^{2} - 0^{2} = 4$។',
        timeLimit: 35,
        points: 1200,
      },
    ],
  },
  {
    id: 'wg-physics-energy',
    code: '591024',
    title: 'ថាមពល និងច្បាប់អូម (រូបវិទ្យា)',
    description: 'តេស្តរហ័សអំពីថាមពលស៊ីនេទិច កម្មន្ត និងច្បាប់អូមក្នុងសៀគ្វីអគ្គិសនី។',
    subject: 'physics',
    grade: 'Grade 11',
    difficulty: 'easy',
    author: 'ក្រុមរូបវិទ្យា',
    plays: 985,
    updatedAt: Date.now() - 86400000 * 4,
    questions: [
      {
        id: 'q-pe-1',
        type: 'mcq',
        prompt: 'រូបមន្តថាមពលស៊ីនេទិច $E_{k}$ របស់អង្គធាតុម៉ាស $m$ និងល្បឿន $v$ គឺ៖',
        choices: ['$E_{k} = mgh$', '$E_{k} = \\frac{1}{2}mv^{2}$', '$E_{k} = F \\cdot d$', '$E_{k} = mv$'],
        correctIndex: 1,
        explanation: 'ថាមពលស៊ីនេទិចស្មើពាក់កណ្តាលផលគុណម៉ាសនិងការ៉េល្បឿន។',
        timeLimit: 25,
        points: 1000,
      },
      {
        id: 'q-pe-2',
        type: 'mcq',
        prompt: 'តាមច្បាប់អូម $U = I \\cdot R$ បើ $I = 2\\text{ A}$ និង $R = 6\\,\\Omega$ តើ $U$ ស្មើប៉ុន្មាន?',
        choices: ['3 V', '8 V', '12 V', '18 V'],
        correctIndex: 2,
        explanation: '$U = I \\cdot R = 2 \\times 6 = 12\\text{ V}$។',
        timeLimit: 25,
        points: 1000,
      },
      {
        id: 'q-pe-3',
        type: 'mcq',
        prompt: 'តើខ្នាតរបស់ថាមពល និងកម្មន្តក្នុងប្រព័ន្ធ SI គឺជាអ្វី?',
        choices: ['Newton (N)', 'Watt (W)', 'Joule (J)', 'Pascal (Pa)'],
        correctIndex: 2,
        explanation: 'ទាំងថាមពល និងកម្មន្ត មានខ្នាតជា Joule (J)។',
        timeLimit: 20,
        points: 1000,
      },
    ],
  },
  {
    id: 'wg-chemistry-ph',
    code: '634218',
    title: 'អាស៊ីត-បាស និង pH (គីមីវិទ្យា)',
    description: 'កំហាប់ម៉ូល ប្រតិកម្មបន្សាប និងការគណនា pH ក្នុងសូលុយស្យុង។',
    subject: 'chemistry',
    grade: 'Grade 12',
    difficulty: 'medium',
    author: 'ក្រុមគីមីវិទ្យា',
    plays: 760,
    updatedAt: Date.now() - 86400000 * 6,
    questions: [
      {
        id: 'q-cp-1',
        type: 'mcq',
        prompt: 'រូបមន្តគណនា $pH$ របស់សូលុយស្យុងគឺ៖',
        choices: [
          '$pH = -\\log[H^{+}]$',
          '$pH = \\log[H^{+}]$',
          '$pH = -\\ln[OH^{-}]$',
          '$pH = [H^{+}] + [OH^{-}]$',
        ],
        correctIndex: 0,
        explanation: '$pH = -\\log[H^{+}]$ និងនៅ $25^{\\circ}\\text{C}$, $pH + pOH = 14$។',
        timeLimit: 25,
        points: 1000,
      },
      {
        id: 'q-cp-2',
        type: 'mcq',
        prompt: 'ប្រសិនបើសូលុយស្យុងមាន $pH = 3$ តើវាជាសូលុយស្យុងអ្វី?',
        choices: ['អាស៊ីត', 'ណឺត', 'បាស', 'អំបិល'],
        correctIndex: 0,
        explanation: 'សូលុយស្យុងមាន $pH < 7$ គឺជាសូលុយស្យុងអាស៊ីត។',
        timeLimit: 20,
        points: 1000,
      },
      {
        id: 'q-cp-3',
        type: 'mcq',
        prompt: 'ផលិតផលនៃប្រតិកម្ម $HCl + NaOH \\rightarrow ?$',
        choices: ['$NaCl + H_{2}O$', '$NaH + HCl$', '$Na_{2}O + H_{2}$', '$Cl_{2} + NaOH$'],
        correctIndex: 0,
        explanation: 'អាស៊ីត + បាស ផ្តល់ជាអំបិល ($NaCl$) និងទឹក ($H_{2}O$)។',
        timeLimit: 25,
        points: 1000,
      },
    ],
  },
  {
    id: 'wg-biology-dna',
    code: '719503',
    title: 'រស្មីសំយោគ និង ADN (ជីវវិទ្យា)',
    description: 'រូបមន្តសមីការរស្មីសំយោគ ដង្ហើមកោសិកា និងច្បាប់ Chargaff ក្នុង ADN។',
    subject: 'biology',
    grade: 'Grade 12',
    difficulty: 'medium',
    author: 'ក្រុមជីវវិទ្យា',
    plays: 842,
    updatedAt: Date.now() - 86400000 * 3,
    questions: [
      {
        id: 'q-bd-1',
        type: 'mcq',
        prompt: 'តាមច្បាប់ Chargaff ក្នុងម៉ូលេគុល ADN តើបាសណាភ្ជាប់គ្នា?',
        choices: ['A = T និង G = C', 'A = G និង T = C', 'A = C និង G = T', 'A = U និង G = C'],
        correctIndex: 0,
        explanation: 'ក្នុង ADN មានសម្ព័ន្ធ $A=T$ (២សម្ព័ន្ធ H) និង $G\\equiv C$ (៣សម្ព័ន្ធ H)។',
        timeLimit: 25,
        points: 1000,
      },
      {
        id: 'q-bd-2',
        type: 'mcq',
        prompt: 'តើ $6CO_{2} + 6H_{2}O \\xrightarrow{\\text{light}} C_{6}H_{12}O_{6} + 6O_{2}$ ជាប្រតិកម្មអ្វី?',
        choices: ['ដង្ហើមកោសិកា', 'រស្មីសំយោគ', 'ល្បាក់អាល់កុល', 'អ៊ីដ្រូលីស ATP'],
        correctIndex: 1,
        explanation: 'នេះជាសមីការរស្មីសំយោគរបស់រុក្ខជាតិបៃតង។',
        timeLimit: 25,
        points: 1000,
      },
      {
        id: 'q-bd-3',
        type: 'mcq',
        prompt: 'ប្រសិនបើកោសិកាមួយចែកខ្លួនតាម Mitosis ចំនួន $k = 3$ ដង តើបានកោសិកាកូនប៉ុន្មាន?',
        choices: ['4', '6', '8', '9'],
        correctIndex: 2,
        explanation: 'ប្រើរូបមន្ត $N_{\\text{cell}} = 2^{k} = 2^{3} = 8$ កោសិកា។',
        timeLimit: 25,
        points: 1000,
      },
    ],
  },
  {
    id: 'wg-english-grammar',
    code: '842317',
    title: 'Active Classroom English Review',
    description: 'Essential tenses, conditionals, and reading comprehension checks for secondary learners.',
    subject: 'english',
    grade: 'Grade 10',
    difficulty: 'easy',
    author: 'English Dept.',
    plays: 1105,
    updatedAt: Date.now() - 86400000 * 5,
    questions: [
      {
        id: 'q-eg-1',
        type: 'mcq',
        prompt: 'Choose the correct form: "If it rains tomorrow, we ___ at home."',
        choices: ['stay', 'will stay', 'stayed', 'staying'],
        correctIndex: 1,
        explanation: 'First Conditional uses Present Simple in the if-clause and "will + base verb" in the main clause.',
        timeLimit: 20,
        points: 1000,
      },
      {
        id: 'q-eg-2',
        type: 'mcq',
        prompt: 'Which word is a synonym for "essential"?',
        choices: ['Optional', 'Vital', 'Tiny', 'Delayed'],
        correctIndex: 1,
        explanation: '"Vital" means absolutely necessary or essential.',
        timeLimit: 20,
        points: 1000,
      },
      {
        id: 'q-eg-3',
        type: 'poll',
        prompt: 'How confident do you feel with today’s lesson?',
        choices: ['Very confident', 'Mostly confident', 'Need more practice', 'Need help'],
        correctIndex: -1,
        explanation: 'Formative check helps teachers adapt the next lesson.',
        timeLimit: 25,
        points: 0,
      },
    ],
  },
  {
    id: 'wg-khmer-history',
    code: '925641',
    title: 'សម័យអង្គរ និងអក្សរសាស្ត្រខ្មែរ',
    description: 'សំណួរចំណេះដឹងទូទៅអំពីប្រាសាទអង្គរវត្ត ព្រះមហាក្សត្រខ្មែរ និងវប្បធម៌។',
    subject: 'history',
    grade: 'Grade 12',
    difficulty: 'easy',
    author: 'ក្រុមប្រវត្តិវិទ្យា',
    plays: 1680,
    updatedAt: Date.now() - 86400000,
    questions: [
      {
        id: 'q-kh-1',
        type: 'mcq',
        prompt: 'តើព្រះមហាក្សត្រអង្គណាជាអ្នកកសាងប្រាសាទអង្គរវត្ត?',
        choices: ['ព្រះបាទជ័យវរ្ម័នទី៧', 'ព្រះបាទសូរ្យវរ្ម័នទី២', 'ព្រះបាទយសោវរ្ម័នទី១', 'ព្រះបាទជ័យវរ្ម័នទី២'],
        correctIndex: 1,
        explanation: 'ប្រាសាទអង្គរវត្តត្រូវបានកសាងឡើងក្នុងសតវត្សរ៍ទី១២ ដោយព្រះបាទសូរ្យវរ្ម័នទី២។',
        timeLimit: 20,
        points: 1000,
      },
      {
        id: 'q-kh-2',
        type: 'mcq',
        prompt: 'តើប្រាសាទអង្គរវត្តត្រូវបានដាក់បញ្ចូលជាសម្បត្តិបេតិកភណ្ឌពិភពលោកនៅឆ្នាំណា?',
        choices: ['១៩៨២', '១៩៩២', '១៩៩៨', '២០០៨'],
        correctIndex: 1,
        explanation: 'អង្គការ UNESCO បានចុះបញ្ជីតំបន់អង្គរនៅថ្ងៃទី១៤ ខែធ្នូ ឆ្នាំ១៩៩២។',
        timeLimit: 20,
        points: 1000,
      },
      {
        id: 'q-kh-3',
        type: 'mcq',
        prompt: 'តើព្រះបាទជ័យវរ្ម័នទី៧ បានកសាងប្រាសាទណាជាកណ្តាលនៃរាជធានីអង្គរធំ?',
        choices: ['ប្រាសាទបន្ទាយស្រី', 'ប្រាសាទបាយ័ន', 'ប្រាសាទព្រះវិហារ', 'ប្រាសាទកោះកេរ'],
        correctIndex: 1,
        explanation: 'ប្រាសាទបាយ័នស្ថិតនៅចំកណ្តាលរាជធានីអង្គរធំ និងល្បីល្បាញដោយព្រះភ័ក្ត្រញញឹម។',
        timeLimit: 20,
        points: 1000,
      },
    ],
  },
];
