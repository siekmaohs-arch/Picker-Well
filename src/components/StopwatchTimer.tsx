import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  Flag,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
} from 'lucide-react';
import { WheelSettings } from '../types/wheel';
import { playAlarmSound, playTickSound } from '../utils/audio';

const STORAGE_TIMER_PREFS_KEY = 'pw_timer_prefs_v1';

type TimerMode = 'down' | 'up';

interface LapRecord {
  index: number;
  splitMs: number;
  totalMs: number;
}

interface StopwatchTimerProps {
  settings: WheelSettings;
  onNotify: (msg: string) => void;
  onTimerFinished?: () => void;
}

const DEFAULT_PRESET_MINUTES = [1, 2, 3, 5, 10, 15, 20, 30, 45];

function formatClock(ms: number, showCentiseconds: boolean): { main: string; frac: string } {
  const safe = Math.max(0, ms);
  const totalSec = showCentiseconds ? Math.floor(safe / 1000) : Math.ceil(safe / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  const main = hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
  const frac = showCentiseconds ? `.${pad(Math.floor((safe % 1000) / 10))}` : '';
  return { main, frac };
}

export const StopwatchTimer: React.FC<StopwatchTimerProps> = ({
  settings,
  onNotify,
  onTimerFinished,
}) => {
  const isKm = settings.language === 'km';

  const savedPrefs = useMemo(() => {
    try {
      const raw = localStorage.getItem(STORAGE_TIMER_PREFS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore storage read errors
    }
    return null;
  }, []);

  const [mode, setMode] = useState<TimerMode>(savedPrefs?.mode === 'up' ? 'up' : 'down');
  const [hoursInput, setHoursInput] = useState<number>(savedPrefs?.hours ?? 0);
  const [minutesInput, setMinutesInput] = useState<number>(savedPrefs?.minutes ?? 5);
  const [secondsInput, setSecondsInput] = useState<number>(savedPrefs?.seconds ?? 0);
  const [upAlertMinutes, setUpAlertMinutes] = useState<number>(savedPrefs?.upAlertMinutes ?? 0);
  const [activityLabel, setActivityLabel] = useState<string>(savedPrefs?.activityLabel ?? '');
  const [darkBoard, setDarkBoard] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [presetMinutes, setPresetMinutes] = useState<number[]>(
    Array.isArray(savedPrefs?.presetMinutes) && savedPrefs.presetMinutes.length > 0
      ? savedPrefs.presetMinutes
      : DEFAULT_PRESET_MINUTES
  );
  const [customPresetInput, setCustomPresetInput] = useState<string>('');

  // High-precision runtime state
  const initialTargetMs = Math.max(
    1000,
    (hoursInput * 3600 + minutesInput * 60 + secondsInput) * 1000
  );
  const [targetMs, setTargetMs] = useState<number>(initialTargetMs);
  const [displayMs, setDisplayMs] = useState<number>(mode === 'down' ? initialTargetMs : 0);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isFinished, setIsFinished] = useState<boolean>(false);
  const [laps, setLaps] = useState<LapRecord[]>([]);

  // Drift-free timestamp refs
  const runningRef = useRef<boolean>(false);
  const startedAtRef = useRef<number>(0);
  const accumulatedMsRef = useRef<number>(0);
  const targetMsRef = useRef<number>(targetMs);
  targetMsRef.current = targetMs;
  const modeRef = useRef<TimerMode>(mode);
  modeRef.current = mode;
  const lastSecondTickRef = useRef<number | null>(null);
  const upAlertFiredRef = useRef<boolean>(false);
  const rafRef = useRef<number | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const upAlertMinRef = useRef(upAlertMinutes);
  upAlertMinRef.current = upAlertMinutes;
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;
  const onFinishedRef = useRef(onTimerFinished);
  onFinishedRef.current = onTimerFinished;

  // Save user preferences offline
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_TIMER_PREFS_KEY,
        JSON.stringify({
          mode,
          hours: hoursInput,
          minutes: minutesInput,
          seconds: secondsInput,
          upAlertMinutes,
          activityLabel,
          presetMinutes,
        })
      );
    } catch {
      // Ignore quota
    }
  }, [activityLabel, hoursInput, minutesInput, mode, presetMinutes, secondsInput, upAlertMinutes]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const tick = useCallback(() => {
    if (!runningRef.current) return;
    const elapsed = accumulatedMsRef.current + (performance.now() - startedAtRef.current);

    if (modeRef.current === 'down') {
      const remaining = Math.max(0, targetMsRef.current - elapsed);
      setDisplayMs(remaining);

      // Gentle tick sound on final 5 seconds
      const secLeft = Math.ceil(remaining / 1000);
      if (
        soundEnabledRef.current &&
        secLeft > 0 &&
        secLeft <= 5 &&
        lastSecondTickRef.current !== secLeft
      ) {
        lastSecondTickRef.current = secLeft;
        playTickSound(settingsRef.current.soundPreset, settingsRef.current.soundVolume * 0.75);
      }

      if (remaining <= 0) {
        runningRef.current = false;
        accumulatedMsRef.current = targetMsRef.current;
        setIsRunning(false);
        setIsFinished(true);
        setDisplayMs(0);
        if (soundEnabledRef.current) {
          playAlarmSound(settingsRef.current.soundPreset, settingsRef.current.soundVolume);
        }
        onFinishedRef.current?.();
        onNotifyRef.current(isKm ? 'អស់ម៉ោងហើយ!' : "Time's up!");
        return;
      }
    } else {
      setDisplayMs(elapsed);
      const alertMs = upAlertMinRef.current * 60 * 1000;
      if (alertMs > 0 && !upAlertFiredRef.current && elapsed >= alertMs) {
        upAlertFiredRef.current = true;
        setIsFinished(true);
        if (soundEnabledRef.current) {
          playAlarmSound(settingsRef.current.soundPreset, settingsRef.current.soundVolume);
        }
        onFinishedRef.current?.();
        onNotifyRef.current(
          isKm
            ? `គ្រប់ ${upAlertMinRef.current} នាទីហើយ!`
            : `Reached ${upAlertMinRef.current} min target!`
        );
      }
    }

    rafRef.current = window.requestAnimationFrame(tick);
  }, [isKm]);

  useEffect(() => {
    return () => stopLoop();
  }, [stopLoop]);

  const applyCustomDuration = useCallback(
    (h: number, m: number, s: number) => {
      const safeH = Math.max(0, Math.min(23, Math.floor(h || 0)));
      const safeM = Math.max(0, Math.min(180, Math.floor(m || 0)));
      const safeS = Math.max(0, Math.min(59, Math.floor(s || 0)));
      setHoursInput(safeH);
      setMinutesInput(safeM);
      setSecondsInput(safeS);
      const total = Math.max(1000, (safeH * 3600 + safeM * 60 + safeS) * 1000);
      setTargetMs(total);
      targetMsRef.current = total;
      if (!runningRef.current) {
        accumulatedMsRef.current = 0;
        lastSecondTickRef.current = null;
        setIsFinished(false);
        if (modeRef.current === 'down') {
          setDisplayMs(total);
        }
      }
    },
    []
  );

  const handleSetPresetMinutes = useCallback(
    (mins: number) => {
      stopLoop();
      runningRef.current = false;
      setIsRunning(false);
      setIsFinished(false);
      accumulatedMsRef.current = 0;
      lastSecondTickRef.current = null;
      const hrs = Math.floor(mins / 60);
      const remMins = mins % 60;
      setHoursInput(hrs);
      setMinutesInput(remMins);
      setSecondsInput(0);
      const total = mins * 60 * 1000;
      setTargetMs(total);
      targetMsRef.current = total;
      if (modeRef.current === 'down') {
        setDisplayMs(total);
      } else {
        setUpAlertMinutes(mins);
        upAlertFiredRef.current = false;
      }
    },
    [stopLoop]
  );

  const handleSwitchMode = useCallback(
    (nextMode: TimerMode) => {
      if (nextMode === mode) return;
      stopLoop();
      runningRef.current = false;
      setIsRunning(false);
      setIsFinished(false);
      accumulatedMsRef.current = 0;
      lastSecondTickRef.current = null;
      upAlertFiredRef.current = false;
      setMode(nextMode);
      modeRef.current = nextMode;
      setLaps([]);
      if (nextMode === 'down') {
        const total = Math.max(1000, (hoursInput * 3600 + minutesInput * 60 + secondsInput) * 1000);
        setTargetMs(total);
        targetMsRef.current = total;
        setDisplayMs(total);
      } else {
        setDisplayMs(0);
      }
    },
    [hoursInput, minutesInput, mode, secondsInput, stopLoop]
  );

  const handleStartPause = useCallback(() => {
    if (runningRef.current) {
      // Pause
      accumulatedMsRef.current += performance.now() - startedAtRef.current;
      runningRef.current = false;
      stopLoop();
      setIsRunning(false);
      return;
    }

    // Starting fresh if countdown finished
    if (modeRef.current === 'down' && accumulatedMsRef.current >= targetMsRef.current) {
      accumulatedMsRef.current = 0;
      lastSecondTickRef.current = null;
      setDisplayMs(targetMsRef.current);
    }

    setIsFinished(false);
    startedAtRef.current = performance.now();
    runningRef.current = true;
    setIsRunning(true);
    if (soundEnabledRef.current) {
      playTickSound(settingsRef.current.soundPreset, settingsRef.current.soundVolume * 0.55);
    }
    rafRef.current = window.requestAnimationFrame(tick);
  }, [stopLoop, tick]);

  const handleReset = useCallback(() => {
    stopLoop();
    runningRef.current = false;
    accumulatedMsRef.current = 0;
    lastSecondTickRef.current = null;
    upAlertFiredRef.current = false;
    setIsRunning(false);
    setIsFinished(false);
    setLaps([]);
    if (modeRef.current === 'down') {
      setDisplayMs(targetMsRef.current);
    } else {
      setDisplayMs(0);
    }
  }, [stopLoop]);

  const handleAddOneMinute = useCallback(() => {
    if (modeRef.current === 'down') {
      const bonus = 60 * 1000;
      const nextTarget = targetMsRef.current + bonus;
      targetMsRef.current = nextTarget;
      setTargetMs(nextTarget);
      const totalMins = Math.floor(nextTarget / 60000);
      setHoursInput(Math.floor(totalMins / 60));
      setMinutesInput(totalMins % 60);
      setSecondsInput(Math.floor((nextTarget % 60000) / 1000));
      setIsFinished(false);
      if (!runningRef.current) {
        const elapsed = accumulatedMsRef.current;
        setDisplayMs(Math.max(0, nextTarget - elapsed));
      }
      onNotify(isKm ? 'បានបន្ថែម +1 នាទី!' : 'Added +1 minute!');
    } else {
      setUpAlertMinutes((prev) => prev + 1);
      upAlertFiredRef.current = false;
      setIsFinished(false);
    }
  }, [isKm, onNotify]);

  const handleRecordLap = useCallback(() => {
    if (modeRef.current !== 'up') return;
    const total = runningRef.current
      ? accumulatedMsRef.current + (performance.now() - startedAtRef.current)
      : accumulatedMsRef.current;
    if (total <= 0) return;
    setLaps((prev) => {
      const prevTotal = prev.length > 0 ? prev[0].totalMs : 0;
      return [
        {
          index: prev.length + 1,
          splitMs: Math.max(0, total - prevTotal),
          totalMs: total,
        },
        ...prev,
      ];
    });
    if (soundEnabledRef.current) {
      playTickSound(settingsRef.current.soundPreset, settingsRef.current.soundVolume * 0.5);
    }
  }, []);

  const handleAddCustomPreset = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseInt(customPresetInput, 10);
    if (!Number.isFinite(val) || val <= 0 || val > 180) return;
    setPresetMinutes((prev) => {
      if (prev.includes(val)) return prev;
      return [...prev, val].sort((a, b) => a - b);
    });
    setCustomPresetInput('');
    handleSetPresetMinutes(val);
  };

  // Keyboard shortcuts: Space (Start/Pause), R (Reset), L (Lap in Count Up mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleStartPause();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleReset();
      } else if ((e.key === 'l' || e.key === 'L') && modeRef.current === 'up') {
        e.preventDefault();
        handleRecordLap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRecordLap, handleReset, handleStartPause]);

  // Visual progress ring calculation
  const radius = 128;
  const circumference = 2 * Math.PI * radius;
  let progressRatio = 0;
  if (mode === 'down') {
    progressRatio = targetMs > 0 ? Math.max(0, Math.min(1, displayMs / targetMs)) : 0;
  } else if (upAlertMinutes > 0) {
    progressRatio = Math.max(0, Math.min(1, displayMs / (upAlertMinutes * 60 * 1000)));
  } else {
    // Smooth 60-second sweep when counting up without a target
    progressRatio = (displayMs % 60000) / 60000;
  }
  const strokeDashoffset = circumference * (1 - progressRatio);

  const isWarning = mode === 'down' && !isFinished && targetMs > 0 && displayMs <= targetMs * 0.25 && displayMs > 10000;
  const isCritical = mode === 'down' && (isFinished || (displayMs > 0 && displayMs <= 10000));

  const ringColor = isCritical
    ? '#DC2626'
    : isWarning
      ? '#D97706'
      : mode === 'up'
        ? '#0E7490'
        : '#245308';

  const statusLabel = isFinished
    ? isKm
      ? mode === 'down'
        ? 'អស់ម៉ោងហើយ!'
        : `គ្រប់ ${upAlertMinutes} នាទីហើយ!`
      : mode === 'down'
        ? "Time's up!"
        : `Reached ${upAlertMinutes} min!`
    : isRunning
      ? isCritical
        ? isKm
          ? 'ជិតអស់ម៉ោង!'
          : 'Final seconds!'
        : isWarning
          ? isKm
            ? 'នៅសល់តិច'
            : 'Running low'
          : isKm
            ? mode === 'down'
              ? 'កំពុងរាប់ថយក្រោយ'
              : 'កំពុងរាប់ឡើង'
            : mode === 'down'
              ? 'Counting down'
              : 'Counting up'
      : isKm
        ? 'រួចរាល់'
        : 'Ready';

  const { main, frac } = formatClock(displayMs, mode === 'up');

  return (
    <div className="w-full max-w-4xl flex flex-col gap-4">
      {/* Top Mode & Utility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-[#CED7C6] rounded-lg">
          <button
            type="button"
            onClick={() => handleSwitchMode('down')}
            className={`min-h-[40px] px-4 py-1.5 text-sm font-semibold rounded-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              mode === 'down'
                ? 'bg-[#245308] text-white shadow-sm'
                : 'text-[#2B3325] hover:text-[#181C16]'
            }`}
          >
            <ArrowDown className="w-4 h-4" />
            <span>{isKm ? 'រាប់ថយក្រោយ (Down)' : 'Count Down'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchMode('up')}
            className={`min-h-[40px] px-4 py-1.5 text-sm font-semibold rounded-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              mode === 'up'
                ? 'bg-[#0E4D64] text-white shadow-sm'
                : 'text-[#2B3325] hover:text-[#181C16]'
            }`}
          >
            <ArrowUp className="w-4 h-4" />
            <span>{isKm ? 'រាប់ឡើង (Up)' : 'Count Up'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded border flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              soundEnabled
                ? 'bg-white text-[#245308] border-[#96A38C]'
                : 'bg-[#EEF2EA] text-[#64705B] border-[#CBD3C4]'
            }`}
          >
            {soundEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
            <span>{isKm ? 'សំឡេងរោទ៍' : 'Alarm'}</span>
          </button>

          <button
            type="button"
            onClick={() => playAlarmSound(settings.soundPreset, settings.soundVolume)}
            className="min-h-[40px] px-3 py-1.5 text-xs font-semibold bg-white hover:bg-[#F7FAF4] text-[#37412F] border border-[#96A38C] rounded cursor-pointer whitespace-nowrap"
          >
            {isKm ? 'សាកល្បងសំឡេង' : 'Test Bell'}
          </button>

          <button
            type="button"
            onClick={() => setDarkBoard((v) => !v)}
            className="min-h-[40px] px-3 py-1.5 text-xs font-semibold bg-white hover:bg-[#F7FAF4] text-[#1E231B] border border-[#96A38C] rounded flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {darkBoard ? <Sun className="w-4 h-4 text-[#D97706]" /> : <Moon className="w-4 h-4 text-[#37412F]" />}
            <span>{darkBoard ? (isKm ? 'ផ្ទៃស' : 'Light') : (isKm ? 'ក្តារខៀន' : 'Dark')}</span>
          </button>
        </div>
      </div>

      {/* Main Projector Clock Stage */}
      <div
        className={`rounded-2xl border p-6 sm:p-8 flex flex-col items-center gap-5 transition-colors ${
          darkBoard
            ? 'bg-[#141D18] border-[#2C3B32] text-[#F4F7F5]'
            : 'bg-white border-[#CBD3C4] text-[#181C16]'
        } ${isFinished ? 'ring-2 ring-[#DC2626]' : ''}`}
      >
        {/* Optional Editable Activity Label */}
        <input
          type="text"
          value={activityLabel}
          onChange={(e) => setActivityLabel(e.target.value)}
          placeholder={
            isKm
              ? 'ចំណងជើងសកម្មភាព (ឧ. ពិភាក្សាក្រុម ៥ នាទី)...'
              : 'Activity title (e.g., Group Discussion)...'
          }
          className={`w-full max-w-md text-center text-base sm:text-lg font-semibold bg-transparent border-b border-transparent focus:border-[#245308] focus:outline-none py-1 px-2 ${
            darkBoard ? 'placeholder:text-[#7F9487] text-white' : 'placeholder:text-[#86917E] text-[#181C16]'
          }`}
        />

        {/* Circular SVG Progress Ring + Giant Digits */}
        <div className="relative w-[280px] h-[280px] sm:w-[310px] sm:h-[310px] flex items-center justify-center">
          <svg
            className="w-full h-full -rotate-90"
            viewBox="0 0 300 300"
            aria-hidden="true"
          >
            <circle
              cx="150"
              cy="150"
              r={radius}
              fill="none"
              stroke={darkBoard ? 'rgba(255,255,255,0.1)' : '#E7ECE2'}
              strokeWidth="12"
            />
            <circle
              cx="150"
              cy="150"
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset,stroke] duration-150"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center select-none">
            <span
              className="text-xs sm:text-sm font-semibold mb-1 tracking-wide"
              style={{ color: isCritical ? (darkBoard ? '#FCA5A5' : '#DC2626') : isWarning ? (darkBoard ? '#FCD34D' : '#B45309') : darkBoard ? '#A7B8AE' : '#55614C' }}
            >
              {statusLabel}
            </span>
            <div className="font-mono-num font-bold tracking-tight flex items-baseline justify-center">
              <span
                className="leading-none"
                style={{ fontSize: main.length > 5 ? 'clamp(2.35rem, 6.2vw, 3.25rem)' : 'clamp(3rem, 7.5vw, 4.1rem)' }}
              >
                {main}
              </span>
              {frac && (
                <span className={`text-xl sm:text-2xl font-semibold ml-0.5 ${darkBoard ? 'text-[#9DB0A5]' : 'text-[#64705B]'}`}>
                  {frac}
                </span>
              )}
            </div>
            {mode === 'up' && upAlertMinutes > 0 && (
              <span className={`mt-1.5 text-xs font-mono-num ${darkBoard ? 'text-[#9DB0A5]' : 'text-[#64705B]'}`}>
                {isKm ? `គោលដៅ: ${upAlertMinutes} នាទី` : `Target: ${upAlertMinutes} min`}
              </span>
            )}
          </div>
        </div>

        {/* Primary Playback Actions */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleStartPause}
            className={`min-h-[46px] px-7 py-2.5 rounded-lg font-semibold text-base flex items-center gap-2 cursor-pointer whitespace-nowrap shadow-sm transition-colors ${
              isRunning
                ? 'bg-[#D97706] hover:bg-[#B45309] text-white'
                : mode === 'up'
                  ? 'bg-[#0E4D64] hover:bg-[#0A3A4C] text-white'
                  : 'bg-[#245308] hover:bg-[#1B4006] text-white'
            }`}
          >
            {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            <span>
              {isRunning
                ? isKm
                  ? 'ផ្អាក'
                  : 'Pause'
                : isKm
                  ? 'ចាប់ផ្តើម'
                  : 'Start'}
            </span>
          </button>

          {mode === 'up' && (
            <button
              type="button"
              onClick={handleRecordLap}
              disabled={displayMs <= 0}
              className="min-h-[46px] px-5 py-2.5 rounded-lg font-semibold text-sm bg-[#F7B917] hover:bg-[#eab015] disabled:opacity-45 text-[#181C16] border border-[#D99F0E] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Flag className="w-4 h-4" />
              <span>{isKm ? 'កត់ជុំ (Lap)' : 'Lap'}</span>
            </button>
          )}

          {mode === 'down' && (
            <button
              type="button"
              onClick={handleAddOneMinute}
              className="min-h-[46px] px-4 py-2.5 rounded-lg font-semibold text-sm bg-[#EEF3E8] hover:bg-[#E1EBD8] text-[#245308] border border-[#B5C4A7] flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{isKm ? '1 នាទី' : '1 min'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            className="min-h-[46px] px-5 py-2.5 rounded-lg font-semibold text-sm bg-[#F2F5EE] hover:bg-[#E4EBDC] text-[#1E231B] border border-[#CBD3C4] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{isKm ? 'កំណត់ឡើងវិញ' : 'Reset'}</span>
          </button>
        </div>

        <p className={`text-xs ${darkBoard ? 'text-[#9DB0A5]' : 'text-[#64705B]'}`}>
          {isKm
            ? mode === 'up'
              ? 'ចុច Space ដើម្បីចាប់ផ្តើម/ផ្អាក · L កត់ជុំ · R កំណត់ឡើងវិញ'
              : 'ចុច Space ដើម្បីចាប់ផ្តើម/ផ្អាក · R កំណត់ឡើងវិញ'
            : mode === 'up'
              ? 'Space: Start/Pause · L: Lap · R: Reset'
              : 'Space: Start/Pause · R: Reset'}
        </p>
      </div>

      {/* Custom Minutes Setter & Presets Panel */}
      <div className="bg-white border border-[#CBD3C4] rounded-xl p-4 sm:p-5 space-y-4">
        {mode === 'down' ? (
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-2.5">
              <label className="block">
                <span className="text-xs font-medium text-[#4C5744]">
                  {isKm ? 'ម៉ោង (Hours)' : 'Hours'}
                </span>
                <input
                  type="number"
                  min={0}
                  max={23}
                  disabled={isRunning}
                  value={hoursInput}
                  onChange={(e) => applyCustomDuration(Number(e.target.value), minutesInput, secondsInput)}
                  className="mt-1 w-20 px-3 py-2 text-base font-mono-num font-semibold text-center bg-[#F8FAF6] border border-[#CBD3C4] rounded-md focus:outline-none focus:border-[#245308] disabled:opacity-50"
                />
              </label>

              <span className="pb-2.5 font-mono-num font-bold text-[#64705B]">:</span>

              <label className="block">
                <span className="text-xs font-medium text-[#4C5744]">
                  {isKm ? 'នាទី (Minutes)' : 'Minutes'}
                </span>
                <input
                  type="number"
                  min={0}
                  max={180}
                  disabled={isRunning}
                  value={minutesInput}
                  onChange={(e) => applyCustomDuration(hoursInput, Number(e.target.value), secondsInput)}
                  className="mt-1 w-24 px-3 py-2 text-base font-mono-num font-semibold text-center bg-[#F8FAF6] border-2 border-[#245308] rounded-md focus:outline-none disabled:opacity-50"
                />
              </label>

              <span className="pb-2.5 font-mono-num font-bold text-[#64705B]">:</span>

              <label className="block">
                <span className="text-xs font-medium text-[#4C5744]">
                  {isKm ? 'វិនាទី (Seconds)' : 'Seconds'}
                </span>
                <input
                  type="number"
                  min={0}
                  max={59}
                  disabled={isRunning}
                  value={secondsInput}
                  onChange={(e) => applyCustomDuration(hoursInput, minutesInput, Number(e.target.value))}
                  className="mt-1 w-20 px-3 py-2 text-base font-mono-num font-semibold text-center bg-[#F8FAF6] border border-[#CBD3C4] rounded-md focus:outline-none focus:border-[#245308] disabled:opacity-50"
                />
              </label>
            </div>

            <form onSubmit={handleAddCustomPreset} className="flex items-end gap-2">
              <label className="block">
                <span className="text-xs font-medium text-[#4C5744]">
                  {isKm ? 'បន្ថែមប៊ូតុងនាទី' : 'Add Quick Preset (min)'}
                </span>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={customPresetInput}
                  onChange={(e) => setCustomPresetInput(e.target.value)}
                  placeholder="ឧ. 7"
                  className="mt-1 w-24 px-3 py-2 text-sm font-mono-num bg-[#F8FAF6] border border-[#CBD3C4] rounded-md focus:outline-none focus:border-[#245308]"
                />
              </label>
              <button
                type="submit"
                className="min-h-[40px] px-3.5 py-2 text-xs font-semibold bg-[#245308] hover:bg-[#1B4006] text-white rounded-md cursor-pointer whitespace-nowrap"
              >
                {isKm ? 'រក្សាទុក' : 'Save'}
              </button>
            </form>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2.5 text-sm font-medium text-[#37412F]">
              <span>{isKm ? 'រោទ៍សំឡេងពេលគ្រប់ (នាទី)៖' : 'Alert chime after (minutes):'}</span>
              <input
                type="number"
                min={0}
                max={180}
                value={upAlertMinutes}
                onChange={(e) => {
                  const v = Math.max(0, Math.min(180, Math.floor(Number(e.target.value) || 0)));
                  setUpAlertMinutes(v);
                  upAlertFiredRef.current = false;
                  setIsFinished(false);
                }}
                className="w-20 px-2.5 py-1.5 text-sm font-mono-num font-semibold text-center bg-[#F8FAF6] border border-[#CBD3C4] rounded-md focus:outline-none focus:border-[#0E4D64]"
              />
              <span className="text-xs text-[#64705B]">
                {upAlertMinutes === 0
                  ? isKm
                    ? '(0 = មិនកំណត់)'
                    : '(0 = no limit)'
                  : isKm
                    ? 'នាទី'
                    : 'min'}
              </span>
            </label>
          </div>
        )}

        {/* Quick Minute Presets Row */}
        <div className="pt-3 border-t border-[#E5EAE0] flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#55614C] mr-1">
            {isKm ? 'ជ្រើសនាទីរហ័ស៖' : 'Quick minutes:'}
          </span>
          {presetMinutes.map((mins) => {
            const isSelected =
              mode === 'down'
                ? targetMs === mins * 60 * 1000
                : upAlertMinutes === mins;
            return (
              <div key={mins} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => handleSetPresetMinutes(mins)}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold font-mono-num rounded-md border cursor-pointer whitespace-nowrap transition-colors ${
                    isSelected
                      ? 'bg-[#F7B917] text-[#181C16] border-[#D99F0E]'
                      : 'bg-[#F2F5EE] hover:bg-[#E4EBDC] text-[#2F3929] border-[#CBD3C4]'
                  }`}
                >
                  {mins} {isKm ? 'នាទី' : 'm'}
                </button>
                {!DEFAULT_PRESET_MINUTES.includes(mins) && (
                  <button
                    type="button"
                    onClick={() =>
                      setPresetMinutes((prev) => prev.filter((item) => item !== mins))
                    }
                    title={isKm ? 'លុបប៊ូតុង' : 'Remove preset'}
                    className="ml-0.5 p-1 text-[#991B1B] hover:bg-red-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Lap Records Table (Count Up Mode) */}
      {mode === 'up' && laps.length > 0 && (
        <div className="bg-white border border-[#CBD3C4] rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 bg-[#FAFBF9] border-b border-[#E5EAE0] flex items-center justify-between">
            <span className="text-xs font-semibold text-[#37412F]">
              {isKm ? `កំណត់ត្រាជុំ (${laps.length})` : `Recorded Laps (${laps.length})`}
            </span>
            <button
              type="button"
              onClick={() => setLaps([])}
              className="text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
            >
              {isKm ? 'លុបទាំងអស់' : 'Clear'}
            </button>
          </div>
          <div className="max-h-56 overflow-y-auto pw-scroll divide-y divide-[#EEF1EB]">
            {laps.map((lap) => {
              const splitFmt = formatClock(lap.splitMs, true);
              const totalFmt = formatClock(lap.totalMs, true);
              return (
                <div
                  key={lap.index}
                  className="px-4 py-2.5 grid grid-cols-3 text-sm items-center font-mono-num"
                >
                  <span className="font-semibold text-[#55614C]">
                    #{lap.index}
                  </span>
                  <span className="text-center text-[#0E4D64] font-semibold">
                    +{splitFmt.main}
                    {splitFmt.frac}
                  </span>
                  <span className="text-right text-[#181C16]">
                    {totalFmt.main}
                    {totalFmt.frac}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
