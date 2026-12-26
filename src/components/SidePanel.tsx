import React, { useMemo, useState } from 'react';
import {
  ArrowDownAZ,
  Check,
  Copy,
  Eye,
  EyeOff,
  FileText,
  ImagePlus,
  Plus,
  RotateCcw,
  Shuffle,
  Trash2,
} from 'lucide-react';
import {
  ANIMALS_DATA,
  CAMBODIA_PROVINCES,
  CLASS_11D_NAMES,
  COUNTRIES_DATA,
  DARE_PROMPTS,
  KHMER_CONSONANTS,
  TRUTH_PROMPTS,
  US_STATES,
  codeToFlagEmoji,
  createEntryId,
  makeEntries,
} from '../data/presets';
import { AppLanguage, SpinResult, ToolId, WheelEntry } from '../types/wheel';

interface SidePanelProps {
  activeTool: ToolId;
  entries: WheelEntry[];
  results: SpinResult[];
  language: AppLanguage;
  colors: string[];
  flagQuizScore: { correct: number; total: number };
  onChangeEntries: (entries: WheelEntry[]) => void;
  onClearResults: () => void;
  onResetDefaultTool: () => void;
}

export const SidePanel: React.FC<SidePanelProps> = ({
  activeTool,
  entries,
  results,
  language,
  colors,
  flagQuizScore,
  onChangeEntries,
  onClearResults,
  onResetDefaultTool,
}) => {
  const [tab, setTab] = useState<'inputs' | 'results'>('inputs');
  const [newText, setNewText] = useState('');
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [copiedResults, setCopiedResults] = useState(false);

  // Tool-specific controls state
  const [numMin, setNumMin] = useState(1);
  const [numMax, setNumMax] = useState(20);
  const [numStep, setNumStep] = useState(1);
  const [yesNoType, setYesNoType] = useState<'yesno' | 'yesnomaybe'>('yesno');
  const [yesNoSets, setYesNoSets] = useState(3);
  const [dateStart, setDateStart] = useState(() => new Date().toISOString().slice(0, 10));
  const [dateEnd, setDateEnd] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 13);
    return d.toISOString().slice(0, 10);
  });
  const [customHex, setCustomHex] = useState('#245308');
  const [igRawText, setIgRawText] = useState('');
  const [igDedup, setIgDedup] = useState(true);

  const visibleCount = useMemo(() => entries.filter((e) => !e.hidden).length, [entries]);
  const hiddenCount = entries.length - visibleCount;

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newText.trim();
    if (!trimmed) return;
    // Support pasting newline-separated names directly into the input box
    if (trimmed.includes('\n')) {
      const lines = trimmed
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      onChangeEntries([...entries, ...makeEntries(lines)]);
    } else {
      onChangeEntries([
        ...entries,
        { id: createEntryId(), label: trimmed, hidden: false, weight: 1 },
      ]);
    }
    setNewText('');
  };

  const handleUpdateLabel = (id: string, label: string) => {
    onChangeEntries(entries.map((e) => (e.id === id ? { ...e, label } : e)));
  };

  const handleToggleHidden = (id: string) => {
    onChangeEntries(entries.map((e) => (e.id === id ? { ...e, hidden: !e.hidden } : e)));
  };

  const handleDeleteEntry = (id: string) => {
    onChangeEntries(entries.filter((e) => e.id !== id));
  };

  const handleShuffle = () => {
    const copy = [...entries];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    onChangeEntries(copy);
  };

  const handleSort = () => {
    const copy = [...entries].sort((a, b) => a.label.localeCompare(b.label));
    onChangeEntries(copy);
  };

  const handleUnhideAll = () => {
    onChangeEntries(entries.map((e) => ({ ...e, hidden: false })));
  };

  const openBulkMode = () => {
    setBulkText(entries.map((e) => e.label).join('\n'));
    setBulkMode(true);
  };

  const applyBulkMode = () => {
    const lines = bulkText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    onChangeEntries(makeEntries(lines));
    setBulkMode(false);
  };

  const handleApplyNumberRange = () => {
    const start = Number.isFinite(numMin) ? numMin : 1;
    const end = Number.isFinite(numMax) ? numMax : 20;
    const step = Math.max(1, Number.isFinite(numStep) ? numStep : 1);
    const list: string[] = [];
    if (start <= end) {
      for (let v = start; v <= end && list.length < 150; v += step) {
        list.push(String(v));
      }
    } else {
      for (let v = start; v >= end && list.length < 150; v -= step) {
        list.push(String(v));
      }
    }
    onChangeEntries(makeEntries(list));
  };

  const handleApplyYesNo = (type: 'yesno' | 'yesnomaybe', sets: number) => {
    setYesNoType(type);
    setYesNoSets(sets);
    const base =
      type === 'yesno'
        ? [
            { label: 'YES', color: '#245308' },
            { label: 'NO', color: '#F7B917' },
          ]
        : [
            { label: 'YES', color: '#245308' },
            { label: 'NO', color: '#F7B917' },
            { label: 'MAYBE', color: '#959F36' },
          ];
    const out: WheelEntry[] = [];
    for (let s = 0; s < sets; s++) {
      base.forEach((item) => {
        out.push({ id: createEntryId(), label: item.label, color: item.color });
      });
    }
    onChangeEntries(out);
  };

  const handleApplyDateRange = () => {
    const start = new Date(dateStart);
    const end = new Date(dateEnd);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return;
    const dates: string[] = [];
    const cur = new Date(start);
    while (cur <= end && dates.length < 90) {
      dates.push(
        cur.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          weekday: 'short',
        })
      );
      cur.setDate(cur.getDate() + 1);
    }
    if (dates.length > 0) {
      onChangeEntries(makeEntries(dates));
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!dataUrl) return;
        const cleanName = file.name.replace(/\.[^.]+$/, '');
        onChangeEntries([
          ...entries,
          {
            id: createEntryId(),
            label: cleanName,
            meta: { imageUrl: dataUrl },
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleParseInstagramComments = () => {
    const lines = igRawText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const finalList = igDedup ? Array.from(new Set(lines)) : lines;
    if (finalList.length > 0) {
      onChangeEntries(makeEntries(finalList));
    }
  };

  const handleCopyResults = () => {
    const text = results
      .map((r, i) => `${results.length - i}. ${r.entry.meta?.answer ? `${r.entry.label} (${r.entry.meta.answer})` : r.entry.label}`)
      .join('\n');
    navigator.clipboard.writeText(text).then(() => {
      setCopiedResults(true);
      setTimeout(() => setCopiedResults(false), 1800);
    });
  };

  const t = {
    inputs: language === 'km' ? 'បញ្ជីឈ្មោះ' : 'Inputs',
    results: language === 'km' ? 'លទ្ធផល' : 'Results',
    addPlaceholder: language === 'km' ? 'បន្ថែមឈ្មោះ ឬធាតុថ្មី...' : 'Input text here...',
    shuffle: language === 'km' ? 'ច្របល់' : 'Shuffle',
    sort: language === 'km' ? 'តម្រៀប' : 'Sort',
    bulk: language === 'km' ? 'កែទាំងអស់' : 'Bulk Edit',
    clear: language === 'km' ? 'លុបទាំងអស់' : 'Clear',
    restore: language === 'km' ? 'ស្តារលំនាំដើម' : 'Restore Default',
    unhideAll: language === 'km' ? 'បង្ហាញទាំងអស់' : 'Show All',
  };

  return (
    <aside className="bg-white border-l border-[#D4DCD0] flex flex-col h-full min-h-[420px]">
      {/* Tab Header */}
      <div className="grid grid-cols-2 border-b border-[#DCE2D6]">
        <button
          type="button"
          onClick={() => setTab('inputs')}
          className={`py-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center justify-center gap-2 ${
            tab === 'inputs'
              ? 'border-[#245308] text-[#245308] bg-[#F7FAF4]'
              : 'border-transparent text-[#55614C] hover:text-[#1E231B]'
          }`}
        >
          <span>{t.inputs}</span>
          <span className="font-mono-num text-xs text-[#64705B]">
            ({visibleCount})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab('results')}
          className={`py-3 px-4 text-sm font-semibold border-b-2 transition-colors cursor-pointer flex items-center justify-center gap-2 ${
            tab === 'results'
              ? 'border-[#245308] text-[#245308] bg-[#F7FAF4]'
              : 'border-transparent text-[#55614C] hover:text-[#1E231B]'
          }`}
        >
          <span>{t.results}</span>
          <span className="font-mono-num text-xs text-[#64705B]">
            ({results.length})
          </span>
        </button>
      </div>

      {tab === 'inputs' ? (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Mode-Specific Quick Controls */}
          {activeTool === 'number' && (
            <div className="p-3.5 bg-[#F5F8F2] border-b border-[#DCE2D6] space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                <label className="block">
                  <span className="text-[11px] font-medium text-[#4C5744]">Min</span>
                  <input
                    type="number"
                    value={numMin}
                    onChange={(e) => setNumMin(Number(e.target.value))}
                    className="mt-0.5 w-full px-2.5 py-1.5 text-sm bg-white border border-[#CBD3C4] rounded focus:outline-none focus:border-[#245308] font-mono-num"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-medium text-[#4C5744]">Max</span>
                  <input
                    type="number"
                    value={numMax}
                    onChange={(e) => setNumMax(Number(e.target.value))}
                    className="mt-0.5 w-full px-2.5 py-1.5 text-sm bg-white border border-[#CBD3C4] rounded focus:outline-none focus:border-[#245308] font-mono-num"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] font-medium text-[#4C5744]">Interval</span>
                  <input
                    type="number"
                    min={1}
                    value={numStep}
                    onChange={(e) => setNumStep(Number(e.target.value))}
                    className="mt-0.5 w-full px-2.5 py-1.5 text-sm bg-white border border-[#CBD3C4] rounded focus:outline-none focus:border-[#245308] font-mono-num"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={handleApplyNumberRange}
                className="w-full py-1.5 text-xs font-semibold bg-[#245308] text-white rounded hover:bg-[#1B4006] transition-colors cursor-pointer"
              >
                {language === 'km' ? 'បង្កើតលេខលើកង់' : 'Generate Numbers'}
              </button>
            </div>
          )}

          {activeTool === 'yesno' && (
            <div className="p-3.5 bg-[#F5F8F2] border-b border-[#DCE2D6] space-y-2.5">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleApplyYesNo('yesno', yesNoSets)}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                    yesNoType === 'yesno'
                      ? 'bg-[#245308] text-white border-[#245308]'
                      : 'bg-white text-[#1E231B] border-[#CBD3C4]'
                  }`}
                >
                  YES / NO
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyYesNo('yesnomaybe', yesNoSets)}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                    yesNoType === 'yesnomaybe'
                      ? 'bg-[#245308] text-white border-[#245308]'
                      : 'bg-white text-[#1E231B] border-[#CBD3C4]'
                  }`}
                >
                  YES / NO / MAYBE
                </button>
              </div>
              <div className="flex items-center justify-between text-xs text-[#4C5744]">
                <span>Slice Sets ({yesNoSets}x)</span>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => handleApplyYesNo(yesNoType, n)}
                      className={`w-7 h-7 rounded font-mono-num text-xs font-semibold cursor-pointer ${
                        yesNoSets === n
                          ? 'bg-[#F7B917] text-[#161A14]'
                          : 'bg-white border border-[#CBD3C4] text-[#4C5744]'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTool === 'team' && (
            <div className="px-3.5 py-2.5 bg-[#F5F8F2] border-b border-[#DCE2D6] text-xs text-[#37412F] flex items-center justify-between gap-2">
              <span>
                {language === 'km'
                  ? 'បញ្ជីសមាជិកសម្រាប់ចែកក្រុម (អាចកែ ឬបន្ថែមខាងក្រោម)'
                  : 'Team member pool (edit or paste names below)'}
              </span>
              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={handleUnhideAll}
                  className="text-[#245308] font-semibold hover:underline shrink-0 cursor-pointer"
                >
                  {t.unhideAll}
                </button>
              )}
            </div>
          )}

          {activeTool === 'fishing' && (
            <div className="px-3.5 py-2.5 bg-[#EDF5F8] border-b border-[#C6DCE4] text-xs text-[#164151] flex items-center justify-between gap-2">
              <span>
                {language === 'km'
                  ? `ត្រីក្នុងស្រះ: ${visibleCount} នៅសល់ (កែឈ្មោះខាងក្រោម)`
                  : `Fish in pond: ${visibleCount} swimming (edit list below)`}
              </span>
              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={handleUnhideAll}
                  className="text-[#0E4D64] font-semibold hover:underline shrink-0 cursor-pointer whitespace-nowrap"
                >
                  {language === 'km' ? 'លែងត្រីទាំងអស់' : 'Release All'}
                </button>
              )}
            </div>
          )}

          {activeTool === 'reading' && (
            <div className="px-3.5 py-2.5 bg-[#F5F8F2] border-b border-[#DCE2D6] text-xs text-[#37412F]">
              {language === 'km'
                ? 'បញ្ជីសិស្សសម្រាប់ភ្ជាប់ឈ្មោះតាមពណ៌អាន (ចុច "ភ្ជាប់ឈ្មោះសិស្ស" លើផ្ទាំងអាន)'
                : 'Student roster ready to pair with reading color groups.'}
            </div>
          )}

          {activeTool === 'timer' && (
            <div className="px-3.5 py-2.5 bg-[#F5F8F2] border-b border-[#DCE2D6] text-xs text-[#37412F]">
              {language === 'km'
                ? 'កំពុងប្រើនាឡិកាកំណត់ម៉ោង (រាប់ឡើង និងរាប់ថយក្រោយ)។ អ្នកអាចលាក់បញ្ជីនេះដើម្បីពង្រីកនាឡិកា។'
                : 'Stopwatch & Timer active. Hide this panel for a wider projector view.'}
            </div>
          )}

          {activeTool === 'menti' && (
            <div className="px-3.5 py-2.5 bg-[#EFF6FF] border-b border-[#BFDBFE] text-xs text-[#1E3A8A]">
              {language === 'km'
                ? 'កំពុងប្រើស្ទង់មតិ Menti។ អ្នកអាចលាក់បញ្ជីនេះដើម្បីបង្ហាញតារាងលទ្ធផលឱ្យកាន់តែធំ។'
                : 'Menti Live Poll active. Hide this panel for a wider presentation screen.'}
            </div>
          )}

          {activeTool === 'kahoot' && (
            <div className="px-3.5 py-2.5 bg-[#F5F0FF] border-b border-[#D4C4E8] text-xs text-[#46178F]">
              {language === 'km'
                ? 'កំពុងប្រើហ្គេមសំណួរ Kahoot! អ្នកអាចលាក់បញ្ជីនេះដើម្បីមើលអេក្រង់ហ្គេមឱ្យបានពេញលេញ។'
                : 'Kahoot! Quiz Studio active. Hide this panel for a full-screen game stage.'}
            </div>
          )}

          {activeTool === 'forms' && (
            <div className="px-3.5 py-2.5 bg-[#EBF2E8] border-b border-[#C8DEC0] text-xs text-[#1F6E0A]">
              {language === 'km'
                ? 'កំពុងប្រើទម្រង់ Google Form (Exit Ticket)។ អ្នកអាចលាក់បញ្ជីនេះដើម្បីកែសម្រួលទម្រង់ឱ្យកាន់តែទូលាយ។'
                : 'Google Form (Exit Ticket) active. Hide this panel for a wider editing canvas.'}
            </div>
          )}

          {activeTool === 'letter' && (
            <div className="p-3 bg-[#F5F8F2] border-b border-[#DCE2D6] flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onChangeEntries(makeEntries('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')))}
                className="px-2.5 py-1 text-xs font-medium bg-white border border-[#CBD3C4] rounded hover:border-[#245308] cursor-pointer"
              >
                A–Z
              </button>
              <button
                type="button"
                onClick={() => onChangeEntries(makeEntries(['A', 'E', 'I', 'O', 'U']))}
                className="px-2.5 py-1 text-xs font-medium bg-white border border-[#CBD3C4] rounded hover:border-[#245308] cursor-pointer"
              >
                Vowels
              </button>
              <button
                type="button"
                onClick={() => onChangeEntries(makeEntries(KHMER_CONSONANTS))}
                className="px-2.5 py-1 text-xs font-medium bg-[#245308] text-white rounded hover:bg-[#1B4006] cursor-pointer"
              >
                ព្យញ្ជនៈខ្មែរ (ក–អ)
              </button>
            </div>
          )}

          {activeTool === 'state' && (
            <div className="p-3 bg-[#F5F8F2] border-b border-[#DCE2D6] flex gap-2">
              <button
                type="button"
                onClick={() => onChangeEntries(makeEntries(CAMBODIA_PROVINCES))}
                className="flex-1 py-1.5 text-xs font-semibold bg-[#245308] text-white rounded hover:bg-[#1B4006] cursor-pointer"
              >
                កម្ពុជា (២៥ ខេត្ត-ក្រុង)
              </button>
              <button
                type="button"
                onClick={() => onChangeEntries(makeEntries(US_STATES))}
                className="flex-1 py-1.5 text-xs font-semibold bg-white border border-[#CBD3C4] text-[#1E231B] rounded hover:border-[#245308] cursor-pointer"
              >
                US States (50)
              </button>
            </div>
          )}

          {(activeTool === 'country' || activeTool === 'flag') && (
            <div className="p-3 bg-[#F5F8F2] border-b border-[#DCE2D6] space-y-2">
              {activeTool === 'flag' && (
                <div className="flex items-center justify-between text-xs font-semibold text-[#245308]">
                  <span>Flag Quiz Score</span>
                  <span className="font-mono-num">
                    {flagQuizScore.correct} / {flagQuizScore.total}
                  </span>
                </div>
              )}
              <div className="flex flex-wrap gap-1.5">
                {['All', 'Asia', 'Europe', 'Americas', 'Africa', 'Oceania'].map((region) => (
                  <button
                    key={region}
                    type="button"
                    onClick={() => {
                      const filtered =
                        region === 'All'
                          ? COUNTRIES_DATA
                          : COUNTRIES_DATA.filter((c) => c.region === region);
                      onChangeEntries(
                        filtered.map((c) => ({
                          id: createEntryId(),
                          label:
                            activeTool === 'flag'
                              ? codeToFlagEmoji(c.code)
                              : `${codeToFlagEmoji(c.code)} ${c.name}`,
                          meta: { flagCode: c.code, answer: c.name, category: c.region },
                        }))
                      );
                    }}
                    className="px-2 py-1 text-xs bg-white border border-[#CBD3C4] rounded hover:border-[#245308] cursor-pointer"
                  >
                    {region}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTool === 'color' && (
            <div className="p-3 bg-[#F5F8F2] border-b border-[#DCE2D6] flex items-center gap-2">
              <input
                type="color"
                value={customHex}
                onChange={(e) => setCustomHex(e.target.value)}
                aria-label="Pick color"
                className="w-9 h-8 rounded border border-[#CBD3C4] cursor-pointer"
              />
              <input
                type="text"
                value={customHex}
                onChange={(e) => setCustomHex(e.target.value)}
                className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[#CBD3C4] rounded font-mono-num uppercase"
              />
              <button
                type="button"
                onClick={() =>
                  onChangeEntries([
                    ...entries,
                    {
                      id: createEntryId(),
                      label: customHex.toUpperCase(),
                      color: customHex,
                      meta: { hex: customHex.toUpperCase() },
                    },
                  ])
                }
                className="px-3 py-1.5 text-xs font-semibold bg-[#245308] text-white rounded hover:bg-[#1B4006] cursor-pointer"
              >
                Add Color
              </button>
            </div>
          )}

          {activeTool === 'image' && (
            <div className="p-3 bg-[#F5F8F2] border-b border-[#DCE2D6]">
              <label className="w-full py-2 px-3 bg-white border border-dashed border-[#245308] rounded flex items-center justify-center gap-2 text-xs font-semibold text-[#245308] hover:bg-[#EEF5E7] cursor-pointer">
                <ImagePlus className="w-4 h-4" />
                <span>{language === 'km' ? 'បញ្ចូលរូបភាពពីម៉ាស៊ីន' : 'Upload Images to Wheel'}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {activeTool === 'date' && (
            <div className="p-3 bg-[#F5F8F2] border-b border-[#DCE2D6] space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={dateStart}
                  onChange={(e) => setDateStart(e.target.value)}
                  className="px-2 py-1 text-xs bg-white border border-[#CBD3C4] rounded"
                />
                <input
                  type="date"
                  value={dateEnd}
                  onChange={(e) => setDateEnd(e.target.value)}
                  className="px-2 py-1 text-xs bg-white border border-[#CBD3C4] rounded"
                />
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={handleApplyDateRange}
                  className="flex-1 py-1 text-xs font-semibold bg-[#245308] text-white rounded cursor-pointer"
                >
                  Apply Range
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeEntries(
                      makeEntries(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
                    )
                  }
                  className="px-2.5 py-1 text-xs bg-white border border-[#CBD3C4] rounded cursor-pointer"
                >
                  Weekdays
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeEntries(
                      makeEntries([
                        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
                      ])
                    )
                  }
                  className="px-2.5 py-1 text-xs bg-white border border-[#CBD3C4] rounded cursor-pointer"
                >
                  Months
                </button>
              </div>
            </div>
          )}

          {activeTool === 'instagram' && (
            <div className="p-3 bg-[#F5F8F2] border-b border-[#DCE2D6] space-y-2">
              <textarea
                rows={3}
                value={igRawText}
                onChange={(e) => setIgRawText(e.target.value)}
                placeholder="Paste @usernames or comments (one per line)..."
                className="w-full p-2 text-xs bg-white border border-[#CBD3C4] rounded focus:outline-none focus:border-[#245308]"
              />
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs text-[#37412F] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={igDedup}
                    onChange={(e) => setIgDedup(e.target.checked)}
                    className="accent-[#245308]"
                  />
                  <span>Remove duplicates</span>
                </label>
                <button
                  type="button"
                  onClick={handleParseInstagramComments}
                  className="px-3 py-1 text-xs font-semibold bg-[#245308] text-white rounded cursor-pointer"
                >
                  Load Entries
                </button>
              </div>
            </div>
          )}

          {activeTool === 'truth' && (
            <div className="p-3 bg-[#F5F8F2] border-b border-[#DCE2D6] flex gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onChangeEntries([
                    ...TRUTH_PROMPTS.slice(0, 4).map((q) => ({ id: createEntryId(), label: `Truth: ${q}` })),
                    ...DARE_PROMPTS.slice(0, 4).map((d) => ({ id: createEntryId(), label: `Dare: ${d}` })),
                  ])
                }
                className="flex-1 py-1 text-xs font-medium bg-white border border-[#CBD3C4] rounded hover:border-[#245308] cursor-pointer"
              >
                Mixed
              </button>
              <button
                type="button"
                onClick={() => onChangeEntries(makeEntries(TRUTH_PROMPTS.map((q) => `Truth: ${q}`)))}
                className="flex-1 py-1 text-xs font-medium bg-white border border-[#CBD3C4] rounded hover:border-[#245308] cursor-pointer"
              >
                Truth Only
              </button>
              <button
                type="button"
                onClick={() => onChangeEntries(makeEntries(DARE_PROMPTS.map((d) => `Dare: ${d}`)))}
                className="flex-1 py-1 text-xs font-medium bg-white border border-[#CBD3C4] rounded hover:border-[#245308] cursor-pointer"
              >
                Dare Only
              </button>
            </div>
          )}

          {activeTool === 'animal' && (
            <div className="p-3 bg-[#F5F8F2] border-b border-[#DCE2D6] flex gap-1.5">
              {['All', 'Land', 'Ocean', 'Sky'].map((hab) => (
                <button
                  key={hab}
                  type="button"
                  onClick={() => {
                    const filtered =
                      hab === 'All'
                        ? ANIMALS_DATA
                        : ANIMALS_DATA.filter((a) => a.habitat === hab);
                    onChangeEntries(makeEntries(filtered.map((a) => a.name)));
                  }}
                  className="flex-1 py-1 text-xs font-medium bg-white border border-[#CBD3C4] rounded hover:border-[#245308] cursor-pointer"
                >
                  {hab}
                </button>
              ))}
            </div>
          )}

          {/* Add Single Entry Form */}
          <form onSubmit={handleAddSingle} className="p-3 border-b border-[#DCE2D6] flex gap-2">
            <input
              type="text"
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder={t.addPlaceholder}
              className="flex-1 px-3 py-2 text-sm bg-[#F8FAF6] border border-[#CBD3C4] rounded focus:outline-none focus:border-[#245308] focus:bg-white"
            />
            <button
              type="submit"
              aria-label="Add entry"
              className="px-3.5 py-2 bg-[#245308] hover:bg-[#1B4006] text-white rounded flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>

          {/* Action Toolbar */}
          <div className="px-3 py-2 border-b border-[#E5EAE0] flex flex-wrap items-center justify-between gap-1.5 bg-[#FAFBF9]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleShuffle}
                title={t.shuffle}
                className="px-2 py-1.5 text-xs font-medium text-[#37412F] hover:bg-[#E9EFE4] rounded flex items-center gap-1 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>{t.shuffle}</span>
              </button>
              <button
                type="button"
                onClick={handleSort}
                title={t.sort}
                className="px-2 py-1.5 text-xs font-medium text-[#37412F] hover:bg-[#E9EFE4] rounded flex items-center gap-1 cursor-pointer"
              >
                <ArrowDownAZ className="w-3.5 h-3.5" />
                <span>{t.sort}</span>
              </button>
              <button
                type="button"
                onClick={bulkMode ? () => setBulkMode(false) : openBulkMode}
                title={t.bulk}
                className={`px-2 py-1.5 text-xs font-medium rounded flex items-center gap-1 cursor-pointer ${
                  bulkMode
                    ? 'bg-[#245308] text-white'
                    : 'text-[#37412F] hover:bg-[#E9EFE4]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{t.bulk}</span>
              </button>
            </div>

            <div className="flex items-center gap-1">
              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={handleUnhideAll}
                  className="px-2 py-1 text-xs font-medium text-[#245308] hover:bg-[#E9EFE4] rounded cursor-pointer"
                >
                  {t.unhideAll} ({hiddenCount})
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  activeTool === 'picker'
                    ? onChangeEntries(makeEntries(CLASS_11D_NAMES))
                    : onResetDefaultTool()
                }
                title={t.restore}
                className="p-1.5 text-[#4C5744] hover:bg-[#E9EFE4] rounded cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onChangeEntries([])}
                title={t.clear}
                className="p-1.5 text-[#B91C1C] hover:bg-red-50 rounded cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Entry List or Bulk Editor */}
          {bulkMode ? (
            <div className="flex-1 p-3 flex flex-col gap-2.5 min-h-0">
              <p className="text-xs text-[#55614C]">
                {language === 'km'
                  ? 'បញ្ចូល ឬបិទភ្ជាប់ឈ្មោះ ១ ជួរសម្រាប់ ១ ឈ្មោះ៖'
                  : 'Enter or paste one item per line:'}
              </p>
              <textarea
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                className="flex-1 w-full p-3 text-sm bg-[#F8FAF6] border border-[#CBD3C4] rounded focus:outline-none focus:border-[#245308] resize-none pw-scroll leading-relaxed"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBulkMode(false)}
                  className="px-3.5 py-1.5 text-xs font-medium border border-[#CBD3C4] rounded hover:bg-[#F3F6F0] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={applyBulkMode}
                  className="px-4 py-1.5 text-xs font-semibold bg-[#245308] text-white rounded hover:bg-[#1B4006] cursor-pointer"
                >
                  Apply List
                </button>
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto pw-scroll divide-y divide-[#EEF1EB]">
              {entries.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#64705B]">
                  <p className="mb-3">
                    {language === 'km'
                      ? 'មិនទាន់មានឈ្មោះក្នុងបញ្ជីទេ។'
                      : 'No inputs yet. Add names above or restore defaults.'}
                  </p>
                  <button
                    type="button"
                    onClick={onResetDefaultTool}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-[#245308] text-white rounded hover:bg-[#1B4006] cursor-pointer"
                  >
                    {t.restore}
                  </button>
                </div>
              ) : (
                entries.map((entry, idx) => {
                  const swatch = entry.color || colors[idx % colors.length] || '#245308';
                  return (
                    <div
                      key={entry.id}
                      className={`px-3 py-1.5 flex items-center gap-2 group transition-colors ${
                        entry.hidden ? 'opacity-45 bg-[#F7F8F6]' : 'hover:bg-[#F9FBF7]'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-xs shrink-0 border border-black/10"
                        style={{ backgroundColor: swatch }}
                      />
                      {entry.meta?.imageUrl && (
                        <img
                          src={entry.meta.imageUrl}
                          alt={entry.label}
                          className="w-6 h-6 object-cover rounded shrink-0"
                        />
                      )}
                      <input
                        type="text"
                        value={entry.label}
                        onChange={(e) => handleUpdateLabel(entry.id, e.target.value)}
                        aria-label={`Entry ${idx + 1}`}
                        className={`flex-1 min-w-0 text-sm bg-transparent py-1 focus:outline-none focus:bg-white focus:px-1.5 rounded ${
                          entry.hidden ? 'line-through text-[#6B7280]' : 'text-[#181C16]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => handleToggleHidden(entry.id)}
                        title={entry.hidden ? 'Show on wheel' : 'Hide from wheel'}
                        className="p-1 text-[#64705B] hover:text-[#245308] rounded cursor-pointer"
                      >
                        {entry.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(entry.id)}
                        title="Remove entry"
                        className="p-1 text-[#64705B] hover:text-[#DC2626] rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="px-3 py-2 border-b border-[#E5EAE0] flex items-center justify-between bg-[#FAFBF9]">
            <span className="text-xs font-medium text-[#55614C]">
              {results.length} {language === 'km' ? 'ដងបានបង្វិល' : 'spins recorded'}
            </span>
            <div className="flex items-center gap-1.5">
              {results.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleCopyResults}
                    className="px-2.5 py-1 text-xs font-medium text-[#245308] hover:bg-[#E9EFE4] rounded flex items-center gap-1 cursor-pointer"
                  >
                    {copiedResults ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedResults ? 'Copied' : 'Copy'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClearResults}
                    className="px-2.5 py-1 text-xs font-medium text-[#B91C1C] hover:bg-red-50 rounded cursor-pointer"
                  >
                    Clear
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto pw-scroll divide-y divide-[#EEF1EB]">
            {results.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#64705B]">
                {language === 'km'
                  ? 'មិនទាន់មានលទ្ធផលនៅឡើយទេ។ សូមចុច SPIN ដើម្បីចាប់ផ្តើម!'
                  : 'No spin results yet. Spin the wheel to see winners here.'}
              </div>
            ) : (
              results.map((item, idx) => (
                <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-num text-xs font-semibold text-[#64705B] w-6">
                      #{results.length - idx}
                    </span>
                    <span className="text-sm font-medium text-[#181C16] truncate">
                      {item.entry.meta?.answer
                        ? `${item.entry.label} — ${item.entry.meta.answer}`
                        : item.entry.label}
                    </span>
                  </div>
                  <span className="font-mono-num text-[11px] text-[#64705B] shrink-0">
                    {new Date(item.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
