import * as XLSX from 'xlsx';
import {
  FormDraft,
  FormQuestion,
  FormQuestionType,
  FormResponseRecord,
  createFormId,
} from '../data/formPresets';
import { downloadTextFile } from './share';

function sanitizeSpreadsheetCell(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function buildSafeFilename(title: string, ext: string): string {
  const cleaned = title
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${cleaned || 'google-form'}.${ext}`;
}

/**
 * Exports both the Form Questions and collected Responses into a real multi-sheet .xlsx file.
 */
export function exportFormToExcel(draft: FormDraft, responses: FormResponseRecord[]): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Questions
  const questionRows = draft.questions.map((q, idx) => ({
    No: idx + 1,
    Question: sanitizeSpreadsheetCell(q.prompt),
    Type: q.type,
    Required: q.required ? 'Yes' : 'No',
    Options: sanitizeSpreadsheetCell((q.options || []).join(' | ')),
    MathLatex: sanitizeSpreadsheetCell(q.mathLatex || ''),
    Graph: q.graph
      ? q.graph.mode === '2d'
        ? q.graph.functions.map((f) => f.expr).join('; ')
        : q.graph.mode === '3d'
          ? `z = ${q.graph.surfaceExpr}`
          : `Geometry: ${q.graph.geometryShape}`
      : '',
  }));
  const wsQuestions = XLSX.utils.json_to_sheet(
    questionRows.length > 0
      ? questionRows
      : [{ No: 1, Question: '', Type: 'short', Required: 'No', Options: '', MathLatex: '', Graph: '' }]
  );
  wsQuestions['!cols'] = [
    { wch: 6 },
    { wch: 44 },
    { wch: 14 },
    { wch: 10 },
    { wch: 36 },
    { wch: 24 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, wsQuestions, 'Questions');

  // Sheet 2: Responses
  const responseRows = responses.map((r, idx) => {
    const row: Record<string, string | number> = {
      No: idx + 1,
      Timestamp: new Date(r.submittedAt).toLocaleString(),
      Name: sanitizeSpreadsheetCell(r.respondentName || ''),
      Email: sanitizeSpreadsheetCell(r.respondentEmail || ''),
    };
    draft.questions.forEach((q, qIdx) => {
      const colName = `${qIdx + 1}. ${(q.prompt || q.id).slice(0, 40)}`;
      row[colName] = sanitizeSpreadsheetCell(r.answers[q.id] || '');
    });
    return row;
  });
  const wsResponses = XLSX.utils.json_to_sheet(
    responseRows.length > 0
      ? responseRows
      : [{ No: '', Timestamp: '', Name: '', Email: '', Note: 'No responses yet' }]
  );
  XLSX.utils.book_append_sheet(wb, wsResponses, 'Responses');

  XLSX.writeFile(wb, buildSafeFilename(draft.title || 'form', 'xlsx'));
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Exports a nicely formatted, Khmer-friendly printable Word document (.doc)
 * that opens cleanly in Microsoft Word, LibreOffice, and Google Docs.
 */
export function exportFormToWord(draft: FormDraft): void {
  const questionBlocks = draft.questions
    .map((q, idx) => {
      const req = q.required ? '<span style="color:#d93025;"> *</span>' : '';
      const formula = q.mathLatex
        ? `<div style="margin:6px 0 8px 18px;padding:8px 12px;background:#f5f0ff;border:1px solid #d8c9f0;font-family:Cambria Math,serif;font-size:13pt;">${escapeHtml(q.mathLatex)}</div>`
        : '';
      const graphNote = q.graph
        ? `<div style="margin:6px 0 8px 18px;padding:8px 12px;background:#f0f4ff;border:1px solid #c5d8f8;font-size:10.5pt;color:#1e3a8a;">[${
            q.graph.mode === '2d'
              ? `2D Graph: ${escapeHtml(q.graph.functions.map((f) => f.expr).join(', '))}`
              : q.graph.mode === '3d'
                ? `3D Surface: z = ${escapeHtml(q.graph.surfaceExpr)}`
                : `Geometry: ${escapeHtml(q.graph.geometryShape)}`
          }]</div>`
        : '';

      let body = '';
      if (q.type === 'short') {
        body = '<p style="margin:8px 0 0 18px;color:#666;">___________________________________________</p>';
      } else if (q.type === 'paragraph') {
        body =
          '<p style="margin:8px 0 0 18px;color:#666;">____________________________________________________________</p>' +
          '<p style="margin:6px 0 0 18px;color:#666;">____________________________________________________________</p>';
      } else if (q.type === 'scale') {
        body = `<p style="margin:8px 0 0 18px;">${escapeHtml(q.scaleLowLabel || '')} &nbsp; ○ 1 &nbsp;&nbsp; ○ 2 &nbsp;&nbsp; ○ 3 &nbsp;&nbsp; ○ 4 &nbsp;&nbsp; ○ 5 &nbsp; ${escapeHtml(q.scaleHighLabel || '')}</p>`;
      } else if (q.type === 'checkbox') {
        body = (q.options || [])
          .map((o) => `<p style="margin:4px 0 0 22px;">☐ &nbsp; ${escapeHtml(o)}</p>`)
          .join('');
      } else {
        body = (q.options || [])
          .map((o) => `<p style="margin:4px 0 0 22px;">○ &nbsp; ${escapeHtml(o)}</p>`)
          .join('');
      }

      return `
        <div style="margin:14px 0;padding:12px 14px;border:1px solid #d4dcd0;border-radius:6px;page-break-inside:avoid;">
          <p style="margin:0;font-size:12pt;font-weight:bold;color:#181c16;">${idx + 1}. ${escapeHtml(q.prompt)}${req}</p>
          ${formula}
          ${graphNote}
          ${body}
        </div>`;
    })
    .join('\n');

  const emailField =
    draft.emailMode && draft.emailMode !== 'none'
      ? `<p style="margin:8px 0;font-size:11pt;"><strong>Email${draft.emailMode === 'required' ? ' *' : ''}:</strong> _______________________________</p>`
      : '';

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="km">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(draft.title || 'Form')}</title>
<style>
  body { font-family: "Noto Sans Khmer", "Khmer OS Siemreap", "Calibri", sans-serif; color: #181c16; margin: 28px; line-height: 1.55; }
  h1 { font-size: 20pt; color: #1f6e0a; margin: 0 0 6px; border-bottom: 3px solid #1f6e0a; padding-bottom: 6px; }
</style>
</head>
<body>
  <h1>${escapeHtml(draft.title || 'Exit Ticket')}</h1>
  ${draft.description ? `<p style="margin:6px 0 14px;color:#3c4043;">${escapeHtml(draft.description)}</p>` : ''}
  ${emailField}
  ${questionBlocks}
</body>
</html>`;

  downloadTextFile(buildSafeFilename(draft.title || 'form', 'doc'), '\uFEFF' + html, 'application/msword;charset=utf-8');
}

function normalizeQuestionType(raw: string): FormQuestionType {
  const lower = raw.trim().toLowerCase();
  if (lower.includes('para') || lower.includes('long') || lower.includes('វែង')) return 'paragraph';
  if (lower.includes('check') || lower.includes('ធីក')) return 'checkbox';
  if (lower.includes('drop') || lower.includes('ទម្លាក់')) return 'dropdown';
  if (lower.includes('scale') || lower.includes('មាត្រដ្ឋាន')) return 'scale';
  if (lower.includes('mcq') || lower.includes('multi') || lower.includes('choice') || lower.includes('ពហុ')) return 'mcq';
  return 'short';
}

/**
 * Imports questions from an uploaded .xlsx, .xls, .csv, .txt, or Word HTML .doc file.
 */
export async function importQuestionsFromFile(file: File): Promise<FormQuestion[]> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    if (!firstSheet) return [];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
    const out: FormQuestion[] = [];

    for (const row of rows) {
      const keys = Object.keys(row);
      const findVal = (patterns: RegExp[]) => {
        for (const key of keys) {
          if (patterns.some((p) => p.test(key))) {
            return String(row[key] ?? '').trim();
          }
        }
        return '';
      };

      const prompt =
        findVal([/question/i, /prompt/i, /សំណួរ/]) ||
        String(row[keys[0]] ?? '').trim();
      if (!prompt || prompt === 'No responses yet') continue;

      const typeRaw = findVal([/type/i, /ប្រភេទ/]);
      const reqRaw = findVal([/required/i, /ចាំបាច់/]);
      const optsRaw = findVal([/option/i, /choice/i, /ជម្រើស/]);
      const mathRaw = findVal([/math/i, /latex/i, /formula/i, /រូបមន្ត/]);

      const options = optsRaw
        ? optsRaw
            .split(/\s*[|;,]\s*/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
      const type: FormQuestionType = typeRaw
        ? normalizeQuestionType(typeRaw)
        : options.length > 0
          ? 'mcq'
          : 'short';

      out.push({
        id: createFormId(),
        prompt,
        type,
        required: /^(yes|true|1|required|ចាំបាច់|បាទ)$/i.test(reqRaw),
        options:
          type === 'mcq' || type === 'checkbox' || type === 'dropdown'
            ? options.length > 0
              ? options
              : ['Option 1', 'Option 2']
            : [],
        ...(mathRaw ? { mathLatex: mathRaw } : {}),
      });
    }
    return out.slice(0, 30);
  }

  // Plain text or Word HTML (.doc/.txt) fallback parser
  const text = await file.text();
  let plain = text;
  if (/<html|<body|<p/i.test(text)) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(text, 'text/html');
    plain = doc.body.innerText || doc.body.textContent || '';
  }

  const lines = plain
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^_+$/.test(l));

  const parsed: FormQuestion[] = [];
  let current: FormQuestion | null = null;

  for (const line of lines) {
    const isOpt = /^[○☐•\-*]\s+|^[A-Ea-e][.)]\s+/.test(line);
    if (isOpt && current) {
      const optLabel = line.replace(/^[○☐•\-*]\s+|^[A-Ea-e][.)]\s+/, '').trim();
      if (optLabel) {
        current.options.push(optLabel);
        if (line.startsWith('☐')) {
          current.type = 'checkbox';
        } else if (current.type === 'short') {
          current.type = 'mcq';
        }
      }
    } else {
      const cleanPrompt = line.replace(/^\d+[.)]\s*/, '').replace(/\s*\*$/, '').trim();
      if (!cleanPrompt) continue;
      current = {
        id: createFormId(),
        prompt: cleanPrompt,
        type: 'short',
        required: line.endsWith('*'),
        options: [],
      };
      parsed.push(current);
    }
  }

  return parsed.slice(0, 30);
}
