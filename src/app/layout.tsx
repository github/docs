<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Command Center — Personal Productivity Dashboard</title>
  <!-- Tailwind CSS -->
  <script src="https://cdn.tailwindcss.com"></script>
  <!-- Inter & Plus Jakarta Sans Fonts -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Plus+Jakarta+Sans:wght@500;600;700;800&family=JetBrains+Mono:wght@400;600;700&display=swap" rel="stylesheet">
  <script>
    tailwind.config = {
      darkMode: 'class',
      theme: {
        extend: {
          fontFamily: {
            sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
            mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
          },
          colors: {
            slatebg: '#050811',
          }
        }
      }
    }
  </script>
  <style>
    /* Dynamic Theme Accent Variables */
    :root {
      --accent-1: #06b6d4;       /* Primary accent (default: Cyber Cyan) */
      --accent-2: #6366f1;       /* Secondary accent */
      --accent-glow: rgba(6, 182, 212, 0.22);
      --accent-soft: rgba(6, 182, 212, 0.12);
      --accent-border: rgba(6, 182, 212, 0.35);
      --accent-text: #67e8f9;
    }

    body[data-theme="violet"] {
      --accent-1: #a855f7;
      --accent-2: #ec4899;
      --accent-glow: rgba(168, 85, 247, 0.24);
      --accent-soft: rgba(168, 85, 247, 0.14);
      --accent-border: rgba(168, 85, 247, 0.38);
      --accent-text: #d8b4fe;
    }

    body[data-theme="emerald"] {
      --accent-1: #10b981;
      --accent-2: #06b6d4;
      --accent-glow: rgba(16, 185, 129, 0.22);
      --accent-soft: rgba(16, 185, 129, 0.13);
      --accent-border: rgba(16, 185, 129, 0.38);
      --accent-text: #6ee7b7;
    }

    body[data-theme="gold"] {
      --accent-1: #f59e0b;
      --accent-2: #f43f5e;
      --accent-glow: rgba(245, 158, 11, 0.22);
      --accent-soft: rgba(245, 158, 11, 0.13);
      --accent-border: rgba(245, 158, 11, 0.38);
      --accent-text: #fcd34d;
    }

    /* Ultra-sleek dark obsidian background */
    body {
      background-color: #050811;
      color: #f1f5f9;
      min-height: 100vh;
      overflow-x: hidden;
      position: relative;
    }

    /* Animated Aurora Mesh Background */
    .aurora-bg {
      position: fixed;
      inset: 0;
      z-index: -1;
      overflow: hidden;
      pointer-events: none;
      background:
        radial-gradient(circle at 50% 0%, rgba(15, 23, 42, 0.9), #050811 70%);
    }

    .aurora-orb {
      position: absolute;
      border-radius: 9999px;
      filter: blur(110px);
      opacity: 0.42;
      will-change: transform;
      animation: auroraFloat 22s ease-in-out infinite alternate;
    }

    .aurora-orb-1 {
      width: 52vw;
      height: 52vw;
      max-width: 680px;
      max-height: 680px;
      top: -18%;
      left: -10%;
      background: radial-gradient(circle, var(--accent-1) 0%, transparent 70%);
    }

    .aurora-orb-2 {
      width: 48vw;
      height: 48vw;
      max-width: 620px;
      max-height: 620px;
      top: 5%;
      right: -12%;
      background: radial-gradient(circle, var(--accent-2) 0%, transparent 70%);
      animation-duration: 26s;
      animation-delay: -6s;
    }

    .aurora-orb-3 {
      width: 44vw;
      height: 44vw;
      max-width: 560px;
      max-height: 560px;
      bottom: -18%;
      left: 28%;
      background: radial-gradient(circle, rgba(30, 58, 138, 0.55) 0%, transparent 70%);
      animation-duration: 30s;
      animation-delay: -12s;
    }

    @keyframes auroraFloat {
      0%   { transform: translate3d(0, 0, 0) scale(1); }
      50%  { transform: translate3d(4%, 6%, 0) scale(1.06); }
      100% { transform: translate3d(-4%, 2%, 0) scale(0.96); }
    }

    /* Subtle dot grid texture overlay */
    .bg-grid-overlay {
      position: fixed;
      inset: 0;
      z-index: -1;
      pointer-events: none;
      background-image: radial-gradient(rgba(148, 163, 184, 0.08) 1px, transparent 1px);
      background-size: 28px 28px;
      mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 0.55), transparent 90%);
      -webkit-mask-image: linear-gradient(to bottom, rgba(0, 0, 0, 0.55), transparent 90%);
    }

    /* Obsidian Glassmorphism Card Styling */
    .glass-card {
      background: linear-gradient(145deg, rgba(15, 23, 42, 0.62) 0%, rgba(9, 13, 24, 0.72) 100%);
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
      border: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow:
        0 20px 45px -15px rgba(0, 0, 0, 0.65),
        inset 0 1px 0 0 rgba(255, 255, 255, 0.08),
        inset 0 -1px 0 0 rgba(255, 255, 255, 0.02);
      transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.3s ease, box-shadow 0.3s ease;
    }

    .glass-card:hover {
      border-color: var(--accent-border);
      box-shadow:
        0 24px 50px -15px rgba(0, 0, 0, 0.78),
        0 0 32px -8px var(--accent-glow),
        inset 0 1px 0 0 rgba(255, 255, 255, 0.12);
    }

    /* Accent utility helpers */
    .accent-gradient-bg {
      background: linear-gradient(135deg, var(--accent-1), var(--accent-2));
    }

    .accent-gradient-text {
      background: linear-gradient(135deg, #ffffff 15%, var(--accent-text) 65%, #e2e8f0 100%);
      -webkit-background-clip: text;
      background-clip: text;
      color: transparent;
    }

    .accent-pill {
      background-color: var(--accent-soft);
      border-color: var(--accent-border);
      color: var(--accent-text);
    }

    .accent-ring-glow {
      filter: drop-shadow(0 0 10px var(--accent-glow));
    }

    .accent-shadow {
      box-shadow: 0 10px 25px -8px var(--accent-glow);
    }

    /* Custom Scrollbar */
    ::-webkit-scrollbar {
      width: 5px;
      height: 5px;
    }
    ::-webkit-scrollbar-track {
      background: transparent;
    }
    ::-webkit-scrollbar-thumb {
      background: rgba(148, 163, 184, 0.25);
      border-radius: 9999px;
    }
    ::-webkit-scrollbar-thumb:hover {
      background: var(--accent-1);
    }

    /* Circular Progress Ring Animation */
    .progress-ring__circle {
      transition: stroke-dashoffset 0.5s linear, stroke 0.3s ease;
      transform: rotate(-90deg);
      transform-origin: 50% 50%;
    }

    /* Subtle pulse for active timer */
    @keyframes subtlePulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.78; transform: scale(0.99); }
    }
    .timer-active {
      animation: subtlePulse 2s ease-in-out infinite;
    }

    /* Button press micro-interaction */
    button:active:not(:disabled),
    .calc-btn:active {
      transform: scale(0.96);
    }

    /* Theme swatch active ring */
    .theme-swatch {
      transition: transform 0.2s ease, box-shadow 0.2s ease;
    }
    .theme-swatch.active {
      transform: scale(1.18);
      box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.85), 0 0 12px var(--accent-glow);
    }

    /* Smooth toast animation */
    #toast {
      transition: opacity 0.28s cubic-bezier(0.22, 1, 0.36, 1), transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
    }
  </style>
</head>
<body data-theme="cyan" class="font-sans antialiased selection:bg-cyan-500/30 selection:text-white">

  <!-- Animated Aurora Mesh Background -->
  <div class="aurora-bg" aria-hidden="true">
    <div class="aurora-orb aurora-orb-1"></div>
    <div class="aurora-orb aurora-orb-2"></div>
    <div class="aurora-orb aurora-orb-3"></div>
  </div>
  <div class="bg-grid-overlay" aria-hidden="true"></div>

  <!-- Main Container -->
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9">

    <!-- Top Header: Brand + Theme Switcher + Live Clock & Greeting -->
    <header class="glass-card rounded-3xl p-5 sm:p-6 mb-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
      <div class="flex items-center gap-4">
        <div class="w-12 h-12 rounded-2xl accent-gradient-bg accent-shadow flex items-center justify-center shrink-0 border border-white/20">
          <!-- Command Center Icon -->
          <svg class="w-6 h-6 text-white" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"/>
          </svg>
        </div>
        <div>
          <div class="flex items-center gap-2.5">
            <h1 class="text-xl sm:text-2xl font-extrabold tracking-tight accent-gradient-text">
              Command Center
            </h1>
            <span class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border accent-pill">
              <span class="w-1.5 h-1.5 rounded-full bg-current animate-pulse"></span>
              Workspace
            </span>
          </div>
          <p id="greeting-text" class="text-xs sm:text-sm text-slate-400 font-medium mt-0.5">Welcome back, let's get things done.</p>
        </div>
      </div>

      <!-- Right Side: Theme Switcher + Live Digital Clock -->
      <div class="flex flex-wrap items-center justify-between lg:justify-end gap-5 border-t lg:border-t-0 border-white/10 pt-4 lg:pt-0">
        <!-- Theme Accent Switcher -->
        <div class="flex items-center gap-2.5 bg-slate-950/50 border border-white/10 rounded-full px-3.5 py-2" title="Switch accent theme">
          <span class="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">Theme</span>
          <button data-theme-btn="cyan" aria-label="Cyber Cyan theme" class="theme-swatch w-4 h-4 rounded-full bg-gradient-to-tr from-cyan-400 to-indigo-500 cursor-pointer"></button>
          <button data-theme-btn="violet" aria-label="Electric Violet theme" class="theme-swatch w-4 h-4 rounded-full bg-gradient-to-tr from-purple-500 to-pink-500 cursor-pointer"></button>
          <button data-theme-btn="emerald" aria-label="Emerald Neon theme" class="theme-swatch w-4 h-4 rounded-full bg-gradient-to-tr from-emerald-400 to-cyan-500 cursor-pointer"></button>
          <button data-theme-btn="gold" aria-label="Sunset Gold theme" class="theme-swatch w-4 h-4 rounded-full bg-gradient-to-tr from-amber-400 to-rose-500 cursor-pointer"></button>
        </div>

        <!-- Live Digital Clock & Date -->
        <div class="flex items-center gap-4">
          <div class="text-left sm:text-right">
            <div id="live-date" class="text-[11px] sm:text-xs font-semibold uppercase tracking-widest" style="color: var(--accent-text);">Loading date...</div>
            <div id="live-clock" class="font-mono text-2xl sm:text-3xl font-bold tracking-tight text-white tabular-nums">00:00:00</div>
          </div>
          <div class="hidden sm:flex flex-col items-end text-[11px] text-slate-500 border-l border-white/10 pl-4">
            <span class="uppercase tracking-wider">Sync</span>
            <span class="flex items-center gap-1.5 text-emerald-400 font-semibold mt-0.5">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              Auto-Save
            </span>
          </div>
        </div>
      </div>
    </header>

    <!-- Dashboard Grid -->
    <main class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">

      <!-- 1. TO-DO LIST -->
      <section class="glass-card rounded-2xl p-5 flex flex-col h-[460px]">
        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-2.5">
            <span class="p-2 rounded-lg bg-cyan-500/15 text-cyan-400">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
            </span>
            <h2 class="text-base font-bold text-slate-100">Tasks</h2>
          </div>
          <span id="todo-counter" class="text-xs font-mono px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700">0 left</span>
        </div>

        <!-- Add Task Form -->
        <form id="todo-form" class="flex gap-2 mb-3">
          <input
            id="todo-input"
            type="text"
            placeholder="Add a new task..."
            class="flex-1 bg-slate-900/70 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50 transition"
            autocomplete="off"
          />
          <button
            type="submit"
            class="px-4 py-2.5 rounded-xl accent-gradient-bg accent-shadow text-white font-semibold text-sm transition hover:brightness-110 cursor-pointer shrink-0"
          >
            Add
          </button>
        </form>

        <!-- Filter Tabs -->
        <div class="flex items-center justify-between gap-2 mb-3 text-xs">
          <div class="flex bg-slate-900/70 p-1 rounded-xl border border-slate-800">
            <button data-filter="all" class="todo-filter-btn px-3 py-1 rounded-lg font-medium bg-cyan-500/20 text-cyan-300 transition">All</button>
            <button data-filter="active" class="todo-filter-btn px-3 py-1 rounded-lg font-medium text-slate-400 hover:text-slate-200 transition">Active</button>
            <button data-filter="done" class="todo-filter-btn px-3 py-1 rounded-lg font-medium text-slate-400 hover:text-slate-200 transition">Done</button>
          </div>
          <button id="clear-completed-btn" class="text-slate-500 hover:text-rose-400 transition font-medium px-2 py-1">
            Clear done
          </button>
        </div>

        <!-- Task List Container -->
        <ul id="todo-list" class="flex-1 overflow-y-auto space-y-2 pr-1">
          <!-- Tasks injected via JS -->
        </ul>
      </section>

      <!-- 2. POMODORO FOCUS TIMER -->
      <section class="glass-card rounded-2xl p-5 flex flex-col justify-between h-[460px]">
        <div class="flex items-center justify-between mb-2">
          <div class="flex items-center gap-2.5">
            <span class="p-2 rounded-lg bg-purple-500/15 text-purple-400">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
            </span>
            <h2 class="text-base font-bold text-slate-100">Focus Timer</h2>
          </div>
          <button id="mute-toggle-btn" title="Toggle Completion Chime" class="p-1.5 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-cyan-400 transition">
            <!-- Sound On Icon -->
            <svg id="sound-on-icon" class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"/>
            </svg>
            <!-- Sound Off Icon -->
            <svg id="sound-off-icon" class="w-4 h-4 hidden text-rose-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15zM17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"/>
            </svg>
          </button>
        </div>

        <!-- Mode Selector -->
        <div class="grid grid-cols-3 gap-1.5 bg-slate-900/70 p-1 rounded-xl border border-slate-800 text-xs font-medium">
          <button data-mode="focus" class="timer-mode-btn py-2 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30 transition">Focus 25m</button>
          <button data-mode="short" class="timer-mode-btn py-2 rounded-lg text-slate-400 hover:text-slate-200 border border-transparent transition">Short 5m</button>
          <button data-mode="long" class="timer-mode-btn py-2 rounded-lg text-slate-400 hover:text-slate-200 border border-transparent transition">Long 15m</button>
        </div>

        <!-- Circular Progress Ring -->
        <div class="relative flex items-center justify-center my-4">
          <svg class="w-52 h-52 accent-ring-glow" viewBox="0 0 200 200">
            <!-- Background Track -->
            <circle
              cx="100"
              cy="100"
              r="86"
              fill="transparent"
              stroke="rgba(30, 41, 59, 0.7)"
              stroke-width="10"
            />
            <!-- Active Progress Ring -->
            <circle
              id="timer-progress-ring"
              class="progress-ring__circle"
              cx="100"
              cy="100"
              r="86"
              fill="transparent"
              stroke="var(--accent-1)"
              stroke-width="10"
              stroke-linecap="round"
            />
          </svg>
          <div class="absolute inset-0 flex flex-col items-center justify-center">
            <span id="timer-display" class="font-mono text-4xl font-bold tracking-wider text-white tabular-nums">25:00</span>
            <span id="timer-status-label" class="text-[11px] font-semibold uppercase tracking-widest mt-1" style="color: var(--accent-text);">Ready to Focus</span>
          </div>
        </div>

        <!-- Controls -->
        <div class="flex items-center justify-center gap-3">
          <button
            id="timer-start-btn"
            class="flex-1 py-2.5 px-5 rounded-xl accent-gradient-bg accent-shadow text-white font-semibold text-sm transition hover:brightness-110 cursor-pointer"
          >
            Start
          </button>
          <button
            id="timer-reset-btn"
            class="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-medium text-sm transition cursor-pointer"
          >
            Reset
          </button>
        </div>
      </section>

      <!-- 3. DAILY HABITS TRACKER -->
      <section class="glass-card rounded-2xl p-5 flex flex-col h-[460px]">
        <div class="flex items-center justify-between mb-4">
          <div class="flex items-center gap-2.5">
            <span class="p-2 rounded-lg bg-emerald-500/15 text-emerald-400">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/>
              </svg>
            </span>
            <h2 class="text-base font-bold text-slate-100">Daily Habits</h2>
          </div>
          <span id="habit-progress-text" class="text-xs font-mono text-emerald-400 font-semibold">0/0</span>
        </div>

        <!-- Progress Bar -->
        <div class="w-full h-2 bg-slate-800/90 rounded-full overflow-hidden mb-4">
          <div id="habit-progress-bar" class="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 rounded-full transition-all duration-300" style="width: 0%;"></div>
        </div>

        <!-- Add Habit Form -->
        <form id="habit-form" class="flex gap-2 mb-3">
          <input
            id="habit-input"
            type="text"
            placeholder="New habit (e.g., Meditate)..."
            class="flex-1 bg-slate-900/70 border border-slate-700/80 rounded-xl px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 transition"
            autocomplete="off"
          />
          <button
            type="submit"
            class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-emerald-500/20 border border-slate-700 hover:border-emerald-500/40 text-emerald-400 font-semibold text-sm transition cursor-pointer"
          >
            +
          </button>
        </form>

        <!-- Habits List -->
        <ul id="habit-list" class="flex-1 overflow-y-auto space-y-2 pr-1">
          <!-- Habits injected via JS -->
        </ul>

        <button id="habit-reset-btn" class="mt-3 w-full py-2 rounded-xl bg-slate-900/70 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-400 hover:text-slate-200 transition">
          Reset all checkmarks for today
        </button>
      </section>

      <!-- 4. QUICK NOTES SCRATCHPAD (Spans 2 columns on desktop) -->
      <section class="glass-card rounded-2xl p-5 flex flex-col lg:col-span-2 h-[360px]">
        <div class="flex items-center justify-between mb-3">
          <div class="flex items-center gap-2.5">
            <span class="p-2 rounded-lg bg-amber-500/15 text-amber-400">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
              </svg>
            </span>
            <div>
              <h2 class="text-base font-bold text-slate-100">Quick Notes</h2>
            </div>
          </div>
          <div class="flex items-center gap-3">
            <span id="notes-save-status" class="text-[11px] text-emerald-400 font-medium opacity-0 transition-opacity">Saved</span>
            <span id="notes-char-count" class="text-xs font-mono text-slate-400">0 chars</span>
            <button id="notes-copy-btn" class="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 transition">
              Copy
            </button>
            <button id="notes-clear-btn" class="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-500/40 text-slate-300 hover:text-rose-400 transition">
              Clear
            </button>
          </div>
        </div>

        <textarea
          id="notes-area"
          placeholder="Jot down ideas, meeting notes, links, or reminders... Everything auto-saves directly to your browser."
          class="flex-1 w-full bg-slate-900/60 border border-slate-700/70 rounded-xl p-4 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500/70 focus:ring-1 focus:ring-cyan-500/30 resize-none leading-relaxed font-sans"
        ></textarea>
      </section>

      <!-- 5. BUILT-IN QUICK CALCULATOR -->
      <section class="glass-card rounded-2xl p-5 flex flex-col justify-between h-[360px]">
        <div class="flex items-center justify-between mb-2">
          <div class="flex items-center gap-2.5">
            <span class="p-2 rounded-lg bg-cyan-500/15 text-cyan-400">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z"/>
              </svg>
            </span>
            <h2 class="text-base font-bold text-slate-100">Calculator</h2>
          </div>
          <span class="text-[11px] font-mono text-slate-500">Fast Math</span>
        </div>

        <!-- Display -->
        <div class="bg-slate-950/80 border border-slate-800 rounded-xl px-4 py-3 mb-3 text-right overflow-hidden">
          <div id="calc-history" class="text-xs font-mono text-slate-500 h-4 truncate"></div>
          <div id="calc-display" class="text-2xl font-mono font-bold text-cyan-300 truncate">0</div>
        </div>

        <!-- Keypad -->
        <div class="grid grid-cols-4 gap-2 flex-1">
          <button data-calc="C" class="calc-btn rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/20 font-semibold text-sm transition">C</button>
          <button data-calc="DEL" class="calc-btn rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700/70 font-semibold text-sm transition">⌫</button>
          <button data-calc="%" class="calc-btn rounded-xl bg-slate-800/80 hover:bg-slate-700 text-cyan-400 border border-slate-700/70 font-semibold text-sm transition">%</button>
          <button data-calc="/" class="calc-btn rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 font-bold text-base transition">÷</button>

          <button data-calc="7" class="calc-btn rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-800 font-medium text-sm transition">7</button>
          <button data-calc="8" class="calc-btn rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-800 font-medium text-sm transition">8</button>
          <button data-calc="9" class="calc-btn rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-800 font-medium text-sm transition">9</button>
          <button data-calc="*" class="calc-btn rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 font-bold text-base transition">×</button>

          <button data-calc="4" class="calc-btn rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-800 font-medium text-sm transition">4</button>
          <button data-calc="5" class="calc-btn rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-800 font-medium text-sm transition">5</button>
          <button data-calc="6" class="calc-btn rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-800 font-medium text-sm transition">6</button>
          <button data-calc="-" class="calc-btn rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 font-bold text-base transition">−</button>

          <button data-calc="1" class="calc-btn rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-800 font-medium text-sm transition">1</button>
          <button data-calc="2" class="calc-btn rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-800 font-medium text-sm transition">2</button>
          <button data-calc="3" class="calc-btn rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-800 font-medium text-sm transition">3</button>
          <button data-calc="+" class="calc-btn rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/30 font-bold text-base transition">+</button>

          <button data-calc="0" class="calc-btn col-span-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-800 font-medium text-sm transition">0</button>
          <button data-calc="." class="calc-btn rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-800 font-bold text-base transition">.</button>
          <button data-calc="=" class="calc-btn rounded-xl accent-gradient-bg accent-shadow hover:brightness-110 text-white font-bold text-base transition">=</button>
        </div>
      </section>

    </main>

    <!-- Footer -->
    <footer class="mt-8 text-center text-xs text-slate-600">
      Command Center &bull; All data is stored locally in your browser via <span class="text-slate-500 font-mono">localStorage</span>.
    </footer>
  </div>

  <!-- Toast Notification (replaces alert) -->
  <div id="toast" class="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-800/95 border border-cyan-500/40 text-sm text-white shadow-2xl backdrop-blur-md opacity-0 pointer-events-none translate-y-2 flex items-center gap-2">
    <span class="w-2 h-2 rounded-full bg-cyan-400"></span>
    <span id="toast-msg">Notification</span>
  </div>

  <script>
    // ==========================================
    // 0. THEME ACCENT SWITCHER (with persistence)
    // ==========================================
    const themeButtons = document.querySelectorAll('[data-theme-btn]');
    const themeLabels = {
      cyan: 'Cyber Cyan',
      violet: 'Electric Violet',
      emerald: 'Emerald Neon',
      gold: 'Sunset Gold'
    };

    function applyTheme(themeName, notify = false) {
      const valid = themeLabels[themeName] ? themeName : 'cyan';
      document.body.setAttribute('data-theme', valid);
      try {
        localStorage.setItem('cc_theme', valid);
      } catch (e) {}

      themeButtons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.themeBtn === valid);
      });

      if (notify && typeof updateTimerUI === 'function') {
        updateTimerUI();
      }
      if (notify) {
        showToast(`Theme switched to ${themeLabels[valid]}`);
      }
    }

    themeButtons.forEach(btn => {
      btn.addEventListener('click', () => applyTheme(btn.dataset.themeBtn, true));
    });

    // Apply saved theme immediately on load
    applyTheme(localStorage.getItem('cc_theme') || 'cyan', false);

    // ==========================================
    // UTILITY: Toast Notification
    // ==========================================
    let toastTimeout;
    function showToast(message) {
      const toast = document.getElementById('toast');
      const msgEl = document.getElementById('toast-msg');
      msgEl.textContent = message;
      toast.classList.remove('opacity-0', 'translate-y-2', 'pointer-events-none');
      clearTimeout(toastTimeout);
      toastTimeout = setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-2', 'pointer-events-none');
      }, 2600);
    }

    // Safe localStorage helpers
    function loadJSON(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) {
        return fallback;
      }
    }

    function saveJSON(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (e) {
        console.warn('Storage save failed:', e);
      }
    }

    // ==========================================
    // 1. LIVE DIGITAL CLOCK & GREETING
    // ==========================================
    function updateClock() {
      const now = new Date();
      const hours = now.getHours();
      const hStr = String(hours).padStart(2, '0');
      const mStr = String(now.getMinutes()).padStart(2, '0');
      const sStr = String(now.getSeconds()).padStart(2, '0');

      document.getElementById('live-clock').textContent = `${hStr}:${mStr}:${sStr}`;

      const dateOptions = { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' };
      document.getElementById('live-date').textContent = now.toLocaleDateString('en-US', dateOptions);

      let greeting = 'Good evening — time to wind down or wrap up.';
      if (hours >= 5 && hours < 12) {
        greeting = 'Good morning — ready to crush today?';
      } else if (hours >= 12 && hours < 17) {
        greeting = 'Good afternoon — stay focused and keep momentum.';
      } else if (hours >= 17 && hours < 22) {
        greeting = 'Good evening — great time for deep review.';
      }
      document.getElementById('greeting-text').textContent = greeting;
    }
    updateClock();
    setInterval(updateClock, 1000);

    // ==========================================
    // 2. INTERACTIVE TO-DO LIST
    // ==========================================
    let todos = loadJSON('cc_todos', [
      { id: 1, text: 'Plan top 3 priorities for today', done: false },
      { id: 2, text: 'Complete one 25-minute focus session', done: false },
      { id: 3, text: 'Drink a glass of water', done: true }
    ]);
    let todoFilter = 'all';

    const todoForm = document.getElementById('todo-form');
    const todoInput = document.getElementById('todo-input');
    const todoList = document.getElementById('todo-list');
    const todoCounter = document.getElementById('todo-counter');
    const filterBtns = document.querySelectorAll('.todo-filter-btn');
    const clearCompletedBtn = document.getElementById('clear-completed-btn');

    function renderTodos() {
      const remaining = todos.filter(t => !t.done).length;
      todoCounter.textContent = `${remaining} left`;

      const filtered = todos.filter(t => {
        if (todoFilter === 'active') return !t.done;
        if (todoFilter === 'done') return t.done;
        return true;
      });

      todoList.innerHTML = '';
      if (filtered.length === 0) {
        todoList.innerHTML = `
          <li class="text-center py-10 text-sm text-slate-500 border border-dashed border-slate-800 rounded-xl">
            No tasks in this view.
          </li>
        `;
        return;
      }

      filtered.forEach(task => {
        const li = document.createElement('li');
        li.className = `group flex items-center gap-3 p-3 rounded-xl border transition ${
          task.done
            ? 'bg-slate-900/40 border-slate-800/60 opacity-65'
            : 'bg-slate-900/80 border-slate-800 hover:border-cyan-500/35'
        }`;

        li.innerHTML = `
          <button type="button" class="toggle-todo w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
            task.done
              ? 'bg-cyan-500 border-cyan-500 text-slate-950'
              : 'border-slate-600 hover:border-cyan-400'
          }" aria-label="Toggle task">
            ${task.done ? '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>' : ''}
          </button>
          <span class="flex-1 text-sm break-words ${task.done ? 'line-through text-slate-500' : 'text-slate-200'}"></span>
          <button type="button" class="delete-todo opacity-60 sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition" aria-label="Delete task">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        `;
        li.querySelector('span').textContent = task.text;

        li.querySelector('.toggle-todo').addEventListener('click', () => {
          task.done = !task.done;
          saveJSON('cc_todos', todos);
          renderTodos();
        });

        li.querySelector('.delete-todo').addEventListener('click', () => {
          todos = todos.filter(t => t.id !== task.id);
          saveJSON('cc_todos', todos);
          renderTodos();
        });

        todoList.appendChild(li);
      });
    }

    todoForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = todoInput.value.trim();
      if (!text) return;
      todos.unshift({ id: Date.now(), text, done: false });
      todoInput.value = '';
      saveJSON('cc_todos', todos);
      renderTodos();
    });

    filterBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        todoFilter = btn.dataset.filter;
        filterBtns.forEach(b => {
          b.className = 'todo-filter-btn px-3 py-1 rounded-lg font-medium text-slate-400 hover:text-slate-200 transition';
        });
        btn.className = 'todo-filter-btn px-3 py-1 rounded-lg font-medium bg-cyan-500/20 text-cyan-300 transition';
        renderTodos();
      });
    });

    clearCompletedBtn.addEventListener('click', () => {
      const doneCount = todos.filter(t => t.done).length;
      if (doneCount === 0) return;
      todos = todos.filter(t => !t.done);
      saveJSON('cc_todos', todos);
      renderTodos();
      showToast(`Cleared ${doneCount} completed task${doneCount > 1 ? 's' : ''}`);
    });

    renderTodos();

    // ==========================================
    // 3. POMODORO FOCUS TIMER + WEB AUDIO CHIME
    // ==========================================
    const TIMER_MODES = {
      focus: { label: 'Ready to Focus', seconds: 25 * 60, color: '#a855f7' },
      short: { label: 'Short Break', seconds: 5 * 60, color: '#06b6d4' },
      long:  { label: 'Long Break', seconds: 15 * 60, color: '#10b981' }
    };

    let currentMode = 'focus';
    let timeLeft = TIMER_MODES.focus.seconds;
    let totalTime = TIMER_MODES.focus.seconds;
    let timerInterval = null;
    let isRunning = false;
    let isMuted = false;

    const timerDisplay = document.getElementById('timer-display');
    const timerStatusLabel = document.getElementById('timer-status-label');
    const timerStartBtn = document.getElementById('timer-start-btn');
    const timerResetBtn = document.getElementById('timer-reset-btn');
    const progressRing = document.getElementById('timer-progress-ring');
    const modeBtns = document.querySelectorAll('.timer-mode-btn');
    const muteToggleBtn = document.getElementById('mute-toggle-btn');

    const radius = 86;
    const circumference = 2 * Math.PI * radius;
    progressRing.style.strokeDasharray = `${circumference} ${circumference}`;
    progressRing.style.strokeDashoffset = 0;

    function playChime() {
      if (isMuted) return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const now = ctx.currentTime;

        // Gentle two-tone chime
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.16);
          gain.gain.setValueAtTime(0.001, now + i * 0.16);
          gain.gain.exponentialRampToValueAtTime(0.15, now + i * 0.16 + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.9);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.16);
          osc.stop(now + i * 0.16 + 0.95);
        });
      } catch (e) {
        console.warn('Web Audio API unavailable:', e);
      }
    }

    function updateTimerUI() {
      const m = Math.floor(timeLeft / 60);
      const s = timeLeft % 60;
      timerDisplay.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;

      const fraction = timeLeft / totalTime;
      const offset = circumference * (1 - fraction);
      progressRing.style.strokeDashoffset = offset;

      // Use live theme accent color for Focus mode, distinct cool hues for breaks
      const accentColor = getComputedStyle(document.body).getPropertyValue('--accent-1').trim() || '#06b6d4';
      progressRing.style.stroke = currentMode === 'focus' ? accentColor : TIMER_MODES[currentMode].color;
    }

    function setTimerMode(mode) {
      pauseTimer();
      currentMode = mode;
      totalTime = TIMER_MODES[mode].seconds;
      timeLeft = totalTime;
      timerStatusLabel.textContent = TIMER_MODES[mode].label;

      modeBtns.forEach(btn => {
        if (btn.dataset.mode === mode) {
          btn.className = 'timer-mode-btn py-2 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30 transition';
        } else {
          btn.className = 'timer-mode-btn py-2 rounded-lg text-slate-400 hover:text-slate-200 border border-transparent transition';
        }
      });
      updateTimerUI();
    }

    function startTimer() {
      if (isRunning) return;
      isRunning = true;
      timerStartBtn.textContent = 'Pause';
      timerStatusLabel.textContent = currentMode === 'focus' ? 'Focusing...' : 'On Break...';
      timerDisplay.classList.add('timer-active');

      timerInterval = setInterval(() => {
        if (timeLeft > 0) {
          timeLeft--;
          updateTimerUI();
        } else {
          pauseTimer();
          playChime();
          timerStatusLabel.textContent = 'Session Complete!';
          showToast('Pomodoro timer finished! Take a breather.');
        }
      }, 1000);
    }

    function pauseTimer() {
      isRunning = false;
      clearInterval(timerInterval);
      timerStartBtn.textContent = 'Start';
      timerDisplay.classList.remove('timer-active');
    }

    timerStartBtn.addEventListener('click', () => {
      if (isRunning) {
        pauseTimer();
        timerStatusLabel.textContent = 'Paused';
      } else {
        if (timeLeft === 0) timeLeft = totalTime;
        startTimer();
      }
    });

    timerResetBtn.addEventListener('click', () => {
      pauseTimer();
      timeLeft = totalTime;
      timerStatusLabel.textContent = TIMER_MODES[currentMode].label;
      updateTimerUI();
    });

    modeBtns.forEach(btn => {
      btn.addEventListener('click', () => setTimerMode(btn.dataset.mode));
    });

    muteToggleBtn.addEventListener('click', () => {
      isMuted = !isMuted;
      document.getElementById('sound-on-icon').classList.toggle('hidden', isMuted);
      document.getElementById('sound-off-icon').classList.toggle('hidden', !isMuted);
      showToast(isMuted ? 'Timer chime muted' : 'Timer chime enabled');
    });

    updateTimerUI();

    // ==========================================
    // 4. DAILY HABITS TRACKER
    // ==========================================
    let habits = loadJSON('cc_habits', [
      { id: 1, name: 'Drink Water (2L)', done: false },
      { id: 2, name: 'Study / Deep Work', done: false },
      { id: 3, name: 'Exercise / Walk', done: false },
      { id: 4, name: 'Read 20 Pages', done: false }
    ]);

    const habitForm = document.getElementById('habit-form');
    const habitInput = document.getElementById('habit-input');
    const habitList = document.getElementById('habit-list');
    const habitProgressText = document.getElementById('habit-progress-text');
    const habitProgressBar = document.getElementById('habit-progress-bar');
    const habitResetBtn = document.getElementById('habit-reset-btn');

    function renderHabits() {
      const total = habits.length;
      const done = habits.filter(h => h.done).length;
      const pct = total === 0 ? 0 : Math.round((done / total) * 100);

      habitProgressText.textContent = `${done}/${total} (${pct}%)`;
      habitProgressBar.style.width = `${pct}%`;

      habitList.innerHTML = '';
      if (habits.length === 0) {
        habitList.innerHTML = `
          <li class="text-center py-8 text-sm text-slate-500 border border-dashed border-slate-800 rounded-xl">
            Add your first daily habit above.
          </li>
        `;
        return;
      }

      habits.forEach(habit => {
        const li = document.createElement('li');
        li.className = `group flex items-center justify-between gap-2 p-3 rounded-xl border transition cursor-pointer ${
          habit.done
            ? 'bg-emerald-500/10 border-emerald-500/30'
            : 'bg-slate-900/75 border-slate-800 hover:border-slate-700'
        }`;

        li.innerHTML = `
          <div class="flex items-center gap-3 flex-1 min-w-0">
            <span class="w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition ${
              habit.done
                ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                : 'border-slate-600'
            }">
              ${habit.done ? '<svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>' : ''}
            </span>
            <span class="text-sm truncate ${habit.done ? 'text-emerald-300 font-medium' : 'text-slate-200'}"></span>
          </div>
          <button type="button" class="delete-habit opacity-60 sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded-lg text-slate-500 hover:text-rose-400 transition" aria-label="Remove habit">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        `;
        li.querySelector('.text-sm').textContent = habit.name;

        li.addEventListener('click', (e) => {
          if (e.target.closest('.delete-habit')) return;
          habit.done = !habit.done;
          saveJSON('cc_habits', habits);
          renderHabits();
        });

        li.querySelector('.delete-habit').addEventListener('click', (e) => {
          e.stopPropagation();
          habits = habits.filter(h => h.id !== habit.id);
          saveJSON('cc_habits', habits);
          renderHabits();
        });

        habitList.appendChild(li);
      });
    }

    habitForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = habitInput.value.trim();
      if (!name) return;
      habits.push({ id: Date.now(), name, done: false });
      habitInput.value = '';
      saveJSON('cc_habits', habits);
      renderHabits();
    });

    habitResetBtn.addEventListener('click', () => {
      habits.forEach(h => (h.done = false));
      saveJSON('cc_habits', habits);
      renderHabits();
      showToast('All habit checkmarks reset');
    });

    renderHabits();

    // ==========================================
    // 5. AUTO-SAVING QUICK NOTES SCRATCHPAD
    // ==========================================
    const notesArea = document.getElementById('notes-area');
    const notesCharCount = document.getElementById('notes-char-count');
    const notesSaveStatus = document.getElementById('notes-save-status');
    const notesClearBtn = document.getElementById('notes-clear-btn');
    const notesCopyBtn = document.getElementById('notes-copy-btn');

    let noteSaveTimeout;
    notesArea.value = localStorage.getItem('cc_notes') || '';
    notesCharCount.textContent = `${notesArea.value.length} chars`;

    notesArea.addEventListener('input', () => {
      const val = notesArea.value;
      notesCharCount.textContent = `${val.length} chars`;
      localStorage.setItem('cc_notes', val);

      notesSaveStatus.classList.remove('opacity-0');
      clearTimeout(noteSaveTimeout);
      noteSaveTimeout = setTimeout(() => {
        notesSaveStatus.classList.add('opacity-0');
      }, 1000);
    });

    notesClearBtn.addEventListener('click', () => {
      if (!notesArea.value) return;
      notesArea.value = '';
      localStorage.setItem('cc_notes', '');
      notesCharCount.textContent = '0 chars';
      showToast('Notes cleared');
    });

    notesCopyBtn.addEventListener('click', () => {
      if (!notesArea.value) return;
      notesArea.select();
      try {
        document.execCommand('copy');
        showToast('Notes copied to clipboard');
      } catch (e) {
        showToast('Unable to copy automatically');
      }
      window.getSelection().removeAllRanges();
    });

    // ==========================================
    // 6. BUILT-IN QUICK CALCULATOR
    // ==========================================
    const calcDisplay = document.getElementById('calc-display');
    const calcHistory = document.getElementById('calc-history');
    let calcExpression = '';

    function updateCalcDisplay() {
      calcDisplay.textContent = calcExpression || '0';
    }

    function evaluateCalc() {
      if (!calcExpression) return;
      try {
        // Replace % with /100 for simple percentage math
        const sanitized = calcExpression.replace(/%/g, '/100');
        // Allow only safe mathematical characters
        if (!/^[0-9+\-*/.() ]+$/.test(sanitized)) {
          calcDisplay.textContent = 'Error';
          calcExpression = '';
          return;
        }
        const result = Function(`"use strict"; return (${sanitized})`)();
        if (!isFinite(result)) {
          calcDisplay.textContent = 'Error';
          calcExpression = '';
          return;
        }
        calcHistory.textContent = `${calcExpression} =`;
        calcExpression = String(Number(result.toFixed(10)));
        updateCalcDisplay();
      } catch (e) {
        calcDisplay.textContent = 'Error';
        calcExpression = '';
      }
    }

    document.querySelectorAll('.calc-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.calc;
        if (val === 'C') {
          calcExpression = '';
          calcHistory.textContent = '';
          updateCalcDisplay();
        } else if (val === 'DEL') {
          calcExpression = calcExpression.slice(0, -1);
          updateCalcDisplay();
        } else if (val === '=') {
          evaluateCalc();
        } else {
          // Prevent duplicate operators in a row
          const ops = ['+', '-', '*', '/', '.'];
          const lastChar = calcExpression.slice(-1);
          if (ops.includes(val) && ops.includes(lastChar)) {
            calcExpression = calcExpression.slice(0, -1) + val;
          } else {
            calcExpression += val;
          }
          updateCalcDisplay();
        }
      });
    });
  </script>
</body>
</html>
