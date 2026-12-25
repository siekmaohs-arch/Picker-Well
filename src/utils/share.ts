import { ToolId, WheelEntry } from '../types/wheel';
import { createEntryId } from '../data/presets';

interface SharedWheelPayload {
  t: string; // title
  m: ToolId; // toolId
  e: { l: string; h?: number; c?: string }[];
}

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64ToUtf8(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeWheelToUrl(title: string, toolId: ToolId, entries: WheelEntry[]): string {
  const payload: SharedWheelPayload = {
    t: title,
    m: toolId,
    e: entries.slice(0, 120).map((item) => ({
      l: item.label,
      ...(item.hidden ? { h: 1 } : {}),
      ...(item.color ? { c: item.color } : {}),
    })),
  };
  const encoded = utf8ToBase64(JSON.stringify(payload));
  const url = new URL(window.location.href);
  url.searchParams.set('wheel', encoded);
  return url.toString();
}

export function decodeWheelFromUrl(): { title: string; toolId: ToolId; entries: WheelEntry[] } | null {
  try {
    const url = new URL(window.location.href);
    const encoded = url.searchParams.get('wheel');
    if (!encoded) return null;
    const raw = base64ToUtf8(encoded);
    const parsed = JSON.parse(raw) as SharedWheelPayload;
    if (!parsed || !Array.isArray(parsed.e) || parsed.e.length === 0) return null;
    return {
      title: String(parsed.t || 'Shared Wheel'),
      toolId: parsed.m || 'picker',
      entries: parsed.e.map((item) => ({
        id: createEntryId(),
        label: String(item.l || ''),
        hidden: Boolean(item.h),
        color: item.c,
        weight: 1,
      })),
    };
  } catch {
    return null;
  }
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
