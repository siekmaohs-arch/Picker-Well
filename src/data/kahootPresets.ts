export type KahootSubject =
  | 'math'
  | 'khmer'
  | 'science'
  | 'history'
  | 'general';

export type KahootView =
  | 'home'
  | 'discover'
  | 'study'
  | 'make'
  | 'play'
  | 'join';

export type KahootPhase =
  | 'lobby'
  | 'question'
  | 'reveal'
  | 'leaderboard'
  | 'ended';

export interface KahootQuestion {
  id: string;
  prompt: string;
  choices: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  timeLimitSec: 10 | 20 | 30 | 60;
  points: 1000 | 2000;
}

export interface KahootQuiz {
  id: string;
  title: string;
  description: string;
  subject: KahootSubject;
  questions: KahootQuestion[];
  isStarter?: boolean;
  updatedAt: number;
}

export const KAHOOT_SUBJECTS: { id: KahootSubject | 'all'; labelKm: string; color: string }[] = [
  { id: 'all', labelKm: 'ទាំងអស់', color: '#46178F' },
  { id: 'math', labelKm: 'គណិតវិទ្យា', color: '#1368CE' },
  { id: 'khmer', labelKm: 'ភាសាខ្មែរ', color: '#E21B3C' },
  { id: 'science', labelKm: 'វិទ្យាសាស្ត្រ', color: '#26890C' },
  { id: 'history', labelKm: 'ភូមិវិទ្យា & ប្រវត្តិ', color: '#D89E00' },
  { id: 'general', labelKm: 'ផ្សេងៗ', color: '#6D28D9' },
];

export const KAHOOT_ANSWER_STYLE: {
  bg: string;
  hover: string;
  shape: 'triangle' | 'diamond' | 'circle' | 'square';
  glyph: string;
  labelKm: string;
}[] = [
  { bg: '#E21B3C', hover: '#C41633', shape: 'triangle', glyph: '▲', labelKm: 'ក្រហម' },
  { bg: '#1368CE', hover: '#0F56AC', shape: 'diamond', glyph: '◆', labelKm: 'ខៀវ' },
  { bg: '#D89E00', hover: '#B88600', shape: 'circle', glyph: '●', labelKm: 'លឿង' },
  { bg: '#26890C', hover: '#1F7009', shape: 'square', glyph: '■', labelKm: 'បៃតង' },
];

export function createKahootId(prefix = 'kq'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function generateKahootPin(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export function calculateKahootScore(
  isCorrect: boolean,
  elapsedMs: number,
  timeLimitSec: number,
  basePoints: number,
  prevStreak: number
): { delta: number; nextStreak: number } {
  if (!isCorrect) return { delta: 0, nextStreak: 0 };
  const limitMs = Math.max(1000, timeLimitSec * 1000);
  const clampedElapsed = Math.max(0, Math.min(limitMs, elapsedMs));
  const speedRatio = 1 - clampedElapsed / limitMs / 2;
  const speedScore = Math.round(basePoints * speedRatio);
  const nextStreak = prevStreak + 1;
  const streakBonus = nextStreak >= 2 ? Math.min(500, (nextStreak - 1) * 100) : 0;
  return { delta: speedScore + streakBonus, nextStreak };
}

export function getSubjectLabelKm(subject: KahootSubject): string {
  return KAHOOT_SUBJECTS.find((s) => s.id === subject)?.labelKm || 'ផ្សេងៗ';
}

export const STARTER_KAHOOT_QUIZZES: KahootQuiz[] = [
  {
    id: 'starter_math_kh',
    title: 'គណិតវិទ្យាថ្នាក់រៀនរហ័ស',
    description: 'សំណួរគណនាលេខ ប្រភាគ ភាគរយ និងធរណីមាត្រមូលដ្ឋានសម្រាប់ហាត់ប្រាជ្ញក្នុងថ្នាក់។',
    subject: 'math',
    isStarter: true,
    updatedAt: 1735000000000,
    questions: [
      {
        id: 'm1',
        prompt: 'តើ 15 × 6 ស្មើនឹងប៉ុន្មាន?',
        choices: ['80', '90', '96', '85'],
        correctIndex: 1,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 'm2',
        prompt: 'តើផលបូកមុំខាងក្នុងនៃត្រីកោណមួយស្មើនឹងប៉ុន្មានដឺក្រេ?',
        choices: ['90°', '120°', '180°', '360°'],
        correctIndex: 2,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 'm3',
        prompt: 'បើ x + 12 = 30 តើ x ស្មើនឹងប៉ុន្មាន?',
        choices: ['18', '42', '16', '22'],
        correctIndex: 0,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 'm4',
        prompt: 'តើ 25% នៃ 200 ស្មើនឹងប៉ុន្មាន?',
        choices: ['25', '40', '50', '75'],
        correctIndex: 2,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 'm5',
        prompt: 'តើក្រឡាផ្ទៃចតុកោណកែងដែលមានបណ្តោយ 8m និងទទឹង 5m ស្មើនឹងប៉ុន្មាន?',
        choices: ['26 m²', '40 m²', '35 m²', '13 m²'],
        correctIndex: 1,
        timeLimitSec: 30,
        points: 1000,
      },
      {
        id: 'm6',
        prompt: 'តើឫសការ៉េនៃ 144 (√144) ស្មើនឹងប៉ុន្មាន?',
        choices: ['10', '11', '12', '14'],
        correctIndex: 2,
        timeLimitSec: 20,
        points: 2000,
      },
    ],
  },
  {
    id: 'starter_khmer_kh',
    title: 'ភាសាខ្មែរ និងអក្សរសាស្ត្រ',
    description: 'តេស្តវាក្យស័ព្ទ អក្ខរាវិរុទ្ធ ព្យញ្ជនៈ និងវប្បធម៌អក្សរសាស្ត្រខ្មែរ។',
    subject: 'khmer',
    isStarter: true,
    updatedAt: 1735000000000,
    questions: [
      {
        id: 'k1',
        prompt: 'តើព្យញ្ជនៈខ្មែរសរុបមានប៉ុន្មានតួ?',
        choices: ['30 តួ', '31 តួ', '33 តួ', '35 តួ'],
        correctIndex: 2,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 'k2',
        prompt: 'តើពាក្យណាមួយជាវេវចនស័ព្ទ (ន័យដូច) នឹងពាក្យ «ព្រះអាទិត្យ»?',
        choices: ['ព្រះចន្ទ', 'សុរិយា', 'វាយោ', 'គង្គា'],
        correctIndex: 1,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 'k3',
        prompt: 'តើពាក្យផ្ទុយនៃពាក្យ «ឧស្សាហ៍» គឺជាអ្វី?',
        choices: ['ព្យាយាម', 'ខ្ជិលច្រអូស', 'ឆ្លាតវៃ', 'រហ័សរហួន'],
        correctIndex: 1,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 'k4',
        prompt: 'តើប្រលោមលោកខ្មែរល្បីឈ្មោះ «ផ្កាស្រពោន» និពន្ធដោយអ្នកណា?',
        choices: ['នូ ហាច', 'ក្រុមជំនុំទំនៀមទម្លាប់', 'ជួន ណាត', 'កុង ប៊ុនឈឿន'],
        correctIndex: 0,
        timeLimitSec: 30,
        points: 1000,
      },
      {
        id: 'k5',
        prompt: 'តើស្រៈនិស្ស័យក្នុងភាសាខ្មែរមានចំនួនប៉ុន្មានតួ?',
        choices: ['21 តួ', '22 តួ', '23 តួ', '24 តួ'],
        correctIndex: 2,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 'k6',
        prompt: 'តើសុភាសិត «ចេះពីរៀន» ត្រូវបន្តយ៉ាងដូចម្តេច?',
        choices: ['មានពីរក', 'សុខពីដេក', 'ល្អពីកើត', 'ដឹងពីសួរ'],
        correctIndex: 0,
        timeLimitSec: 20,
        points: 2000,
      },
    ],
  },
  {
    id: 'starter_science_kh',
    title: 'វិទ្យាសាស្ត្រជុំវិញខ្លួន',
    description: 'ស្វែងយល់ពីភពផែនដី ថាមពល ធាតុគីមី និងជីវវិទ្យាដ៏គួរឱ្យចាប់អារម្មណ៍។',
    subject: 'science',
    isStarter: true,
    updatedAt: 1735000000000,
    questions: [
      {
        id: 's1',
        prompt: 'តើរូបមន្តគីមីរបស់ទឹកគឺជាអ្វី?',
        choices: ['CO₂', 'H₂O', 'O₂', 'NaCl'],
        correctIndex: 1,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 's2',
        prompt: 'តើឧស្ម័នអ្វីដែលរុក្ខជាតិស្រូបយកនៅពេលធ្វើរស្មីសំយោគ?',
        choices: ['អុកស៊ីសែន', 'កាបូនឌីអុកស៊ីត', 'អាសូត', 'អ៊ីដ្រូសែន'],
        correctIndex: 1,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 's3',
        prompt: 'តើភពណាធំជាងគេបំផុតក្នុងប្រព័ន្ធព្រះអាទិត្យ?',
        choices: ['ភពផែនដី', 'ភពសៅរ៍', 'ភពព្រហស្បតិ៍', 'ភពអង្គារ'],
        correctIndex: 2,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 's4',
        prompt: 'តើទឹកពុះនៅសីតុណ្ហភាពប៉ុន្មានអង្សាសេ (°C) ក្រោមសម្ពាធធម្មតា?',
        choices: ['80°C', '90°C', '100°C', '120°C'],
        correctIndex: 2,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 's5',
        prompt: 'តើសរីរាង្គណាបូមឈាមទៅចិញ្ចឹមរាងកាយមនុស្ស?',
        choices: ['សួត', 'បេះដូង', 'ថ្លើម', 'ក្រពះ'],
        correctIndex: 1,
        timeLimitSec: 10,
        points: 1000,
      },
      {
        id: 's6',
        prompt: 'តើវីតាមីនណាដែលរាងកាយអាចផលិតបានពេលត្រូវពន្លឺព្រះអាទិត្យពេលព្រឹក?',
        choices: ['វីតាមីន A', 'វីតាមីន B', 'វីតាមីន C', 'វីតាមីន D'],
        correctIndex: 3,
        timeLimitSec: 20,
        points: 2000,
      },
    ],
  },
  {
    id: 'starter_history_kh',
    title: 'ភូមិវិទ្យា និងប្រវត្តិសាស្ត្រខ្មែរ',
    description: 'សំណួរអំពីរាជធានី ខេត្ត ទន្លេ និងប្រាសាទបុរាណល្បីៗរបស់ព្រះរាជាណាចក្រកម្ពុជា។',
    subject: 'history',
    isStarter: true,
    updatedAt: 1735000000000,
    questions: [
      {
        id: 'h1',
        prompt: 'តើព្រះរាជាណាចក្រកម្ពុជាមានរាជធានី និងខេត្តសរុបចំនួនប៉ុន្មាន?',
        choices: ['23', '24', '25', '26'],
        correctIndex: 2,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 'h2',
        prompt: 'តើប្រាសាទអង្គរវត្តស្ថិតនៅក្នុងខេត្តណា?',
        choices: ['ខេត្តកំពង់ធំ', 'ខេត្តសៀមរាប', 'ខេត្តបាត់ដំបង', 'ខេត្តព្រះវិហារ'],
        correctIndex: 1,
        timeLimitSec: 10,
        points: 1000,
      },
      {
        id: 'h3',
        prompt: 'តើបឹងទឹកសាបធំជាងគេនៅអាស៊ីអាគ្នេយ៍ដែលស្ថិតក្នុងកម្ពុជាគឺបឹងអ្វី?',
        choices: ['បឹងយក្សឡោម', 'បឹងទន្លេសាប', 'បឹងកក់', 'បឹងបារាយណ៍'],
        correctIndex: 1,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 'h4',
        prompt: 'តើព្រះមហាក្សត្រអង្គណាជាអ្នកកសាងប្រាសាទអង្គរវត្ត?',
        choices: ['ព្រះបាទជ័យវរ្ម័នទី៧', 'ព្រះបាទសូរ្យវរ្ម័នទី២', 'ព្រះបាទយសោវរ្ម័នទី១', 'ព្រះបាទឥសានវរ្ម័នទី១'],
        correctIndex: 1,
        timeLimitSec: 30,
        points: 2000,
      },
      {
        id: 'h5',
        prompt: 'តើភ្នំខ្ពស់ជាងគេនៅប្រទេសកម្ពុជាគឺភ្នំអ្វី?',
        choices: ['ភ្នំបូកគោ', 'ភ្នំគូលែន', 'ភ្នំឱរ៉ាល់', 'ភ្នំសន្ទុក'],
        correctIndex: 2,
        timeLimitSec: 20,
        points: 1000,
      },
      {
        id: 'h6',
        prompt: 'តើទិវាបុណ្យឯករាជ្យជាតិនៃព្រះរាជាណាចក្រកម្ពុជាត្រូវនឹងថ្ងៃទីប៉ុន្មាន?',
        choices: ['៩ វិច្ឆិកា', '៧ មករា', '១៤ ឧសភា', '២៩ តុលា'],
        correctIndex: 0,
        timeLimitSec: 20,
        points: 1000,
      },
    ],
  },
];
