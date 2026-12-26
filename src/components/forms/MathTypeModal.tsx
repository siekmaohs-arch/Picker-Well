import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MathfieldElement } from 'mathlive';
import {
  Check,
  Code2,
  Copy,
  Eraser,
  Keyboard,
  Plus,
  Search,
  Sigma,
  Undo2,
  X,
} from 'lucide-react';
import { MathFormula } from './MathText';

// Prevent 404 audio fetches inside embedded iframes
MathfieldElement.soundsDirectory = null;

interface MathTypeModalProps {
  language: 'en' | 'km';
  initialLatex?: string;
  targetLabel?: string;
  onInsertInline: (latex: string) => void;
  onInsertDisplay: (latex: string) => void;
  onClose: () => void;
}

type MathCategory =
  | 'algebra'
  | 'calculus'
  | 'geometry'
  | 'matrix_stats'
  | 'physics'
  | 'chemistry'
  | 'biology'
  | 'symbols';

interface MathSnippet {
  labelEn: string;
  labelKm: string;
  latex: string;
  preview?: string;
  keywords?: string;
}

interface QuickTool {
  label: string;
  preview: string;
  insert: string;
  titleEn: string;
  titleKm: string;
}

const QUICK_TOOLS: QuickTool[] = [
  { label: 'a/b', preview: '\\frac{\\square}{\\square}', insert: '\\frac{\\placeholder{}}{\\placeholder{}}', titleEn: 'Fraction', titleKm: 'ប្រភាគ' },
  { label: '√x', preview: '\\sqrt{\\square}', insert: '\\sqrt{\\placeholder{}}', titleEn: 'Square root', titleKm: 'ឫសការ៉េ' },
  { label: 'ⁿ√x', preview: '\\sqrt[n]{\\square}', insert: '\\sqrt[\\placeholder{}]{\\placeholder{}}', titleEn: 'Nth root', titleKm: 'ឫសទី n' },
  { label: 'xⁿ', preview: 'x^{\\square}', insert: '^{\\placeholder{}}', titleEn: 'Power', titleKm: 'ស្វ័យគុណ' },
  { label: 'xₙ', preview: 'x_{\\square}', insert: '_{\\placeholder{}}', titleEn: 'Subscript', titleKm: 'សន្ទស្សន៍ក្រោម' },
  { label: 'xₙᵐ', preview: 'x_{\\square}^{\\square}', insert: '_{\\placeholder{}}^{\\placeholder{}}', titleEn: 'Sub + Super', titleKm: 'សន្ទស្សន៍លើ-ក្រោម' },
  { label: '( )', preview: '\\left(\\square\\right)', insert: '\\left(\\placeholder{}\\right)', titleEn: 'Parentheses', titleKm: 'វង់ក្រចក' },
  { label: '|x|', preview: '|\\square|', insert: '\\left|\\placeholder{}\\right|', titleEn: 'Absolute', titleKm: 'តម្លៃដាច់ខាត' },
  { label: 'vec', preview: '\\vec{a}', insert: '\\vec{\\placeholder{}}', titleEn: 'Vector', titleKm: 'វ៉ិចទ័រ' },
  { label: 'lim', preview: '\\lim_{x\\to 0}', insert: '\\lim_{\\placeholder{}\\to \\placeholder{}} \\placeholder{}', titleEn: 'Limit', titleKm: 'លីមីត' },
  { label: '∫', preview: '\\int_{a}^{b}', insert: '\\int_{\\placeholder{}}^{\\placeholder{}} \\placeholder{}\\,dx', titleEn: 'Integral', titleKm: 'អាំងតេក្រាល' },
  { label: '∑', preview: '\\sum_{i=1}^{n}', insert: '\\sum_{\\placeholder{}}^{\\placeholder{}} \\placeholder{}', titleEn: 'Sum', titleKm: 'ផលបូក' },
  { label: '→', preview: '\\rightarrow', insert: '\\rightarrow ', titleEn: 'Reaction arrow', titleKm: 'សញ្ញាព្រួញប្រតិកម្ម' },
  { label: '⇌', preview: '\\rightleftharpoons', insert: '\\rightleftharpoons ', titleEn: 'Equilibrium', titleKm: 'លំនឹងគីមី' },
  { label: 'x→', preview: '\\xrightarrow{\\text{cat}}', insert: '\\xrightarrow{\\placeholder{}} ', titleEn: 'Arrow with label', titleKm: 'ព្រួញមានលក្ខខណ្ឌ' },
  { label: 'Δ', preview: '\\Delta', insert: '\\Delta ', titleEn: 'Delta', titleKm: 'ដែលតា' },
  { label: '±', preview: '\\pm', insert: '\\pm ', titleEn: 'Plus/Minus', titleKm: 'បូកដក' },
  { label: '{', preview: '\\begin{cases}a\\\\b\\end{cases}', insert: '\\begin{cases}\\placeholder{} \\\\ \\placeholder{}\\end{cases}', titleEn: 'System', titleKm: 'ប្រព័ន្ធសមីការ' },
  { label: '[ ]', preview: '\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}', insert: '\\begin{pmatrix}\\placeholder{} & \\placeholder{} \\\\ \\placeholder{} & \\placeholder{}\\end{pmatrix}', titleEn: 'Matrix 2×2', titleKm: 'ម៉ាទ្រីស 2×2' },
];

const CATEGORIES: {
  id: MathCategory;
  en: string;
  km: string;
  items: MathSnippet[];
}[] = [
  {
    id: 'algebra',
    en: 'Algebra',
    km: 'ពិជគណិត',
    items: [
      { labelEn: 'Fraction', labelKm: 'ប្រភាគ', latex: '\\frac{a}{b}' },
      { labelEn: 'Square root', labelKm: 'ឫសការ៉េ', latex: '\\sqrt{x}' },
      { labelEn: 'Nth root', labelKm: 'ឫសទី n', latex: '\\sqrt[n]{x}' },
      { labelEn: 'Power', labelKm: 'ស្វ័យគុណ', latex: 'x^{n}' },
      { labelEn: 'Subscript', labelKm: 'សន្ទស្សន៍', latex: 'x_{1}' },
      { labelEn: 'Quadratic formula', labelKm: 'ឫសសមីការដឺក្រេ២', latex: 'x = \\frac{-b \\pm \\sqrt{b^{2}-4ac}}{2a}' },
      { labelEn: 'Discriminant Δ', labelKm: 'ឌីស្គ្រីមីណង់ Δ', latex: '\\Delta = b^{2} - 4ac' },
      { labelEn: 'Vieta formulas', labelKm: 'ទំនាក់ទំនង Vieta', latex: 'x_{1}+x_{2}=-\\frac{b}{a},\\; x_{1}x_{2}=\\frac{c}{a}' },
      { labelEn: 'Square of sum', labelKm: 'ឯកលក្ខណ៍ភាព (a+b)²', latex: '(a \\pm b)^{2} = a^{2} \\pm 2ab + b^{2}' },
      { labelEn: 'Diff. of squares', labelKm: 'ផលដកការ៉េ', latex: 'a^{2} - b^{2} = (a-b)(a+b)' },
      { labelEn: 'Sum/Diff cubes', labelKm: 'ផលបូក/ដកគូប', latex: 'a^{3} \\pm b^{3} = (a \\pm b)(a^{2} \\mp ab + b^{2})' },
      { labelEn: 'Binomial (a+b)ⁿ', labelKm: 'ទ្វេធា Newton', latex: '(a+b)^{n} = \\sum_{k=0}^{n} C_{n}^{k} a^{n-k}b^{k}' },
      { labelEn: 'Logarithm', labelKm: 'ឡូការីត', latex: '\\log_{a}(x)' },
      { labelEn: 'Natural log', labelKm: 'ឡូការីតនេពែ', latex: '\\ln(x)' },
      { labelEn: 'Log change base', labelKm: 'ប្តូរគោលឡូការីត', latex: '\\log_{a} b = \\frac{\\ln b}{\\ln a}' },
      { labelEn: 'Log product', labelKm: 'ផលគុណឡូការីត', latex: '\\log_{a}(xy) = \\log_{a}x + \\log_{a}y' },
      { labelEn: 'Exponential', labelKm: 'អិចស្ប៉ូណង់ស្យែល', latex: 'a^{x} = b \\Leftrightarrow x = \\log_{a} b' },
      { labelEn: 'Absolute value', labelKm: 'តម្លៃដាច់ខាត', latex: '|x| = \\begin{cases} x, & x \\ge 0 \\\\ -x, & x < 0 \\end{cases}' },
      { labelEn: 'System (2 eq.)', labelKm: 'ប្រព័ន្ធសមីការ ២', latex: '\\begin{cases} x + y = 5 \\\\ 2x - y = 1 \\end{cases}' },
      { labelEn: 'Arith. sequence', labelKm: 'ស្វ៊ីតនព្វន្ត uₙ', latex: 'u_{n} = u_{1} + (n-1)d' },
      { labelEn: 'Arith. sum', labelKm: 'ផលបូកនព្វន្ត Sₙ', latex: 'S_{n} = \\frac{n(u_{1}+u_{n})}{2}' },
      { labelEn: 'Geom. sequence', labelKm: 'ស្វ៊ីតធរណីមាត្រ uₙ', latex: 'u_{n} = u_{1} \\cdot q^{n-1}' },
      { labelEn: 'Geom. sum', labelKm: 'ផលបូកធរណីមាត្រ Sₙ', latex: 'S_{n} = u_{1} \\frac{1-q^{n}}{1-q}' },
      { labelEn: 'Complex number', labelKm: 'ចំនួនកុំផ្លិច', latex: 'z = a + bi,\\; |z| = \\sqrt{a^{2}+b^{2}}' },
      { labelEn: 'De Moivre', labelKm: 'រូបមន្ត De Moivre', latex: '(\\cos\\theta + i\\sin\\theta)^{n} = \\cos(n\\theta) + i\\sin(n\\theta)' },
      { labelEn: 'Euler formula', labelKm: 'រូបមន្ត Euler', latex: 'e^{i\\theta} = \\cos\\theta + i\\sin\\theta' },
    ],
  },
  {
    id: 'calculus',
    en: 'Calculus',
    km: 'វិភាគ',
    items: [
      { labelEn: 'Limit sin(x)/x', labelKm: 'លីមីត sin(x)/x', latex: '\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1' },
      { labelEn: 'Limit e', labelKm: 'លីមីត e', latex: '\\lim_{x \\to \\infty} \\left(1+\\frac{1}{x}\\right)^{x} = e' },
      { labelEn: 'Limit (eˣ-1)/x', labelKm: 'លីមីត (eˣ-1)/x', latex: '\\lim_{x \\to 0} \\frac{e^{x}-1}{x} = 1' },
      { labelEn: 'Limit general', labelKm: 'លីមីតទូទៅ', latex: '\\lim_{x \\to a} f(x) = L' },
      { labelEn: 'Derivative def.', labelKm: 'និយមន័យដេរីវេ', latex: "f'(x) = \\lim_{h \\to 0} \\frac{f(x+h)-f(x)}{h}" },
      { labelEn: 'Power rule', labelKm: 'ដេរីវេ xⁿ', latex: "(x^{n})' = n x^{n-1}" },
      { labelEn: 'Product rule', labelKm: 'ដេរីវេផលគុណ', latex: "(uv)' = u'v + uv'" },
      { labelEn: 'Quotient rule', labelKm: 'ដេរីវេផលចែក', latex: "\\left(\\frac{u}{v}\\right)' = \\frac{u'v - uv'}{v^{2}}" },
      { labelEn: 'Chain rule', labelKm: 'ដេរីវេបណ្តាក់', latex: "\\frac{dy}{dx} = \\frac{dy}{du} \\cdot \\frac{du}{dx}" },
      { labelEn: 'Exp/Log deriv.', labelKm: 'ដេរីវេ eˣ & ln', latex: "(e^{x})'=e^{x},\\; (\\ln x)'=\\frac{1}{x}" },
      { labelEn: 'Trig deriv.', labelKm: 'ដេរីវេ sin/cos', latex: "(\\sin x)'=\\cos x,\\; (\\cos x)'=-\\sin x" },
      { labelEn: '2nd derivative', labelKm: 'ដេរីវេលំដាប់២', latex: "f''(x) = \\frac{d^{2}y}{dx^{2}}" },
      { labelEn: 'Partial deriv.', labelKm: 'ដេរីវេផ្នែក', latex: '\\frac{\\partial f}{\\partial x}' },
      { labelEn: 'Indef. integral', labelKm: 'អាំងតេក្រាលមិនកំណត់', latex: '\\int f(x)\\,dx = F(x) + C' },
      { labelEn: 'Def. integral', labelKm: 'អាំងតេក្រាលកំណត់', latex: '\\int_{a}^{b} f(x)\\,dx = F(b)-F(a)' },
      { labelEn: 'Power integral', labelKm: 'អាំងតេក្រាល xⁿ', latex: '\\int x^{n}\\,dx = \\frac{x^{n+1}}{n+1} + C' },
      { labelEn: 'Int. by parts', labelKm: 'អាំងតេក្រាលដោយផ្នែក', latex: '\\int u\\,dv = uv - \\int v\\,du' },
      { labelEn: 'Double integral', labelKm: 'អាំងតេក្រាលទ្វេ', latex: '\\iint_{D} f(x,y)\\,dA' },
      { labelEn: 'Triple integral', labelKm: 'អាំងតេក្រាលត្រី', latex: '\\iiint_{V} f(x,y,z)\\,dV' },
      { labelEn: 'Diff. equation', labelKm: 'សមីការឌីផេរ៉ង់ស្យែល', latex: "y' + ay = b" },
      { labelEn: 'Summation', labelKm: 'ផលបូក ∑', latex: '\\sum_{i=1}^{n} x_{i}' },
      { labelEn: 'Product', labelKm: 'ផលគុណ ∏', latex: '\\prod_{i=1}^{n} a_{i}' },
      { labelEn: 'Taylor series', labelKm: 'ស៊េរី Taylor', latex: 'f(x) = \\sum_{n=0}^{\\infty} \\frac{f^{(n)}(a)}{n!}(x-a)^{n}' },
      { labelEn: 'Arc length', labelKm: 'ប្រវែងធ្នូខ្សែកោង', latex: "L = \\int_{a}^{b} \\sqrt{1+[f'(x)]^{2}}\\,dx" },
    ],
  },
  {
    id: 'geometry',
    en: 'Trig & Geo',
    km: 'ត្រីកោណ · ធរណី',
    items: [
      { labelEn: 'Pythagorean id.', labelKm: 'sin²+cos²=1', latex: '\\sin^{2}\\theta + \\cos^{2}\\theta = 1' },
      { labelEn: 'tan & cot', labelKm: 'tan & cot', latex: '\\tan\\theta = \\frac{\\sin\\theta}{\\cos\\theta},\\; \\cot\\theta = \\frac{\\cos\\theta}{\\sin\\theta}' },
      { labelEn: 'Double angle sin', labelKm: 'sin(2x)', latex: '\\sin(2x) = 2\\sin x\\cos x' },
      { labelEn: 'Double angle cos', labelKm: 'cos(2x)', latex: '\\cos(2x) = \\cos^{2}x - \\sin^{2}x' },
      { labelEn: 'Angle addition', labelKm: 'sin(a±b)', latex: '\\sin(a \\pm b) = \\sin a\\cos b \\pm \\cos a\\sin b' },
      { labelEn: 'Cosine addition', labelKm: 'cos(a±b)', latex: '\\cos(a \\pm b) = \\cos a\\cos b \\mp \\sin a\\sin b' },
      { labelEn: 'Law of Sines', labelKm: 'ទ្រឹស្តីបទស៊ីនុស', latex: '\\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C} = 2R' },
      { labelEn: 'Law of Cosines', labelKm: 'ទ្រឹស្តីបទកូស៊ីនុស', latex: 'a^{2} = b^{2} + c^{2} - 2bc\\cos A' },
      { labelEn: 'Pythagoras', labelKm: 'ពីតាករ', latex: 'a^{2} + b^{2} = c^{2}' },
      { labelEn: 'Triangle area', labelKm: 'ផ្ទៃត្រីកោណ', latex: 'S = \\frac{1}{2}bh = \\frac{1}{2}ab\\sin C' },
      { labelEn: 'Heron formula', labelKm: 'រូបមន្ត Héron', latex: 'S = \\sqrt{p(p-a)(p-b)(p-c)}' },
      { labelEn: 'Circle area/C', labelKm: 'ផ្ទៃ/បរិមាត្ររង្វង់', latex: 'S = \\pi r^{2},\\; C = 2\\pi r' },
      { labelEn: 'Sphere S & V', labelKm: 'ផ្ទៃ/មាឌស្វ៊ែរ', latex: 'S = 4\\pi r^{2},\\; V = \\frac{4}{3}\\pi r^{3}' },
      { labelEn: 'Cylinder V', labelKm: 'មាឌស៊ីឡាំង', latex: 'V = \\pi r^{2}h' },
      { labelEn: 'Cone V', labelKm: 'មាឌកោណ', latex: 'V = \\frac{1}{3}\\pi r^{2}h' },
      { labelEn: 'Pyramid V', labelKm: 'មាឌពីរ៉ាមីត', latex: 'V = \\frac{1}{3}B \\cdot h' },
      { labelEn: 'Distance 3D', labelKm: 'ចម្ងាយក្នុងលំហ 3D', latex: 'AB = \\sqrt{(x_{B}-x_{A})^{2}+(y_{B}-y_{A})^{2}+(z_{B}-z_{A})^{2}}' },
      { labelEn: 'Dot product', labelKm: 'ផលគុណស្កាលែ', latex: '\\vec{u}\\cdot\\vec{v} = |\\vec{u}||\\vec{v}|\\cos\\theta' },
      { labelEn: 'Cross product', labelKm: 'ផលគុណវ៉ិចទ័រ', latex: '\\vec{u}\\times\\vec{v}' },
      { labelEn: 'Plane eq. 3D', labelKm: 'សមីការប្លង់', latex: 'Ax + By + Cz + D = 0' },
      { labelEn: 'Circle equation', labelKm: 'សមីការរង្វង់', latex: '(x-a)^{2}+(y-b)^{2}=R^{2}' },
      { labelEn: 'Vector AB', labelKm: 'វ៉ិចទ័រ AB', latex: '\\vec{AB}' },
      { labelEn: 'Angle / Triangle', labelKm: 'មុំ · ត្រីកោណ', latex: '\\triangle ABC,\\; \\angle ABC' },
      { labelEn: 'Parallel / Perp', labelKm: 'ស្រប · កែង', latex: 'd_{1} \\parallel d_{2},\\; d_{1} \\perp d_{2}' },
    ],
  },
  {
    id: 'matrix_stats',
    en: 'Matrix & Stats',
    km: 'ម៉ាទ្រីស · ស្ថិតិ',
    items: [
      { labelEn: 'Matrix 2×2', labelKm: 'ម៉ាទ្រីស 2×2', latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },
      { labelEn: 'Matrix 3×3', labelKm: 'ម៉ាទ្រីស 3×3', latex: '\\begin{pmatrix} a & b & c \\\\ d & e & f \\\\ g & h & i \\end{pmatrix}' },
      { labelEn: 'Determinant 2×2', labelKm: 'ដេទែមីណង់ 2×2', latex: '\\det(A) = \\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix} = ad - bc' },
      { labelEn: 'Inverse matrix', labelKm: 'ម៉ាទ្រីសច្រាស', latex: 'A^{-1} = \\frac{1}{ad-bc}\\begin{pmatrix} d & -b \\\\ -c & a \\end{pmatrix}' },
      { labelEn: 'Transpose', labelKm: 'ម៉ាទ្រីសត្រង់ស្ប៉ូសេ', latex: 'A^{T}' },
      { labelEn: 'Combination C(n,k)', labelKm: 'បន្សំ C(n,k)', latex: 'C_{n}^{k} = \\frac{n!}{k!(n-k)!}' },
      { labelEn: 'Permutation P(n,k)', labelKm: 'ចម្លាស់ A(n,k)', latex: 'A_{n}^{k} = \\frac{n!}{(n-k)!}' },
      { labelEn: 'Factorial', labelKm: 'ហ្វាក់តូរ្យែល n!', latex: 'n! = n(n-1)\\cdots 2\\cdot 1' },
      { labelEn: 'Probability', labelKm: 'ប្រូបាប៊ីលីតេ', latex: 'P(A) = \\frac{n(A)}{n(\\Omega)}' },
      { labelEn: 'Conditional P', labelKm: 'ប្រូបាបមានលក្ខខណ្ឌ', latex: 'P(A|B) = \\frac{P(A\\cap B)}{P(B)}' },
      { labelEn: 'Bayes theorem', labelKm: 'ទ្រឹស្តីបទ Bayes', latex: 'P(A|B) = \\frac{P(B|A)P(A)}{P(B)}' },
      { labelEn: 'Binomial prob.', labelKm: 'ច្បាប់ទ្វេធា', latex: 'P(X=k) = C_{n}^{k} p^{k}(1-p)^{n-k}' },
      { labelEn: 'Mean x̄', labelKm: 'មធ្យមភាគ x̄', latex: '\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_{i}' },
      { labelEn: 'Variance σ²', labelKm: 'វ៉ារ្យ៉ង់ σ²', latex: '\\sigma^{2} = \\frac{1}{n}\\sum_{i=1}^{n}(x_{i}-\\bar{x})^{2}' },
      { labelEn: 'Std. dev. σ', labelKm: 'គម្លាតគំរូ σ', latex: '\\sigma = \\sqrt{\\frac{1}{n}\\sum(x_{i}-\\bar{x})^{2}}' },
      { labelEn: 'Z-score', labelKm: 'ពិន្ទុ Z', latex: 'z = \\frac{x - \\mu}{\\sigma}' },
      { labelEn: 'Expected value', labelKm: 'សង្ឃឹមគណិត E(X)', latex: 'E(X) = \\sum x_{i} P(X=x_{i})' },
      { labelEn: 'Normal dist.', labelKm: 'របាយណរម៉ាល់', latex: 'f(x)=\\frac{1}{\\sigma\\sqrt{2\\pi}}e^{-\\frac{(x-\\mu)^{2}}{2\\sigma^{2}}}' },
    ],
  },
  {
    id: 'physics',
    en: 'Physics',
    km: 'រូបវិទ្យា',
    items: [
      { labelEn: 'Velocity', labelKm: 'ល្បឿន', latex: 'v = \\frac{d}{t}' },
      { labelEn: 'Accel.', labelKm: 'សំទុះ', latex: 'a = \\frac{\\Delta v}{\\Delta t}' },
      { labelEn: 'Kinematics v', labelKm: 'ល្បឿនប្រែប្រួលស្មើ', latex: 'v = v_{0} + at' },
      { labelEn: 'Kinematics x', labelKm: 'សមីការចលនា', latex: 'x = x_{0} + v_{0}t + \\frac{1}{2}at^{2}' },
      { labelEn: 'Torricelli', labelKm: 'ទំនាក់ទំនង v²-v₀²', latex: 'v^{2} - v_{0}^{2} = 2ax' },
      { labelEn: 'Centripetal a', labelKm: 'សំទុះចូលផ្ចិត', latex: 'a_{c} = \\frac{v^{2}}{r} = \\omega^{2}r' },
      { labelEn: 'Newton 2nd', labelKm: 'ច្បាប់ទី២ ញូតុន', latex: '\\vec{F} = m\\vec{a}' },
      { labelEn: 'Weight', labelKm: 'ទម្ងន់', latex: 'P = m \\cdot g' },
      { labelEn: 'Friction', labelKm: 'កម្លាំងកកិត', latex: 'F_{f} = \\mu N' },
      { labelEn: 'Hooke law', labelKm: 'ច្បាប់ Hooke', latex: 'F = -k \\cdot x' },
      { labelEn: 'Gravitation', labelKm: 'ទំនាញសកល', latex: 'F = G\\frac{m_{1}m_{2}}{r^{2}}' },
      { labelEn: 'Momentum', labelKm: 'បរិមាណចលនា', latex: 'p = m \\cdot v' },
      { labelEn: 'Work', labelKm: 'កម្មន្ត', latex: 'W = F \\cdot d \\cos\\alpha' },
      { labelEn: 'Kinetic E', labelKm: 'ថាមពលស៊ីនេទិច', latex: 'E_{k} = \\frac{1}{2}mv^{2}' },
      { labelEn: 'Potential E', labelKm: 'ថាមពលប៉ូតង់ស្យែល', latex: 'E_{p} = mgh' },
      { labelEn: 'Elastic E', labelKm: 'ថាមពលយឺត', latex: 'E_{el} = \\frac{1}{2}kx^{2}' },
      { labelEn: 'Power', labelKm: 'អានុភាព', latex: 'P = \\frac{W}{t} = Fv' },
      { labelEn: 'Density', labelKm: 'ដង់ស៊ីតេ', latex: '\\rho = \\frac{m}{V}' },
      { labelEn: 'Pressure', labelKm: 'សម្ពាធ', latex: 'P = \\frac{F}{S} = \\rho gh' },
      { labelEn: 'Buoyancy', labelKm: 'ដំណោល Archimedes', latex: 'F_{A} = \\rho V g' },
      { labelEn: 'Ohm law', labelKm: 'ច្បាប់អូម', latex: 'U = I \\cdot R' },
      { labelEn: 'Resistance', labelKm: 'រេស៊ីស្តង់', latex: 'R = \\rho\\frac{\\ell}{S}' },
      { labelEn: 'Electric power', labelKm: 'អានុភាពអគ្គិសនី', latex: 'P = UI = I^{2}R = \\frac{U^{2}}{R}' },
      { labelEn: 'Joule heat', labelKm: 'កម្តៅ Joule', latex: 'Q = I^{2}Rt' },
      { labelEn: 'Coulomb law', labelKm: 'ច្បាប់ Coulomb', latex: 'F = k\\frac{|q_{1}q_{2}|}{r^{2}}' },
      { labelEn: 'Capacitance', labelKm: 'កាប៉ាស៊ីតេ', latex: 'C = \\frac{q}{U},\\; W = \\frac{1}{2}CU^{2}' },
      { labelEn: 'Lorentz force', labelKm: 'កម្លាំង Lorentz', latex: 'F = qvB\\sin\\theta' },
      { labelEn: 'Laplace force', labelKm: 'កម្លាំងម៉ាញេទិច', latex: 'F = BI\\ell\\sin\\alpha' },
      { labelEn: 'Faraday law', labelKm: 'ច្បាប់ Faraday', latex: 'e = -N\\frac{\\Delta\\Phi}{\\Delta t}' },
      { labelEn: 'Transformer', labelKm: 'ត្រង់ស្វូ', latex: '\\frac{U_{1}}{U_{2}} = \\frac{N_{1}}{N_{2}}' },
      { labelEn: 'Wavelength', labelKm: 'ជំហានរលក', latex: '\\lambda = \\frac{v}{f} = vT' },
      { labelEn: 'Pendulum T', labelKm: 'ខួបប៉ោលទោល', latex: 'T = 2\\pi\\sqrt{\\frac{\\ell}{g}}' },
      { labelEn: 'Spring T', labelKm: 'ខួបប៉ោលយឺត', latex: 'T = 2\\pi\\sqrt{\\frac{m}{k}}' },
      { labelEn: 'Snell law', labelKm: 'ច្បាប់ចំណាំងបែរ', latex: 'n_{1}\\sin i = n_{2}\\sin r' },
      { labelEn: 'Lens formula', labelKm: 'រូបមន្តឡង់ទី', latex: '\\frac{1}{f} = \\frac{1}{d} + \\frac{1}{d\'}' },
      { labelEn: 'Heat Q', labelKm: 'បរិមាណកម្តៅ', latex: 'Q = mc\\Delta T' },
      { labelEn: 'Ideal gas', labelKm: 'ឧស្ម័នបរិសុទ្ធ', latex: 'PV = nRT' },
      { labelEn: 'Carnot eff.', labelKm: 'ទិន្នផល Carnot', latex: '\\eta = 1 - \\frac{T_{2}}{T_{1}}' },
      { labelEn: 'Photon energy', labelKm: 'ថាមពលផូតុង', latex: 'E = hf = \\frac{hc}{\\lambda}' },
      { labelEn: 'Einstein E=mc²', labelKm: 'អែងស្តែង E=mc²', latex: 'E = mc^{2}' },
      { labelEn: 'Half-life', labelKm: 'រយៈពេលពាក់កណ្តាលជីវិត', latex: 'N = N_{0}e^{-\\lambda t},\\; T_{1/2}=\\frac{\\ln 2}{\\lambda}' },
      { labelEn: 'Units Ω, μ, λ', labelKm: 'ខ្នាត Ω · μ · λ', latex: '\\Omega,\\; \\mu m,\\; \\lambda' },
    ],
  },
  {
    id: 'chemistry',
    en: 'Chemistry',
    km: 'គីមីវិទ្យា',
    items: [
      { labelEn: 'Water', labelKm: 'ទឹក H₂O', latex: 'H_{2}O' },
      { labelEn: 'CO₂ / O₂', labelKm: 'CO₂ · O₂', latex: 'CO_{2},\\; O_{2}' },
      { labelEn: 'Sulfuric acid', labelKm: 'អាស៊ីតស៊ុលហ្វួរិច', latex: 'H_{2}SO_{4}' },
      { labelEn: 'HCl / HNO₃', labelKm: 'អាស៊ីត HCl / HNO₃', latex: 'HCl,\\; HNO_{3}' },
      { labelEn: 'NaOH / NH₃', labelKm: 'NaOH · NH₃', latex: 'NaOH,\\; NH_{3}' },
      { labelEn: 'Glucose', labelKm: 'គ្លុយកូស', latex: 'C_{6}H_{12}O_{6}' },
      { labelEn: 'Ethanol', labelKm: 'អេតាណុល', latex: 'C_{2}H_{5}OH' },
      { labelEn: 'Synthesis', labelKm: 'ប្រតិកម្មសំយោគ', latex: '2H_{2} + O_{2} \\rightarrow 2H_{2}O' },
      { labelEn: 'Neutralization', labelKm: 'បន្សាបអាស៊ីត-បាស', latex: 'HCl + NaOH \\rightarrow NaCl + H_{2}O' },
      { labelEn: 'Combustion', labelKm: 'ប្រតិកម្មចំហេះ', latex: 'CH_{4} + 2O_{2} \\xrightarrow{t^{\\circ}} CO_{2} + 2H_{2}O' },
      { labelEn: 'Reversible eq.', labelKm: 'ប្រតិកម្មទៅមក', latex: 'A + B \\rightleftharpoons C + D' },
      { labelEn: 'Haber process', labelKm: 'សំយោគអាម៉ូញាក់', latex: 'N_{2} + 3H_{2} \\rightleftharpoons 2NH_{3}' },
      { labelEn: 'Moles (mass)', labelKm: 'ចំនួនម៉ូល n=m/M', latex: 'n = \\frac{m}{M}' },
      { labelEn: 'Moles (gas)', labelKm: 'ម៉ូលឧស្ម័ន', latex: 'n = \\frac{V}{V_{m}}' },
      { labelEn: 'Avogadro', labelKm: 'ចំនួន Avogadro', latex: 'n = \\frac{N}{N_{A}},\\; N_{A}=6.02\\times 10^{23}' },
      { labelEn: 'Molarity Cₘ', labelKm: 'កំហាប់ម៉ូល Cₘ', latex: 'C_{M} = \\frac{n}{V}' },
      { labelEn: 'Mass percent', labelKm: 'កំហាប់ភាគរយ C%', latex: 'C\\% = \\frac{m_{ct}}{m_{dd}} \\times 100\\%' },
      { labelEn: 'Dilution law', labelKm: 'ការពង្រាវសូលុយស្យុង', latex: 'C_{1}V_{1} = C_{2}V_{2}' },
      { labelEn: 'Gas density', labelKm: 'ដង់ស៊ីតេឧស្ម័ន', latex: 'd_{A/B} = \\frac{M_{A}}{M_{B}}' },
      { labelEn: 'Ideal gas', labelKm: 'ឧស្ម័នបរិសុទ្ធ', latex: 'PV = nRT' },
      { labelEn: 'pH formula', labelKm: 'រូបមន្ត pH', latex: 'pH = -\\log[H^{+}]' },
      { labelEn: 'pOH formula', labelKm: 'រូបមន្ត pOH', latex: 'pOH = -\\log[OH^{-}]' },
      { labelEn: 'pH + pOH = 14', labelKm: 'pH + pOH = 14', latex: 'pH + pOH = 14' },
      { labelEn: 'Water Kw', labelKm: 'ផលគុណអ៊ីយ៉ុងទឹក', latex: 'K_{w} = [H^{+}][OH^{-}] = 10^{-14}' },
      { labelEn: 'Equilibrium Kc', labelKm: 'ថេរលំនឹង Kc', latex: 'K_{c} = \\frac{[C]^{c}[D]^{d}}{[A]^{a}[B]^{b}}' },
      { labelEn: 'Henderson-Hassel.', labelKm: 'សមីការ Buffer', latex: 'pH = pK_{a} + \\log\\frac{[A^{-}]}{[HA]}' },
      { labelEn: 'Reaction rate', labelKm: 'ល្បឿនប្រតិកម្ម', latex: 'v = k[A]^{m}[B]^{n}' },
      { labelEn: 'Enthalpy ΔH', labelKm: 'អង់តាល់ពី ΔH', latex: '\\Delta H = \\sum H_{p} - \\sum H_{r}' },
      { labelEn: 'Gibbs ΔG', labelKm: 'ថាមពល Gibbs', latex: '\\Delta G = \\Delta H - T\\Delta S' },
      { labelEn: 'Electrochem E°', labelKm: 'កម្លាំងអគ្គិសនីចលករ', latex: 'E^{\\circ}_{cell} = E^{\\circ}_{cat} - E^{\\circ}_{an}' },
      { labelEn: 'Faraday elec.', labelKm: 'ច្បាប់ Faraday គីមី', latex: 'm = \\frac{A \\cdot I \\cdot t}{n \\cdot F}' },
      { labelEn: 'Isotope', labelKm: 'អ៊ីសូតូប', latex: '{}_{Z}^{A}X' },
      { labelEn: 'Common ions', labelKm: 'អ៊ីយ៉ុង Ca²⁺, SO₄²⁻', latex: 'Ca^{2+},\\; Fe^{3+},\\; SO_{4}^{2-},\\; PO_{4}^{3-}' },
      { labelEn: 'Gas / Precipitate', labelKm: 'ឧស្ម័ន↑ · កករ↓', latex: 'H_{2}\\uparrow,\\; AgCl\\downarrow' },
    ],
  },
  {
    id: 'biology',
    en: 'Biology',
    km: 'ជីវវិទ្យា',
    items: [
      { labelEn: 'Photosynthesis', labelKm: 'រស្មីសំយោគ', latex: '6CO_{2} + 6H_{2}O \\xrightarrow{\\text{light}} C_{6}H_{12}O_{6} + 6O_{2}', keywords: 'photosynthesis light chlorophyll' },
      { labelEn: 'Cell respiration', labelKm: 'ដង្ហើមកោសិកា', latex: 'C_{6}H_{12}O_{6} + 6O_{2} \\rightarrow 6CO_{2} + 6H_{2}O + 38\\,\\text{ATP}', keywords: 'respiration atp glucose' },
      { labelEn: 'Lactic ferment.', labelKm: 'ល្បាក់អាស៊ីតឡាក់ទិក', latex: 'C_{6}H_{12}O_{6} \\rightarrow 2C_{3}H_{6}O_{3} + 2\\,\\text{ATP}' },
      { labelEn: 'Alcohol ferment.', labelKm: 'ល្បាក់អាល់កុល', latex: 'C_{6}H_{12}O_{6} \\rightarrow 2C_{2}H_{5}OH + 2CO_{2} + 2\\,\\text{ATP}' },
      { labelEn: 'ATP hydrolysis', labelKm: 'អ៊ីដ្រូលីស ATP', latex: '\\text{ATP} + H_{2}O \\rightarrow \\text{ADP} + P_{i} + E' },
      { labelEn: 'Chargaff rule', labelKm: 'ច្បាប់ Chargaff (A=T)', latex: 'A = T,\\; G = C,\\; \\frac{A+G}{T+C} = 1', keywords: 'dna rna base pairing' },
      { labelEn: 'DNA nucleotides', labelKm: 'នុយក្លេអូទីត ADN', latex: 'N = 2(A+G) = A+T+G+C', keywords: 'dna' },
      { labelEn: 'DNA length', labelKm: 'ប្រវែង ADN', latex: 'L = \\frac{N}{2} \\times 3.4\\,\\text{\\AA}', keywords: 'dna length' },
      { labelEn: 'DNA mass', labelKm: 'ម៉ាស ADN', latex: 'M = N \\times 300\\,\\text{amu}', keywords: 'dna mass' },
      { labelEn: 'DNA turns', labelKm: 'ចំនួនជុំរមួល ADN', latex: 'C = \\frac{N}{20} = \\frac{L}{34\\,\\text{\\AA}}', keywords: 'dna helix' },
      { labelEn: 'H-bonds in DNA', labelKm: 'សម្ព័ន្ធ H ក្នុង ADN', latex: 'H = 2A + 3G', keywords: 'hydrogen bond dna' },
      { labelEn: 'Amino acids', labelKm: 'ចំនួនអាស៊ីតអាមីណេ', latex: 'N_{aa} = \\frac{N_{\\text{mRNA}}}{3} - 1', keywords: 'protein codon mrna' },
      { labelEn: 'Peptide bonds', labelKm: 'សម្ព័ន្ធប៉ិបទីត', latex: 'n_{\\text{pb}} = N_{aa} - 1', keywords: 'protein peptide' },
      { labelEn: 'Central dogma', labelKm: 'ចម្លងក្រម & បកប្រែ', latex: '\\text{DNA} \\rightarrow \\text{mRNA} \\rightarrow \\text{Protein}', keywords: 'transcription translation' },
      { labelEn: 'Mendel 1:2:1', labelKm: 'សមាមាត្រម៉ង់ដែល 1:2:1', latex: 'Aa \\times Aa \\Rightarrow 1\\,AA : 2\\,Aa : 1\\,aa', keywords: 'genetics mendel' },
      { labelEn: 'Dihybrid 9:3:3:1', labelKm: 'សមាមាត្រ 9:3:3:1', latex: 'AaBb \\times AaBb \\Rightarrow 9:3:3:1', keywords: 'genetics mendel' },
      { labelEn: 'Recomb. freq.', labelKm: 'ប្រេកង់ផ្លាស់ប្តូរហ្សែន', latex: 'f = \\frac{n_{\\text{recomb}}}{n_{\\text{total}}} \\times 100\\%', keywords: 'crossing over linkage' },
      { labelEn: 'Hardy-Weinberg 1', labelKm: 'Hardy-Weinberg (p+q)', latex: 'p + q = 1', keywords: 'allele frequency' },
      { labelEn: 'Hardy-Weinberg 2', labelKm: 'Hardy-Weinberg (p²+2pq+q²)', latex: 'p^{2} + 2pq + q^{2} = 1', keywords: 'allele genotype' },
      { labelEn: 'Mitosis cells', labelKm: 'កោសិកាកូន Mitosis', latex: 'N_{\\text{cell}} = 2^{k}', keywords: 'mitosis cell division' },
      { labelEn: 'Chromosomes', labelKm: 'ក្រូម៉ូសូមចែកខ្លួន', latex: 'N_{\\text{chr}} = 2n(2^{k}-1)', keywords: 'mitosis meiosis' },
      { labelEn: 'Meiosis', labelKm: 'ចំណែក Meiosis', latex: '2n \\xrightarrow{\\text{Meiosis}} 4 \\times n', keywords: 'gamete haploid' },
      { labelEn: 'Enzyme kinetics', labelKm: 'ល្បឿនអង់ស៊ីម', latex: 'v = \\frac{V_{\\max}[S]}{K_{m} + [S]}', keywords: 'michaelis menten enzyme' },
      { labelEn: 'Osmotic pressure', labelKm: 'សម្ពាធអូស្មូស', latex: '\\Pi = iCRT', keywords: 'osmosis' },
      { labelEn: 'Water potential', labelKm: 'ប៉ូតង់ស្យែលទឹក', latex: '\\Psi = \\Psi_{s} + \\Psi_{p}', keywords: 'osmosis plant' },
      { labelEn: 'Exp. pop. growth', labelKm: 'កំណើនប្រជាជន', latex: '\\frac{dN}{dt} = rN', keywords: 'ecology population' },
      { labelEn: 'Logistic growth', labelKm: 'កំណើន Logistic', latex: '\\frac{dN}{dt} = rN\\left(1-\\frac{N}{K}\\right)', keywords: 'ecology carrying capacity' },
      { labelEn: 'Growth rate r', labelKm: 'អត្រាកំណើនធម្មជាតិ', latex: 'r = b - d', keywords: 'birth death ecology' },
      { labelEn: 'Pop. density', labelKm: 'ដង់ស៊ីតេប្រជាជន', latex: 'D = \\frac{N}{S}', keywords: 'ecology density' },
      { labelEn: 'Simpson diversity', labelKm: 'សន្ទស្សន៍ Simpson', latex: 'D = 1 - \\sum\\left(\\frac{n}{N}\\right)^{2}', keywords: 'biodiversity ecology' },
      { labelEn: '10% energy rule', labelKm: 'ច្បាប់ថាមពល 10%', latex: 'E_{n} = 0.1\\,E_{n-1}', keywords: 'trophic food chain' },
      { labelEn: 'Cardiac output', labelKm: 'បរិមាណឈាមបេះដូង', latex: 'CO = HR \\times SV', keywords: 'heart blood physiology' },
      { labelEn: 'BMI index', labelKm: 'សន្ទស្សន៍ BMI', latex: '\\text{BMI} = \\frac{m}{h^{2}}', keywords: 'health weight' },
      { labelEn: 'Cell S/V ratio', labelKm: 'ផលធៀប S/V កោសិកា', latex: '\\frac{S}{V} = \\frac{3}{r}', keywords: 'cell surface volume' },
    ],
  },
  {
    id: 'symbols',
    en: 'Greek & Sets',
    km: 'ក្រិក · សំណុំ',
    items: [
      { labelEn: '≤', labelKm: 'តូចជាងឬស្មើ', latex: '\\le' },
      { labelEn: '≥', labelKm: 'ធំជាងឬស្មើ', latex: '\\ge' },
      { labelEn: '≠', labelKm: 'ខុសពី', latex: '\\ne' },
      { labelEn: '≈', labelKm: 'ប្រហែល', latex: '\\approx' },
      { labelEn: '≡', labelKm: 'សមមូល', latex: '\\equiv' },
      { labelEn: '±', labelKm: 'បូកដក', latex: '\\pm' },
      { labelEn: '×', labelKm: 'គុណ', latex: '\\times' },
      { labelEn: '÷', labelKm: 'ចែក', latex: '\\div' },
      { labelEn: '∝', labelKm: 'សមាមាត្រនឹង', latex: '\\propto' },
      { labelEn: '∞', labelKm: 'អនន្ត', latex: '\\infty' },
      { labelEn: '∈', labelKm: 'ជារបស់', latex: '\\in' },
      { labelEn: '∉', labelKm: 'មិនជារបស់', latex: '\\notin' },
      { labelEn: '⊂', labelKm: 'ជាសំណុំរង', latex: '\\subset' },
      { labelEn: '⊆', labelKm: 'សំណុំរងឬស្មើ', latex: '\\subseteq' },
      { labelEn: '∪', labelKm: 'ប្រជុំ', latex: '\\cup' },
      { labelEn: '∩', labelKm: 'ប្រសព្វ', latex: '\\cap' },
      { labelEn: '∅', labelKm: 'សំណុំទទេ', latex: '\\emptyset' },
      { labelEn: 'ℕ ℤ ℚ ℝ ℂ', labelKm: 'សំណុំចំនួន', latex: '\\mathbb{N},\\mathbb{Z},\\mathbb{Q},\\mathbb{R},\\mathbb{C}' },
      { labelEn: '∀', labelKm: 'ចំពោះគ្រប់', latex: '\\forall' },
      { labelEn: '∃', labelKm: 'មានយ៉ាងតិច', latex: '\\exists' },
      { labelEn: '⇒', labelKm: 'នាំឱ្យ', latex: '\\Rightarrow' },
      { labelEn: '⇔', labelKm: 'សមមូលតក្ក', latex: '\\Leftrightarrow' },
      { labelEn: '∧ / ∨', labelKm: 'និង / ឬ', latex: '\\land,\\; \\lor' },
      { labelEn: '∴ / ∵', labelKm: 'ដូច្នេះ / ពីព្រោះ', latex: '\\therefore,\\; \\because' },
      { labelEn: 'α', labelKm: 'អាល់ហ្វា', latex: '\\alpha' },
      { labelEn: 'β', labelKm: 'បេតា', latex: '\\beta' },
      { labelEn: 'γ', labelKm: 'កាម៉ា', latex: '\\gamma' },
      { labelEn: 'Δ / δ', labelKm: 'ដែលតា', latex: '\\Delta,\\; \\delta' },
      { labelEn: 'θ', labelKm: 'តេតា', latex: '\\theta' },
      { labelEn: 'λ', labelKm: 'ឡាំដា', latex: '\\lambda' },
      { labelEn: 'μ', labelKm: 'មីញ', latex: '\\mu' },
      { labelEn: 'π', labelKm: 'ផៃ', latex: '\\pi' },
      { labelEn: 'ρ', labelKm: 'រ៉ូ', latex: '\\rho' },
      { labelEn: 'σ / Σ', labelKm: 'ស៊ីកម៉ា', latex: '\\sigma,\\; \\Sigma' },
      { labelEn: 'φ / Φ', labelKm: 'ហ្វី', latex: '\\varphi,\\; \\Phi' },
      { labelEn: 'ω / Ω', labelKm: 'អូមេហ្គា', latex: '\\omega,\\; \\Omega' },
    ],
  },
];

function cleanExportLatex(raw: string): string {
  return raw
    .replace(/\\placeholder\{[^}]*\}/g, '')
    .replace(/\\placeholder\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export const MathTypeModal: React.FC<MathTypeModalProps> = ({
  language,
  initialLatex = '',
  targetLabel,
  onInsertInline,
  onInsertDisplay,
  onClose,
}) => {
  const isKm = language === 'km';
  const [category, setCategory] = useState<MathCategory>('algebra');
  const [search, setSearch] = useState('');
  const [latex, setLatex] = useState<string>(initialLatex || '');
  const [showRawCode, setShowRawCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);
  const mfRef = useRef<MathfieldElement | null>(null);

  // Mount true WYSIWYG MathLive editor (no raw LaTeX text shown!)
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const mf = new MathfieldElement();
    mf.className = 'pw-mathfield';
    mf.mathVirtualKeyboardPolicy = 'manual';
    mf.smartFence = true;
    mf.smartSuperscript = true;
    mf.setAttribute(
      'placeholder',
      isKm ? '\\text{វាយ ឬចុចរូបមន្តខាងក្រោម...}' : '\\text{Type or click a formula below...}'
    );
    mf.value = initialLatex || '';

    const handleInput = () => {
      setLatex(mf.getValue('latex-expanded') || mf.value);
    };
    mf.addEventListener('input', handleInput);

    host.innerHTML = '';
    host.appendChild(mf);
    mfRef.current = mf;

    // Gentle autofocus for instant typing
    const timer = window.setTimeout(() => mf.focus(), 60);

    return () => {
      window.clearTimeout(timer);
      mf.removeEventListener('input', handleInput);
      // Close virtual keyboard if open when unmounting modal
      try {
        window.mathVirtualKeyboard?.hide();
      } catch {
        // Ignore if keyboard controller unavailable
      }
      if (host.contains(mf)) host.removeChild(mf);
      mfRef.current = null;
    };
    // Only mount once per modal session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const insertVisual = (snippet: string) => {
    const mf = mfRef.current;
    if (!mf) return;
    mf.focus();
    mf.insert(snippet, {
      insertionMode: 'replaceSelection',
      selectionMode: 'placeholder',
      focus: true,
    });
    setLatex(mf.value);
  };

  const handleUndo = () => {
    const mf = mfRef.current;
    if (!mf) return;
    mf.executeCommand('undo');
    mf.focus();
    setLatex(mf.value);
  };

  const handleClear = () => {
    const mf = mfRef.current;
    if (!mf) return;
    mf.value = '';
    mf.focus();
    setLatex('');
  };

  const handleToggleKeyboard = () => {
    const mf = mfRef.current;
    mf?.focus();
    try {
      const kb = window.mathVirtualKeyboard;
      if (kb) {
        if (kb.visible) kb.hide();
        else kb.show();
      }
    } catch {
      // Ignore if virtual keyboard unavailable
    }
  };

  const handleRawCodeChange = (nextRaw: string) => {
    setLatex(nextRaw);
    const mf = mfRef.current;
    if (mf && mf.value !== nextRaw) {
      mf.value = nextRaw;
    }
  };

  const handleCopy = () => {
    const clean = cleanExportLatex(latex);
    if (!clean) return;
    navigator.clipboard.writeText(`$${clean}$`).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    });
  };

  const cleanLatex = useMemo(() => cleanExportLatex(latex), [latex]);

  const activeCategory = useMemo(
    () => CATEGORIES.find((c) => c.id === category) || CATEGORIES[0],
    [category]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeCategory.items;
    const results: (MathSnippet & { catLabel: string })[] = [];
    for (const cat of CATEGORIES) {
      for (const item of cat.items) {
        const hay = `${item.labelEn} ${item.labelKm} ${item.latex} ${item.keywords || ''} ${cat.en} ${cat.km}`.toLowerCase();
        if (hay.includes(q)) {
          results.push({ ...item, catLabel: isKm ? cat.km : cat.en });
        }
      }
    }
    return results;
  }, [activeCategory, isKm, search]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white rounded-xl shadow-2xl border border-[#D8C9F0] overflow-hidden flex flex-col max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 bg-[#5B21B6] text-white flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              <Sigma className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="font-display font-semibold text-sm sm:text-base truncate">
                {isKm
                  ? 'MathType — គណិត · រូប · គីមី · ជីវៈ'
                  : 'MathType — Math, Physics, Chemistry & Biology'}
              </h3>
              {targetLabel && (
                <p className="text-[11px] text-purple-100 truncate">{targetLabel}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-full hover:bg-white/20 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sticky TRUE WYSIWYG MathType Canvas + Wrapped Visual Structure Palette */}
        <div className="px-4 sm:px-5 pt-3.5 pb-3 bg-[#FAF7FF] border-b border-[#E9DDFB] space-y-2.5 shrink-0">
          {/* Interactive MathLive Visual Editor — NO raw LaTeX text box */}
          <div ref={hostRef} className="w-full overflow-x-auto rounded-xl" />

          {/* Friendly action bar directly below editor */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[#64748B]">
              {isKm
                ? 'ចុច ឬវាយផ្ទាល់លើប្រអប់ស · ប្រើព្រួញ ឬ Tab ដើម្បីប្ដូរប្រអប់'
                : 'Type or click directly in the math box · Use Arrows or Tab to move'}
            </span>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={handleUndo}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F3F4F6] cursor-pointer"
              >
                <Undo2 className="w-3 h-3" />
                <span>{isKm ? 'ថយ' : 'Undo'}</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-[#CBD5E1] bg-white text-[#475569] hover:text-red-600 hover:border-red-300 cursor-pointer"
              >
                <Eraser className="w-3 h-3" />
                <span>{isKm ? 'សម្អាត' : 'Clear'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                disabled={!cleanLatex}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-[#CBD5E1] bg-white text-[#5B21B6] hover:bg-[#EDE9FE] disabled:opacity-40 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? (isKm ? 'រួច' : 'Copied') : isKm ? 'ចម្លង' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={handleToggleKeyboard}
                title={isKm ? 'បើកក្តារចុចគណិតវិទ្យា' : 'Toggle math keypad'}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-[#C4B5FD] bg-white text-[#5B21B6] hover:bg-[#EDE9FE] cursor-pointer"
              >
                <Keyboard className="w-3 h-3" />
                <span>{isKm ? 'ក្តារចុច' : 'Keypad'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowRawCode((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                  showRawCode
                    ? 'border-[#5B21B6] bg-[#5B21B6] text-white'
                    : 'border-[#CBD5E1] bg-white text-[#64748B] hover:bg-[#F3F4F6]'
                }`}
              >
                <Code2 className="w-3 h-3" />
                <span>LaTeX</span>
              </button>
            </div>
          </div>

          {/* Optional raw LaTeX box — HIDDEN by default */}
          {showRawCode && (
            <textarea
              rows={2}
              value={latex}
              onChange={(e) => handleRawCodeChange(e.target.value)}
              placeholder="Optional LaTeX..."
              className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#5B21B6] resize-none"
            />
          )}

          {/* Wrapped MathType Visual Structure Palette — ZERO scrollbar */}
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            {QUICK_TOOLS.map((tool) => (
              <button
                key={tool.label}
                type="button"
                onClick={() => insertVisual(tool.insert)}
                title={isKm ? tool.titleKm : tool.titleEn}
                className="h-9 min-w-[38px] px-2 rounded-lg border border-[#DDD6FE] bg-white hover:bg-[#EDE9FE] hover:border-[#7C3AED] text-[#1E1B4B] flex items-center justify-center cursor-pointer transition-colors overflow-hidden"
              >
                <span className="text-[11px] leading-none pointer-events-none scale-[0.88]">
                  <MathFormula latex={tool.preview} />
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Tabs + Search + Clean Zero-Scrollbar Formula Grid */}
        <div className="p-4 sm:px-5 sm:py-3.5 space-y-3 overflow-y-auto pw-scroll flex-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2.5">
            <div className="flex flex-wrap gap-1">
              {CATEGORIES.map((cat) => {
                const active = !search.trim() && category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setCategory(cat.id);
                    }}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#5B21B6] text-white shadow-xs'
                        : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
                    }`}
                  >
                    {isKm ? cat.km : cat.en}
                  </button>
                );
              })}
            </div>

            <div className="relative sm:w-48 shrink-0">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isKm ? 'ស្វែងរករូបមន្ត...' : 'Search formulas...'}
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#5B21B6]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#475569] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#64748B]">
              {isKm ? 'រកមិនឃើញរូបមន្តត្រូវនឹងពាក្យស្វែងរកទេ' : 'No matching formulas found.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {filteredItems.map((item, idx) => {
                const catTag = 'catLabel' in item ? (item as { catLabel: string }).catLabel : '';
                const expr = item.preview || item.latex;
                const isLong = expr.length > 34;
                return (
                  <button
                    key={`${item.labelEn}-${idx}`}
                    type="button"
                    onClick={() => insertVisual(item.latex)}
                    title={isKm ? item.labelKm : item.labelEn}
                    className="group px-2 py-2.5 rounded-lg border border-[#E2E8F0] bg-white hover:border-[#7C3AED] hover:bg-[#FAF7FF] transition-colors flex flex-col items-center justify-between gap-1.5 min-h-[76px] cursor-pointer text-center overflow-hidden"
                  >
                    <div className="w-full flex-1 flex items-center justify-center overflow-hidden px-0.5">
                      <span
                        className={`inline-block text-[#1E1B4B] leading-none whitespace-nowrap origin-center ${
                          isLong ? 'text-[10.5px] sm:text-[11px]' : 'text-[12.5px] sm:text-[13px]'
                        }`}
                      >
                        <MathFormula latex={expr} />
                      </span>
                    </div>
                    <div className="w-full flex items-center justify-center gap-1 min-w-0">
                      <span className="text-[10.5px] font-medium text-[#64748B] group-hover:text-[#5B21B6] truncate">
                        {isKm ? item.labelKm : item.labelEn}
                      </span>
                      {catTag && (
                        <span className="shrink-0 text-[9px] px-1 py-0.5 rounded bg-[#F1F5F9] text-[#475569]">
                          {catTag}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3 bg-[#F9FAFB] border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-[#374151] border border-[#CBD5E1] rounded-lg hover:bg-white cursor-pointer"
          >
            {isKm ? 'បោះបង់' : 'Cancel'}
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!cleanLatex}
              onClick={() => onInsertDisplay(cleanLatex)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold border border-[#7C3AED] text-[#5B21B6] bg-white rounded-lg hover:bg-[#FAF7FF] cursor-pointer disabled:opacity-45 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{isKm ? 'ដាក់ជារូបមន្តដាច់ដោយឡែក' : 'Attach Formula Block'}</span>
            </button>
            <button
              type="button"
              disabled={!cleanLatex}
              onClick={() => onInsertInline(cleanLatex)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#5B21B6] rounded-lg hover:bg-[#4C1D95] cursor-pointer disabled:opacity-45 whitespace-nowrap"
            >
              <Sigma className="w-4 h-4" />
              <span>{isKm ? 'បញ្ចូលក្នុងសំណួរ' : 'Insert in Question'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
