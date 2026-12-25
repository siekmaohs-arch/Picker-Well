import { AppLanguage, ToolId, WheelEntry, WheelSettings } from '../types/wheel';

function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function buildPortableOfflineHtml(params: {
  title: string;
  entries: WheelEntry[];
  settings: WheelSettings;
  activeTool: ToolId;
}): string {
  const initialPayload = {
    title: params.title || '11 D',
    entries: params.entries.map((e) => ({
      id: e.id,
      label: e.label,
      hidden: Boolean(e.hidden),
      color: e.color || undefined,
    })),
    language: params.settings.language as AppLanguage,
    colors: ['#245308', '#F7B917', '#959F36', '#FCEB8C'],
    spinDuration: params.settings.spinDuration,
    soundEnabled: params.settings.soundPreset !== 'mute',
    confetti: params.settings.confetti,
    autoHideWinner: params.settings.autoHideWinner,
    mode: params.activeTool === 'team' ? 'team' : 'picker',
  };

  return `<!doctype html>
<html lang="km">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <title>${(params.title || 'Picker Wheel').replace(/[<>&"]/g, '')} — Picker Wheel Offline</title>
  <style>
    :root {
      --canvas: #E2E6DE;
      --band: #B9C4B0;
      --forest: #245308;
      --gold: #F7B917;
      --moss: #959F36;
      --cream: #FCEB8C;
      --ink: #181C16;
      --muted: #4C5744;
      --border: #D4DCD0;
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--canvas);
      color: var(--ink);
      font-family: "Khmer OS Battambang", "Noto Sans Khmer", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      min-height: 100vh;
    }
    button, input, select, textarea { font: inherit; }
    .topbar {
      background: #fff;
      border-bottom: 1px solid var(--border);
      height: 54px;
      padding: 0 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      position: sticky;
      top: 0;
      z-index: 30;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 800;
      font-size: 18px;
      white-space: nowrap;
    }
    .nav-actions {
      display: flex;
      align-items: center;
      gap: 4px;
      overflow-x: auto;
    }
    .btn {
      border: 1px solid #CBD3C4;
      background: #fff;
      color: var(--ink);
      padding: 7px 11px;
      border-radius: 6px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      min-height: 36px;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .btn:active { transform: scale(0.98); }
    .btn-primary { background: var(--forest); color: #fff; border-color: var(--forest); }
    .btn-gold { background: var(--gold); color: var(--ink); border-color: #D99F0E; }
    .btn-danger { background: #DC2626; color: #fff; border-color: #DC2626; }
    .subband {
      background: var(--band);
      border-bottom: 1px solid #A6B29C;
      padding: 0 14px 10px 0;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .mode-tag {
      display: inline-block;
      background: #2B5B0B;
      color: #fff;
      font-size: 11px;
      font-weight: 700;
      padding: 4px 10px;
    }
    .title-wrap {
      padding: 6px 0 0 14px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .title-input {
      font-size: 24px;
      font-weight: 700;
      border: 1px solid transparent;
      background: transparent;
      color: var(--ink);
      padding: 2px 6px;
      border-radius: 4px;
      max-width: 260px;
    }
    .title-input:focus { background: rgba(255,255,255,0.9); border-color: var(--forest); outline: none; }
    .sub-controls {
      padding: 8px 0 0 14px;
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .workspace {
      display: flex;
      flex-direction: column;
      min-height: calc(100vh - 125px);
    }
    @media (min-width: 1024px) {
      .workspace { flex-direction: row; }
    }
    .stage {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 12px;
      gap: 16px;
      position: relative;
    }
    @media (min-width: 1280px) {
      .stage.team-mode {
        flex-direction: row;
        align-items: flex-start;
      }
    }
    .wheel-wrap {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }
    .ticker {
      min-height: 26px;
      font-size: 13px;
      font-weight: 600;
      color: var(--forest);
      margin-bottom: 4px;
      text-align: center;
    }
    canvas.wheel {
      display: block;
      border-radius: 50%;
      cursor: pointer;
      touch-action: manipulation;
    }
    .spotlight {
      position: absolute;
      inset: 0;
      display: none;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      z-index: 10;
    }
    .spotlight.show { display: flex; }
    .spotlight-card {
      background: rgba(255,255,255,0.96);
      border: 2.5px solid var(--forest);
      border-radius: 10px;
      padding: 14px 24px;
      text-align: center;
      box-shadow: 0 12px 30px rgba(0,0,0,0.25);
      max-width: 85%;
    }
    .sidepanel {
      width: 100%;
      background: #fff;
      border-top: 1px solid var(--border);
      display: flex;
      flex-direction: column;
    }
    @media (min-width: 1024px) {
      .sidepanel {
        width: 370px;
        border-top: none;
        border-left: 1px solid var(--border);
        max-height: calc(100vh - 125px);
      }
    }
    .sidepanel.hidden { display: none; }
    .tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      border-bottom: 1px solid var(--border);
    }
    .tab {
      border: none;
      background: #fff;
      padding: 12px;
      font-size: 13px;
      font-weight: 700;
      color: var(--muted);
      border-bottom: 2px solid transparent;
      cursor: pointer;
    }
    .tab.active {
      color: var(--forest);
      border-bottom-color: var(--forest);
      background: #F7FAF4;
    }
    .add-form {
      display: flex;
      gap: 6px;
      padding: 10px;
      border-bottom: 1px solid var(--border);
    }
    .input-box {
      flex: 1;
      padding: 8px 10px;
      border: 1px solid #CBD3C4;
      border-radius: 6px;
      font-size: 14px;
      min-width: 0;
    }
    .input-box:focus { outline: none; border-color: var(--forest); }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding: 8px 10px;
      background: #FAFBF9;
      border-bottom: 1px solid var(--border);
      align-items: center;
      justify-content: space-between;
    }
    .list {
      flex: 1;
      overflow-y: auto;
      max-height: 420px;
    }
    @media (min-width: 1024px) { .list { max-height: none; } }
    .row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 10px;
      border-bottom: 1px solid #EEF1EB;
    }
    .row.is-hidden input { text-decoration: line-through; opacity: 0.5; }
    .swatch { width: 12px; height: 12px; border-radius: 2px; flex-shrink: 0; }
    .row input {
      flex: 1;
      border: none;
      background: transparent;
      font-size: 14px;
      min-width: 0;
      padding: 4px;
    }
    .row input:focus { outline: 1px solid var(--forest); background: #fff; border-radius: 4px; }
    .icon-btn {
      border: none;
      background: transparent;
      padding: 6px;
      cursor: pointer;
      color: var(--muted);
      font-size: 14px;
    }
    .team-board {
      width: 100%;
      max-width: 720px;
      background: #fff;
      border: 1px solid var(--border);
      border-radius: 8px;
      overflow: hidden;
      display: none;
    }
    .team-board.show { display: block; }
    .team-head {
      padding: 12px;
      background: #FAFBF9;
      border-bottom: 1px solid var(--border);
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
    }
    .team-grid {
      padding: 12px;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
      gap: 10px;
      max-height: 500px;
      overflow-y: auto;
    }
    .team-card {
      border: 1px solid var(--border);
      border-radius: 6px;
      overflow: hidden;
    }
    .team-card-head {
      padding: 8px 10px;
      font-weight: 700;
      font-size: 13px;
      display: flex;
      justify-content: space-between;
      border-bottom: 1px solid #E5EAE0;
    }
    .team-members {
      margin: 0;
      padding: 8px 10px 8px 24px;
      font-size: 13px;
      line-height: 1.55;
    }
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.52);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      z-index: 60;
    }
    .modal-backdrop.open { display: flex; }
    .modal {
      background: #fff;
      width: 100%;
      max-width: 420px;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 20px 50px rgba(0,0,0,0.28);
    }
    .modal-head {
      background: var(--forest);
      color: #fff;
      padding: 12px 16px;
      font-weight: 700;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .modal-body { padding: 18px; }
    .modal-foot {
      padding: 12px 16px;
      background: #F6F8F4;
      border-top: 1px solid #E5EAE0;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      flex-wrap: wrap;
    }
    .presets-bar {
      padding: 8px 10px;
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
      background: #F5F8F2;
      border-bottom: 1px solid var(--border);
    }
    .presets-bar button {
      font-size: 11.5px;
      padding: 4px 8px;
      border-radius: 4px;
      border: 1px solid #CBD3C4;
      background: #fff;
      cursor: pointer;
    }
    canvas#confetti {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 70;
    }
  </style>
</head>
<body>
  <canvas id="confetti"></canvas>
  <header class="topbar">
    <div class="brand">
      <svg width="30" height="30" viewBox="0 0 36 36" aria-hidden="true">
        <path d="M18 18 L18 2 A16 16 0 0 0 2 18 Z" fill="#959F36"/>
        <path d="M18 18 L34 18 A16 16 0 0 0 18 2 Z" fill="#F7B917"/>
        <path d="M18 18 L18 34 A16 16 0 0 0 34 18 Z" fill="#FCEB8C"/>
        <path d="M18 18 L2 18 A16 16 0 0 0 18 34 Z" fill="#245308"/>
        <circle cx="18" cy="18" r="6" fill="#1E201D" stroke="#fff" stroke-width="1.5"/>
      </svg>
      <span>Picker Wheel</span>
    </div>
    <div class="nav-actions">
      <button type="button" class="btn" id="btnSound">🔊 Sound</button>
      <button type="button" class="btn" id="btnLang">EN / ខ្មែរ</button>
      <button type="button" class="btn" id="btnBulk">Bulk Edit</button>
      <button type="button" class="btn btn-gold" id="btnTeamMode">👥 ចែកក្រុម</button>
    </div>
  </header>

  <section class="subband">
    <div>
      <div class="mode-tag" id="modeTag">Picker Wheel (Offline)</div>
      <div class="title-wrap">
        <input type="text" class="title-input" id="wheelTitle" aria-label="Wheel Title" />
      </div>
    </div>
    <div class="sub-controls">
      <span id="countText" style="font-size:12px;font-weight:600;color:#343E2D;"></span>
      <button type="button" class="btn" id="btnTogglePanel">Hide Inputs</button>
    </div>
  </section>

  <main class="workspace">
    <section class="stage" id="stageArea">
      <div class="wheel-wrap">
        <div class="ticker" id="ticker">ចុចលើកង់ ឬប៊ូតុង SPIN ដើម្បីបង្វិល</div>
        <div style="position:relative;">
          <canvas class="wheel" id="wheelCanvas"></canvas>
          <div class="spotlight" id="spotlight">
            <div class="spotlight-card">
              <div id="spotTeam" style="font-size:12px;font-weight:700;color:#4C5744;margin-bottom:4px;"></div>
              <div id="spotName" style="font-size:26px;font-weight:800;color:#181C16;"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="team-board" id="teamBoard">
        <div class="team-head">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong>ការចែកក្រុម <span id="teamProgress" style="font-size:12px;color:#4C5744;font-weight:600;"></span></strong>
            <select id="teamCountSelect" class="btn" style="padding:4px 8px;min-height:30px;">
              <option value="2">2 ក្រុម</option>
              <option value="3">3 ក្រុម</option>
              <option value="4" selected>4 ក្រុម</option>
              <option value="5">5 ក្រុម</option>
              <option value="6">6 ក្រុម</option>
              <option value="8">8 ក្រុម</option>
            </select>
            <select id="paceSelect" class="btn" style="padding:4px 8px;min-height:30px;">
              <option value="fast" selected>លឿន (0.9s)</option>
              <option value="normal">ល្មម (1.6s)</option>
              <option value="slow">យឺតៗ (2.5s)</option>
            </select>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-primary" id="btnAutoTeams">▶ វិលអូតូដល់ចប់</button>
            <button type="button" class="btn" id="btnInstantTeams">⚡ ចែកភ្លាម</button>
            <button type="button" class="btn" id="btnCopyTeams">📋 ចម្លង</button>
            <button type="button" class="btn" id="btnResetTeams">↺ ថ្មី</button>
          </div>
        </div>
        <div class="team-grid" id="teamGrid"></div>
      </div>
    </section>

    <aside class="sidepanel" id="sidePanel">
      <div class="tabs">
        <button type="button" class="tab active" id="tabInputs">Inputs (<span id="inCount">0</span>)</button>
        <button type="button" class="tab" id="tabResults">Results (<span id="resCount">0</span>)</button>
      </div>

      <div id="inputsPane" style="display:flex;flex-direction:column;flex:1;min-height:0;">
        <div class="presets-bar">
          <button type="button" data-preset="restore">Default List</button>
          <button type="button" data-preset="yesno">Yes / No</button>
          <button type="button" data-preset="num20">1 – 20</button>
          <button type="button" data-preset="khmer">អក្សរ ក–អ</button>
          <button type="button" data-preset="provinces">២៥ ខេត្ត-ក្រុង</button>
        </div>
        <form class="add-form" id="addForm">
          <input type="text" class="input-box" id="addInput" placeholder="បន្ថែមឈ្មោះ..." />
          <button type="submit" class="btn btn-primary">+</button>
        </form>
        <div class="toolbar">
          <div style="display:flex;gap:4px;">
            <button type="button" class="btn" id="btnShuffle">Shuffle</button>
            <button type="button" class="btn" id="btnSort">Sort</button>
            <button type="button" class="btn" id="btnShowAll">Show All</button>
          </div>
          <button type="button" class="btn" id="btnClear" style="color:#B91C1C;">Clear</button>
        </div>
        <div class="list" id="entryList"></div>
      </div>

      <div id="resultsPane" style="display:none;flex-direction:column;flex:1;min-height:0;">
        <div class="toolbar">
          <span style="font-size:12px;color:#4C5744;">ប្រវត្តិលទ្ធផល</span>
          <button type="button" class="btn" id="btnClearResults">Clear</button>
        </div>
        <div class="list" id="resultsList"></div>
      </div>
    </aside>
  </main>

  <!-- Winner Modal -->
  <div class="modal-backdrop" id="winnerModal">
    <div class="modal">
      <div class="modal-head">
        <span id="winHead">លទ្ធផលអ្នកឈ្នះ!</span>
        <button type="button" id="btnCloseWin" style="background:none;border:none;color:#fff;font-size:18px;cursor:pointer;">✕</button>
      </div>
      <div class="modal-body" style="text-align:center;">
        <div id="winText" style="font-size:32px;font-weight:800;padding:18px 0;word-break:break-word;"></div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn" id="btnHideWinner">លាក់ឈ្មោះនេះ</button>
        <button type="button" class="btn" id="btnRemoveWinner" style="color:#B91C1C;">លុបចេញ</button>
        <button type="button" class="btn btn-primary" id="btnSpinAgain">បង្វិលទៀត</button>
      </div>
    </div>
  </div>

  <!-- Bulk Edit Modal -->
  <div class="modal-backdrop" id="bulkModal">
    <div class="modal">
      <div class="modal-head">
        <span>បញ្ចូលឈ្មោះច្រើនដង (១ ជួរ = ១ ឈ្មោះ)</span>
        <button type="button" id="btnCloseBulk" style="background:none;border:none;color:#fff;font-size:18px;cursor:pointer;">✕</button>
      </div>
      <div class="modal-body">
        <textarea id="bulkText" rows="10" style="width:100%;padding:10px;border:1px solid #CBD3C4;border-radius:6px;font-size:14px;"></textarea>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn" id="btnCancelBulk">Cancel</button>
        <button type="button" class="btn btn-primary" id="btnApplyBulk">Apply</button>
      </div>
    </div>
  </div>

  <script>
    (function () {
      const SEED = ${safeJsonForScript(initialPayload)};
      const STORE_KEY = 'pw_offline_html_v1';
      let state = {
        title: SEED.title,
        entries: SEED.entries,
        language: SEED.language || 'km',
        colors: SEED.colors,
        spinDuration: SEED.spinDuration || 5,
        soundEnabled: SEED.soundEnabled !== false,
        mode: SEED.mode || 'picker',
        results: []
      };

      try {
        const saved = localStorage.getItem(STORE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && Array.isArray(parsed.entries) && parsed.entries.length > 0) {
            state = Object.assign(state, parsed);
          }
        }
      } catch (e) {}

      function persist() {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
      }

      const canvas = document.getElementById('wheelCanvas');
      const ctx = canvas.getContext('2d');
      let rotation = -Math.PI / 2;
      let isSpinning = false;
      let autoSpin = false;
      let autoTimer = null;
      let teams = [];
      let nextTeamIdx = 0;
      let currentWinner = null;
      let audioCtx = null;

      function getAudio() {
        if (!state.soundEnabled) return null;
        if (!audioCtx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) audioCtx = new AC();
        }
        if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(function(){});
        return audioCtx;
      }

      function tickSound() {
        const c = getAudio();
        if (!c) return;
        const now = c.currentTime;
        const o = c.createOscillator();
        const g = c.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(640, now);
        o.frequency.exponentialRampToValueAtTime(140, now + 0.03);
        g.gain.setValueAtTime(0.2, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
        o.connect(g); g.connect(c.destination);
        o.start(now); o.stop(now + 0.04);
      }

      function winSound() {
        const c = getAudio();
        if (!c) return;
        const now = c.currentTime;
        [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
          const o = c.createOscillator();
          const g = c.createGain();
          const st = now + i * 0.075;
          o.type = 'triangle';
          o.frequency.setValueAtTime(f, st);
          g.gain.setValueAtTime(0.001, st);
          g.gain.linearRampToValueAtTime(0.18, st + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, st + 0.4);
          o.connect(g); g.connect(c.destination);
          o.start(st); o.stop(st + 0.42);
        });
      }

      function launchConfetti() {
        const cc = document.getElementById('confetti');
        const cctx = cc.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        cc.width = window.innerWidth * dpr;
        cc.height = window.innerHeight * dpr;
        cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const palette = ['#245308', '#F7B917', '#959F36', '#FCEB8C', '#DC2626', '#2563EB'];
        const parts = Array.from({ length: 85 }, function () {
          const a = Math.random() * Math.PI * 2;
          const sp = 3 + Math.random() * 8;
          return {
            x: window.innerWidth / 2, y: window.innerHeight * 0.35,
            vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 4,
            s: 6 + Math.random() * 5, c: palette[Math.floor(Math.random() * palette.length)],
            r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.2, al: 1
          };
        });
        let f = 0;
        function step() {
          f++;
          cctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
          let alive = false;
          parts.forEach(function (p) {
            p.x += p.vx; p.y += p.vy; p.vy += 0.24; p.r += p.vr;
            if (f > 50) p.al = Math.max(0, p.al - 0.025);
            if (p.al > 0 && p.y < window.innerHeight + 30) {
              alive = true;
              cctx.save();
              cctx.globalAlpha = p.al;
              cctx.translate(p.x, p.y);
              cctx.rotate(p.r);
              cctx.fillStyle = p.c;
              cctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
              cctx.restore();
            }
          });
          if (alive && f < 140) requestAnimationFrame(step);
          else cctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        }
        requestAnimationFrame(step);
      }

      function activeEntries() {
        return state.entries.filter(function (e) { return !e.hidden; });
      }

      function contrastColor(hex) {
        const clean = hex.replace('#', '');
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.52 ? '#fff' : '#161A14';
      }

      function winnerAt(rot) {
        const list = activeEntries();
        if (list.length === 0) return { idx: -1, item: null };
        const sa = (Math.PI * 2) / list.length;
        const rel = (((-Math.PI / 2 - rot) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const idx = Math.floor(rel / sa) % list.length;
        return { idx: idx, item: list[idx] };
      }

      function computeSize() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        if (w < 640) return Math.min(w - 28, h - 180, 380);
        if (w < 1024) return Math.min(w - 40, h - 200, 480);
        return Math.min(w - (state.mode === 'team' ? 780 : 440), h - 180, 580);
      }

      function drawWheel() {
        const size = Math.max(260, computeSize());
        const dpr = window.devicePixelRatio || 1;
        canvas.style.width = size + 'px';
        canvas.style.height = size + 'px';
        canvas.width = size * dpr;
        canvas.height = size * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, size, size);

        const cx = size / 2, cy = size / 2;
        const R = size * 0.465;
        const hubR = Math.max(32, R * 0.19);
        const list = activeEntries();

        if (list.length === 0) {
          ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
          ctx.fillStyle = '#CBD3C4'; ctx.fill();
        } else {
          const sa = (Math.PI * 2) / list.length;
          const fs = Math.max(8, Math.min(list.length <= 12 ? 17 : list.length <= 28 ? 13 : 10, R * 0.7 * sa * 0.6));
          for (let i = 0; i < list.length; i++) {
            const st = rotation + i * sa;
            const en = st + sa;
            const mid = st + sa / 2;
            const col = (list.length > 1 && i === list.length - 1 && list.length % state.colors.length === 1)
              ? state.colors[1] : state.colors[i % state.colors.length];

            ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, st, en); ctx.closePath();
            ctx.fillStyle = col; ctx.fill();

            ctx.save();
            ctx.translate(cx, cy);
            ctx.fillStyle = contrastColor(col);
            ctx.font = '600 ' + fs + 'px "Noto Sans Khmer", system-ui, sans-serif';
            ctx.textBaseline = 'middle';
            const pad = R * 0.92;
            let txt = list[i].label;
            const maxW = Math.max(30, pad - hubR - 14);
            while (ctx.measureText(txt).width > maxW && txt.length > 1) txt = txt.slice(0, -1);
            if (txt !== list[i].label) txt += '…';
            if (Math.cos(mid) >= 0) {
              ctx.rotate(mid); ctx.textAlign = 'right'; ctx.fillText(txt, pad, 0);
            } else {
              ctx.rotate(mid + Math.PI); ctx.textAlign = 'left'; ctx.fillText(txt, -pad, 0);
            }
            ctx.restore();
          }
        }

        // Top 12 o'clock indicator
        ctx.beginPath();
        ctx.moveTo(cx, cy - R + 8); ctx.lineTo(cx - 7, cy - R - 6); ctx.lineTo(cx + 7, cy - R - 6);
        ctx.closePath(); ctx.fillStyle = '#20231F'; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();

        // Center SPIN hub with upward teardrop
        ctx.save();
        ctx.translate(cx, cy);
        ctx.beginPath();
        const tipY = -(hubR + hubR * 0.42);
        const sd = -Math.PI / 2 + 0.42;
        const ed = -Math.PI / 2 - 0.42 + Math.PI * 2;
        ctx.arc(0, 0, hubR, sd, ed);
        ctx.quadraticCurveTo(-hubR * 0.36, -hubR * 0.92, 0, tipY);
        ctx.quadraticCurveTo(hubR * 0.36, -hubR * 0.92, Math.cos(sd) * hubR, Math.sin(sd) * hubR);
        ctx.closePath();
        ctx.fillStyle = '#1E201D'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = '700 ' + Math.max(12, Math.round(hubR * 0.36)) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(state.language === 'km' ? 'បង្វិល' : 'SPIN', 0, 1);
        ctx.restore();
      }

      function spinOnce() {
        const list = activeEntries();
        if (isSpinning || list.length === 0) return;
        isSpinning = true;
        if (state.mode === 'team') autoSpin = true;

        const pace = document.getElementById('paceSelect').value;
        const sec = state.mode === 'team' ? (pace === 'fast' ? 0.9 : pace === 'slow' ? 2.5 : 1.6) : state.spinDuration;
        const dur = sec * 1000;
        const startRot = rotation;
        const sa = (Math.PI * 2) / list.length;
        const targetIdx = Math.floor(Math.random() * list.length);
        const targetRel = targetIdx * sa + (0.15 + Math.random() * 0.7) * sa;
        const desiredMod = (((-Math.PI / 2 - targetRel) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const curMod = ((startRot % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        let delta = desiredMod - curMod;
        if (delta <= 0) delta += Math.PI * 2;
        const totalDelta = Math.max(2, Math.round(sec * 1.4)) * Math.PI * 2 + delta;
        const st = performance.now();
        let lastIdx = winnerAt(startRot).idx;

        function frame(now) {
          const t = Math.min(1, (now - st) / dur);
          const eased = 1 - Math.pow(1 - t, 4);
          rotation = startRot + totalDelta * eased;
          const cur = winnerAt(rotation);
          if (cur.idx !== lastIdx) {
            lastIdx = cur.idx;
            tickSound();
            if (cur.item) document.getElementById('ticker').textContent = cur.item.label;
          }
          drawWheel();
          if (t < 1) {
            requestAnimationFrame(frame);
          } else {
            isSpinning = false;
            const res = winnerAt(rotation);
            if (res.item) onFinishSpin(res.item);
          }
        }
        requestAnimationFrame(frame);
      }

      function onFinishSpin(item) {
        state.results.unshift({ label: item.label, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) });
        persist();
        renderResults();

        if (state.mode === 'team') {
          const tIdx = nextTeamIdx % teams.length;
          teams[tIdx].members.push(item.label);
          nextTeamIdx++;
          item.hidden = true;
          renderEntries();
          renderTeams();
          drawWheel();

          document.getElementById('spotTeam').textContent = teams[tIdx].name;
          document.getElementById('spotName').textContent = item.label;
          document.getElementById('spotlight').classList.add('show');

          const left = activeEntries().length;
          if (left === 0) {
            autoSpin = false;
            updateAutoBtn();
            winSound();
            launchConfetti();
            setTimeout(function () { document.getElementById('spotlight').classList.remove('show'); }, 1500);
            return;
          }
          if (autoSpin) {
            const pace = document.getElementById('paceSelect').value;
            const waitMs = pace === 'fast' ? 350 : pace === 'slow' ? 850 : 600;
            autoTimer = setTimeout(function () {
              document.getElementById('spotlight').classList.remove('show');
              if (autoSpin) spinOnce();
            }, waitMs);
          }
          return;
        }

        winSound();
        launchConfetti();
        currentWinner = item;
        document.getElementById('winText').textContent = item.label;
        document.getElementById('winnerModal').classList.add('open');
      }

      function initTeams() {
        const count = Number(document.getElementById('teamCountSelect').value) || 4;
        teams = Array.from({ length: count }, function (_, i) {
          return { name: (state.language === 'km' ? 'ក្រុម ' : 'Team ') + (i + 1), members: [] };
        });
        nextTeamIdx = 0;
        renderTeams();
      }

      function renderTeams() {
        const grid = document.getElementById('teamGrid');
        grid.innerHTML = '';
        const assigned = teams.reduce(function (sum, t) { return sum + t.members.length; }, 0);
        const progEl = document.getElementById('teamProgress');
        if (progEl) progEl.textContent = '· ' + assigned + '/' + state.entries.length;
        teams.forEach(function (t, i) {
          const card = document.createElement('div');
          card.className = 'team-card';
          const col = state.colors[i % state.colors.length];
          card.innerHTML = '<div class="team-card-head" style="background:' + col + '22"><span>' + t.name + '</span><span>' + t.members.length + '</span></div>';
          const ol = document.createElement('ol');
          ol.className = 'team-members';
          t.members.forEach(function (m) {
            const li = document.createElement('li');
            li.textContent = m;
            ol.appendChild(li);
          });
          card.appendChild(ol);
          grid.appendChild(card);
        });
      }

      function updateAutoBtn() {
        const b = document.getElementById('btnAutoTeams');
        b.textContent = autoSpin ? '⏸ ផ្អាក' : '▶ វិលអូតូដល់ចប់';
        b.className = autoSpin ? 'btn btn-danger' : 'btn btn-primary';
      }

      function renderEntries() {
        const listEl = document.getElementById('entryList');
        listEl.innerHTML = '';
        const active = activeEntries().length;
        document.getElementById('inCount').textContent = active;
        document.getElementById('countText').textContent = active + ' active';
        state.entries.forEach(function (e, i) {
          const row = document.createElement('div');
          row.className = 'row' + (e.hidden ? ' is-hidden' : '');
          const sw = document.createElement('span');
          sw.className = 'swatch';
          sw.style.background = state.colors[i % state.colors.length];
          const inp = document.createElement('input');
          inp.type = 'text';
          inp.value = e.label;
          inp.onchange = function () { e.label = inp.value; persist(); drawWheel(); };
          const eye = document.createElement('button');
          eye.type = 'button'; eye.className = 'icon-btn'; eye.textContent = e.hidden ? '🙈' : '👁';
          eye.onclick = function () { e.hidden = !e.hidden; persist(); renderEntries(); drawWheel(); };
          const del = document.createElement('button');
          del.type = 'button'; del.className = 'icon-btn'; del.textContent = '✕';
          del.onclick = function () { state.entries.splice(i, 1); persist(); renderEntries(); drawWheel(); };
          row.appendChild(sw); row.appendChild(inp); row.appendChild(eye); row.appendChild(del);
          listEl.appendChild(row);
        });
      }

      function renderResults() {
        document.getElementById('resCount').textContent = state.results.length;
        const el = document.getElementById('resultsList');
        el.innerHTML = '';
        state.results.forEach(function (r, idx) {
          const row = document.createElement('div');
          row.className = 'row';
          row.innerHTML = '<span style="font-size:12px;color:#64705B;width:28px;">#' + (state.results.length - idx) + '</span><span style="flex:1;font-weight:600;font-size:14px;">' + r.label.replace(/</g, '&lt;') + '</span><span style="font-size:11px;color:#64705B;">' + r.time + '</span>';
          el.appendChild(row);
        });
      }

      function syncModeUI() {
        const isTeam = state.mode === 'team';
        document.getElementById('modeTag').textContent = isTeam ? 'Team Picker Wheel (Offline)' : 'Picker Wheel (Offline)';
        document.getElementById('teamBoard').classList.toggle('show', isTeam);
        document.getElementById('stageArea').classList.toggle('team-mode', isTeam);
        document.getElementById('btnTeamMode').textContent = isTeam ? '🎡 កង់ធម្មតា' : '👥 ចែកក្រុម';
        if (isTeam && teams.length === 0) initTeams();
        drawWheel();
      }

      // Wire events
      document.getElementById('wheelTitle').value = state.title;
      document.getElementById('wheelTitle').oninput = function (e) { state.title = e.target.value; persist(); };
      canvas.onclick = spinOnce;
      document.getElementById('btnSound').onclick = function () {
        state.soundEnabled = !state.soundEnabled;
        this.textContent = state.soundEnabled ? '🔊 Sound' : '🔇 Muted';
        persist();
      };
      document.getElementById('btnLang').onclick = function () {
        state.language = state.language === 'km' ? 'en' : 'km';
        persist(); drawWheel();
      };
      document.getElementById('btnTeamMode').onclick = function () {
        clearTimeout(autoTimer); autoSpin = false;
        state.mode = state.mode === 'team' ? 'picker' : 'team';
        if (state.mode === 'picker') {
          state.entries.forEach(function (e) { e.hidden = false; });
          persist(); renderEntries(); syncModeUI(); updateAutoBtn();
        } else {
          state.entries.forEach(function (e) { e.hidden = false; });
          initTeams();
          persist(); renderEntries(); syncModeUI();
          if (activeEntries().length > 0) {
            autoSpin = true;
            updateAutoBtn();
            autoTimer = setTimeout(function () { if (autoSpin) spinOnce(); }, 180);
          } else {
            updateAutoBtn();
          }
        }
      };
      document.getElementById('teamCountSelect').onchange = function () { initTeams(); };
      document.getElementById('btnAutoTeams').onclick = function () {
        if (autoSpin) {
          clearTimeout(autoTimer); autoSpin = false; updateAutoBtn(); return;
        }
        if (activeEntries().length === 0) {
          state.entries.forEach(function (e) { e.hidden = false; });
          initTeams(); renderEntries(); drawWheel();
        }
        autoSpin = true; updateAutoBtn(); spinOnce();
      };
      document.getElementById('btnInstantTeams').onclick = function () {
        clearTimeout(autoTimer); autoSpin = false; updateAutoBtn();
        initTeams();
        const pool = state.entries.map(function (e) { e.hidden = false; return e.label; });
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
        }
        pool.forEach(function (name, idx) { teams[idx % teams.length].members.push(name); });
        renderEntries(); renderTeams(); drawWheel(); launchConfetti();
      };
      document.getElementById('btnCopyTeams').onclick = function () {
        const text = teams.map(function (t) {
          return t.name + ' (' + t.members.length + ')\\n' + t.members.map(function (m, i) { return '  ' + (i + 1) + '. ' + m; }).join('\\n');
        }).join('\\n\\n');
        navigator.clipboard && navigator.clipboard.writeText(text);
      };
      document.getElementById('btnResetTeams').onclick = function () {
        clearTimeout(autoTimer); autoSpin = false; updateAutoBtn();
        state.entries.forEach(function (e) { e.hidden = false; });
        initTeams(); renderEntries(); drawWheel();
      };

      document.getElementById('addForm').onsubmit = function (e) {
        e.preventDefault();
        const v = document.getElementById('addInput').value.trim();
        if (!v) return;
        state.entries.push({ id: String(Date.now()), label: v, hidden: false });
        document.getElementById('addInput').value = '';
        persist(); renderEntries(); drawWheel();
      };
      document.getElementById('btnShuffle').onclick = function () {
        for (let i = state.entries.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = state.entries[i]; state.entries[i] = state.entries[j]; state.entries[j] = tmp;
        }
        persist(); renderEntries(); drawWheel();
      };
      document.getElementById('btnSort').onclick = function () {
        state.entries.sort(function (a, b) { return a.label.localeCompare(b.label); });
        persist(); renderEntries(); drawWheel();
      };
      document.getElementById('btnShowAll').onclick = function () {
        state.entries.forEach(function (e) { e.hidden = false; });
        persist(); renderEntries(); drawWheel();
      };
      document.getElementById('btnClear').onclick = function () {
        state.entries = []; persist(); renderEntries(); drawWheel();
      };

      document.getElementById('tabInputs').onclick = function () {
        this.classList.add('active'); document.getElementById('tabResults').classList.remove('active');
        document.getElementById('inputsPane').style.display = 'flex';
        document.getElementById('resultsPane').style.display = 'none';
      };
      document.getElementById('tabResults').onclick = function () {
        this.classList.add('active'); document.getElementById('tabInputs').classList.remove('active');
        document.getElementById('inputsPane').style.display = 'none';
        document.getElementById('resultsPane').style.display = 'flex';
      };
      document.getElementById('btnClearResults').onclick = function () {
        state.results = []; persist(); renderResults();
      };
      document.getElementById('btnTogglePanel').onclick = function () {
        const p = document.getElementById('sidePanel');
        p.classList.toggle('hidden');
        this.textContent = p.classList.contains('hidden') ? 'Show Inputs' : 'Hide Inputs';
        drawWheel();
      };

      // Winner modal buttons
      document.getElementById('btnCloseWin').onclick = function () { document.getElementById('winnerModal').classList.remove('open'); };
      document.getElementById('btnHideWinner').onclick = function () {
        if (currentWinner) currentWinner.hidden = true;
        document.getElementById('winnerModal').classList.remove('open');
        persist(); renderEntries(); drawWheel();
      };
      document.getElementById('btnRemoveWinner').onclick = function () {
        if (currentWinner) state.entries = state.entries.filter(function (e) { return e !== currentWinner; });
        document.getElementById('winnerModal').classList.remove('open');
        persist(); renderEntries(); drawWheel();
      };
      document.getElementById('btnSpinAgain').onclick = function () {
        document.getElementById('winnerModal').classList.remove('open');
        spinOnce();
      };

      // Bulk modal
      document.getElementById('btnBulk').onclick = function () {
        document.getElementById('bulkText').value = state.entries.map(function (e) { return e.label; }).join('\\n');
        document.getElementById('bulkModal').classList.add('open');
      };
      document.getElementById('btnCloseBulk').onclick = document.getElementById('btnCancelBulk').onclick = function () {
        document.getElementById('bulkModal').classList.remove('open');
      };
      document.getElementById('btnApplyBulk').onclick = function () {
        const lines = document.getElementById('bulkText').value.split('\\n').map(function (s) { return s.trim(); }).filter(Boolean);
        state.entries = lines.map(function (l, i) { return { id: Date.now() + '-' + i, label: l, hidden: false }; });
        document.getElementById('bulkModal').classList.remove('open');
        persist(); renderEntries(); drawWheel();
      };

      // Quick Presets
      document.querySelectorAll('[data-preset]').forEach(function (btn) {
        btn.onclick = function () {
          const p = btn.getAttribute('data-preset');
          if (p === 'restore') state.entries = JSON.parse(JSON.stringify(SEED.entries));
          else if (p === 'yesno') state.entries = ['YES', 'NO', 'YES', 'NO', 'YES', 'NO'].map(function (l, i) { return { id: 'yn-' + i, label: l, hidden: false }; });
          else if (p === 'num20') state.entries = Array.from({ length: 20 }, function (_, i) { return { id: 'n-' + i, label: String(i + 1), hidden: false }; });
          else if (p === 'khmer') state.entries = 'ក ខ គ ឃ ង ច ឆ ជ ឈ ញ ដ ឋ ឌ ឍ ណ ត ថ ទ ធ ន ប ផ ព ភ ម យ រ ល វ ស ហ ឡ អ'.split(' ').map(function (l, i) { return { id: 'kh-' + i, label: l, hidden: false }; });
          else if (p === 'provinces') state.entries = ['ភ្នំពេញ','បន្ទាយមានជ័យ','បាត់ដំបង','កំពង់ចាម','កំពង់ឆ្នាំង','កំពង់ស្ពឺ','កំពង់ធំ','កំពត','កណ្តាល','កោះកុង','ក្រចេះ','មណ្ឌលគិរី','ព្រះវិហារ','ព្រៃវែង','ពោធិ៍សាត់','រតនគិរី','សៀមរាប','ព្រះសីហនុ','ស្ទឹងត្រែង','ស្វាយរៀង','តាកែវ','ឧត្តរមានជ័យ','កែប','ប៉ៃលិន','ត្បូងឃ្មុំ'].map(function (l, i) { return { id: 'pr-' + i, label: l, hidden: false }; });
          persist(); renderEntries(); drawWheel();
        };
      });

      window.addEventListener('resize', drawWheel);
      renderEntries();
      renderResults();
      syncModeUI();
    })();
  </script>
</body>
</html>`;
}
