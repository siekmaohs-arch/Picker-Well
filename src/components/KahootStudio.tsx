import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Copy,
  Edit3,
  Gamepad2,
  Play,
  PlusSquare,
  Search,
  Trash2,
} from 'lucide-react';
import {
  KAHOOT_SUBJECTS,
  KahootQuiz,
  KahootSubject,
  KahootView,
  STARTER_KAHOOT_QUIZZES,
  createKahootId,
  getSubjectLabelKm,
} from '../data/kahootPresets';
import { WheelSettings } from '../types/wheel';
import { KahootOverview } from './kahoot/KahootOverview';
import { KahootStudy } from './kahoot/KahootStudy';
import { KahootEditor } from './kahoot/KahootEditor';
import { KahootGameStage } from './kahoot/KahootGameStage';

const STORAGE_KAHOOT_QUIZZES_KEY = 'pw_kahoot_quizzes_v1';

function createBlankQuiz(): KahootQuiz {
  return {
    id: createKahootId('kq'),
    title: '',
    description: '',
    subject: 'general',
    isStarter: false,
    updatedAt: Date.now(),
    questions: [
      {
        id: createKahootId('q'),
        prompt: '',
        choices: ['', '', '', ''],
        correctIndex: 0,
        timeLimitSec: 20,
        points: 1000,
      },
    ],
  };
}

interface KahootStudioProps {
  settings: WheelSettings;
  initialPin?: string | null;
  onNotify: (msg: string) => void;
}

export const KahootStudio: React.FC<KahootStudioProps> = ({
  settings,
  initialPin,
  onNotify,
}) => {
  const [userQuizzes, setUserQuizzes] = useState<KahootQuiz[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KAHOOT_QUIZZES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as KahootQuiz[];
      }
    } catch {
      // Ignore storage error
    }
    return [];
  });

  const allQuizzes = useMemo(
    () => [...userQuizzes, ...STARTER_KAHOOT_QUIZZES],
    [userQuizzes]
  );

  const [view, setView] = useState<KahootView>(initialPin ? 'join' : 'home');
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<KahootSubject | 'all'>('all');
  const [selectedQuizId, setSelectedQuizId] = useState<string>(
    allQuizzes[0]?.id || STARTER_KAHOOT_QUIZZES[0].id
  );
  const [editingQuiz, setEditingQuiz] = useState<KahootQuiz>(() => createBlankQuiz());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KAHOOT_QUIZZES_KEY, JSON.stringify(userQuizzes));
    } catch {
      // Ignore quota
    }
  }, [userQuizzes]);

  const filteredQuizzes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allQuizzes.filter((quiz) => {
      if (subjectFilter !== 'all' && quiz.subject !== subjectFilter) return false;
      if (!q) return true;
      return (
        quiz.title.toLowerCase().includes(q) ||
        quiz.description.toLowerCase().includes(q) ||
        getSubjectLabelKm(quiz.subject).toLowerCase().includes(q) ||
        quiz.questions.some((item) => item.prompt.toLowerCase().includes(q))
      );
    });
  }, [allQuizzes, searchQuery, subjectFilter]);

  const handleSaveQuiz = (quiz: KahootQuiz) => {
    setUserQuizzes((prev) => {
      const exists = prev.some((q) => q.id === quiz.id);
      if (exists) {
        return prev.map((q) => (q.id === quiz.id ? quiz : q));
      }
      return [quiz, ...prev];
    });
    setSelectedQuizId(quiz.id);
    setEditingQuiz(quiz);
    onNotify(`បានរក្សាទុក «${quiz.title}»!`);
  };

  const handleDeleteQuiz = (id: string) => {
    setUserQuizzes((prev) => prev.filter((q) => q.id !== id));
    if (selectedQuizId === id) {
      setSelectedQuizId(STARTER_KAHOOT_QUIZZES[0].id);
    }
    setEditingQuiz(createBlankQuiz());
    onNotify('បានលុបកម្រងសំណួរ!');
  };

  const handleDuplicateToEdit = (quiz: KahootQuiz) => {
    const copy: KahootQuiz = {
      ...quiz,
      id: createKahootId('kq'),
      title: quiz.isStarter ? `${quiz.title} (ចម្លង)` : quiz.title,
      isStarter: false,
      updatedAt: Date.now(),
      questions: quiz.questions.map((q) => ({
        ...q,
        id: createKahootId('q'),
        choices: [...q.choices] as [string, string, string, string],
      })),
    };
    setEditingQuiz(copy);
    setView('make');
  };

  const handleQuickPlay = (quiz: KahootQuiz) => {
    setSelectedQuizId(quiz.id);
    setView('play');
  };

  const handleQuickStudy = (quiz: KahootQuiz) => {
    setSelectedQuizId(quiz.id);
    setView('study');
  };

  const navButtons: {
    id: KahootView;
    label: string;
    bg: string;
    hover: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'discover',
      label: 'ស្វែងរក',
      bg: '#26890C',
      hover: '#1F7009',
      icon: <Compass className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'study',
      label: 'រៀន',
      bg: '#D89E00',
      hover: '#B88600',
      icon: <BookOpen className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'play',
      label: 'លេង',
      bg: '#1368CE',
      hover: '#0F56AC',
      icon: <Play className="w-4 h-4 shrink-0 fill-current" />,
    },
    {
      id: 'make',
      label: 'បង្កើត',
      bg: '#E21B3C',
      hover: '#C41633',
      icon: <PlusSquare className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'join',
      label: 'ចូលលេង',
      bg: '#7E22CE',
      hover: '#6B21A8',
      icon: <Gamepad2 className="w-4 h-4 shrink-0" />,
    },
  ];

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col gap-5">
      {/* Signature Kahoot Purple Action Bar */}
      <div className="bg-[#46178F] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setView('home')}
            className="px-2 py-1 mr-1 text-left cursor-pointer whitespace-nowrap shrink-0 flex items-baseline gap-1"
            title="ទំព័រដើម Kahoot"
          >
            <span className="font-display font-extrabold text-xl text-white tracking-tight">
              Kahoot!
            </span>
            <span className="text-[11px] font-bold text-[#FCEB8C]">GO</span>
          </button>

          {navButtons.map((btn) => {
            const active = view === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => setView(btn.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-all ${
                  active ? 'ring-2 ring-white shadow-sm scale-[1.02]' : 'opacity-95 hover:opacity-100'
                }`}
                style={{ backgroundColor: btn.bg }}
              >
                {btn.icon}
                <span>{btn.label}</span>
              </button>
            );
          })}
        </div>

        {/* Clean White Search Bar */}
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (view !== 'discover') setView('discover');
            }}
            placeholder="ស្វែងរកសំណួរ..."
            className="w-full min-h-[38px] pl-9 pr-3 py-1.5 bg-white text-[#1F242D] placeholder:text-[#6B7280] text-sm rounded-lg focus:outline-none focus:ring-2 focus:ring-[#F7B917]"
          />
        </div>
      </div>

      {/* Main Content Area by Active View */}
      {view === 'home' && (
        <KahootOverview
          quizzes={allQuizzes}
          onNavigate={setView}
          onQuickPlay={handleQuickPlay}
          onQuickStudy={handleQuickStudy}
          onCreateNew={() => {
            setEditingQuiz(createBlankQuiz());
            setView('make');
          }}
        />
      )}

      {view === 'discover' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#DCE1EA] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {KAHOOT_SUBJECTS.map((subj) => {
                const active = subjectFilter === subj.id;
                return (
                  <button
                    key={subj.id}
                    type="button"
                    onClick={() => setSubjectFilter(subj.id)}
                    className={`min-h-[36px] px-3 py-1 text-xs font-bold rounded-lg cursor-pointer whitespace-nowrap transition-colors ${
                      active
                        ? 'text-white'
                        : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
                    }`}
                    style={active ? { backgroundColor: subj.color } : undefined}
                  >
                    {subj.labelKm}
                  </button>
                );
              })}
            </div>
            <span className="text-xs font-mono-num text-[#6B7280]">
              រកឃើញ {filteredQuizzes.length} កម្រង
            </span>
          </div>

          {filteredQuizzes.length === 0 ? (
            <div className="bg-white border border-[#DCE1EA] rounded-2xl p-12 text-center space-y-3">
              <p className="text-base font-semibold text-[#1F242D]">
                រកមិនឃើញកម្រងសំណួរដែលត្រូវនឹងការស្វែងរកទេ។
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSubjectFilter('all');
                }}
                className="min-h-[40px] px-4 py-2 text-xs font-bold bg-[#46178F] text-white rounded-lg cursor-pointer"
              >
                បង្ហាញទាំងអស់
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredQuizzes.map((quiz) => (
                <div
                  key={quiz.id}
                  className="bg-white border border-[#DCE1EA] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#46178F]/50 transition-colors"
                >
                  <div className="space-y-2">
                    <div className="text-xs text-[#6B7280]">
                      <span>{getSubjectLabelKm(quiz.subject)}</span>
                      <span className="mx-1.5">·</span>
                      <span className="font-mono-num">{quiz.questions.length} សំណួរ</span>
                      <span className="mx-1.5">·</span>
                      <span>{quiz.isStarter ? 'គំរូ' : 'របស់ខ្ញុំ'}</span>
                    </div>
                    <h3 className="font-display font-bold text-lg text-[#1F242D] leading-snug">
                      {quiz.title}
                    </h3>
                    <p className="text-xs text-[#4B5563] leading-relaxed">
                      {quiz.description || 'កម្រងសំណួរថ្នាក់រៀន'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F1F5F9]">
                    <button
                      type="button"
                      onClick={() => handleQuickPlay(quiz)}
                      className="flex-1 min-h-[38px] px-3 py-1.5 text-xs font-bold bg-[#1368CE] hover:bg-[#0F56AC] text-white rounded-lg flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>លេង</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickStudy(quiz)}
                      className="min-h-[38px] px-3 py-1.5 text-xs font-bold bg-[#FFFBEB] border border-[#D89E00]/50 text-[#92400E] hover:bg-[#FEF3C7] rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>រៀន</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicateToEdit(quiz)}
                      title={quiz.isStarter ? 'ចម្លងកែប្រែ' : 'កែប្រែ'}
                      className="p-2 text-[#4B5563] hover:text-[#46178F] hover:bg-[#F5F0FF] rounded-lg cursor-pointer"
                    >
                      {quiz.isStarter ? <Copy className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
                    </button>
                    {!quiz.isStarter && (
                      <button
                        type="button"
                        onClick={() => handleDeleteQuiz(quiz.id)}
                        title="លុប"
                        className="p-2 text-[#6B7280] hover:text-[#B91C1C] hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {view === 'study' && (
        <KahootStudy
          quizzes={allQuizzes}
          selectedQuizId={selectedQuizId}
          soundVolume={settings.soundVolume}
          onSelectQuizId={setSelectedQuizId}
          onPlayQuiz={handleQuickPlay}
        />
      )}

      {view === 'make' && (
        <KahootEditor
          quizzes={allQuizzes}
          editingQuiz={editingQuiz}
          onChangeEditingQuiz={setEditingQuiz}
          onSaveQuiz={handleSaveQuiz}
          onDeleteQuiz={handleDeleteQuiz}
          onCreateNew={() => setEditingQuiz(createBlankQuiz())}
          onPlayQuiz={handleQuickPlay}
          onImportQuizzes={(imported) => setUserQuizzes((prev) => [...imported, ...prev])}
          onNotify={onNotify}
        />
      )}

      {(view === 'play' || view === 'join') && (
        <KahootGameStage
          mode={view}
          quizzes={allQuizzes}
          selectedQuizId={selectedQuizId}
          initialPin={initialPin}
          soundVolume={settings.soundVolume}
          onSelectQuizId={setSelectedQuizId}
          onSwitchMode={setView}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
