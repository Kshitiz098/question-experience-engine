import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  FlaskConical,
  Wrench,
  Play,
  Pause,
  RotateCcw,
  Lightbulb,
  CheckCircle2,
  Eye,
  Lock,
  Sparkles,
  History,
  ArrowRight,
  Layers,
  Info,
  Sliders,
  Compass,
  BookOpen,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  AlertCircle
} from 'lucide-react';

// ============================================================================
// QUESTION BLUEPRINT (Core Reference from Concept Proposal)
// ============================================================================
const QUESTION_BLUEPRINT = {
  id: 'phys-n1-puck',
  subject: 'Physics',
  topic: "Newton's First Law of Motion",
  category: 'Conceptual / Inquiry',
  difficulty: 'Introductory',
  originalQuestion:
    'A hockey puck slides across a smooth ice surface. Assuming there is no net horizontal force acting on it, what happens to the puck?',
  learningObjective:
    'Understand that an object in motion remains in motion at a constant velocity unless acted upon by a net external force.',
  possibleMisconception:
    'Assuming that a continuous pushing force is required to keep an object moving, or that it naturally slows down on its own without friction.',
  suitableModes: ['Mystery', 'Predict', 'Create'],
  variables: ['Initial Velocity (v₀)', 'Kinetic Friction (μₖ)', 'Net Horizontal Force (F_net)']
};

const MYSTERY_CLUES = [
  {
    id: 'clue-1',
    title: 'Surface Condition Analysis',
    tag: 'Clue 01',
    detail:
      'High-speed thermal imaging of the ice surface reveals a microscopic water film that eliminates virtually all surface roughness (μₖ ≈ 0.00).',
    insight: 'Horizontal resistive contact force (friction) is effectively absent.'
  },
  {
    id: 'clue-2',
    title: 'Free-Body Vertical Equilibrium',
    tag: 'Clue 02',
    detail:
      'Gravity pulls the 0.17 kg puck downward (1.67 N), while the ice pushes upward with an equal Normal Force (1.67 N). Net vertical force = 0 N.',
    insight: 'Vertical forces cancel completely and do not affect horizontal motion.'
  },
  {
    id: 'clue-3',
    title: 'Horizontal Force Sensor Log',
    tag: 'Clue 03',
    detail:
      'Once the hockey stick loses contact at t = 0 s, the forward applied force drops instantaneously to 0 N. Air resistance is negligible.',
    insight: 'With zero applied force and zero friction, F_net = 0 N throughout the slide.'
  }
];

const PROGRESSIVE_HINTS = [
  {
    level: 1,
    text: 'Look closely at the net horizontal force arrow when friction is zero. Is anything pushing or pulling the puck forward or backward?'
  },
  {
    level: 2,
    text: 'Velocity only changes (accelerates or decelerates) when there is an unbalanced net force (F_net ≠ 0).'
  },
  {
    level: 3,
    text: 'If F_net = 0, then acceleration a = 0. What does zero acceleration mean for a puck that is already sliding at v₀?'
  }
];

const PREDICTION_OPTIONS = [
  {
    id: 'stops-immediately',
    label: 'Stops almost immediately',
    desc: 'Without a continuous push, motion ends quickly.'
  },
  {
    id: 'slows-gradually',
    label: 'Slows down gradually and stops',
    desc: 'All moving objects naturally lose speed over time.'
  },
  {
    id: 'constant-velocity',
    label: 'Continues at constant velocity',
    desc: 'Maintains its exact speed and direction indefinitely.'
  },
  {
    id: 'speeds-up',
    label: 'Accelerates and speeds up',
    desc: 'Gains speed because the ice is completely smooth.'
  }
];

// ============================================================================
// REAL PHYSICS SIMULATION COMPONENT (HTML5 Canvas)
// ============================================================================
function PuckSimulation({
  mode,
  initialVelocity,
  frictionCoeff,
  isPlaying,
  setIsPlaying,
  resetSignal,
  onRunComplete,
  showForceVectors = true,
  mysteryConcealed = false
}) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const animRef = useRef(null);
  const lastTimeRef = useRef(null);

  // Physics state stored in ref for smooth 60fps loop
  const physRef = useRef({
    x: 0, // meters (0 to 20m track)
    v: initialVelocity,
    t: 0,
    stopped: false,
    history: [] // {t, v, x}
  });

  // React state for live telemetry display (throttled/synced)
  const [telemetry, setTelemetry] = useState({
    x: 0,
    v: initialVelocity,
    a: 0,
    t: 0,
    fNet: 0,
    stopped: false
  });

  const MASS = 0.17; // standard hockey puck mass in kg
  const G = 9.81; // m/s^2
  const TRACK_LENGTH = 20; // meters

  // Reset physics state when resetSignal or mode parameters change
  useEffect(() => {
    const a = -frictionCoeff * G;
    physRef.current = {
      x: 0,
      v: initialVelocity,
      t: 0,
      stopped: initialVelocity === 0,
      history: [{ t: 0, v: initialVelocity, x: 0 }]
    };
    setTelemetry({
      x: 0,
      v: initialVelocity,
      a: initialVelocity > 0 ? a : 0,
      t: 0,
      fNet: initialVelocity > 0 ? MASS * a : 0,
      stopped: initialVelocity === 0
    });
    lastTimeRef.current = null;
  }, [resetSignal, initialVelocity, frictionCoeff]);

  // Drawing helper
  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    const dpr = window.devicePixelRatio || 1;
    const w = width / dpr;
    const h = height / dpr;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Clear with subtle dark slate background
    ctx.fillStyle = '#090b10';
    ctx.fillRect(0, 0, w, h);

    const trackTop = h * 0.62;
    const trackLeft = 40;
    const trackRight = w - 40;
    const trackWidth = trackRight - trackLeft;

    // Subtle background grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 10; i++) {
      const gx = trackLeft + (trackWidth * i) / 10;
      ctx.beginPath();
      ctx.moveTo(gx, 24);
      ctx.lineTo(gx, trackTop + 18);
      ctx.stroke();

      // Meter markers
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.font = '10px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${i * 2}m`, gx, trackTop + 32);
    }

    // Surface visual tint based on friction
    const iceGlow = ctx.createLinearGradient(0, trackTop, 0, trackTop + 16);
    if (frictionCoeff < 0.02) {
      iceGlow.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
      iceGlow.addColorStop(1, 'rgba(56, 189, 248, 0.02)');
    } else if (frictionCoeff < 0.15) {
      iceGlow.addColorStop(0, 'rgba(148, 163, 184, 0.45)');
      iceGlow.addColorStop(1, 'rgba(148, 163, 184, 0.02)');
    } else {
      iceGlow.addColorStop(0, 'rgba(245, 158, 11, 0.45)');
      iceGlow.addColorStop(1, 'rgba(245, 158, 11, 0.02)');
    }
    ctx.fillStyle = iceGlow;
    ctx.fillRect(trackLeft, trackTop, trackWidth, 14);

    // Surface line
    ctx.strokeStyle =
      frictionCoeff < 0.02
        ? '#38bdf8'
        : frictionCoeff < 0.15
        ? '#94a3b8'
        : '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(trackLeft, trackTop);
    ctx.lineTo(trackRight, trackTop);
    ctx.stroke();

    // Surface roughness ticks for higher friction
    if (frictionCoeff > 0.02) {
      const tickCount = Math.floor(Math.min(80, frictionCoeff * 220));
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      for (let i = 0; i < tickCount; i++) {
        const tx = trackLeft + ((i + 0.5) * trackWidth) / tickCount;
        ctx.beginPath();
        ctx.moveTo(tx, trackTop);
        ctx.lineTo(tx - 4, trackTop + 6);
        ctx.stroke();
      }
    }

    // Current puck position mapped to canvas
    const p = physRef.current;
    const normX = Math.min(1, p.x / TRACK_LENGTH);
    const puckX = trackLeft + normX * trackWidth;
    const puckY = trackTop - 10;

    // Motion trail (fading strobe dots)
    const trail = p.history.slice(-16);
    trail.forEach((pt, idx) => {
      const alpha = (idx / trail.length) * 0.35;
      const tx = trackLeft + Math.min(1, pt.x / TRACK_LENGTH) * trackWidth;
      ctx.fillStyle = `rgba(56, 189, 248, ${alpha})`;
      ctx.beginPath();
      ctx.roundRect(tx - 12, puckY - 6, 24, 12, 4);
      ctx.fill();
    });

    // Hockey Puck
    ctx.save();
    ctx.shadowColor = 'rgba(56, 189, 248, 0.35)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(puckX - 20, puckY - 9, 40, 18, 5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Subtle puck center mark
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(puckX, puckY, 2, 0, Math.PI * 2);
    ctx.fill();

    // Velocity Vector Arrow (above puck)
    if (p.v > 0.05) {
      const vLen = Math.min(95, p.v * 9.5);
      const arrowY = puckY - 26;
      ctx.strokeStyle = '#34d399';
      ctx.fillStyle = '#34d399';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(puckX, arrowY);
      ctx.lineTo(puckX + vLen, arrowY);
      ctx.stroke();

      // Arrowhead
      ctx.beginPath();
      ctx.moveTo(puckX + vLen + 7, arrowY);
      ctx.lineTo(puckX + vLen - 2, arrowY - 4.5);
      ctx.lineTo(puckX + vLen - 2, arrowY + 4.5);
      ctx.closePath();
      ctx.fill();

      ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`v = ${p.v.toFixed(1)} m/s`, puckX + vLen / 2, arrowY - 9);
    }

    // Force Vectors (Friction opposing motion)
    if (showForceVectors && !mysteryConcealed && frictionCoeff > 0.005 && p.v > 0.05) {
      const fMag = MASS * frictionCoeff * G;
      const fLen = Math.min(80, Math.max(22, frictionCoeff * 200));
      ctx.strokeStyle = '#f87171';
      ctx.fillStyle = '#f87171';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(puckX - 22, puckY);
      ctx.lineTo(puckX - 22 - fLen, puckY);
      ctx.stroke();

      // Arrowhead pointing left
      ctx.beginPath();
      ctx.moveTo(puckX - 22 - fLen - 7, puckY);
      ctx.lineTo(puckX - 22 - fLen + 2, puckY - 4.5);
      ctx.lineTo(puckX - 22 - fLen + 2, puckY + 4.5);
      ctx.closePath();
      ctx.fill();

      ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`f = ${fMag.toFixed(2)} N`, puckX - 22 - fLen / 2, puckY - 10);
    }

    // Label when zero friction
    if (showForceVectors && frictionCoeff <= 0.005) {
      ctx.fillStyle = mysteryConcealed ? 'rgba(255,255,255,0.4)' : '#38bdf8';
      ctx.font = '500 11px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(
        mysteryConcealed ? 'F_net = ? (Reveal clues)' : 'F_net = 0.00 N  •  a = 0.00 m/s²',
        trackLeft,
        28
      );
    }

    ctx.restore();
  };

  // Responsive canvas sizing
  useEffect(() => {
    const resize = () => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;
      const dpr = window.devicePixelRatio || 1;
      const rect = container.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = 190 * dpr;
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `190px`;
      draw();
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  });

  // Animation loop
  useEffect(() => {
    const step = (timestamp) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const dt = Math.min(0.05, (timestamp - lastTimeRef.current) / 1000);
      lastTimeRef.current = timestamp;

      const p = physRef.current;

      if (isPlaying && !p.stopped && p.x < TRACK_LENGTH) {
        const a = -frictionCoeff * G;
        let nextV = p.v + a * dt;
        let nextX = p.x + p.v * dt + 0.5 * a * dt * dt;
        let stopped = false;

        if (nextV <= 0) {
          nextV = 0;
          stopped = true;
        }
        if (nextX >= TRACK_LENGTH) {
          nextX = TRACK_LENGTH;
          stopped = true;
        }

        p.v = nextV;
        p.x = nextX;
        p.t += dt;
        p.stopped = stopped;

        if (p.history.length === 0 || p.t - p.history[p.history.length - 1].t > 0.08) {
          p.history.push({ t: p.t, v: p.v, x: p.x });
        }

        setTelemetry({
          x: p.x,
          v: p.v,
          a: p.v > 0 ? a : 0,
          t: p.t,
          fNet: p.v > 0 ? MASS * a : 0,
          stopped
        });

        if (stopped) {
          setIsPlaying(false);
          if (onRunComplete) {
            onRunComplete({
              distance: p.x,
              duration: p.t,
              finalVelocity: p.v,
              frictionCoeff,
              initialVelocity
            });
          }
        }
      }

      draw();
      animRef.current = requestAnimationFrame(step);
    };

    animRef.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animRef.current);
  }, [isPlaying, frictionCoeff, initialVelocity, setIsPlaying, onRunComplete, mysteryConcealed]);

  return (
    <div className="w-full rounded-2xl border border-white/10 bg-[#090b10] overflow-hidden">
      <div ref={containerRef} className="w-full">
        <canvas ref={canvasRef} className="block w-full" />
      </div>

      {/* Live Telemetry Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-white/10 divide-y sm:divide-y-0 sm:divide-x divide-white/10 bg-white/[0.02]">
        <div className="px-4 py-2.5 flex items-center justify-between sm:flex-col sm:items-start">
          <span className="text-[11px] uppercase tracking-wider text-zinc-500">Velocity</span>
          <span className="font-mono text-sm text-emerald-400">{telemetry.v.toFixed(2)} m/s</span>
        </div>
        <div className="px-4 py-2.5 flex items-center justify-between sm:flex-col sm:items-start">
          <span className="text-[11px] uppercase tracking-wider text-zinc-500">Distance</span>
          <span className="font-mono text-sm text-white">{telemetry.x.toFixed(2)} m</span>
        </div>
        <div className="px-4 py-2.5 flex items-center justify-between sm:flex-col sm:items-start">
          <span className="text-[11px] uppercase tracking-wider text-zinc-500">Acceleration</span>
          <span className="font-mono text-sm text-sky-400">{telemetry.a.toFixed(2)} m/s²</span>
        </div>
        <div className="px-4 py-2.5 flex items-center justify-between sm:flex-col sm:items-start">
          <span className="text-[11px] uppercase tracking-wider text-zinc-500">Time</span>
          <span className="font-mono text-sm text-zinc-300">{telemetry.t.toFixed(2)} s</span>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// MAIN APPLICATION: THE QUESTION EXPERIENCE ENGINE
// ============================================================================
export default function App() {
  // Active Mode (Seamless switching never resets sharedState below)
  const [activeMode, setActiveMode] = useState('mystery'); // 'mystery' | 'predict' | 'create'
  const [blueprintOpen, setBlueprintOpen] = useState(false);

  // Simulation playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  // --------------------------------------------------------------------------
  // PRESERVED SHARED STATE (Core Innovation of the Proposal)
  // --------------------------------------------------------------------------
  const [revealedClues, setRevealedClues] = useState([]);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [mysteryExplanation, setMysteryExplanation] = useState('');
  const [mysterySubmitted, setMysterySubmitted] = useState(false);

  const [prediction, setPrediction] = useState(null);
  const [predictionLocked, setPredictionLocked] = useState(false);
  const [predictionObserved, setPredictionObserved] = useState(false);

  // Experimental sandbox values (kept strictly separate from submitted answers)
  const [frictionCoeff, setFrictionCoeff] = useState(0.0);
  const [initialVelocity, setInitialVelocity] = useState(5.0);
  const [experimentHistory, setExperimentHistory] = useState([]);
  const [createExplanation, setCreateExplanation] = useState('');
  const [createSubmitted, setCreateSubmitted] = useState(false);

  // Notification toast for seamless state preservation feedback
  const [toast, setToast] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // Mode Switch Handler — Preserves EVERYTHING
  const handleModeSwitch = (newMode) => {
    if (newMode === activeMode) return;
    setIsPlaying(false);
    setActiveMode(newMode);
    showToast(`Switched to ${newMode.charAt(0).toUpperCase() + newMode.slice(1)} mode — progress preserved`);
  };

  // Reveal a mystery clue
  const handleRevealClue = (clueId) => {
    if (!revealedClues.includes(clueId)) {
      setRevealedClues((prev) => [...prev, clueId]);
    }
  };

  // Record completed experiment run
  const handleRunComplete = (runData) => {
    if (activeMode === 'predict' && predictionLocked) {
      setPredictionObserved(true);
    }
    const entry = {
      id: Date.now(),
      mode: activeMode,
      ...runData
    };
    setExperimentHistory((prev) => [entry, ...prev].slice(0, 6));
  };

  // Calculate overall learning progress
  const progressStats = useMemo(() => {
    let completed = 0;
    const total = 4;
    if (revealedClues.length > 0) completed++;
    if (mysterySubmitted) completed++;
    if (predictionLocked) completed++;
    if (experimentHistory.length > 0 || createSubmitted) completed++;
    return { completed, total, percent: Math.round((completed / total) * 100) };
  }, [revealedClues, mysterySubmitted, predictionLocked, experimentHistory, createSubmitted]);

  // Adaptive predefined guidance response based on Mystery explanation
  const mysteryFeedback = useMemo(() => {
    if (!mysterySubmitted) return null;
    const text = mysteryExplanation.toLowerCase();
    const mentionsConstant =
      text.includes('constant') || text.includes('same speed') || text.includes('keeps moving') || text.includes('never stops');
    const mentionsForce =
      text.includes('no force') || text.includes('zero') || text.includes('net force') || text.includes('friction') || text.includes('inertia');

    if (mentionsConstant && mentionsForce) {
      return {
        type: 'success',
        title: 'Strong Conceptual Reasoning',
        message:
          'You correctly connected zero net horizontal force to constant velocity. This is Newton’s First Law (Inertia) in action.'
      };
    }
    if (mentionsConstant) {
      return {
        type: 'partial',
        title: 'Correct Outcome — Deepen the Explanation',
        message:
          'You identified that the puck keeps moving at constant speed. Can you also explain why in terms of net horizontal force and friction?'
      };
    }
    return {
      type: 'guide',
      title: 'Revisit the Clues',
      message:
        'A common intuition is that moving objects naturally slow down. Here, with zero friction and zero net horizontal force, there is nothing to decelerate the puck.'
    };
  }, [mysterySubmitted, mysteryExplanation]);

  const modes = [
    { id: 'mystery', label: 'Mystery', subtitle: 'Investigate', icon: Search },
    { id: 'predict', label: 'Predict', subtitle: 'Experiment', icon: FlaskConical },
    { id: 'create', label: 'Create', subtitle: 'Design', icon: Wrench }
  ];

  const resetSimulation = () => {
    setIsPlaying(false);
    setResetSignal((s) => s + 1);
  };

  const applyPreset = (mu, v0) => {
    setIsPlaying(false);
    setFrictionCoeff(mu);
    setInitialVelocity(v0);
    setResetSignal((s) => s + 1);
  };

  return (
    <div className="min-h-screen bg-[#06070a] text-zinc-100 font-sans selection:bg-sky-500/30">
      {/* Top Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#06070a]/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/30 flex items-center justify-center">
              <Compass className="w-4 h-4 text-sky-400" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-white">
                The Question Experience Engine
              </h1>
              <p className="text-[11px] text-zinc-500 hidden sm:block">
                Interactive Prototype • Newton&apos;s First Law
              </p>
            </div>
          </div>

          {/* Preserved Progress Indicator */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-400">
              <span>Progress</span>
              <span className="font-mono text-white">{progressStats.percent}%</span>
            </div>
            <div className="w-20 sm:w-28 h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-all duration-500"
                style={{ width: `${progressStats.percent}%` }}
              />
            </div>
            <button
              onClick={() => setBlueprintOpen((o) => !o)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] text-zinc-300 flex items-center gap-1.5 transition"
              title="Inspect Question Blueprint"
            >
              <Layers className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Blueprint</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {/* Optional Collapsible Question Blueprint (Layer 1 from Proposal) */}
        {blueprintOpen && (
          <section className="rounded-2xl border border-sky-400/20 bg-sky-500/[0.04] p-5 space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-sky-400 font-medium">
                <Layers className="w-3.5 h-3.5" />
                Layer 01 • Structured Question Blueprint
              </div>
              <button
                onClick={() => setBlueprintOpen(false)}
                className="text-xs text-zinc-400 hover:text-white"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <p className="text-zinc-500 mb-1">Topic & Category</p>
                <p className="text-zinc-200">{QUESTION_BLUEPRINT.topic}</p>
                <p className="text-zinc-400 mt-0.5">{QUESTION_BLUEPRINT.category}</p>
              </div>
              <div>
                <p className="text-zinc-500 mb-1">Learning Objective</p>
                <p className="text-zinc-200 leading-relaxed">{QUESTION_BLUEPRINT.learningObjective}</p>
              </div>
              <div>
                <p className="text-zinc-500 mb-1">Target Misconception</p>
                <p className="text-amber-300/90 leading-relaxed">{QUESTION_BLUEPRINT.possibleMisconception}</p>
              </div>
            </div>
          </section>
        )}

        {/* Original Question Anchor (Always Consistent Across Modes) */}
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Original Question</span>
            <span>•</span>
            <span className="text-sky-400/90">{QUESTION_BLUEPRINT.topic}</span>
          </div>
          <p className="text-lg sm:text-xl font-medium text-white leading-relaxed max-w-3xl">
            &ldquo;{QUESTION_BLUEPRINT.originalQuestion}&rdquo;
          </p>
        </section>

        {/* Seamless Mode Switcher (Central Feature) */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-white/[0.04] border border-white/10 w-full sm:w-auto">
            {modes.map((m) => {
              const Icon = m.icon;
              const active = activeMode === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => handleModeSwitch(m.id)}
                  className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    active
                      ? 'bg-white text-black shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{m.label}</span>
                  <span
                    className={`hidden md:inline text-[11px] ${
                      active ? 'text-zinc-600' : 'text-zinc-600'
                    }`}
                  >
                    {m.subtitle}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Preserved State Mini-Badges */}
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
            <span className="px-2 py-1 rounded-md border border-white/10 bg-white/[0.02]">
              Clues: <strong className="text-white">{revealedClues.length}/3</strong>
            </span>
            <span className="px-2 py-1 rounded-md border border-white/10 bg-white/[0.02]">
              Prediction:{' '}
              <strong className="text-white">{predictionLocked ? 'Locked' : 'Pending'}</strong>
            </span>
            <span className="px-2 py-1 rounded-md border border-white/10 bg-white/[0.02]">
              Runs: <strong className="text-white">{experimentHistory.length}</strong>
            </span>
          </div>
        </section>

        {/* Interactive Physics Stage */}
        <section className="space-y-3">
          <PuckSimulation
            mode={activeMode}
            initialVelocity={activeMode === 'mystery' ? 5.0 : initialVelocity}
            frictionCoeff={activeMode === 'mystery' ? 0.0 : frictionCoeff}
            isPlaying={isPlaying}
            setIsPlaying={setIsPlaying}
            resetSignal={resetSignal}
            onRunComplete={handleRunComplete}
            showForceVectors={activeMode !== 'mystery' || revealedClues.length === 3}
            mysteryConcealed={activeMode === 'mystery' && revealedClues.length < 3}
          />

          {/* Simulation Playback Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-black text-sm font-medium transition"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isPlaying ? 'Pause' : 'Run Simulation'}
              </button>
              <button
                onClick={resetSimulation}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/10 bg-white/[0.03] hover:bg-white/[0.07] text-zinc-300 text-sm transition"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>
            </div>

            <div className="text-xs text-zinc-500 font-mono">
              {activeMode === 'mystery'
                ? 'Active Scenario: Smooth Ice (μₖ = 0.00, v₀ = 5.0 m/s)'
                : `Active Sandbox: μₖ = ${frictionCoeff.toFixed(2)} • v₀ = ${initialVelocity.toFixed(1)} m/s`}
            </div>
          </div>
        </section>

        {/* MODE-SPECIFIC INTERACTIVE WORKSPACE */}
        <section className="pt-2">
          {/* ---------------- MYSTERY MODE ---------------- */}
          {activeMode === 'mystery' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Clues Investigation */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-medium text-white flex items-center gap-2">
                    <Search className="w-4 h-4 text-sky-400" />
                    Investigate the Evidence
                  </h2>
                  <span className="text-xs text-zinc-500">
                    {revealedClues.length} of {MYSTERY_CLUES.length} clues revealed
                  </span>
                </div>

                <div className="space-y-2.5">
                  {MYSTERY_CLUES.map((clue) => {
                    const isRevealed = revealedClues.includes(clue.id);
                    return (
                      <div
                        key={clue.id}
                        className={`rounded-xl border transition-all ${
                          isRevealed
                            ? 'border-white/15 bg-white/[0.03] p-4'
                            : 'border-white/10 bg-white/[0.015] p-3.5 hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5">
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/10 text-zinc-300">
                              {clue.tag}
                            </span>
                            <span className="text-sm font-medium text-white">{clue.title}</span>
                          </div>
                          {!isRevealed ? (
                            <button
                              onClick={() => handleRevealClue(clue.id)}
                              className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 font-medium"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Reveal
                            </button>
                          ) : (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          )}
                        </div>
                        {isRevealed && (
                          <div className="mt-3 pt-3 border-t border-white/10 space-y-1.5 text-sm">
                            <p className="text-zinc-300 leading-relaxed">{clue.detail}</p>
                            <p className="text-xs text-sky-400">Key Insight: {clue.insight}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Progressive Hints */}
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                      Progressive Hints
                    </span>
                    {hintsUsed < PROGRESSIVE_HINTS.length && (
                      <button
                        onClick={() => setHintsUsed((h) => h + 1)}
                        className="text-xs text-amber-400 hover:text-amber-300 font-medium"
                      >
                        Reveal Hint {hintsUsed + 1}
                      </button>
                    )}
                  </div>
                  {hintsUsed === 0 ? (
                    <p className="text-xs text-zinc-500">
                      Need scaffolding without giving away the answer? Reveal a hint step by step.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {PROGRESSIVE_HINTS.slice(0, hintsUsed).map((h) => (
                        <p key={h.level} className="text-xs text-zinc-300 leading-relaxed pl-3 border-l-2 border-amber-400/50">
                          <span className="text-amber-400 font-mono mr-1.5">H{h.level}:</span>
                          {h.text}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Identify & Explain */}
              <div className="lg:col-span-5 space-y-4">
                <h2 className="text-sm font-medium text-white">Identify & Explain</h2>
                <div className="space-y-3">
                  <textarea
                    value={mysteryExplanation}
                    onChange={(e) => {
                      setMysteryExplanation(e.target.value);
                      if (mysterySubmitted) setMysterySubmitted(false);
                    }}
                    rows={5}
                    placeholder="Based on the clues and motion, what happens to the puck and why?"
                    className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-sky-400/60 resize-none"
                  />
                  <button
                    onClick={() => setMysterySubmitted(true)}
                    disabled={!mysteryExplanation.trim()}
                    className="w-full py-2.5 rounded-lg bg-white text-black text-sm font-medium hover:bg-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed transition"
                  >
                    Submit Explanation
                  </button>
                </div>

                {mysteryFeedback && (
                  <div
                    className={`rounded-xl border p-4 text-sm space-y-1 ${
                      mysteryFeedback.type === 'success'
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                        : mysteryFeedback.type === 'partial'
                        ? 'border-sky-500/30 bg-sky-500/10 text-sky-200'
                        : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                    }`}
                  >
                    <p className="font-medium text-white">{mysteryFeedback.title}</p>
                    <p className="text-xs leading-relaxed opacity-90">{mysteryFeedback.message}</p>
                    <p className="text-[11px] opacity-60 pt-1">
                      Prototype note: Predefined adaptive guidance response.
                    </p>
                  </div>
                )}

                <button
                  onClick={() => handleModeSwitch('predict')}
                  className="w-full py-2 px-3 rounded-lg border border-white/10 bg-white/[0.02] hover:bg-white/[0.06] text-xs text-zinc-300 flex items-center justify-center gap-1.5 transition"
                >
                  Continue to Predict Mode
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* ---------------- PREDICT MODE ---------------- */}
          {activeMode === 'predict' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Prediction Selection */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-medium text-white flex items-center gap-2">
                    <FlaskConical className="w-4 h-4 text-sky-400" />
                    Step 1 — Predict the Outcome (at μₖ = 0.00)
                  </h2>
                  {predictionLocked && (
                    <span className="text-xs text-emerald-400 flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Locked
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PREDICTION_OPTIONS.map((opt) => {
                    const selected = prediction === opt.id;
                    return (
                      <button
                        key={opt.id}
                        disabled={predictionLocked}
                        onClick={() => setPrediction(opt.id)}
                        className={`text-left p-4 rounded-xl border transition ${
                          selected
                            ? 'border-sky-400 bg-sky-500/10'
                            : 'border-white/10 bg-white/[0.02] hover:border-white/25'
                        } ${predictionLocked && !selected ? 'opacity-45' : ''}`}
                      >
                        <p className="text-sm font-medium text-white">{opt.label}</p>
                        <p className="text-xs text-zinc-400 mt-1">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>

                {!predictionLocked ? (
                  <button
                    onClick={() => setPredictionLocked(true)}
                    disabled={!prediction}
                    className="px-5 py-2.5 rounded-lg bg-white text-black text-sm font-medium hover:bg-zinc-200 disabled:opacity-40 transition"
                  >
                    Lock Prediction & Test
                  </button>
                ) : (
                  <div className="rounded-xl border border-white/15 bg-white/[0.03] p-4 space-y-2">
                    <p className="text-xs uppercase tracking-wider text-zinc-400">
                      Prediction vs. Outcome
                    </p>
                    {prediction === 'constant-velocity' ? (
                      <p className="text-sm text-emerald-300">
                        Your prediction matches the physics! With zero friction (μₖ = 0.00), no net
                        horizontal force acts on the puck, so it maintains constant velocity.
                      </p>
                    ) : (
                      <p className="text-sm text-amber-300">
                        Compare your prediction with the simulation at μₖ = 0.00. Notice how the
                        velocity stays constant when friction is removed, and only slows down when
                        you increase friction below.
                      </p>
                    )}
                    <button
                      onClick={() => setPredictionLocked(false)}
                      className="text-xs text-zinc-400 hover:text-white underline"
                    >
                      Revise prediction
                    </button>
                  </div>
                )}
              </div>

              {/* Right: Interactive Friction Control */}
              <div className="lg:col-span-5 space-y-4">
                <h2 className="text-sm font-medium text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-sky-400" />
                  Step 2 — Vary Friction & Observe
                </h2>
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-400">Surface Friction (μₖ)</span>
                      <span className="font-mono text-white">{frictionCoeff.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="0.35"
                      step="0.01"
                      value={frictionCoeff}
                      onChange={(e) => {
                        setIsPlaying(false);
                        setFrictionCoeff(parseFloat(e.target.value));
                        setResetSignal((s) => s + 1);
                      }}
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <button
                      onClick={() => applyPreset(0.0, initialVelocity)}
                      className={`py-2 rounded-lg border transition ${
                        frictionCoeff === 0
                          ? 'border-sky-400/60 bg-sky-500/15 text-sky-300'
                          : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white'
                      }`}
                    >
                      Ideal Ice
                    </button>
                    <button
                      onClick={() => applyPreset(0.06, initialVelocity)}
                      className={`py-2 rounded-lg border transition ${
                        frictionCoeff === 0.06
                          ? 'border-sky-400/60 bg-sky-500/15 text-sky-300'
                          : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white'
                      }`}
                    >
                      Wet Glass
                    </button>
                    <button
                      onClick={() => applyPreset(0.22, initialVelocity)}
                      className={`py-2 rounded-lg border transition ${
                        frictionCoeff === 0.22
                          ? 'border-amber-400/60 bg-amber-500/15 text-amber-300'
                          : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white'
                      }`}
                    >
                      Rough Wood
                    </button>
                  </div>
                </div>

                <button
                  onClick={() => handleModeSwitch('create')}
                  className="w-full py-2 px-3 rounded-lg border border-white/10 bg-white/[0.02] hover:bg-white/[0.06] text-xs text-zinc-300 flex items-center justify-center gap-1.5 transition"
                >
                  Continue to Create Mode
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* ---------------- CREATE MODE ---------------- */}
          {activeMode === 'create' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Experiment Design Controls */}
              <div className="lg:col-span-7 space-y-4">
                <h2 className="text-sm font-medium text-white flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-sky-400" />
                  Design Your Motion Experiment
                </h2>

                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5 space-y-5">
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-300">Initial Velocity (v₀)</span>
                      <span className="font-mono text-emerald-400">{initialVelocity.toFixed(1)} m/s</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="10"
                      step="0.5"
                      value={initialVelocity}
                      onChange={(e) => {
                        setIsPlaying(false);
                        setInitialVelocity(parseFloat(e.target.value));
                        setResetSignal((s) => s + 1);
                      }}
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-300">Kinetic Friction (μₖ)</span>
                      <span className="font-mono text-amber-400">{frictionCoeff.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="0.35"
                      step="0.01"
                      value={frictionCoeff}
                      onChange={(e) => {
                        setIsPlaying(false);
                        setFrictionCoeff(parseFloat(e.target.value));
                        setResetSignal((s) => s + 1);
                      }}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  {/* Theoretical Stopping Distance Calculation */}
                  <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-zinc-400">Theoretical Stopping Distance:</span>
                    <span className="font-mono text-white">
                      {frictionCoeff === 0
                        ? '∞ (Never stops)'
                        : `${((initialVelocity * initialVelocity) / (2 * frictionCoeff * 9.81)).toFixed(2)} m`}
                    </span>
                  </div>
                </div>

                {/* Experiment History */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                    <History className="w-3.5 h-3.5" />
                    <span>Recorded Experiment Runs (Preserved Across Modes)</span>
                  </div>
                  {experimentHistory.length === 0 ? (
                    <p className="text-xs text-zinc-500 border border-dashed border-white/10 rounded-xl p-4">
                      Run the simulation above to log your experimental configurations and outcomes.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {experimentHistory.map((run) => (
                        <div
                          key={run.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-white/10 bg-white/[0.02] text-xs font-mono"
                        >
                          <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-zinc-300">
                            {run.mode}
                          </span>
                          <span className="text-zinc-300">v₀={run.initialVelocity.toFixed(1)} m/s</span>
                          <span className="text-zinc-300">μₖ={run.frictionCoeff.toFixed(2)}</span>
                          <span className="text-sky-400">d={run.distance.toFixed(1)} m</span>
                          <span className="text-zinc-500">t={run.duration.toFixed(1)} s</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right: Explain Experiment */}
              <div className="lg:col-span-5 space-y-4">
                <h2 className="text-sm font-medium text-white">Explain Your Experiment</h2>
                <textarea
                  value={createExplanation}
                  onChange={(e) => {
                    setCreateExplanation(e.target.value);
                    if (createSubmitted) setCreateSubmitted(false);
                  }}
                  rows={5}
                  placeholder="How did changing friction or initial velocity affect whether Newton's First Law was visibly demonstrated?"
                  className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-sky-400/60 resize-none"
                />
                <button
                  onClick={() => setCreateSubmitted(true)}
                  disabled={!createExplanation.trim()}
                  className="w-full py-2.5 rounded-lg bg-white text-black text-sm font-medium hover:bg-zinc-200 disabled:opacity-40 transition"
                >
                  Save Reflection
                </button>
                {createSubmitted && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
                    Reflection saved to your session. Switch back to <strong>Mystery</strong> or{' '}
                    <strong>Predict</strong> anytime—all clues, predictions, and runs remain intact.
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl border border-white/15 bg-zinc-900/95 backdrop-blur text-xs text-white shadow-xl flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-sky-400" />
          {toast}
        </div>
      )}
    </div>
  );
}