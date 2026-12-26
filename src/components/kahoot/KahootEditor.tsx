import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Play,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  KAHOOT_ANSWER_STYLE,
  KAHOOT_SUBJECTS,
  KahootQuestion,
  KahootQuiz,
  KahootSubject,
  createKahootId,
} from '../../data/kahootPresets';
import { KAHOOT_CONSTRAINTS } from '../../lib/firebase';
import { downloadTextFile } from '../../utils/share';

interface KahootEditorProps {
  quizzes: KahootQuiz[];
  editingQuiz: KahootQuiz;
  onChangeEditingQuiz: (quiz: KahootQuiz) => void;
  onSaveQuiz: (quiz: KahootQuiz) => void;
  onDeleteQuiz: (id: string) => void;
  onCreateNew: () => void;
  onPlayQuiz: (quiz: KahootQuiz) => void;
  onImportQuizzes: (imported: KahootQuiz[]) => void;
  onNotify: (msg: string) => void;
}

export const KahootEditor: React.FC<KahootEditorProps> = ({
  quizzes,
  editingQuiz,
  onChangeEditingQuiz,
  onSaveQuiz,
  onDeleteQuiz,
  onCreateNew,
  onPlayQuiz,
  onImportQuizzes,
  onNotify,
}) => {
  const [activeQIndex, setActiveQIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const safeQIndex = Math.min(activeQIndex, Math.max(0, editingQuiz.questions.length - 1));
  const currentQ = editingQuiz.questions[safeQIndex];

  const updateQuestion = (idx: number, patch: Partial<KahootQuestion>) => {
    const nextQs = editingQuiz.questions.map((q, i) => (i === idx ? { ...q, ...patch } : q));
    onChangeEditingQuiz({ ...editingQuiz, questions: nextQs, updatedAt: Date.now() });
  };

  const handleAddQuestion = () => {
    if (editingQuiz.questions.length >= KAHOOT_CONSTRAINTS.MAX_QUESTIONS) {
      onNotify(`អតិបរមា ${KAHOOT_CONSTRAINTS.MAX_QUESTIONS} សំណួរក្នុងមួយកម្រង!`);
      return;
    }
    const nextQ: KahootQuestion = {
      id: createKahootId('q'),
      prompt: '',
      choices: ['', '', '', ''],
      correctIndex: 0,
      timeLimitSec: 20,
      points: 1000,
    };
    const nextQs = [...editingQuiz.questions, nextQ];
    onChangeEditingQuiz({ ...editingQuiz, questions: nextQs, updatedAt: Date.now() });
    setActiveQIndex(nextQs.length - 1);
  };

  const handleDuplicateQuestion = (idx: number) => {
    const src = editingQuiz.questions[idx];
    if (!src) return;
    const copy: KahootQuestion = {
      ...src,
      id: createKahootId('q'),
      choices: [...src.choices] as [string, string, string, string],
    };
    const nextQs = [...editingQuiz.questions];
    nextQs.splice(idx + 1, 0, copy);
    onChangeEditingQuiz({ ...editingQuiz, questions: nextQs, updatedAt: Date.now() });
    setActiveQIndex(idx + 1);
  };

  const handleRemoveQuestion = (idx: number) => {
    if (editingQuiz.questions.length <= 1) {
      onNotify('ត្រូវមានយ៉ាងតិច ១ សំណួរ!');
      return;
    }
    const nextQs = editingQuiz.questions.filter((_, i) => i !== idx);
    onChangeEditingQuiz({ ...editingQuiz, questions: nextQs, updatedAt: Date.now() });
    setActiveQIndex(Math.max(0, Math.min(idx, nextQs.length - 1)));
  };

  const handleMoveQuestion = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= editingQuiz.questions.length) return;
    const nextQs = [...editingQuiz.questions];
    [nextQs[idx], nextQs[target]] = [nextQs[target], nextQs[idx]];
    onChangeEditingQuiz({ ...editingQuiz, questions: nextQs, updatedAt: Date.now() });
    setActiveQIndex(target);
  };

  const validateAndSave = (alsoPlay: boolean) => {
    const cleanTitle = editingQuiz.title.trim().slice(0, KAHOOT_CONSTRAINTS.TITLE_MAX);
    if (!cleanTitle) {
      onNotify('សូមបញ្ចូលចំណងជើងកម្រងសំណួរ!');
      return;
    }
    const cleanedQuestions: KahootQuestion[] = [];
    for (let i = 0; i < editingQuiz.questions.length; i++) {
      const q = editingQuiz.questions[i];
      const prompt = q.prompt.trim().slice(0, KAHOOT_CONSTRAINTS.PROMPT_MAX);
      if (!prompt) {
        setActiveQIndex(i);
        onNotify(`សំណួរទី ${i + 1} នៅទទេ — សូមវាយសំណួរ!`);
        return;
      }
      const choices = q.choices.map((c) => c.trim().slice(0, KAHOOT_CONSTRAINTS.CHOICE_MAX)) as [
        string,
        string,
        string,
        string,
      ];
      if (!choices[q.correctIndex]) {
        setActiveQIndex(i);
        onNotify(`សំណួរទី ${i + 1}៖ ចម្លើយត្រឹមត្រូវមិនអាចទទេបានទេ!`);
        return;
      }
      if (choices.filter(Boolean).length < 2) {
        setActiveQIndex(i);
        onNotify(`សំណួរទី ${i + 1}៖ សូមបញ្ចូលយ៉ាងតិច ២ ជម្រើស!`);
        return;
      }
      cleanedQuestions.push({
        ...q,
        prompt,
        choices,
      });
    }

    const saved: KahootQuiz = {
      ...editingQuiz,
      title: cleanTitle,
      description: editingQuiz.description.trim().slice(0, 240),
      questions: cleanedQuestions,
      isStarter: false,
      updatedAt: Date.now(),
    };
    onSaveQuiz(saved);
    if (alsoPlay) {
      onPlayQuiz(saved);
    }
  };

  const handleExportJson = () => {
    const filename = `kahoot-${editingQuiz.title.replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 32) || 'quiz'}.json`;
    downloadTextFile(filename, JSON.stringify(editingQuiz, null, 2), 'application/json;charset=utf-8');
    onNotify(`បាននាំចេញ ${filename}`);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list: KahootQuiz[] = Array.isArray(parsed) ? parsed : [parsed];
        const valid = list
          .filter((q) => q && typeof q.title === 'string' && Array.isArray(q.questions) && q.questions.length > 0)
          .map((q) => ({
            id: createKahootId('kq'),
            title: String(q.title).slice(0, KAHOOT_CONSTRAINTS.TITLE_MAX),
            description: String(q.description || '').slice(0, 240),
            subject: (['math', 'khmer', 'science', 'history', 'general'].includes(q.subject)
              ? q.subject
              : 'general') as KahootSubject,
            isStarter: false,
            updatedAt: Date.now(),
            questions: q.questions.slice(0, KAHOOT_CONSTRAINTS.MAX_QUESTIONS).map((item: KahootQuestion) => ({
              id: createKahootId('q'),
              prompt: String(item.prompt || '').slice(0, KAHOOT_CONSTRAINTS.PROMPT_MAX),
              choices: [
                String(item.choices?.[0] || '').slice(0, KAHOOT_CONSTRAINTS.CHOICE_MAX),
                String(item.choices?.[1] || '').slice(0, KAHOOT_CONSTRAINTS.CHOICE_MAX),
                String(item.choices?.[2] || '').slice(0, KAHOOT_CONSTRAINTS.CHOICE_MAX),
                String(item.choices?.[3] || '').slice(0, KAHOOT_CONSTRAINTS.CHOICE_MAX),
              ] as [string, string, string, string],
              correctIndex: ([0, 1, 2, 3].includes(item.correctIndex) ? item.correctIndex : 0) as 0 | 1 | 2 | 3,
              timeLimitSec: ([10, 20, 30, 60].includes(item.timeLimitSec) ? item.timeLimitSec : 20) as 10 | 20 | 30 | 60,
              points: (item.points === 2000 ? 2000 : 1000) as 1000 | 2000,
            })),
          }));
        if (valid.length === 0) {
          onNotify('ឯកសារ JSON មិនត្រឹមត្រូវទេ!');
          return;
        }
        onImportQuizzes(valid);
        onChangeEditingQuiz(valid[0]);
        setActiveQIndex(0);
        onNotify(`បាននាំចូល ${valid.length} កម្រងសំណួរ!`);
      } catch {
        onNotify('មិនអាចអានឯកសារ JSON បានទេ!');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="bg-white border border-[#DCE1EA] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <select
            value={quizzes.some((q) => q.id === editingQuiz.id) ? editingQuiz.id : ''}
            onChange={(e) => {
              const found = quizzes.find((q) => q.id === e.target.value);
              if (found) {
                onChangeEditingQuiz({
                  ...found,
                  questions: found.questions.map((q) => ({
                    ...q,
                    choices: [...q.choices] as [string, string, string, string],
                  })),
                });
                setActiveQIndex(0);
              }
            }}
            className="min-h-[38px] px-3 py-1.5 text-sm font-semibold bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg max-w-[260px]"
          >
            {!quizzes.some((q) => q.id === editingQuiz.id) && (
              <option value="">កម្រងសំណួរថ្មី (មិនទាន់រក្សាទុក)</option>
            )}
            {quizzes.map((q) => (
              <option key={q.id} value={q.id}>
                {q.title} ({q.questions.length})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              onCreateNew();
              setActiveQIndex(0);
            }}
            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#1F242D] rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>បង្កើតថ្មី</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#374151] rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>នាំចូល JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleExportJson}
            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-white border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#374151] rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>នាំចេញ</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!editingQuiz.isStarter && quizzes.some((q) => q.id === editingQuiz.id) && (
            <button
              type="button"
              onClick={() => onDeleteQuiz(editingQuiz.id)}
              className="min-h-[38px] px-3 py-1.5 text-xs font-semibold bg-red-50 hover:bg-red-100 text-[#B91C1C] rounded-lg flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>លុប</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => validateAndSave(false)}
            className="min-h-[38px] px-4 py-1.5 text-xs font-bold bg-[#26890C] hover:bg-[#1F7009] text-white rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>រក្សាទុក</span>
          </button>
          <button
            type="button"
            onClick={() => validateAndSave(true)}
            className="min-h-[38px] px-4 py-1.5 text-xs font-bold bg-[#1368CE] hover:bg-[#0F56AC] text-white rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>រក្សាទុក & លេង</span>
          </button>
        </div>
      </div>

      {/* Quiz Metadata */}
      <div className="bg-white border border-[#DCE1EA] rounded-2xl p-4 sm:p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
        <label className="block md:col-span-2">
          <span className="text-xs font-semibold text-[#4B5563]">ចំណងជើងកម្រងសំណួរ</span>
          <input
            type="text"
            maxLength={KAHOOT_CONSTRAINTS.TITLE_MAX}
            value={editingQuiz.title}
            onChange={(e) => onChangeEditingQuiz({ ...editingQuiz, title: e.target.value })}
            placeholder="ឧ. តេស្តគណិតវិទ្យា មេរៀនទី ៣"
            className="mt-1 w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#46178F]"
          />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-[#4B5563]">មុខវិជ្ជា</span>
          <select
            value={editingQuiz.subject}
            onChange={(e) =>
              onChangeEditingQuiz({ ...editingQuiz, subject: e.target.value as KahootSubject })
            }
            className="mt-1 w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#46178F]"
          >
            {KAHOOT_SUBJECTS.filter((s) => s.id !== 'all').map((s) => (
              <option key={s.id} value={s.id}>
                {s.labelKm}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-[#4B5563]">ពិពណ៌នាខ្លី</span>
          <input
            type="text"
            maxLength={240}
            value={editingQuiz.description}
            onChange={(e) => onChangeEditingQuiz({ ...editingQuiz, description: e.target.value })}
            placeholder="សម្រាប់សិស្សថ្នាក់..."
            className="mt-1 w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#46178F]"
          />
        </label>
      </div>

      {/* Main Editor Grid: Question List + Active Question Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Question Thumbnails */}
        <div className="lg:col-span-4 bg-white border border-[#DCE1EA] rounded-2xl p-3 space-y-2">
          <div className="flex items-center justify-between px-1 pb-1">
            <span className="text-xs font-bold text-[#374151]">
              សំណួរទាំងអស់ ({editingQuiz.questions.length})
            </span>
            <button
              type="button"
              onClick={handleAddQuestion}
              className="min-h-[32px] px-2.5 py-1 text-xs font-bold bg-[#46178F] hover:bg-[#381272] text-white rounded-md flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>បន្ថែម</span>
            </button>
          </div>
          <div className="space-y-1.5 max-h-[460px] overflow-y-auto pw-scroll pr-0.5">
            {editingQuiz.questions.map((q, idx) => {
              const active = idx === safeQIndex;
              return (
                <div
                  key={q.id}
                  className={`p-2.5 rounded-xl border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#F5F0FF] border-[#46178F]'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] hover:border-[#94A3B8]'
                  }`}
                  onClick={() => setActiveQIndex(idx)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono-num text-[#6B7280]">
                        សំណួរ {idx + 1} · {q.timeLimitSec}វ · {q.points}ព
                      </div>
                      <div className="text-xs font-semibold text-[#1F242D] truncate">
                        {q.prompt || '(មិនទាន់វាយសំណួរ)'}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => handleMoveQuestion(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 text-[#6B7280] hover:text-[#1F242D] disabled:opacity-30 cursor-pointer"
                        title="ឡើងលើ"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveQuestion(idx, 1)}
                        disabled={idx === editingQuiz.questions.length - 1}
                        className="p-1 text-[#6B7280] hover:text-[#1F242D] disabled:opacity-30 cursor-pointer"
                        title="ចុះក្រោម"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateQuestion(idx)}
                        className="p-1 text-[#6B7280] hover:text-[#46178F] cursor-pointer"
                        title="ចម្លង"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveQuestion(idx)}
                        className="p-1 text-[#6B7280] hover:text-[#B91C1C] cursor-pointer"
                        title="លុប"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Active Question Editor */}
        {currentQ && (
          <div className="lg:col-span-8 bg-white border border-[#DCE1EA] rounded-2xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display font-bold text-base text-[#46178F]">
                កែប្រែសំណួរទី {safeQIndex + 1}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#374151]">
                  <span>ម៉ោង៖</span>
                  <select
                    value={currentQ.timeLimitSec}
                    onChange={(e) =>
                      updateQuestion(safeQIndex, {
                        timeLimitSec: Number(e.target.value) as 10 | 20 | 30 | 60,
                      })
                    }
                    className="px-2 py-1 text-xs font-mono-num bg-[#F8FAFC] border border-[#CBD5E1] rounded"
                  >
                    <option value={10}>10 វិនាទី</option>
                    <option value={20}>20 វិនាទី</option>
                    <option value={30}>30 វិនាទី</option>
                    <option value={60}>60 វិនាទី</option>
                  </select>
                </label>

                <label className="flex items-center gap-1.5 text-xs font-semibold text-[#374151]">
                  <span>ពិន្ទុ៖</span>
                  <select
                    value={currentQ.points}
                    onChange={(e) =>
                      updateQuestion(safeQIndex, {
                        points: Number(e.target.value) as 1000 | 2000,
                      })
                    }
                    className="px-2 py-1 text-xs font-mono-num bg-[#F8FAFC] border border-[#CBD5E1] rounded"
                  >
                    <option value={1000}>1,000 (ធម្មតា)</option>
                    <option value={2000}>2,000 (x2)</option>
                  </select>
                </label>
              </div>
            </div>

            <textarea
              rows={3}
              maxLength={KAHOOT_CONSTRAINTS.PROMPT_MAX}
              value={currentQ.prompt}
              onChange={(e) => updateQuestion(safeQIndex, { prompt: e.target.value })}
              placeholder="វាយសំណួររបស់អ្នកនៅទីនេះ..."
              className="w-full p-4 text-lg font-bold text-center text-[#1F242D] bg-[#F8FAFC] border-2 border-[#CBD5E1] rounded-xl focus:outline-none focus:border-[#46178F]"
            />

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#4B5563]">
                បញ្ចូលជម្រើសចម្លើយ ៤ ហើយចុចរង្វង់ ✓ ដើម្បីកំណត់ចម្លើយត្រឹមត្រូវ៖
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {KAHOOT_ANSWER_STYLE.map((style, cIdx) => {
                  const isCorrect = currentQ.correctIndex === cIdx;
                  return (
                    <div
                      key={cIdx}
                      className="rounded-xl overflow-hidden flex items-stretch border-2 transition-colors"
                      style={{
                        borderColor: isCorrect ? '#26890C' : style.bg,
                        backgroundColor: `${style.bg}12`,
                      }}
                    >
                      <div
                        className="w-11 flex items-center justify-center text-white text-lg font-bold shrink-0"
                        style={{ backgroundColor: style.bg }}
                      >
                        {style.glyph}
                      </div>
                      <input
                        type="text"
                        maxLength={KAHOOT_CONSTRAINTS.CHOICE_MAX}
                        value={currentQ.choices[cIdx]}
                        onChange={(e) => {
                          const nextChoices = [...currentQ.choices] as [string, string, string, string];
                          nextChoices[cIdx] = e.target.value;
                          updateQuestion(safeQIndex, { choices: nextChoices });
                        }}
                        placeholder={`ចម្លើយទី ${cIdx + 1}`}
                        className="flex-1 px-3 py-3 text-sm font-semibold text-[#1F242D] bg-transparent focus:bg-white focus:outline-none min-w-0"
                      />
                      <button
                        type="button"
                        onClick={() => updateQuestion(safeQIndex, { correctIndex: cIdx as 0 | 1 | 2 | 3 })}
                        title={isCorrect ? 'ចម្លើយត្រឹមត្រូវ' : 'កំណត់ជាចម្លើយត្រឹមត្រូវ'}
                        className={`w-11 flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                          isCorrect
                            ? 'bg-[#26890C] text-white'
                            : 'text-[#94A3B8] hover:text-[#26890C] hover:bg-white'
                        }`}
                      >
                        <Check className="w-5 h-5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
