import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileCode2,
  FolderOpen,
  RotateCw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CLASS_11D_NAMES,
  TOOL_DEFINITIONS,
  WHEEL_THEMES,
  createEntryId,
  makeEntries,
} from '../data/presets';
import {
  AppLanguage,
  SavedWheel,
  SoundPreset,
  ToolId,
  WheelEntry,
  WheelSettings,
} from '../types/wheel';
import { downloadTextFile, encodeWheelToUrl } from '../utils/share';
import { ToolIcon } from './ToolIcons';

/* 1. Winner Result Modal */
interface WinnerModalProps {
  winner: WheelEntry | null;
  activeTool: ToolId;
  language: AppLanguage;
  onClose: () => void;
  onHideWinner: (id: string) => void;
  onRemoveWinner: (id: string) => void;
  onSpinAgain: () => void;
  onFlagQuizAnswer: (isCorrect: boolean) => void;
}

export const WinnerModal: React.FC<WinnerModalProps> = ({
  winner,
  activeTool,
  language,
  onClose,
  onHideWinner,
  onRemoveWinner,
  onSpinAgain,
  onFlagQuizAnswer,
}) => {
  const [flagRevealed, setFlagRevealed] = useState(false);
  const [flagGuess, setFlagGuess] = useState('');
  const [copiedHex, setCopiedHex] = useState(false);

  if (!winner) return null;

  const isFlagQuiz = activeTool === 'flag' && Boolean(winner.meta?.answer);
  const isColorMode = activeTool === 'color' && Boolean(winner.meta?.hex);

  const handleCheckFlag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!winner.meta?.answer) return;
    const ok =
      flagGuess.trim().toLowerCase() === winner.meta.answer.trim().toLowerCase();
    onFlagQuizAnswer(ok);
    setFlagRevealed(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Spin Result"
    >
      <div className="bg-white w-full max-w-md border border-[#D4DCD0] shadow-2xl overflow-hidden animate-[fadeIn_160ms_ease-out]">
        <div className="bg-[#245308] text-white px-5 py-3.5 flex items-center justify-between">
          <h2 className="font-display font-bold text-lg">
            {isFlagQuiz
              ? 'Flag Quiz Challenge'
              : language === 'km'
                ? 'លទ្ធផលអ្នកឈ្នះ!'
                : 'We have a winner!'}
          </h2>
          <button
            type="button"
            onClick={() => {
              setFlagRevealed(false);
              setFlagGuess('');
              onClose();
            }}
            className="p-1 text-white/80 hover:text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 text-center space-y-4">
          {winner.meta?.imageUrl && (
            <img
              src={winner.meta.imageUrl}
              alt={winner.label}
              className="w-28 h-28 object-cover rounded mx-auto border border-[#D4DCD0]"
            />
          )}

          {isColorMode && winner.meta?.hex && (
            <div
              className="w-24 h-24 rounded-full mx-auto border-4 border-white shadow-md"
              style={{ backgroundColor: winner.meta.hex }}
            />
          )}

          <div
            className={`${
              isFlagQuiz ? 'text-6xl' : 'text-3xl sm:text-4xl font-display font-bold'
            } text-[#181C16] break-words leading-tight py-2`}
          >
            {winner.label}
          </div>

          {isColorMode && winner.meta?.hex && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(winner.meta?.hex || '');
                setCopiedHex(true);
                setTimeout(() => setCopiedHex(false), 1500);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono-num font-semibold bg-[#F3F6F0] border border-[#CBD3C4] rounded hover:bg-[#E7EDE2] cursor-pointer"
            >
              {copiedHex ? <Check className="w-3.5 h-3.5 text-[#245308]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{winner.meta.hex}</span>
            </button>
          )}

          {isFlagQuiz && (
            <div className="space-y-3 text-left">
              {!flagRevealed ? (
                <form onSubmit={handleCheckFlag} className="space-y-2">
                  <input
                    type="text"
                    value={flagGuess}
                    onChange={(e) => setFlagGuess(e.target.value)}
                    placeholder="Type country name..."
                    className="w-full px-3 py-2 text-sm border border-[#CBD3C4] rounded focus:outline-none focus:border-[#245308]"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 py-2 text-xs font-semibold bg-[#245308] text-white rounded cursor-pointer"
                    >
                      Check Answer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onFlagQuizAnswer(false);
                        setFlagRevealed(true);
                      }}
                      className="px-3 py-2 text-xs font-medium border border-[#CBD3C4] rounded cursor-pointer"
                    >
                      Reveal
                    </button>
                  </div>
                </form>
              ) : (
                <div className="p-3 bg-[#F3F6F0] border border-[#D4DCD0] rounded text-center">
                  <div className="text-xs text-[#55614C]">Country Name</div>
                  <div className="text-lg font-bold text-[#245308]">{winner.meta?.answer}</div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-[#F6F8F4] border-t border-[#E5EAE0] flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              onHideWinner(winner.id);
              setFlagRevealed(false);
              setFlagGuess('');
              onClose();
            }}
            className="px-3.5 py-2 text-xs font-semibold border border-[#CBD3C4] bg-white text-[#1E231B] rounded hover:bg-[#F3F6F0] cursor-pointer"
          >
            {language === 'km' ? 'លាក់ឈ្មោះនេះ' : 'Hide Choice'}
          </button>
          <button
            type="button"
            onClick={() => {
              onRemoveWinner(winner.id);
              setFlagRevealed(false);
              setFlagGuess('');
              onClose();
            }}
            className="px-3.5 py-2 text-xs font-semibold border border-red-200 bg-white text-[#B91C1C] rounded hover:bg-red-50 cursor-pointer"
          >
            {language === 'km' ? 'លុបចេញ' : 'Remove'}
          </button>
          <button
            type="button"
            onClick={() => {
              setFlagRevealed(false);
              setFlagGuess('');
              onClose();
              onSpinAgain();
            }}
            className="px-4 py-2 text-xs font-semibold bg-[#245308] text-white rounded hover:bg-[#1B4006] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>{language === 'km' ? 'បង្វិលម្តងទៀត' : 'Spin Again'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* 2. Settings Modal */
interface SettingsModalProps {
  open: boolean;
  settings: WheelSettings;
  onChangeSettings: (next: WheelSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onChangeSettings,
  onClose,
}) => {
  if (!open) return null;

  const update = (patch: Partial<WheelSettings>) => {
    onChangeSettings({ ...settings, ...patch });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Wheel Settings"
    >
      <div className="bg-white w-full max-w-lg border border-[#D4DCD0] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="bg-[#3F423E] text-white px-5 py-3.5 flex items-center justify-between">
          <h2 className="font-display font-bold text-lg">
            {settings.language === 'km' ? 'ការកំណត់កង់បង្វិល' : 'Wheel Settings'}
          </h2>
          <button type="button" onClick={onClose} className="p-1 text-white/80 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto pw-scroll">
          {/* Spin Duration */}
          <div>
            <div className="flex justify-between text-sm font-semibold text-[#181C16] mb-1.5">
              <span>{settings.language === 'km' ? 'រយៈពេលបង្វិល' : 'Spin Duration'}</span>
              <span className="font-mono-num text-[#245308]">{settings.spinDuration}s</span>
            </div>
            <input
              type="range"
              min={1}
              max={15}
              value={settings.spinDuration}
              onChange={(e) => update({ spinDuration: Number(e.target.value) })}
              className="w-full accent-[#245308]"
            />
          </div>

          {/* Sound Preset & Volume */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-sm font-semibold text-[#181C16] mb-1.5">
                {settings.language === 'km' ? 'សំឡេងបង្វិល' : 'Sound Effect'}
              </span>
              <select
                value={settings.soundPreset}
                onChange={(e) => update({ soundPreset: e.target.value as SoundPreset })}
                className="w-full px-3 py-2 text-sm border border-[#CBD3C4] rounded bg-white"
              >
                <option value="classic">Classic Peg Tick</option>
                <option value="wood">Soft Wood</option>
                <option value="bell">Chime Bell</option>
                <option value="mute">Muted</option>
              </select>
            </label>

            <label className="block">
              <div className="flex justify-between text-sm font-semibold text-[#181C16] mb-1.5">
                <span>Volume</span>
                <span className="font-mono-num text-[#245308]">
                  {Math.round(settings.soundVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.soundVolume * 100)}
                onChange={(e) => update({ soundVolume: Number(e.target.value) / 100 })}
                className="w-full accent-[#245308] mt-2"
              />
            </label>
          </div>

          {/* Behavior Toggles */}
          <div className="space-y-2.5 border-t border-[#E5EAE0] pt-4">
            <label className="flex items-center justify-between text-sm text-[#1E231B] cursor-pointer">
              <span>{settings.language === 'km' ? 'បាញ់ក្រដាសពណ៌ពេលឈ្នះ' : 'Confetti celebration'}</span>
              <input
                type="checkbox"
                checked={settings.confetti}
                onChange={(e) => update({ confetti: e.target.checked })}
                className="w-4 h-4 accent-[#245308]"
              />
            </label>
            <label className="flex items-center justify-between text-sm text-[#1E231B] cursor-pointer">
              <span>
                {settings.language === 'km'
                  ? 'លាក់អ្នកឈ្នះដោយស្វ័យប្រវត្តិក្រោយបង្វិល'
                  : 'Auto-hide winner after spin'}
              </span>
              <input
                type="checkbox"
                checked={settings.autoHideWinner}
                onChange={(e) => update({ autoHideWinner: e.target.checked })}
                className="w-4 h-4 accent-[#245308]"
              />
            </label>
            <label className="flex items-center justify-between text-sm text-[#1E231B] cursor-pointer">
              <span>{settings.language === 'km' ? 'លាក់ឈ្មោះលើកង់ (Mystery ?)' : 'Mystery mode (show ? on slices)'}</span>
              <input
                type="checkbox"
                checked={settings.mysteryMode}
                onChange={(e) => update({ mysteryMode: e.target.checked })}
                className="w-4 h-4 accent-[#245308]"
              />
            </label>
            <label className="flex items-center justify-between text-sm text-[#1E231B] cursor-pointer">
              <span>{settings.language === 'km' ? 'បន្ទាត់ខណ្ឌចែកផ្នែក' : 'Show white slice borders'}</span>
              <input
                type="checkbox"
                checked={settings.showSliceBorders}
                onChange={(e) => update({ showSliceBorders: e.target.checked })}
                className="w-4 h-4 accent-[#245308]"
              />
            </label>
          </div>

          {/* Color Themes */}
          <div className="border-t border-[#E5EAE0] pt-4">
            <span className="block text-sm font-semibold text-[#181C16] mb-2">
              {settings.language === 'km' ? 'ពណ៌កង់បង្វិល' : 'Wheel Color Theme'}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {WHEEL_THEMES.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => update({ themeId: theme.id })}
                  className={`p-2.5 rounded border text-left transition-colors cursor-pointer ${
                    settings.themeId === theme.id
                      ? 'border-[#245308] bg-[#F2F7ED]'
                      : 'border-[#D4DCD0] hover:bg-[#F8FAF6]'
                  }`}
                >
                  <div className="text-xs font-semibold text-[#181C16] mb-1.5">{theme.name}</div>
                  <div className="flex gap-1">
                    {theme.colors.map((c, ci) => (
                      <span
                        key={ci}
                        className="w-5 h-5 rounded-xs border border-black/10"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Language Switch */}
          <div className="border-t border-[#E5EAE0] pt-4 flex items-center justify-between">
            <span className="text-sm font-semibold text-[#181C16]">Interface Language</span>
            <div className="flex gap-1 p-1 bg-[#F3F6F0] rounded">
              <button
                type="button"
                onClick={() => update({ language: 'en' })}
                className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${
                  settings.language === 'en' ? 'bg-white text-[#245308] shadow-xs' : 'text-[#4C5744]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => update({ language: 'km' })}
                className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${
                  settings.language === 'km' ? 'bg-white text-[#245308] shadow-xs' : 'text-[#4C5744]'
                }`}
              >
                ភាសាខ្មែរ
              </button>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 bg-[#F6F8F4] border-t border-[#E5EAE0] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold bg-[#245308] text-white rounded hover:bg-[#1B4006] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

/* 3. File Manager Modal */
interface FileModalProps {
  open: boolean;
  title: string;
  activeTool: ToolId;
  entries: WheelEntry[];
  savedWheels: SavedWheel[];
  onSaveCurrent: () => void;
  onLoadWheel: (w: SavedWheel) => void;
  onDeleteSaved: (id: string) => void;
  onImportEntries: (title: string, imported: WheelEntry[]) => void;
  onDownloadOfflineHtml: () => void;
  onClose: () => void;
}

export const FileModal: React.FC<FileModalProps> = ({
  open,
  title,
  entries,
  savedWheels,
  onSaveCurrent,
  onLoadWheel,
  onDeleteSaved,
  onImportEntries,
  onDownloadOfflineHtml,
  onClose,
}) => {
  if (!open) return null;

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      try {
        if (file.name.endsWith('.json')) {
          const parsed = JSON.parse(content);
          if (Array.isArray(parsed.entries)) {
            onImportEntries(
              parsed.title || file.name.replace(/\.json$/, ''),
              parsed.entries.map((item: { label?: string; color?: string }) => ({
                id: createEntryId(),
                label: String(item.label || item),
                color: item.color,
              }))
            );
            onClose();
            return;
          }
        }
      } catch {
        // Fallback to line-by-line import
      }
      const lines = content
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length > 0) {
        onImportEntries(file.name.replace(/\.[^.]+$/, ''), makeEntries(lines));
        onClose();
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="File Manager"
    >
      <div className="bg-white w-full max-w-lg border border-[#D4DCD0] shadow-2xl overflow-hidden">
        <div className="bg-[#245308] text-white px-5 py-3.5 flex items-center justify-between">
          <h2 className="font-display font-bold text-lg">File & Saved Wheels</h2>
          <button type="button" onClick={onClose} className="p-1 text-white/80 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Save / Export / Import Actions */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={onSaveCurrent}
              className="py-2.5 px-3 bg-[#245308] text-white rounded text-xs font-semibold flex flex-col items-center gap-1 hover:bg-[#1B4006] cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save Wheel</span>
            </button>

            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  `${title || 'picker-wheel'}.json`,
                  JSON.stringify({ title, entries }, null, 2),
                  'application/json'
                )
              }
              className="py-2.5 px-3 border border-[#CBD3C4] rounded text-xs font-semibold text-[#1E231B] flex flex-col items-center gap-1 hover:bg-[#F3F6F0] cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#245308]" />
              <span>Export JSON</span>
            </button>

            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  `${title || 'picker-wheel'}.csv`,
                  entries.map((e) => e.label).join('\n'),
                  'text/csv;charset=utf-8'
                )
              }
              className="py-2.5 px-3 border border-[#CBD3C4] rounded text-xs font-semibold text-[#1E231B] flex flex-col items-center gap-1 hover:bg-[#F3F6F0] cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#245308]" />
              <span>Export CSV</span>
            </button>

            <label className="py-2.5 px-3 border border-[#CBD3C4] rounded text-xs font-semibold text-[#1E231B] flex flex-col items-center gap-1 hover:bg-[#F3F6F0] cursor-pointer">
              <Upload className="w-4 h-4 text-[#245308]" />
              <span>Import File</span>
              <input
                type="file"
                accept=".json,.txt,.csv"
                onChange={handleImportFile}
                className="hidden"
              />
            </label>
          </div>

          {/* Standalone Offline HTML download banner */}
          <button
            type="button"
            onClick={onDownloadOfflineHtml}
            className="w-full p-3 bg-[#EEF5E7] hover:bg-[#E1EED4] border border-[#B9C4B0] rounded flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <FileCode2 className="w-5 h-5 text-[#245308] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#181C16]">
                  Download Standalone Offline HTML (.html)
                </div>
                <div className="text-[11px] text-[#4C5744]">
                  Open directly on Smartphone, iPad, Tablet, or Laptop without internet.
                </div>
              </div>
            </div>
            <Download className="w-4 h-4 text-[#245308] shrink-0" />
          </button>

          {/* Saved Wheels List */}
          <div>
            <h3 className="text-xs font-semibold text-[#4C5744] mb-2">
              Saved in Browser ({savedWheels.length})
            </h3>
            <div className="border border-[#D4DCD0] rounded max-h-60 overflow-y-auto pw-scroll divide-y divide-[#EEF1EB]">
              {savedWheels.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#64705B]">
                  No saved wheels yet. Click "Save Wheel" above to store "{title}".
                </div>
              ) : (
                savedWheels.map((item) => (
                  <div
                    key={item.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F7FAF4]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onLoadWheel(item);
                        onClose();
                      }}
                      className="flex-1 text-left flex items-center gap-2.5 min-w-0 cursor-pointer"
                    >
                      <FolderOpen className="w-4 h-4 text-[#245308] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#181C16] truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-[#64705B]">
                          {item.entries.length} entries ·{' '}
                          {new Date(item.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSaved(item.id)}
                      className="p-1.5 text-[#64705B] hover:text-[#DC2626] cursor-pointer"
                      aria-label="Delete saved wheel"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 4. New Wheel Modal */
interface NewWheelModalProps {
  open: boolean;
  onCreateBlank: () => void;
  onLoadClass11D: () => void;
  onSelectTool: (id: ToolId) => void;
  onClose: () => void;
}

export const NewWheelModal: React.FC<NewWheelModalProps> = ({
  open,
  onCreateBlank,
  onLoadClass11D,
  onSelectTool,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create New Wheel"
    >
      <div className="bg-white w-full max-w-md border border-[#D4DCD0] shadow-2xl overflow-hidden">
        <div className="bg-[#245308] text-white px-5 py-3.5 flex items-center justify-between">
          <h2 className="font-display font-bold text-lg">Create New Wheel</h2>
          <button type="button" onClick={onClose} className="p-1 text-white/80 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              onCreateBlank();
              onClose();
            }}
            className="w-full p-3.5 text-left border border-[#D4DCD0] rounded hover:border-[#245308] hover:bg-[#F6FAF2] transition-colors cursor-pointer"
          >
            <div className="text-sm font-bold text-[#181C16]">Blank Wheel</div>
            <div className="text-xs text-[#55614C]">Start fresh with an empty list of choices.</div>
          </button>

          <button
            type="button"
            onClick={() => {
              onLoadClass11D();
              onClose();
            }}
            className="w-full p-3.5 text-left border border-[#D4DCD0] rounded hover:border-[#245308] hover:bg-[#F6FAF2] transition-colors cursor-pointer"
          >
            <div className="text-sm font-bold text-[#181C16]">11 D Classroom Sample (Khmer)</div>
            <div className="text-xs text-[#55614C]">
              Load the {CLASS_11D_NAMES.length}-student Khmer roster preset.
            </div>
          </button>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onSelectTool('yesno');
                onClose();
              }}
              className="p-3 text-left border border-[#D4DCD0] rounded hover:border-[#245308] hover:bg-[#F6FAF2] cursor-pointer"
            >
              <div className="text-xs font-bold text-[#181C16]">Yes / No</div>
              <div className="text-[11px] text-[#55614C]">Quick decision</div>
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectTool('number');
                onClose();
              }}
              className="p-3 text-left border border-[#D4DCD0] rounded hover:border-[#245308] hover:bg-[#F6FAF2] cursor-pointer"
            >
              <div className="text-xs font-bold text-[#181C16]">Number Range</div>
              <div className="text-[11px] text-[#55614C]">1 to 20 spinner</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 5. Share Modal */
interface ShareModalProps {
  open: boolean;
  title: string;
  activeTool: ToolId;
  entries: WheelEntry[];
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  open,
  title,
  activeTool,
  entries,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const shareUrl = encodeWheelToUrl(title, activeTool, entries);

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Share Wheel"
    >
      <div className="bg-white w-full max-w-md border border-[#D4DCD0] shadow-2xl overflow-hidden">
        <div className="bg-[#C6EBAA] text-[#17280B] px-5 py-3.5 flex items-center justify-between border-b border-[#B3DC94]">
          <h2 className="font-display font-bold text-lg">Share This Wheel</h2>
          <button type="button" onClick={onClose} className="p-1 text-[#17280B]/70 hover:text-[#17280B] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-[#4C5744] leading-relaxed">
            Anyone with this link will open <strong>{title}</strong> with all {entries.length} entries pre-loaded.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              onFocus={(e) => e.target.select()}
              className="flex-1 px-3 py-2 text-xs bg-[#F8FAF6] border border-[#CBD3C4] rounded font-mono-num text-[#37412F]"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-4 py-2 text-xs font-semibold bg-[#245308] text-white rounded hover:bg-[#1B4006] flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* 6. All Tools Directory Modal */
interface AllToolsModalProps {
  open: boolean;
  activeTool: ToolId;
  language: AppLanguage;
  onSelectTool: (id: ToolId) => void;
  onClose: () => void;
}

export const AllToolsModal: React.FC<AllToolsModalProps> = ({
  open,
  activeTool,
  language,
  onSelectTool,
  onClose,
}) => {
  const [query, setQuery] = useState('');

  if (!open) return null;

  const filtered = TOOL_DEFINITIONS.filter((t) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.nameKm.includes(q) ||
      t.description.toLowerCase().includes(q)
    );
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="All Picker Wheel Tools"
    >
      <div className="bg-white w-full max-w-3xl border border-[#D4DCD0] shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
        <div className="bg-[#245308] text-white px-5 py-3.5 flex items-center justify-between">
          <h2 className="font-display font-bold text-lg">
            {language === 'km' ? 'ឧបករណ៍កង់បង្វិលទាំងអស់' : 'All Picker Wheel Tools'}
          </h2>
          <button type="button" onClick={onClose} className="p-1 text-white/80 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-[#E5EAE0] bg-[#FAFBF9]">
          <div className="relative">
            <Search className="w-4 h-4 text-[#64705B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={language === 'km' ? 'ស្វែងរកឧបករណ៍...' : 'Search tools (e.g., team, flag, number, state)...'}
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD3C4] rounded focus:outline-none focus:border-[#245308]"
            />
          </div>
        </div>

        <div className="p-5 overflow-y-auto pw-scroll grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((tool) => {
            const isActive = tool.id === activeTool;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => {
                  onSelectTool(tool.id);
                  onClose();
                }}
                className={`p-3.5 rounded border text-left transition-colors flex items-start gap-3 cursor-pointer ${
                  isActive
                    ? 'border-[#245308] bg-[#EEF5E7]'
                    : 'border-[#DCE2D6] hover:border-[#245308] hover:bg-[#F7FAF4]'
                }`}
              >
                <span className="shrink-0 mt-0.5">
                  <ToolIcon toolId={tool.id} size={32} />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#181C16] leading-snug">
                    {language === 'km' ? tool.nameKm : tool.name}
                  </div>
                  <div className="text-xs text-[#55614C] mt-1 leading-relaxed">
                    {language === 'km' ? tool.descriptionKm : tool.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
