import { TeamGroup } from '../components/TeamBoard';

export interface VideoFrameState {
  title: string;
  wheelCanvas: HTMLCanvasElement | null;
  teams: TeamGroup[];
  colors: string[];
  spotlight: { name: string; teamName: string; color: string } | null;
  totalAssigned: number;
  totalEntries: number;
  nextTeamName: string;
}

export class TeamVideoRecorder {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private recorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private rafId: number | null = null;
  private getState: () => VideoFrameState;
  private isRecording = false;
  private onComplete: (blob: Blob) => void;

  constructor(getState: () => VideoFrameState, onComplete: (blob: Blob) => void) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1280;
    this.canvas.height = 720;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize video canvas');
    this.ctx = ctx;
    this.getState = getState;
    this.onComplete = onComplete;
  }

  static isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof MediaRecorder !== 'undefined' &&
      typeof HTMLCanvasElement !== 'undefined' &&
      typeof HTMLCanvasElement.prototype.captureStream === 'function'
    );
  }

  start(): boolean {
    if (!TeamVideoRecorder.isSupported() || this.isRecording) return false;

    const mimeCandidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    try {
      const stream = this.canvas.captureStream(30);
      this.chunks = [];
      this.recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_000_000 })
        : new MediaRecorder(stream);

      this.recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          this.chunks.push(e.data);
        }
      };

      this.recorder.onstop = () => {
        const blob = new Blob(this.chunks, { type: mimeType || 'video/webm' });
        this.chunks = [];
        this.onComplete(blob);
      };

      this.isRecording = true;
      this.recorder.start(250);
      this.renderLoop();
      return true;
    } catch {
      this.isRecording = false;
      return false;
    }
  }

  stop(): void {
    if (!this.isRecording) return;
    this.isRecording = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.stop();
    }
  }

  private renderLoop = () => {
    if (!this.isRecording) return;
    this.drawFrame();
    this.rafId = requestAnimationFrame(this.renderLoop);
  };

  private drawFrame(): void {
    const ctx = this.ctx;
    const W = 1280;
    const H = 720;
    const state = this.getState();

    // Background
    ctx.fillStyle = '#E2E6DE';
    ctx.fillRect(0, 0, W, H);

    // Top olive band
    ctx.fillStyle = '#B9C4B0';
    ctx.fillRect(0, 0, W, 68);
    ctx.fillStyle = '#2B5B0B';
    ctx.fillRect(0, 0, 175, 28);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 13px "Plus Jakarta Sans", "Noto Sans Khmer", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Team Picker Wheel', 14, 14);

    // Title
    ctx.fillStyle = '#181C16';
    ctx.font = '700 28px "Outfit", "Noto Sans Khmer", sans-serif';
    ctx.fillText(state.title || 'Team Picker', 18, 48);

    // Progress on top right
    ctx.textAlign = 'right';
    ctx.fillStyle = '#245308';
    ctx.font = '600 18px "JetBrains Mono", "Noto Sans Khmer", sans-serif';
    ctx.fillText(`${state.totalAssigned} / ${state.totalEntries}`, W - 28, 44);

    // Left: Wheel canvas
    const wheelSize = 570;
    const wheelX = 40;
    const wheelY = 105;
    if (state.wheelCanvas) {
      ctx.drawImage(state.wheelCanvas, wheelX, wheelY, wheelSize, wheelSize);
    }

    // Spotlight overlay over wheel
    if (state.spotlight) {
      const boxW = 360;
      const boxH = 124;
      const bx = wheelX + (wheelSize - boxW) / 2;
      const by = wheelY + (wheelSize - boxH) / 2;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 10);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#245308';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#55614C';
      ctx.font = '600 16px "Plus Jakarta Sans", "Noto Sans Khmer", sans-serif';
      ctx.fillText(state.spotlight.teamName, bx + boxW / 2, by + 30);

      ctx.fillStyle = '#181C16';
      ctx.font = '700 32px "Outfit", "Noto Sans Khmer", sans-serif';
      ctx.fillText(state.spotlight.name, bx + boxW / 2, by + 72, boxW - 32);

      ctx.fillStyle = state.spotlight.color;
      ctx.fillRect(bx + boxW / 2 - 40, by + 100, 80, 6);
      ctx.restore();
    }

    // Right: Team cards grid
    const boardX = 640;
    const boardY = 96;
    const boardW = 608;
    const boardH = 594;

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(boardX, boardY, boardW, boardH, 10);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#D4DCD0';
    ctx.stroke();

    const teams = state.teams;
    const cols = teams.length <= 2 ? 2 : teams.length <= 6 ? 2 : 3;
    const rows = Math.ceil(teams.length / cols);
    const gap = 12;
    const innerPad = 16;
    const cardW = (boardW - innerPad * 2 - gap * (cols - 1)) / cols;
    const cardH = (boardH - innerPad * 2 - gap * (rows - 1)) / Math.max(1, rows);

    teams.forEach((team, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = boardX + innerPad + col * (cardW + gap);
      const cy = boardY + innerPad + row * (cardH + gap);
      const accent = state.colors[idx % state.colors.length] || '#245308';

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(cx, cy, cardW, cardH, 6);
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#DCE2D6';
      ctx.stroke();

      // Team header bar
      ctx.fillStyle = `${accent}22`;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cardW, 34, [6, 6, 0, 0]);
      ctx.fill();

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cx + 16, cy + 17, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#181C16';
      ctx.font = '700 15px "Outfit", "Noto Sans Khmer", sans-serif';
      ctx.fillText(team.name, cx + 28, cy + 17, cardW - 60);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#4C5744';
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillText(String(team.members.length), cx + cardW - 12, cy + 17);

      // Members list
      const maxVisible = Math.max(1, Math.floor((cardH - 42) / 22));
      ctx.textAlign = 'left';
      team.members.slice(0, maxVisible).forEach((m, mi) => {
        const my = cy + 48 + mi * 22;
        ctx.fillStyle = '#64705B';
        ctx.font = '500 12px "JetBrains Mono", monospace';
        ctx.fillText(`${mi + 1}.`, cx + 10, my);

        ctx.fillStyle = '#181C16';
        ctx.font = '500 14px "Plus Jakarta Sans", "Noto Sans Khmer", sans-serif';
        ctx.fillText(m.label, cx + 34, my, cardW - 44);
      });
    });
  }
}
