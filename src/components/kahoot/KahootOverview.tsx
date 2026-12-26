import React, { useState } from 'react';
import { BookOpen, Check, Play, PlusSquare, Sparkles, Trophy, Users, X } from 'lucide-react';
import { KahootQuiz, KahootView, getSubjectLabelKm } from '../../data/kahootPresets';

interface KahootOverviewProps {
  quizzes: KahootQuiz[];
  onNavigate: (view: KahootView) => void;
  onQuickPlay: (quiz: KahootQuiz) => void;
  onQuickStudy: (quiz: KahootQuiz) => void;
  onCreateNew: () => void;
}

export const KahootOverview: React.FC<KahootOverviewProps> = ({
  quizzes,
  onNavigate,
  onQuickPlay,
  onQuickStudy,
  onCreateNew,
}) => {
  const [showBanner, setShowBanner] = useState(true);
  const featured = quizzes.slice(0, 4);

  return (
    <div className="space-y-8">
      {/* Classroom Quick Banner (modeled on top promotional banner in screenshot) */}
      {showBanner && (
        <div className="relative rounded-2xl border border-[#B8CEE6] bg-gradient-to-r from-[#E6F1FB] via-[#F2F7FD] to-[#E1EEF9] px-5 sm:px-7 py-4 sm:py-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h3 className="font-display font-bold text-lg sm:text-xl text-[#0A2D5E]">
              ត្រៀមខ្លួនសម្រាប់ការប្រកួតសំណួរថ្នាក់រៀន!
            </h3>
            <p className="text-sm text-[#1E3A5F]">
              ប្រើប្រាស់កម្រងសំណួរគំរូភាសាខ្មែរ {quizzes.length} ឈុតស្រាប់ ឬបង្កើតសំណួរថ្មីភ្លាមៗ — គាំទ្រទាំង Offline និង Live PIN។
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="min-h-[40px] px-5 py-2 text-sm font-bold bg-[#B4342A] hover:bg-[#992B22] text-white rounded-lg cursor-pointer whitespace-nowrap transition-colors"
            >
              សាកល្បងឥឡូវ
            </button>
            <button
              type="button"
              onClick={() => setShowBanner(false)}
              aria-label="បិទបដា"
              className="p-2 text-[#476080] hover:text-[#0A2D5E] rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Hero Slogan */}
      <div className="text-center space-y-2 py-2">
        <h2
          className="font-display font-bold text-3xl sm:text-5xl text-[#22252A] leading-tight"
          style={{ textWrap: 'balance' }}
        >
          ធ្វើឱ្យការរៀនសូត្រ<span className="text-[#FF8A00]">កាន់តែរីករាយ!</span>
        </h2>
        <p className="text-sm sm:text-base text-[#4B5563] max-w-2xl mx-auto">
          វេទិកាហ្គេមសំណួរ និងប័ណ្ណពាក្យសម្រាប់លោកគ្រូ អ្នកគ្រូ និងសិស្សានុសិស្ស លេងបានទាំងលើក្តារឆ្លាត និងទូរស័ព្ទ។
        </p>
      </div>

      {/* 3-Column Mode Showcase Cards (inspired by screenshot layout) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Card 1: Teacher & Student Free Toolkit (White) */}
        <div className="bg-white border border-[#DCE1EA] rounded-2xl overflow-hidden flex flex-col justify-between shadow-xs">
          <div className="p-6 space-y-4">
            <div className="text-xs font-bold tracking-wide text-[#46178F] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>សម្រាប់គ្រូ និងសិស្ស</span>
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-bold text-2xl text-[#1A1C4E]">
                Kahoot! <span className="px-2 py-0.5 text-base rounded bg-[#46178F] text-white align-middle">សិក្សា</span>
              </h3>
              <p className="text-sm font-semibold text-[#22252A]">
                ឧបករណ៍បង្រៀន និងរៀនប័ណ្ណពាក្យរហ័ស
              </p>
            </div>
            <p className="text-sm text-[#4B5563] leading-relaxed">
              រំលឹកមេរៀនដោយប័ណ្ណពាក្យត្រឡប់បាន ច្របល់សំណួរ និងសម្គាល់ពាក្យដែលសិស្សចាំច្បាស់។
            </p>
            <ul className="space-y-1.5 text-xs text-[#374151]">
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#26890C] shrink-0" /><span>ប័ណ្ណពាក្យត្រឡប់ (Flashcards)</span></li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#26890C] shrink-0" /><span>ចម្រោះសំណួរដែលត្រូវរៀនបន្ថែម</span></li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#26890C] shrink-0" /><span>ប្រើប្រាស់ Offline ១០០%</span></li>
            </ul>
          </div>
          <div className="px-6 pb-6 pt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('study')}
              className="min-h-[42px] px-5 py-2 text-sm font-bold bg-[#26890C] hover:bg-[#1F7009] text-white rounded-lg cursor-pointer whitespace-nowrap transition-colors"
            >
              ចាប់ផ្តើមរៀន
            </button>
            <button
              type="button"
              onClick={() => onNavigate('discover')}
              className="text-sm font-semibold text-[#1A1C4E] hover:underline cursor-pointer whitespace-nowrap"
            >
              មើលសំណួរ
            </button>
          </div>
        </div>

        {/* Card 2: Classroom Live & Builder (Soft Lilac / Sky tint) */}
        <div className="bg-gradient-to-b from-[#FCEEFF] via-[#F2F6FF] to-[#E6F8FF] border border-[#D4C4E8] rounded-2xl overflow-hidden flex flex-col justify-between shadow-xs">
          <div className="p-6 space-y-4">
            <div className="text-xs font-bold tracking-wide text-[#46178F] flex items-center gap-1.5">
              <PlusSquare className="w-3.5 h-3.5" />
              <span>ពេញនិយមសម្រាប់ថ្នាក់រៀន</span>
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-bold text-2xl text-[#1A1C4E]">
                Kahoot! <span className="px-2 py-0.5 text-base rounded bg-[#7E22CE] text-white align-middle">បង្កើត</span>
              </h3>
              <p className="text-sm font-semibold text-[#22252A]">
                បង្កើតកម្រងសំណួរ ៤ ជម្រើសដោយសេរី
              </p>
            </div>
            <p className="text-sm text-[#4B5563] leading-relaxed">
              រចនាសំណួរកំណត់ម៉ោង និងពិន្ទុតាមចិត្ត រក្សាទុកស្វ័យប្រវត្តិ និងនាំចេញ/នាំចូលឯកសារ JSON។
            </p>
            <ul className="space-y-1.5 text-xs text-[#374151]">
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#7E22CE] shrink-0" /><span>កែប្រែ បន្ថែម លុប និងតម្រៀបសំណួរ</span></li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#7E22CE] shrink-0" /><span>ម៉ោង 10/20/30/60 វិនាទី & ពិន្ទុ x2</span></li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#7E22CE] shrink-0" /><span>ឥតគិតថ្លៃ និងរក្សាទុកក្នុងម៉ាស៊ីន</span></li>
            </ul>
          </div>
          <div className="px-6 pb-6 pt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={onCreateNew}
              className="min-h-[42px] px-5 py-2 text-sm font-bold bg-[#26890C] hover:bg-[#1F7009] text-white rounded-lg cursor-pointer whitespace-nowrap transition-colors"
            >
              បង្កើតសំណួរថ្មី
            </button>
            <button
              type="button"
              onClick={() => onNavigate('make')}
              className="text-sm font-semibold text-[#1A1C4E] hover:underline cursor-pointer whitespace-nowrap"
            >
              គ្រប់គ្រង
            </button>
          </div>
        </div>

        {/* Card 3: Live PIN Game-Show (Deep Navy) */}
        <div className="bg-[#0A2670] border border-[#1E3F96] rounded-2xl overflow-hidden flex flex-col justify-between text-white shadow-xs">
          <div className="p-6 space-y-4">
            <div className="text-xs font-bold tracking-wide text-[#93C5FD] flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              <span>សម្រាប់ការប្រកួតផ្ទាល់</span>
            </div>
            <div className="space-y-1">
              <h3 className="font-display font-bold text-2xl text-white">
                Kahoot! <span className="px-2 py-0.5 text-base rounded bg-[#1368CE] text-white align-middle">Live</span>
              </h3>
              <p className="text-sm font-semibold text-[#E0EAFF]">
                លេងផ្ទាល់តាម Firebase PIN & QR
              </p>
            </div>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              ឱ្យសិស្សចូលប្រកួតពីទូរស័ព្ទដោយប្រើលេខ PIN ៦ ខ្ទង់ (មិនបាច់ Login Google) ជាមួយតារាងពិន្ទុ Podium ផ្ទាល់។
            </p>
            <ul className="space-y-1.5 text-xs text-[#E2E8F0]">
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" /><span>គាំទ្រទាំង Offline & Live PIN</span></li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" /><span>ប៊ូតុងពណ៌ ៤ រាងធរណីមាត្រ ▲ ◆ ● ■</span></li>
              <li className="flex items-center gap-2"><Check className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" /><span>គណនាពិន្ទុល្បឿន និង Streak ស្វ័យប្រវត្តិ</span></li>
            </ul>
          </div>
          <div className="px-6 pb-6 pt-3 flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('play')}
              className="min-h-[42px] px-5 py-2 text-sm font-bold bg-[#26890C] hover:bg-[#1F7009] text-white rounded-lg cursor-pointer whitespace-nowrap transition-colors"
            >
              បើកហ្គេមលេង
            </button>
            <button
              type="button"
              onClick={() => onNavigate('join')}
              className="text-sm font-semibold text-white hover:underline cursor-pointer whitespace-nowrap flex items-center gap-1"
            >
              <Users className="w-3.5 h-3.5" />
              <span>ចូលតាម PIN</span>
            </button>
          </div>
        </div>
      </div>

      {/* Quick Featured Starter Quizzes */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-lg text-[#1F242D]">
            កម្រងសំណួរគំរូពេញនិយម
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('discover')}
            className="text-sm font-semibold text-[#46178F] hover:underline cursor-pointer"
          >
            មើលទាំងអស់ →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {featured.map((quiz) => (
            <div
              key={quiz.id}
              className="bg-white border border-[#DCE1EA] rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-[#46178F]/50 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="text-xs text-[#6B7280]">
                  {getSubjectLabelKm(quiz.subject)}
                  <span className="mx-1.5">·</span>
                  <span className="font-mono-num">{quiz.questions.length} សំណួរ</span>
                </div>
                <h4 className="font-display font-bold text-base text-[#1F242D] leading-snug">
                  {quiz.title}
                </h4>
                <p className="text-xs text-[#4B5563] line-clamp-2">{quiz.description}</p>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onQuickPlay(quiz)}
                  className="flex-1 min-h-[36px] px-3 py-1.5 text-xs font-bold bg-[#1368CE] hover:bg-[#0F56AC] text-white rounded-lg flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>លេង</span>
                </button>
                <button
                  type="button"
                  onClick={() => onQuickStudy(quiz)}
                  className="min-h-[36px] px-3 py-1.5 text-xs font-bold bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F242D] rounded-lg flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>រៀន</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
