import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Users,
  Video,
} from 'lucide-react';
import { AppLanguage, WheelEntry } from '../types/wheel';
import { downloadTextFile } from '../utils/share';

export interface TeamGroup {
  id: string;
  name: string;
  members: WheelEntry[];
}

export type AutoSpinPace = 'fast' | 'normal' | 'dramatic';

interface TeamBoardProps {
  title?: string;
  language: AppLanguage;
  colors: string[];
  teams: TeamGroup[];
  nextTeamIndex: number;
  lastAssignedTeamIndex: number | null;
  lastAssignedMemberId: string | null;
  splitMode: 'byTeams' | 'bySize';
  teamCount: number;
  teamSize: number;
  totalActivePool: number;
  totalEntries: number;
  autoSpinActive: boolean;
  isSpinning: boolean;
  isRecordingVideo: boolean;
  videoSupported: boolean;
  autoSpinPace: AutoSpinPace;
  onChangeSplitMode: (mode: 'byTeams' | 'bySize') => void;
  onChangeTeamCount: (count: number) => void;
  onChangeTeamSize: (size: number) => void;
  onChangeAutoSpinPace: (pace: AutoSpinPace) => void;
  onRenameTeam: (teamId: string, name: string) => void;
  onStartAutoSpin: () => void;
  onStartRecordVideo: () => void;
  onStopAutoSpin: () => void;
  onInstantSplit: () => void;
  onResetTeams: () => void;
  onNotify?: (msg: string) => void;
}

function buildSafeFilename(baseTitle: string | undefined, ext: 'csv' | 'txt'): string {
  const d = new Date();
  const datePart = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const slug = (baseTitle || '')
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug ? `${slug}-teams-${datePart}.${ext}` : `teams-${datePart}.${ext}`;
}

function escapeCsvCell(value: string | number): string {
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export const TeamBoard: React.FC<TeamBoardProps> = ({
  title,
  language,
  colors,
  teams,
  nextTeamIndex,
  lastAssignedTeamIndex,
  lastAssignedMemberId,
  splitMode,
  teamCount,
  teamSize,
  totalActivePool,
  totalEntries,
  autoSpinActive,
  isSpinning,
  isRecordingVideo,
  videoSupported,
  autoSpinPace,
  onChangeSplitMode,
  onChangeTeamCount,
  onChangeTeamSize,
  onChangeAutoSpinPace,
  onRenameTeam,
  onStartAutoSpin,
  onStartRecordVideo,
  onStopAutoSpin,
  onInstantSplit,
  onResetTeams,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);

  const totalAssigned = teams.reduce((acc, t) => acc + t.members.length, 0);
  const progressPct = totalEntries > 0 ? Math.round((totalAssigned / totalEntries) * 100) : 0;
  const isCompleted = totalActivePool === 0 && totalAssigned > 0;

  const formatTeamsAsText = (includeHeader: boolean): string => {
    const emptyLabel = language === 'km' ? '(គ្មានសមាជិក)' : '(Empty)';
    const sections = teams.map((team, idx) => {
      const heading =
        language === 'km'
          ? `${idx + 1}. ${team.name} (${team.members.length} នាក់)`
          : `${idx + 1}. ${team.name} (${team.members.length})`;
      const divider = '-'.repeat(Math.max(20, Math.min(40, heading.length)));
      const list = team.members.map((m, i) => `   ${i + 1}. ${m.label}`).join('\n');
      if (!includeHeader) {
        return list ? `${heading}\n${list}` : `${heading}\n   ${emptyLabel}`;
      }
      return list ? `${heading}\n${divider}\n${list}` : `${heading}\n${divider}\n   ${emptyLabel}`;
    });

    if (!includeHeader) {
      return sections.join('\n\n');
    }

    const reportTitle =
      title?.trim() || (language === 'km' ? 'លទ្ធផលការចែកក្រុម' : 'Team Assignments');
    const generatedAt = new Date().toLocaleString(language === 'km' ? 'km-KH' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const statusLabel = isCompleted
      ? language === 'km'
        ? 'បញ្ចប់ទាំងស្រុង'
        : 'Completed'
      : language === 'km'
        ? 'កំពុងចែក'
        : 'In Progress';
    const summaryLine =
      language === 'km'
        ? `ចំនួនក្រុម: ${teams.length} | បានចែក: ${totalAssigned}/${totalEntries} | ស្ថានភាព: ${statusLabel}`
        : `Teams: ${teams.length} | Assigned: ${totalAssigned}/${totalEntries} | Status: ${statusLabel}`;
    const dateLine =
      language === 'km' ? `កាលបរិច្ឆេទ: ${generatedAt}` : `Date: ${generatedAt}`;
    const rule = '='.repeat(40);

    return `${reportTitle}\n${rule}\n${dateLine}\n${summaryLine}\n${rule}\n\n${sections.join('\n\n')}\n`;
  };

  const handleCopyTeams = () => {
    const text = formatTeamsAsText(false);
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      onNotify?.(
        language === 'km' ? 'បានចម្លងបញ្ជីក្រុម!' : 'Team assignments copied!'
      );
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const handleDownloadCsv = () => {
    const headers = [
      escapeCsvCell('Team #'),
      escapeCsvCell('Team Name'),
      escapeCsvCell('Member #'),
      escapeCsvCell('Member Name'),
      escapeCsvCell('Team Size'),
    ];
    const rows = [headers.join(',')];
    teams.forEach((team, tIdx) => {
      if (team.members.length === 0) {
        rows.push(
          [
            escapeCsvCell(tIdx + 1),
            escapeCsvCell(team.name),
            escapeCsvCell(''),
            escapeCsvCell(''),
            escapeCsvCell(0),
          ].join(',')
        );
        return;
      }
      team.members.forEach((m, mIdx) => {
        rows.push(
          [
            escapeCsvCell(tIdx + 1),
            escapeCsvCell(team.name),
            escapeCsvCell(mIdx + 1),
            escapeCsvCell(m.label),
            escapeCsvCell(team.members.length),
          ].join(',')
        );
      });
    });
    const filename = buildSafeFilename(title, 'csv');
    downloadTextFile(filename, '\uFEFF' + rows.join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
    onNotify?.(
      language === 'km' ? `បានទាញយក ${filename}` : `Exported ${filename}`
    );
  };

  const handleDownloadTxt = () => {
    const content = formatTeamsAsText(true);
    const filename = buildSafeFilename(title, 'txt');
    downloadTextFile(filename, '\uFEFF' + content, 'text/plain;charset=utf-8');
    onNotify?.(
      language === 'km' ? `បានទាញយក ${filename}` : `Exported ${filename}`
    );
  };

  const t = {
    title: language === 'km' ? 'ការចែកក្រុម' : 'Team Divider',
    byTeams: language === 'km' ? 'តាមចំនួនក្រុម' : 'By Teams',
    bySize: language === 'km' ? 'តាមសមាជិក/ក្រុម' : 'Per Team',
    autoSpinStart:
      totalAssigned > 0 && totalActivePool > 0
        ? language === 'km'
          ? 'បន្តវិលអូតូដល់ចប់'
          : 'Resume Auto-Spin'
        : language === 'km'
          ? 'វិលអូតូដល់ចប់'
          : 'Auto-Spin All',
    autoSpinPause: language === 'km' ? 'ផ្អាក' : 'Pause',
    recordVideo: language === 'km' ? 'ថតវីដេអូអូតូ' : 'Record Video',
    recording: language === 'km' ? 'កំពុងថតវីដេអូ...' : 'Recording...',
    instantSplit: language === 'km' ? 'ចែកភ្លាម' : 'Instant',
    reset: language === 'km' ? 'ចាប់ផ្តើមថ្មី' : 'Reset',
    copy: language === 'km' ? 'ចម្លង' : 'Copy',
    copied: language === 'km' ? 'បានចម្លង' : 'Copied',
    exportCsv: 'CSV',
    exportTxt: 'TXT',
    exportCsvFull: language === 'km' ? 'ទាញយក CSV' : 'Export CSV',
    exportTxtFull: language === 'km' ? 'ទាញយក Text' : 'Export Text',
    nextUp: language === 'km' ? 'កំពុងជ្រើសរើសចូល' : 'Picking for',
    completed: language === 'km' ? 'ចែកក្រុមបានបញ្ចប់ទាំងស្រុង!' : 'All members assigned to teams!',
    paceFast: language === 'km' ? 'លឿន' : 'Fast',
    paceNormal: language === 'km' ? 'ល្មម' : 'Normal',
    paceDramatic: language === 'km' ? 'យឺតៗ' : 'Show',
  };

  return (
    <div className="bg-white border border-[#D4DCD0] rounded-lg shadow-xs flex flex-col w-full">
      {/* Header & Primary Controls */}
      <div className="p-4 border-b border-[#E5EAE0] space-y-3 bg-[#FAFBF9] rounded-t-lg">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#245308]" />
            <h2 className="font-display font-bold text-base text-[#181C16]">{t.title}</h2>
            <span className="font-mono-num text-xs text-[#55614C]">
              · {totalAssigned}/{totalEntries}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {totalAssigned > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleCopyTeams}
                  className="px-2.5 py-1.5 text-xs font-semibold text-[#245308] bg-[#EEF5E7] hover:bg-[#E1EED4] rounded flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? t.copied : t.copy}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  title={
                    language === 'km'
                      ? 'ទាញយកជាឯកសារ CSV (បើកក្នុង Excel បាន)'
                      : 'Download formatted CSV file'
                  }
                  className="px-2.5 py-1.5 text-xs font-semibold text-[#37412F] bg-white border border-[#CBD3C4] hover:bg-[#F3F6F0] rounded flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.exportCsv}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  title={
                    language === 'km'
                      ? 'ទាញយកជាឯកសារអត្ថបទ (.txt)'
                      : 'Download formatted text (.txt) file'
                  }
                  className="px-2.5 py-1.5 text-xs font-semibold text-[#37412F] bg-white border border-[#CBD3C4] hover:bg-[#F3F6F0] rounded flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{t.exportTxt}</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onResetTeams}
              disabled={isSpinning && !autoSpinActive}
              title={t.reset}
              className="px-2.5 py-1.5 text-xs font-medium text-[#55614C] hover:bg-[#E9EFE4] rounded flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.reset}</span>
            </button>
          </div>
        </div>

        {/* Team Config & Pace Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex p-0.5 bg-[#E9EFE4] rounded">
              <button
                type="button"
                disabled={autoSpinActive}
                onClick={() => onChangeSplitMode('byTeams')}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer disabled:opacity-60 ${
                  splitMode === 'byTeams'
                    ? 'bg-white text-[#245308] shadow-xs'
                    : 'text-[#4C5744] hover:text-[#181C16]'
                }`}
              >
                {t.byTeams}
              </button>
              <button
                type="button"
                disabled={autoSpinActive}
                onClick={() => onChangeSplitMode('bySize')}
                className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors cursor-pointer disabled:opacity-60 ${
                  splitMode === 'bySize'
                    ? 'bg-white text-[#245308] shadow-xs'
                    : 'text-[#4C5744] hover:text-[#181C16]'
                }`}
              >
                {t.bySize}
              </button>
            </div>

            {splitMode === 'byTeams' ? (
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#37412F]">
                <span>{language === 'km' ? 'ក្រុម:' : 'Teams:'}</span>
                <select
                  value={teamCount}
                  disabled={autoSpinActive}
                  onChange={(e) => onChangeTeamCount(Number(e.target.value))}
                  className="px-2 py-1 text-xs bg-white border border-[#CBD3C4] rounded font-mono-num font-semibold"
                >
                  {[2, 3, 4, 5, 6, 7, 8, 9, 10, 12].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#37412F]">
                <span>{language === 'km' ? 'នាក់/ក្រុម:' : 'Max/team:'}</span>
                <select
                  value={teamSize}
                  disabled={autoSpinActive}
                  onChange={(e) => onChangeTeamSize(Number(e.target.value))}
                  className="px-2 py-1 text-xs bg-white border border-[#CBD3C4] rounded font-mono-num font-semibold"
                >
                  {[2, 3, 4, 5, 6, 8, 10].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Video pace selector */}
            <div className="flex items-center gap-1 p-0.5 bg-[#E9EFE4] rounded text-[11px]">
              {(
                [
                  { id: 'fast', label: t.paceFast },
                  { id: 'normal', label: t.paceNormal },
                  { id: 'dramatic', label: t.paceDramatic },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChangeAutoSpinPace(p.id)}
                  className={`px-2 py-1 rounded font-semibold cursor-pointer transition-colors ${
                    autoSpinPace === p.id
                      ? 'bg-white text-[#245308] shadow-xs'
                      : 'text-[#4C5744] hover:text-[#181C16]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Primary Play Sequential Auto-Spin + Record Video + Quick Instant */}
          <div className="flex flex-wrap items-center gap-1.5">
            {autoSpinActive ? (
              <button
                type="button"
                onClick={onStopAutoSpin}
                className="px-3.5 py-2 text-xs font-semibold bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>{isRecordingVideo ? t.recording : t.autoSpinPause}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onStartAutoSpin}
                  disabled={totalEntries === 0 || isSpinning}
                  className="px-3.5 py-2 text-xs font-semibold bg-[#245308] hover:bg-[#1B4006] disabled:opacity-50 text-white rounded flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{t.autoSpinStart}</span>
                </button>

                {videoSupported && (
                  <button
                    type="button"
                    onClick={onStartRecordVideo}
                    disabled={totalEntries === 0 || isSpinning}
                    title={language === 'km' ? 'វិលអូតូ និងទាញយកជាវីដេអូ (.webm)' : 'Auto-spin and save as .webm video'}
                    className="px-3 py-2 text-xs font-semibold bg-[#F7B917] hover:bg-[#e5aa11] disabled:opacity-50 text-[#181C16] rounded flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>{t.recordVideo}</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={onInstantSplit}
              disabled={totalEntries === 0 || autoSpinActive || isSpinning}
              title={language === 'km' ? 'ចែកទាំងអស់ភ្លាមៗ' : 'Split all instantly'}
              className="px-2.5 py-2 text-xs font-semibold bg-white border border-[#CBD3C4] hover:bg-[#F3F6F0] disabled:opacity-50 text-[#37412F] rounded flex items-center gap-1 transition-colors cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>{t.instantSplit}</span>
            </button>
          </div>
        </div>

        {/* Smooth Progress Bar & Live Draft Status */}
        <div className="space-y-1.5 pt-0.5">
          <div className="w-full h-1.5 bg-[#E6ECE0] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#245308] transition-all duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            {totalActivePool > 0 && teams.length > 0 ? (
              <div className="text-[#4C5744] flex items-center gap-1.5">
                <span>{t.nextUp}:</span>
                <strong className="text-[#245308]">
                  {teams[nextTeamIndex % teams.length]?.name}
                </strong>
                <span className="text-[#64705B]">
                  · {totalActivePool} {language === 'km' ? 'នាក់នៅសល់' : 'remaining'}
                </span>
              </div>
            ) : isCompleted ? (
              <span className="text-[#245308] font-semibold">{t.completed}</span>
            ) : (
              <span className="text-[#64705B]">
                {language === 'km'
                  ? 'ចុច "បង្វិលចែកម្តងម្នាក់" ដើម្បីឱ្យកង់ជ្រើសឈ្មោះចូលក្រុមរហូតដល់អស់'
                  : 'Click "Auto-Spin One by One" to watch the wheel draft everyone sequentially'}
              </span>
            )}
            <span className="font-mono-num text-[11px] font-semibold text-[#4C5744]">
              {progressPct}%
            </span>
          </div>

          {isCompleted && (
            <div className="mt-2 px-3 py-2.5 bg-[#EEF5E7] border border-[#C8DCB8] rounded-md flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium text-[#245308]">
                {language === 'km'
                  ? 'រួចរាល់! ទាញយកលទ្ធផលក្រុមជាឯកសារ៖'
                  : 'Ready to save your team assignments:'}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#245308] hover:bg-[#1B4006] text-white rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.exportCsvFull}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="px-3 py-1.5 text-xs font-semibold bg-white border border-[#B5CAA6] hover:bg-[#F5F9F2] text-[#245308] rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{t.exportTxtFull}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Teams Grid */}
      <div className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[540px] overflow-y-auto pw-scroll pr-0.5">
          {teams.map((team, idx) => {
            const accent = colors[idx % colors.length] || '#245308';
            const isNext = totalActivePool > 0 && idx === nextTeamIndex % teams.length;
            const justReceived = lastAssignedTeamIndex === idx;
            return (
              <div
                key={team.id}
                className={`border rounded-md overflow-hidden bg-white transition-all duration-200 ${
                  justReceived
                    ? 'border-[#245308] ring-2 ring-[#F7B917] shadow-sm'
                    : isNext
                      ? 'border-[#245308] ring-1 ring-[#245308]/25'
                      : 'border-[#DCE2D6]'
                }`}
              >
                <div
                  className="px-3 py-2 flex items-center justify-between gap-2 border-b border-[#E5EAE0]"
                  style={{ backgroundColor: `${accent}1A` }}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: accent }}
                    />
                    <input
                      type="text"
                      value={team.name}
                      onChange={(e) => onRenameTeam(team.id, e.target.value)}
                      aria-label={`Team ${idx + 1} name`}
                      className="font-display font-bold text-sm text-[#181C16] bg-transparent focus:bg-white focus:px-1.5 rounded focus:outline-none min-w-0 w-full"
                    />
                  </div>
                  <span className="font-mono-num text-xs font-semibold text-[#4C5744] shrink-0">
                    {team.members.length}
                  </span>
                </div>

                <div className="p-2.5 min-h-[76px]">
                  {team.members.length === 0 ? (
                    <div className="text-xs text-[#8A9481] py-3 text-center">
                      {language === 'km' ? 'រង់ចាំសមាជិក...' : 'Waiting for pick...'}
                    </div>
                  ) : (
                    <ol className="space-y-1">
                      {team.members.map((member, mIdx) => {
                        const isNew = member.id === lastAssignedMemberId;
                        return (
                          <li
                            key={member.id}
                            className={`text-sm text-[#181C16] flex items-baseline gap-2 rounded px-1 ${
                              isNew ? 'animate-pw-pop bg-[#FEF6D8] font-semibold' : ''
                            }`}
                          >
                            <span className="font-mono-num text-[11px] text-[#64705B] w-4 shrink-0">
                              {mIdx + 1}.
                            </span>
                            <span className="truncate">{member.label}</span>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
