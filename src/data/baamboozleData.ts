import zebraRiddleImg from '../assets/images/baamboozle_zebra_riddle_1798272716720.jpg';

export type BaamboozleCategory =
  | 'riddles'
  | 'math'
  | 'science'
  | 'khmer'
  | 'english'
  | 'geography';

export type BaamboozleMode = 'classic' | 'quiz' | 'jr';

export type PowerUpType =
  | 'bonus25'
  | 'bonus50'
  | 'lose15'
  | 'swap'
  | 'steal20'
  | 'give15'
  | 'extraTurn'
  | 'reset';

export interface BaamboozleQuestion {
  id: string;
  prompt: string;
  answer: string;
  points: number;
  imageUrl?: string;
}

export interface BaamboozleGame {
  id: string;
  code: string;
  title: string;
  description: string;
  category: BaamboozleCategory;
  author: string;
  plays: number;
  updatedAt: number;
  isCustom?: boolean;
  questions: BaamboozleQuestion[];
}

export interface BaamboozleTeam {
  id: string;
  name: string;
  score: number;
}

export interface PowerUpDefinition {
  type: PowerUpType;
  title: string;
  titleKm: string;
  desc: string;
  descKm: string;
  color: string;
  accent: string;
  needsTargetTeam: boolean;
  friendly: boolean;
}

export const BAAMBOOZLE_CATEGORIES: {
  id: BaamboozleCategory;
  label: string;
  labelKm: string;
  color: string;
}[] = [
  { id: 'riddles', label: 'Riddles & Animals', labelKm: 'ល្បែងប្រាជ្ញា & សត្វ', color: '#FF9F43' },
  { id: 'math', label: 'Math (MathType)', labelKm: 'គណិតវិទ្យា', color: '#7B4EFF' },
  { id: 'science', label: 'Science & Physics', labelKm: 'វិទ្យាសាស្ត្រ & រូបវិទ្យា', color: '#0694A2' },
  { id: 'khmer', label: 'Khmer History', labelKm: 'វប្បធម៌ & ប្រវត្តិខ្មែរ', color: '#F5495C' },
  { id: 'english', label: 'English', labelKm: 'ភាសាអង់គ្លេស', color: '#1D7BE8' },
  { id: 'geography', label: 'Geography', labelKm: 'ភូមិវិទ្យា', color: '#08C48C' },
];

export const BAAMBOOZLE_TILE_COLORS = [
  '#F5495C', // coral red
  '#08C48C', // emerald mint
  '#FF9F43', // warm orange
  '#1D7BE8', // royal blue
];

export const POWER_UP_DECK: PowerUpDefinition[] = [
  {
    type: 'bonus25',
    title: 'Bonus +25!',
    titleKm: 'រង្វាន់ +25!',
    desc: 'Free 25 points for your team!',
    descKm: 'ក្រុមអ្នកទទួលបាន ២៥ ពិន្ទុឥតគិតថ្លៃ!',
    color: '#08C48C',
    accent: '#D1FAE5',
    needsTargetTeam: false,
    friendly: true,
  },
  {
    type: 'bonus50',
    title: 'Jackpot +50!',
    titleKm: 'មហារង្វាន់ +50!',
    desc: 'Lucky tile! Win 50 extra points!',
    descKm: 'ក្រឡាសំណាង! ឈ្នះ ៥០ ពិន្ទុបន្ថែម!',
    color: '#FFC800',
    accent: '#FEF3C7',
    needsTargetTeam: false,
    friendly: true,
  },
  {
    type: 'extraTurn',
    title: 'Go Again!',
    titleKm: 'លេងម្តងទៀត!',
    desc: 'Pick another tile right now!',
    descKm: 'ក្រុមអ្នកអាចជ្រើសរើសក្រឡាថ្មីម្តងទៀត!',
    color: '#1D7BE8',
    accent: '#DBEAFE',
    needsTargetTeam: false,
    friendly: true,
  },
  {
    type: 'steal20',
    title: 'Steal 20!',
    titleKm: 'ដណ្តើម 20 ពិន្ទុ!',
    desc: 'Take 20 points from another team.',
    descKm: 'ជ្រើសក្រុមមួយដើម្បីដកយក ២០ ពិន្ទុ។',
    color: '#7B4EFF',
    accent: '#EDE9FE',
    needsTargetTeam: true,
    friendly: false,
  },
  {
    type: 'swap',
    title: 'Swap Points!',
    titleKm: 'ប្តូរពិន្ទុគ្នា!',
    desc: 'Swap total scores with another team.',
    descKm: 'ប្តូរពិន្ទុសរុបជាមួយក្រុមផ្សេង។',
    color: '#FF9F43',
    accent: '#FFEDD5',
    needsTargetTeam: true,
    friendly: false,
  },
  {
    type: 'give15',
    title: 'Give 15!',
    titleKm: 'ជូន 15 ពិន្ទុ!',
    desc: 'Share 15 points with another team.',
    descKm: 'ជ្រើសក្រុមមួយដើម្បីផ្តល់ ១៥ ពិន្ទុ។',
    color: '#0694A2',
    accent: '#CCFBF1',
    needsTargetTeam: true,
    friendly: true,
  },
  {
    type: 'lose15',
    title: 'Oops! -15',
    titleKm: 'អូយ! ដក 15',
    desc: 'Your team loses 15 points.',
    descKm: 'ក្រុមអ្នកត្រូវដក ១៥ ពិន្ទុ។',
    color: '#F5495C',
    accent: '#FFE4E6',
    needsTargetTeam: false,
    friendly: false,
  },
  {
    type: 'reset',
    title: 'Baamboozled!',
    titleKm: 'បាត់ពិន្ទុទាំងអស់!',
    desc: 'Reset score to 0. Watch out!',
    descKm: 'ពិន្ទុត្រឡប់ទៅ ០ វិញ!',
    color: '#DC2626',
    accent: '#FEE2E2',
    needsTargetTeam: false,
    friendly: false,
  },
];

export function createBaamboozleId(prefix = 'bz'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36).slice(-4)}`;
}

export function generateBaamboozleCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export const STARTER_BAAMBOOZLE_GAMES: BaamboozleGame[] = [
  {
    id: 'bz-animal-riddles',
    code: '104829',
    title: 'Animal Riddles',
    description: 'Fun classroom guessing game with pictures and clues for every age.',
    category: 'riddles',
    author: 'Baamboozle Classics',
    plays: 48200,
    updatedAt: 1735100000000,
    questions: [
      {
        id: 'ar-1',
        prompt: "I'm black and white. I'm not a horse.",
        answer: 'Zebra',
        points: 15,
        imageUrl: zebraRiddleImg,
      },
      {
        id: 'ar-2',
        prompt: 'I have a very long neck and love eating leaves from tall trees.',
        answer: 'Giraffe',
        points: 15,
      },
      {
        id: 'ar-3',
        prompt: 'I carry my house on my back and move very slowly.',
        answer: 'Turtle / Snail',
        points: 15,
      },
      {
        id: 'ar-4',
        prompt: 'I am the king of the jungle with a golden mane.',
        answer: 'Lion',
        points: 15,
      },
      {
        id: 'ar-5',
        prompt: 'I am a big grey animal with huge ears and a long trunk.',
        answer: 'Elephant',
        points: 15,
      },
      {
        id: 'ar-6',
        prompt: 'I can fly silently at night and say "Hoo hoo!"',
        answer: 'Owl',
        points: 20,
      },
      {
        id: 'ar-7',
        prompt: 'I live in Antarctica, wear a tuxedo, and cannot fly.',
        answer: 'Penguin',
        points: 15,
      },
      {
        id: 'ar-8',
        prompt: 'I jump very far and carry my baby inside a pouch.',
        answer: 'Kangaroo',
        points: 20,
      },
      {
        id: 'ar-9',
        prompt: 'I have eight arms and live deep in the ocean.',
        answer: 'Octopus',
        points: 20,
      },
      {
        id: 'ar-10',
        prompt: 'I love bamboo and I am black and white and fluffy.',
        answer: 'Panda',
        points: 15,
      },
      {
        id: 'ar-11',
        prompt: 'I change my skin color to hide among leaves.',
        answer: 'Chameleon',
        points: 25,
      },
      {
        id: 'ar-12',
        prompt: 'I am the fastest land animal in the world.',
        answer: 'Cheetah',
        points: 20,
      },
    ],
  },
  {
    id: 'bz-math-mathtype',
    code: '205914',
    title: 'គណិតវិទ្យា (MathType Challenge)',
    description: 'សំណួរគណិតវិទ្យាថ្នាក់វិទ្យាល័យ មានរូបមន្ត MathType ស្អាតច្បាស់។',
    category: 'math',
    author: 'គ្រូ សៀក ម៉ៅ',
    plays: 12900,
    updatedAt: 1735100000000,
    questions: [
      {
        id: 'bm-1',
        prompt: 'គណនាលីមីត $\\lim_{x \\to 0} \\frac{\\sin x}{x}$',
        answer: '$1$',
        points: 15,
      },
      {
        id: 'bm-2',
        prompt: 'រកដេរីវេនៃអនុគមន៍ $f(x) = x^3 + 2x$',
        answer: "$f'(x) = 3x^2 + 2$",
        points: 15,
      },
      {
        id: 'bm-3',
        prompt: 'ដោះស្រាយសមីការ $x^2 - 9 = 0$',
        answer: '$x = \\pm 3$',
        points: 15,
      },
      {
        id: 'bm-4',
        prompt: 'គណនាអាំងតេក្រាល $\\int_0^1 2x\\,dx$',
        answer: '$1$',
        points: 20,
      },
      {
        id: 'bm-5',
        prompt: 'តើតម្លៃ $\\log_2(8)$ ស្មើប៉ុន្មាន?',
        answer: '$3$',
        points: 15,
      },
      {
        id: 'bm-6',
        prompt: 'តើរូបមន្តឌីស្គ្រីមីណង់ $\\Delta$ នៃសមីការដឺក្រេទី២ គឺអ្វី?',
        answer: '$\\Delta = b^2 - 4ac$',
        points: 15,
      },
      {
        id: 'bm-7',
        prompt: 'គណនា $\\sin^2(\\theta) + \\cos^2(\\theta)$',
        answer: '$1$',
        points: 15,
      },
      {
        id: 'bm-8',
        prompt: 'រកតម្លៃនៃ $\\sqrt{144} + 5^2$',
        answer: '$12 + 25 = 37$',
        points: 20,
      },
      {
        id: 'bm-9',
        prompt: 'គណនា $3! + 4!$',
        answer: '$6 + 24 = 30$',
        points: 20,
      },
      {
        id: 'bm-10',
        prompt: 'រកចម្ងាយរវាង $O(0,0)$ និង $A(3,4)$',
        answer: '$OA = \\sqrt{3^2 + 4^2} = 5$',
        points: 20,
      },
      {
        id: 'bm-11',
        prompt: 'ដេរីវេនៃ $\\ln(x)$ គឺអ្វី?',
        answer: '$\\frac{1}{x}$',
        points: 15,
      },
      {
        id: 'bm-12',
        prompt: 'រកតម្លៃនៃ $\\cos(0)$',
        answer: '$1$',
        points: 15,
      },
    ],
  },
  {
    id: 'bz-science-physics',
    code: '318427',
    title: 'វិទ្យាសាស្ត្រ & រូបវិទ្យា (Science Quiz)',
    description: 'រូបវិទ្យា គីមី និងជីវវិទ្យាសម្រាប់ការប្រកួតក្រុមក្នុងថ្នាក់រៀន។',
    category: 'science',
    author: 'STEM Club Cambodia',
    plays: 9840,
    updatedAt: 1735100000000,
    questions: [
      {
        id: 'bs-1',
        prompt: 'តើរូបមន្តច្បាប់ទី២ ញូតុន គឺអ្វី?',
        answer: '$F = m \\cdot a$',
        points: 15,
      },
      {
        id: 'bs-2',
        prompt: 'តើនិមិត្តសញ្ញាគីមីនៃទឹក គឺអ្វី?',
        answer: '$\\text{H}_2\\text{O}$',
        points: 15,
      },
      {
        id: 'bs-3',
        prompt: 'តើភពណាដែលនៅជិតព្រះអាទិត្យជាងគេ?',
        answer: 'ភពពុធ (Mercury)',
        points: 15,
      },
      {
        id: 'bs-4',
        prompt: 'រូបមន្តថាមពលស៊ីនេទិច គឺអ្វី?',
        answer: '$E_k = \\frac{1}{2}mv^2$',
        points: 20,
      },
      {
        id: 'bs-5',
        prompt: 'តើឧស្ម័នអ្វីដែលរុក្ខជាតិស្រូបយកពេលធ្វើរស្មីសំយោគ?',
        answer: '$\\text{CO}_2$ (កាបូនឌីអុកស៊ីត)',
        points: 15,
      },
      {
        id: 'bs-6',
        prompt: 'តើច្បាប់អូម សរសេរយ៉ាងដូចម្តេច?',
        answer: '$U = I \\cdot R$',
        points: 15,
      },
      {
        id: 'bs-7',
        prompt: 'តើ DNA ផ្សំឡើងពីរចនាសម្ព័ន្ធអ្វី?',
        answer: 'Double Helix (ខ្សែទ្វេរមួល)',
        points: 20,
      },
      {
        id: 'bs-8',
        prompt: 'តើសរីរាង្គណាជា "រោងចក្រថាមពល" នៃកោសិកា?',
        answer: 'Mitochondria (មីតូកុងឌ្រី)',
        points: 20,
      },
      {
        id: 'bs-9',
        prompt: 'តើទឹកពុះនៅសីតុណ្ហភាពប៉ុន្មានអង្សាសេ (សម្ពាធធម្មតា)?',
        answer: '$100^\\circ\\text{C}$',
        points: 15,
      },
      {
        id: 'bs-10',
        prompt: 'រូបមន្តល្បឿនមធ្យម គឺអ្វី?',
        answer: '$v = \\frac{d}{t}$',
        points: 15,
      },
      {
        id: 'bs-11',
        prompt: 'តើនិមិត្តសញ្ញា Na ជាធាតុគីមីអ្វី?',
        answer: 'សូដ្យូម (Sodium)',
        points: 15,
      },
      {
        id: 'bs-12',
        prompt: 'តើពន្លឺធ្វើដំណើរក្នុងល្បឿនប៉ុន្មាន?',
        answer: '$c \\approx 3 \\times 10^8\\,\\text{m/s}$',
        points: 25,
      },
    ],
  },
  {
    id: 'bz-khmer-history',
    code: '429613',
    title: 'វប្បធម៌ & ប្រវត្តិសាស្ត្រខ្មែរ',
    description: 'សំណួរអំពីប្រាសាទ ភូមិវិទ្យា និងវប្បធម៌ជាតិកម្ពុជា។',
    category: 'khmer',
    author: 'ក្រុមគ្រូប្រវត្តិវិទ្យា',
    plays: 15430,
    updatedAt: 1735100000000,
    questions: [
      {
        id: 'bk-1',
        prompt: 'តើប្រាសាទអង្គរវត្តត្រូវបានកសាងឡើងក្នុងរជ្ជកាលព្រះបាទអង្គណា?',
        answer: 'ព្រះបាទសូរ្យវរ្ម័នទី២',
        points: 15,
      },
      {
        id: 'bk-2',
        prompt: 'តើទន្លេណាដែលវែងជាងគេហូរកាត់ប្រទេសកម្ពុជា?',
        answer: 'ទន្លេមេគង្គ',
        points: 15,
      },
      {
        id: 'bk-3',
        prompt: 'តើភ្នំណាដែលខ្ពស់ជាងគេនៅប្រទេសកម្ពុជា?',
        answer: 'ភ្នំឱរ៉ាល់ (១,៨១៣ ម៉ែត្រ)',
        points: 20,
      },
      {
        id: 'bk-4',
        prompt: 'តើប្រទេសកម្ពុជាមានរាជធានី និងខេត្តសរុបប៉ុន្មាន?',
        answer: '២៥ រាជធានី-ខេត្ត',
        points: 15,
      },
      {
        id: 'bk-5',
        prompt: 'តើទិវាបុណ្យឯករាជ្យជាតិកម្ពុជា ប្រារព្ធនៅថ្ងៃទីប៉ុន្មាន?',
        answer: 'ថ្ងៃទី ៩ ខែវិច្ឆិកា',
        points: 15,
      },
      {
        id: 'bk-6',
        prompt: 'តើប្រាសាទបាយ័ន ស្ថិតនៅក្នុងបរិវេណរាជធានីបុរាណណា?',
        answer: 'អង្គរធំ',
        points: 15,
      },
      {
        id: 'bk-7',
        prompt: 'តើផ្កាអ្វីដែលជាផ្កាតំណាងជាតិកម្ពុជា?',
        answer: 'ផ្ការំដួល',
        points: 15,
      },
      {
        id: 'bk-8',
        prompt: 'តើសត្វអ្វីដែលជាសត្វតំណាងជាតិកម្ពុជា?',
        answer: 'គោព្រៃ (Kouprey)',
        points: 15,
      },
      {
        id: 'bk-9',
        prompt: 'តើប្រាសាទព្រះវិហារ ស្ថិតនៅខេត្តណា?',
        answer: 'ខេត្តព្រះវិហារ',
        points: 15,
      },
    ],
  },
  {
    id: 'bz-english-vocab',
    code: '537192',
    title: 'English Warm-Up Trivia',
    description: 'Quick speaking prompts, opposites, and fun vocabulary review.',
    category: 'english',
    author: 'Teacher Lina',
    plays: 22100,
    updatedAt: 1735100000000,
    questions: [
      { id: 'be-1', prompt: 'What is the opposite of "ancient"?', answer: 'Modern / New', points: 15 },
      { id: 'be-2', prompt: 'What is the past tense of "teach"?', answer: 'Taught', points: 15 },
      { id: 'be-3', prompt: 'Give 3 adjectives to describe a classroom.', answer: 'Bright, noisy, clean, fun...', points: 15 },
      { id: 'be-4', prompt: 'What is the plural of "child"?', answer: 'Children', points: 15 },
      { id: 'be-5', prompt: 'Which word means "very big"?', answer: 'Huge / Enormous / Giant', points: 15 },
      { id: 'be-6', prompt: 'Correct the sentence: "She go to school every day."', answer: 'She goes to school every day.', points: 20 },
      { id: 'be-7', prompt: 'What do you call a baby cat?', answer: 'Kitten', points: 15 },
      { id: 'be-8', prompt: 'Spell the word for the day after Tuesday.', answer: 'Wednesday (W-E-D-N-E-S-D-A-Y)', points: 20 },
      { id: 'be-9', prompt: 'Say one sentence using "because".', answer: 'Teacher checks answer!', points: 15 },
    ],
  },
  {
    id: 'bz-world-geo',
    code: '648205',
    title: 'World Geography Sprint',
    description: 'Capitals, continents, and famous landmarks around the globe.',
    category: 'geography',
    author: 'Globe Explorers',
    plays: 17650,
    updatedAt: 1735100000000,
    questions: [
      { id: 'bg-1', prompt: 'What is the capital city of Japan?', answer: 'Tokyo', points: 15 },
      { id: 'bg-2', prompt: 'Which ocean is the largest on Earth?', answer: 'Pacific Ocean', points: 15 },
      { id: 'bg-3', prompt: 'How many continents are there?', answer: '7 continents', points: 15 },
      { id: 'bg-4', prompt: 'Which country is famous for the Eiffel Tower?', answer: 'France', points: 15 },
      { id: 'bg-5', prompt: 'What is the capital of Thailand?', answer: 'Bangkok', points: 15 },
      { id: 'bg-6', prompt: 'Which desert is the largest hot desert in the world?', answer: 'Sahara Desert', points: 20 },
      { id: 'bg-7', prompt: 'Which country has the most islands?', answer: 'Sweden', points: 25 },
      { id: 'bg-8', prompt: 'What is the capital of Vietnam?', answer: 'Hanoi', points: 15 },
      { id: 'bg-9', prompt: 'Which mountain is the tallest above sea level?', answer: 'Mount Everest', points: 15 },
    ],
  },
];

export function encodeBaamboozleHash(game: BaamboozleGame): string {
  try {
    const payload = {
      t: game.title,
      d: game.description,
      c: game.code,
      k: game.category,
      q: game.questions.map((q) => ({
        i: q.id,
        p: q.prompt,
        a: q.answer,
        s: q.points,
      })),
    };
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    let bin = '';
    bytes.forEach((b) => {
      bin += String.fromCharCode(b);
    });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

export function decodeBaamboozleHash(): BaamboozleGame | null {
  if (typeof window === 'undefined') return null;
  const match = (window.location.hash || '').match(/bz=([A-Za-z0-9\-_]+)/);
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
      id: `shared-bz-${data.c || 'game'}`,
      code: String(data.c || '000000'),
      title: String(data.t || 'Baamboozle Game'),
      description: String(data.d || ''),
      category: (data.k || 'riddles') as BaamboozleCategory,
      author: 'Shared Teacher',
      plays: 0,
      updatedAt: Date.now(),
      isCustom: true,
      questions: data.q.map((q: Record<string, unknown>, idx: number) => ({
        id: String(q.i || `bq-${idx}`),
        prompt: String(q.p || ''),
        answer: String(q.a || ''),
        points: typeof q.s === 'number' ? q.s : 15,
      })),
    };
  } catch {
    return null;
  }
}
