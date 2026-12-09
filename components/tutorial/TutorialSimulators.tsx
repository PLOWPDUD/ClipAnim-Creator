import React, { useState, useEffect, useRef } from 'react';
import { Icons } from '../../Icons';

// ==========================================
// 1. Squash & Stretch Physics Simulator
// ==========================================
export const SquashStretchSimulator: React.FC = () => {
  const [frame, setFrame] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [elasticity, setElasticity] = useState<number>(0.8);
  const [showGhosts, setShowGhosts] = useState<boolean>(true);
  const [showVectors] = useState<boolean>(true);
  const totalFrames = 6;

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setFrame(prev => (prev + 1) % totalFrames);
    }, 240);
    return () => clearInterval(interval);
  }, [isPlaying, totalFrames]);

  // Frame properties for physics stages
  const frameConfigs = [
    { name: 'Apex (Anticipation)', y: 20, scaleX: 1, scaleY: 1, desc: 'Zero velocity at top of arc. Preparing descent.' },
    { name: 'Accelerating Descent', y: 70, scaleX: 0.85, scaleY: 1.2, desc: 'Gravity accelerates velocity. Shape stretches along direction of motion.' },
    { name: 'Maximum Stretch', y: 130, scaleX: 0.7, scaleY: 1.4, desc: 'Maximum speed just before impact. Highest vertical elongation.' },
    { name: 'Ground Impact (Squash)', y: 175, scaleX: 1.55 * elasticity, scaleY: 0.55 / elasticity, desc: 'Sudden deceleration! Kinetic energy squashes mass outward horizontally.' },
    { name: 'Snappy Rebound (Elastic)', y: 120, scaleX: 0.8, scaleY: 1.3, desc: 'Stored elasticity launches object back into flight.' },
    { name: 'Deceleration to Apex', y: 50, scaleX: 0.95, scaleY: 1.05, desc: 'Decelerating upward until velocity reaches zero at apex.' }
  ];

  const current = frameConfigs[frame];

  return (
    <div className="space-y-3 bg-[#111115] p-4 rounded-2xl border border-gray-800 text-xs">
      <div className="flex items-center justify-between border-b border-gray-800 pb-2">
        <span className="font-bold text-amber-400 flex items-center gap-1.5 text-xs">
          <Icons.Sparkles size={14} />
          <span>Squash & Stretch Physics Engine</span>
        </span>
        <span className="text-[10px] font-mono text-gray-400 bg-gray-900 px-2 py-0.5 rounded border border-gray-800">
          Stage {frame + 1}/{totalFrames}
        </span>
      </div>

      {/* Physics Stage Viewport */}
      <div className="relative w-full h-52 bg-gray-950 rounded-xl border border-gray-800 overflow-hidden flex flex-col items-center justify-start p-3 select-none">
        {/* Trajectory Guide Arc */}
        <div className="absolute top-8 bottom-6 w-0.5 border-l-2 border-dashed border-gray-800 pointer-events-none" />

        {/* Floor Contact Line */}
        <div className="absolute bottom-6 left-4 right-4 h-0.5 bg-gradient-to-r from-transparent via-amber-500/80 to-transparent flex items-center justify-center">
          <span className="absolute -bottom-4 text-[9px] font-mono text-amber-400/80 uppercase tracking-wider">
            Contact Plane
          </span>
        </div>

        {/* Ghost Outlines */}
        {showGhosts && frameConfigs.map((cfg, idx) => {
          if (idx === frame) return null;
          const isPast = idx < frame;
          return (
            <div
              key={idx}
              className={`absolute rounded-full border pointer-events-none transition-opacity duration-200 ${
                isPast ? 'border-red-500/30 bg-red-500/5' : 'border-emerald-500/30 bg-emerald-500/5'
              }`}
              style={{
                top: `${cfg.y}px`,
                width: `${44 * cfg.scaleX}px`,
                height: `${44 * cfg.scaleY}px`,
                transform: 'translateX(-50%)',
                left: '50%'
              }}
            />
          );
        })}

        {/* Active Animated Ball */}
        <div
          className="absolute rounded-full bg-gradient-to-tr from-amber-500 via-orange-400 to-yellow-300 shadow-xl shadow-amber-500/30 border-2 border-white flex items-center justify-center transition-all duration-200"
          style={{
            top: `${current.y}px`,
            width: `${46 * current.scaleX}px`,
            height: `${46 * current.scaleY}px`,
            transform: 'translateX(-50%)',
            left: '50%'
          }}
        >
          <span className="text-[10px] font-black text-black/80">F{frame + 1}</span>
          
          {/* Velocity Vector Arrow */}
          {showVectors && (
            <div className={`absolute left-1/2 -translate-x-1/2 flex items-center justify-center pointer-events-none ${
              frame === 0 ? 'hidden' : frame <= 3 ? 'top-full pt-1 text-red-400' : 'bottom-full pb-1 text-emerald-400'
            }`}>
              {frame <= 3 ? (
                <div className="flex flex-col items-center">
                  <div className="w-0.5 h-3 bg-red-400" />
                  <Icons.ChevronDown size={12} className="-mt-1" />
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <Icons.ChevronUp size={12} className="-mb-1" />
                  <div className="w-0.5 h-3 bg-emerald-400" />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Stage State Tag */}
        <div className="absolute top-2.5 left-2.5 bg-black/80 backdrop-blur-md px-2.5 py-1 rounded-lg text-[10px] text-gray-200 border border-gray-800 font-mono shadow">
          <span className="text-amber-400 font-bold">{current.name}: </span>
          <span className="text-gray-300">{current.desc}</span>
        </div>
      </div>

      {/* Frame Scrubber Buttons */}
      <div className="grid grid-cols-6 gap-1.5">
        {frameConfigs.map((_, idx) => (
          <button
            key={idx}
            onClick={() => {
              setFrame(idx);
              setIsPlaying(false);
            }}
            className={`py-1 rounded-lg font-bold text-[10px] transition-all ${
              frame === idx
                ? 'bg-amber-500 text-black shadow font-black'
                : 'bg-gray-800/80 text-gray-300 hover:bg-gray-700'
            }`}
          >
            F{idx + 1}
          </button>
        ))}
      </div>

      {/* Physics Controls */}
      <div className="space-y-2 pt-2 border-t border-gray-800">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-gray-400">Elasticity / Bounciness:</span>
          <span className="font-mono text-amber-400 font-bold">{Math.round(elasticity * 100)}%</span>
        </div>
        <input
          type="range"
          min="0.4"
          max="1.2"
          step="0.05"
          value={elasticity}
          onChange={(e) => setElasticity(parseFloat(e.target.value))}
          className="w-full accent-amber-500 cursor-pointer h-1.5 bg-gray-800 rounded-lg"
        />

        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className={`px-3 py-1 rounded-xl font-bold transition-all flex items-center gap-1 text-[11px] ${
                isPlaying ? 'bg-amber-500 text-black shadow' : 'bg-gray-800 text-white hover:bg-gray-700'
              }`}
            >
              {isPlaying ? <Icons.Pause size={12} /> : <Icons.Play size={12} />}
              <span>{isPlaying ? 'Pause' : 'Play Loop'}</span>
            </button>

            <button
              onClick={() => setShowGhosts(!showGhosts)}
              className={`px-2.5 py-1 rounded-xl text-[10px] font-bold border transition-colors flex items-center gap-1 ${
                showGhosts ? 'bg-red-500/20 text-red-300 border-red-500/30' : 'bg-gray-800 text-gray-400 border-gray-700'
              }`}
            >
              <Icons.Ghost size={12} />
              <span>Ghost Trail</span>
            </button>
          </div>

          <button
            onClick={() => setFrame(prev => (prev + 1) % totalFrames)}
            className="text-[11px] text-amber-400 hover:underline font-bold flex items-center gap-0.5"
          >
            <span>Step</span>
            <Icons.ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 2. Interactive Mini Practice Canvas
// ==========================================
export const InteractiveMiniCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [activeTool, setActiveTool] = useState<'brush' | 'eraser' | 'line'>('brush');
  const [brushSize, setBrushSize] = useState<number>(6);
  const [brushColor, setBrushColor] = useState<string>('#f59e0b');
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [onionSkinEnabled, setOnionSkinEnabled] = useState<boolean>(false);
  const [ghostFrameData, setGhostFrameData] = useState<string | null>(null);

  const colors = ['#f59e0b', '#ef4444', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#ffffff', '#000000'];

  const getCanvasPos = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pos = getCanvasPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = brushSize;
    ctx.strokeStyle = activeTool === 'eraser' ? '#0b0b0e' : brushColor;
    setIsDrawing(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pos = getCanvasPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0b0b0e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const saveToGhostFrame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setGhostFrameData(canvas.toDataURL());
    clearCanvas();
    setOnionSkinEnabled(true);
  };

  useEffect(() => {
    clearCanvas();
  }, []);

  return (
    <div className="space-y-3 bg-[#111115] p-4 rounded-2xl border border-gray-800 text-xs">
      <div className="flex items-center justify-between border-b border-gray-800 pb-2">
        <span className="font-bold text-pink-400 flex items-center gap-1.5">
          <Icons.Brush size={14} />
          <span>Live Practice Scratchpad</span>
        </span>
        <span className="text-[10px] text-gray-400 font-mono">Interactive Stage</span>
      </div>

      {/* Mini Drawing Viewport */}
      <div className="relative w-full h-48 bg-[#0b0b0e] rounded-xl border border-gray-800 overflow-hidden select-none cursor-crosshair">
        {/* Onion Skin Ghost Underlay */}
        {onionSkinEnabled && ghostFrameData && (
          <img
            src={ghostFrameData}
            alt="Ghost Frame"
            className="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-30 filter hue-rotate-180 brightness-150"
          />
        )}

        <canvas
          ref={canvasRef}
          width={400}
          height={200}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          className="w-full h-full block"
        />

        {/* Floating Tool Controls */}
        <div className="absolute top-2 left-2 flex items-center gap-1 bg-black/80 backdrop-blur-md p-1 rounded-xl border border-gray-800">
          <button
            onClick={() => setActiveTool('brush')}
            className={`p-1.5 rounded-lg transition-colors ${activeTool === 'brush' ? 'bg-pink-600 text-white' : 'text-gray-400 hover:text-white'}`}
            title="Brush"
          >
            <Icons.Brush size={13} />
          </button>
          <button
            onClick={() => setActiveTool('eraser')}
            className={`p-1.5 rounded-lg transition-colors ${activeTool === 'eraser' ? 'bg-pink-600 text-white' : 'text-gray-400 hover:text-white'}`}
            title="Eraser"
          >
            <Icons.Eraser size={13} />
          </button>
        </div>

        <div className="absolute top-2 right-2 flex items-center gap-1">
          <button
            onClick={saveToGhostFrame}
            className="px-2 py-1 bg-indigo-600/80 hover:bg-indigo-500 text-white text-[10px] font-bold rounded-lg shadow flex items-center gap-1 transition-colors"
            title="Save as ghost & start next frame"
          >
            <Icons.Ghost size={11} />
            <span>Set Ghost</span>
          </button>
          <button
            onClick={clearCanvas}
            className="p-1 bg-red-600/60 hover:bg-red-500 text-white rounded-lg transition-colors"
            title="Clear Drawing"
          >
            <Icons.Trash2 size={13} />
          </button>
        </div>
      </div>

      {/* Palette & Size Options */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {/* Color Swatches */}
        <div className="flex items-center gap-1.5">
          {colors.map(c => (
            <button
              key={c}
              onClick={() => {
                setBrushColor(c);
                if (activeTool === 'eraser') setActiveTool('brush');
              }}
              className={`w-5 h-5 rounded-full border-2 transition-transform ${
                brushColor === c && activeTool === 'brush' ? 'border-white scale-125 shadow-md' : 'border-transparent hover:scale-110'
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>

        {/* Brush Size Slider */}
        <div className="flex items-center gap-2 text-[11px] text-gray-400">
          <span>Size: {brushSize}px</span>
          <input
            type="range"
            min="2"
            max="20"
            value={brushSize}
            onChange={(e) => setBrushSize(parseInt(e.target.value, 10))}
            className="w-16 accent-pink-500 h-1 bg-gray-800 rounded"
          />
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 3. Motion Tweening & Easing Curve Simulator
// ==========================================
export const TweeningCurveSimulator: React.FC = () => {
  const [curve, setCurve] = useState<'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'bounce' | 'elastic'>('easeInOut');
  const [progress, setProgress] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);

  // Easing calculations
  const calculateEase = (t: number, type: typeof curve) => {
    switch (type) {
      case 'linear':
        return t;
      case 'easeIn':
        return t * t * t;
      case 'easeOut':
        return 1 - Math.pow(1 - t, 3);
      case 'easeInOut':
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      case 'bounce': {
        const n1 = 7.5625;
        const d1 = 2.75;
        let x = t;
        if (x < 1 / d1) return n1 * x * x;
        if (x < 2 / d1) { x -= 1.5 / d1; return n1 * x * x + 0.75; }
        if (x < 2.5 / d1) { x -= 2.25 / d1; return n1 * x * x + 0.9375; }
        x -= 2.625 / d1; return n1 * x * x + 0.984375;
      }
      case 'elastic': {
        const c4 = (2 * Math.PI) / 3;
        if (t === 0) return 0;
        if (t === 1) return 1;
        return -Math.pow(2, 10 * t - 10) * Math.sin((t * 10 - 10.75) * c4);
      }
      default:
        return t;
    }
  };

  useEffect(() => {
    if (!isPlaying) return;
    let animFrame: number;
    let startTime: number | null = null;
    const duration = 1600; // ms

    const step = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const t = Math.min(1, (elapsed % duration) / duration);
      setProgress(t);
      animFrame = requestAnimationFrame(step);
    };

    animFrame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animFrame);
  }, [isPlaying, curve]);

  const easedValue = Math.max(0, Math.min(1.2, calculateEase(progress, curve)));

  return (
    <div className="space-y-3 bg-[#111115] p-4 rounded-2xl border border-gray-800 text-xs">
      <div className="flex items-center justify-between border-b border-gray-800 pb-2">
        <span className="font-bold text-indigo-400 flex items-center gap-1.5">
          <Icons.Wand2 size={14} />
          <span>Mathematical Tween & Easing Graph</span>
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="p-1 rounded hover:bg-gray-800 text-gray-300 transition-colors"
            title={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? <Icons.Pause size={12} /> : <Icons.Play size={12} />}
          </button>
          <span className="text-[10px] font-mono text-gray-400">f(t) = {curve}</span>
        </div>
      </div>

      {/* Visual Animation Track */}
      <div className="relative w-full h-32 bg-gray-950 rounded-xl border border-gray-800 p-4 flex flex-col justify-between overflow-hidden">
        {/* Track Guideline */}
        <div className="relative w-full h-1 bg-gray-800 rounded-full mt-6">
          <div
            className="absolute -top-3.5 w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-400 shadow-lg border-2 border-white flex items-center justify-center text-[10px] font-black text-white"
            style={{
              left: `calc(${easedValue * 85}% - 4px)`
            }}
          >
            ★
          </div>
        </div>

        {/* Start / End Markers */}
        <div className="flex items-center justify-between text-[10px] font-mono text-gray-500">
          <span>Keyframe A (0%)</span>
          <span>Keyframe B (100%)</span>
        </div>

        {/* Timeline Scrub Progress Bar */}
        <div className="w-full bg-gray-900 rounded-full h-1.5 overflow-hidden">
          <div className="bg-indigo-500 h-full transition-all" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      {/* Curve Type Selector Buttons */}
      <div className="grid grid-cols-3 gap-1.5 text-[10px]">
        {(['linear', 'easeIn', 'easeOut', 'easeInOut', 'bounce', 'elastic'] as const).map(c => (
          <button
            key={c}
            onClick={() => setCurve(c)}
            className={`py-1.5 px-2 rounded-lg font-bold capitalize transition-all ${
              curve === c ? 'bg-indigo-600 text-white shadow' : 'bg-gray-800/80 text-gray-400 hover:text-white'
            }`}
          >
            {c === 'easeInOut' ? 'Ease In-Out' : c === 'easeIn' ? 'Ease In' : c === 'easeOut' ? 'Ease Out' : c}
          </button>
        ))}
      </div>
    </div>
  );
};

// ==========================================
// 4. Interactive Game Script & Actor Simulator
// ==========================================
export const GameScriptSimulator: React.FC = () => {
  const [posX, setPosX] = useState<number>(50);
  const [posY, setPosY] = useState<number>(110);
  const [score, setScore] = useState<number>(0);
  const [actorColor, setActorColor] = useState<string>('#10b981');
  const [isJumping, setIsJumping] = useState<boolean>(false);
  const [dialogue, setDialogue] = useState<string>('Press Arrow Keys to move me!');

  const moveLeft = () => setPosX(prev => Math.max(10, prev - 15));
  const moveRight = () => setPosX(prev => Math.min(260, prev + 15));
  const jump = () => {
    if (isJumping) return;
    setIsJumping(true);
    setPosY(50);
    setTimeout(() => {
      setPosY(110);
      setIsJumping(false);
    }, 350);
  };

  const handleActorClick = () => {
    setScore(prev => prev + 10);
    const colors = ['#10b981', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6'];
    setActorColor(colors[Math.floor(Math.random() * colors.length)]);
    setDialogue(`Clicked! +10 Points! (Total: ${score + 10})`);
  };

  return (
    <div className="space-y-3 bg-[#111115] p-4 rounded-2xl border border-gray-800 text-xs">
      <div className="flex items-center justify-between border-b border-gray-800 pb-2">
        <span className="font-bold text-emerald-400 flex items-center gap-1.5">
          <Icons.Gamepad2 size={14} />
          <span>Interactive Script & Collision Stage</span>
        </span>
        <span className="text-[10px] font-mono text-emerald-300 font-bold bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/30">
          Score: {score}
        </span>
      </div>

      {/* Mini Playable Stage */}
      <div className="relative w-full h-44 bg-gray-950 rounded-xl border border-gray-800 overflow-hidden select-none">
        {/* Dialogue Bubble */}
        <div className="absolute top-2 left-2 right-2 bg-black/80 backdrop-blur-md px-3 py-1 rounded-lg text-[10px] text-emerald-300 border border-emerald-500/30 font-mono shadow truncate">
          💬 {dialogue}
        </div>

        {/* Floor */}
        <div className="absolute bottom-4 left-0 right-0 h-1 bg-emerald-800/60" />

        {/* Interactive Actor */}
        <div
          onClick={handleActorClick}
          className="absolute w-10 h-10 rounded-xl shadow-lg border-2 border-white flex flex-col items-center justify-center cursor-pointer transition-all duration-200 active:scale-90"
          style={{
            left: `${posX}px`,
            top: `${posY}px`,
            backgroundColor: actorColor
          }}
          title="Click actor to trigger onClick event!"
        >
          <span className="text-[14px]">🤖</span>
          <span className="text-[7px] font-black text-white bg-black/60 px-1 rounded -mt-1">Actor</span>
        </div>

        {/* Collectible Star */}
        <div
          onClick={() => {
            setScore(prev => prev + 50);
            setDialogue('★ Collected Star! +50 Points!');
          }}
          className="absolute top-16 right-8 text-xl animate-bounce cursor-pointer hover:scale-125 transition-transform"
          title="Click to collect!"
        >
          ⭐
        </div>
      </div>

      {/* Stage Controller Controls */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-1">
          <button
            onClick={moveLeft}
            className="p-2 bg-gray-800 hover:bg-gray-700 text-white rounded-xl active:scale-95 font-bold"
            title="Move Left"
          >
            <Icons.ChevronLeft size={14} />
          </button>
          <button
            onClick={jump}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl active:scale-95 font-bold text-[11px]"
            title="Jump"
          >
            Jump (Space)
          </button>
          <button
            onClick={moveRight}
            className="p-2 bg-gray-800 hover:bg-gray-700 text-white rounded-xl active:scale-95 font-bold"
            title="Move Right"
          >
            <Icons.ChevronRight size={14} />
          </button>
        </div>

        <button
          onClick={() => {
            setScore(0);
            setPosX(50);
            setDialogue('Game restarted!');
          }}
          className="text-[10px] text-gray-400 hover:text-white underline font-mono"
        >
          Reset
        </button>
      </div>
    </div>
  );
};

// ==========================================
// 5. Symbol Architecture & Target Frame Binding Simulator
// ==========================================
export const SymbolFrameBindingSimulator: React.FC = () => {
  const [activeFrame, setActiveFrame] = useState<number>(0);
  const [targetConfig, setTargetConfig] = useState<{ [key: string]: number | 'all' }>({
    playerHero: 'all',
    powerUpCoin: 1, // only on Frame 2
    bossMonster: 2  // only on Frame 3
  });

  const actors = [
    { id: 'playerHero', name: 'Hero (MovieClip)', emoji: '🦸‍♂️', color: 'bg-blue-600' },
    { id: 'powerUpCoin', name: 'Coin (Graphic)', emoji: '🪙', color: 'bg-amber-600' },
    { id: 'bossMonster', name: 'Dragon Boss', emoji: '🐲', color: 'bg-red-600' }
  ];

  return (
    <div className="space-y-3 bg-[#111115] p-4 rounded-2xl border border-gray-800 text-xs">
      <div className="flex items-center justify-between border-b border-gray-800 pb-2">
        <span className="font-bold text-blue-400 flex items-center gap-1.5">
          <Icons.Library size={14} />
          <span>Symbol & Target Frame Binding Simulator</span>
        </span>
        <span className="text-[10px] font-mono text-blue-300 bg-blue-950/60 px-2 py-0.5 rounded border border-blue-500/30">
          Viewing Frame {activeFrame + 1}
        </span>
      </div>

      {/* Mini Stage Viewport */}
      <div className="relative w-full h-36 bg-gray-950 rounded-xl border border-gray-800 p-3 flex items-center justify-around overflow-hidden select-none">
        <div className="absolute top-2 left-2 text-[10px] font-mono text-gray-500">
          Stage Canvas (Frame {activeFrame + 1})
        </div>

        {actors.map(actor => {
          const target = targetConfig[actor.id];
          const isVisible = target === 'all' || target === activeFrame;

          return (
            <div
              key={actor.id}
              className={`flex flex-col items-center gap-1 p-2 rounded-xl border transition-all duration-300 ${
                isVisible
                  ? 'border-blue-500/50 bg-gray-900/80 scale-100 opacity-100 shadow-lg'
                  : 'border-dashed border-gray-800 bg-gray-950/40 scale-90 opacity-20 filter grayscale'
              }`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow ${actor.color}`}>
                {actor.emoji}
              </div>
              <span className="text-[9px] font-bold text-gray-300 truncate max-w-[70px]">{actor.name}</span>
              <span className={`text-[8px] font-mono px-1 rounded ${isVisible ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/30' : 'bg-gray-800 text-gray-500'}`}>
                {isVisible ? 'ON STAGE' : 'HIDDEN'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Frame Timeline Selector */}
      <div className="flex items-center justify-between bg-gray-900/80 p-1.5 rounded-xl border border-gray-800">
        <span className="text-[10px] text-gray-400 font-medium pl-1">Scrub Frame:</span>
        <div className="flex items-center gap-1">
          {[0, 1, 2, 3].map(f => (
            <button
              key={f}
              onClick={() => setActiveFrame(f)}
              className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-all ${
                activeFrame === f ? 'bg-blue-600 text-white shadow' : 'bg-gray-800 text-gray-400 hover:text-white'
              }`}
            >
              Frame {f + 1}
            </button>
          ))}
        </div>
      </div>

      {/* Frame Binding Selectors */}
      <div className="space-y-1.5 pt-1">
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Configure Actor Placement:</span>
        <div className="grid grid-cols-3 gap-1.5 text-[10px]">
          {actors.map(actor => (
            <div key={actor.id} className="bg-gray-900 p-2 rounded-xl border border-gray-800 flex flex-col gap-1">
              <span className="font-bold text-gray-300 truncate">{actor.name}</span>
              <select
                value={targetConfig[actor.id]}
                onChange={(e) => {
                  const val = e.target.value === 'all' ? 'all' : parseInt(e.target.value, 10);
                  setTargetConfig(prev => ({ ...prev, [actor.id]: val }));
                }}
                className="bg-black text-white text-[9px] border border-gray-700 rounded px-1 py-0.5"
              >
                <option value="all">✨ All Frames</option>
                <option value={0}>Frame 1</option>
                <option value={1}>Frame 2</option>
                <option value={2}>Frame 3</option>
                <option value={3}>Frame 4</option>
              </select>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 7. Spritesheet & Starling XML Atlas Simulator
// ==========================================
export const SpritesheetAtlasSimulator: React.FC = () => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [activeFrame, setActiveFrame] = useState<number>(0);

  const frames = [
    { name: 'idle_01', emoji: '🧍', x: 0, y: 0, w: 64, h: 64 },
    { name: 'walk_01', emoji: '🚶', x: 64, y: 0, w: 64, h: 64 },
    { name: 'walk_02', emoji: '🏃', x: 128, y: 0, w: 64, h: 64 },
    { name: 'jump_01', emoji: '🧗', x: 0, y: 64, w: 64, h: 64 },
    { name: 'attack_01', emoji: '⚔️', x: 64, y: 64, w: 64, h: 64 },
    { name: 'hit_01', emoji: '💥', x: 128, y: 64, w: 64, h: 64 }
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveFrame(prev => (prev + 1) % frames.length);
    }, 320);
    return () => clearInterval(interval);
  }, [frames.length]);

  return (
    <div className="space-y-3 bg-[#111115] p-4 rounded-2xl border border-gray-800 text-xs">
      <div className="flex items-center justify-between border-b border-gray-800 pb-2">
        <span className="font-bold text-purple-400 flex items-center gap-1.5">
          <Icons.FileArchive size={14} />
          <span>Starling XML Texture Atlas Packer</span>
        </span>
        <span className="text-[10px] font-mono text-purple-300">192x128 Packed Atlas</span>
      </div>

      <div className="grid grid-cols-12 gap-3 items-center">
        {/* Spritesheet Texture Map Grid */}
        <div className="col-span-7 bg-gray-950 p-2 rounded-xl border border-gray-800 relative">
          <div className="grid grid-cols-3 gap-1">
            {frames.map((f, idx) => (
              <div
                key={f.name}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className={`aspect-square rounded-lg flex flex-col items-center justify-center border transition-all cursor-pointer ${
                  hoveredIndex === idx || activeFrame === idx
                    ? 'border-purple-400 bg-purple-950/60 shadow-lg scale-105'
                    : 'border-gray-800 bg-gray-900/60 hover:border-gray-600'
                }`}
              >
                <span className="text-xl">{f.emoji}</span>
                <span className="text-[8px] font-mono text-gray-400">{f.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Live Looping Animated Output */}
        <div className="col-span-5 bg-gray-950 p-3 rounded-xl border border-gray-800 flex flex-col items-center justify-center space-y-2">
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Engine Playback</span>
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-900 to-indigo-950 border-2 border-purple-500/50 flex items-center justify-center text-3xl shadow-inner">
            {frames[activeFrame].emoji}
          </div>
          <span className="text-[9px] font-mono text-purple-300">{frames[activeFrame].name}</span>
        </div>
      </div>

      {/* Starling XML Inspector */}
      <div className="bg-black/90 p-2.5 rounded-xl border border-gray-800 font-mono text-[9px] text-gray-300 overflow-x-auto">
        <span className="text-purple-400 font-bold">&lt;TextureAtlas imagePath="spritesheet.png"&gt;</span>
        <div className="pl-3 text-gray-400">
          &lt;SubTexture name="{frames[hoveredIndex ?? activeFrame].name}" x="{frames[hoveredIndex ?? activeFrame].x}" y="{frames[hoveredIndex ?? activeFrame].y}" width="64" height="64" /&gt;
        </div>
        <span className="text-purple-400 font-bold">&lt;/TextureAtlas&gt;</span>
      </div>
    </div>
  );
};

// ==========================================
// 8. All-Genre Playable Game Blueprints Simulator
// ==========================================
export type GameGenreDemoId =
  | 'platformer'
  | 'topdown'
  | 'shooter'
  | 'runner'
  | 'clicker'
  | 'pong'
  | 'quiz';

interface GameBlueprintsSimulatorProps {
  initialGenre?: GameGenreDemoId;
}

const GENRE_META: Record<
  GameGenreDemoId,
  {
    label: string;
    emoji: string;
    hint: string;
    code: string;
  }
> = {
  platformer: {
    label: 'Platformer',
    emoji: '🏃',
    hint: 'Move Left/Right & Jump onto the floating ledge to grab the coin!',
    code: `// Actor: player
this.vy = 0; this.grounded = false;
this.onUpdate = function(dt) {
  if (isKeyDown('ArrowRight') || isKeyDown('d')) this.x += 220 * dt;
  if (isKeyDown('ArrowLeft')  || isKeyDown('a')) this.x -= 220 * dt;
  if ((isKeyDown(' ') || isKeyDown('ArrowUp')) && this.grounded) {
    this.vy = -440; this.grounded = false; playSound(0);
  }
  this.vy += 1100 * dt;
  this.y += this.vy * dt;
  if (this.hitTest(plat1) && this.vy >= 0) {
    this.y = plat1.y - this.height; this.vy = 0; this.grounded = true;
  }
};`
  },
  topdown: {
    label: 'Top-Down RPG',
    emoji: '🗡️',
    hint: 'Walk around walls, grab the golden Key, then touch the Locked Door!',
    code: `// Actor: hero (sliding wall collision + key flag)
this.onUpdate = function(dt) {
  var oldX = this.x, oldY = this.y;
  if (isKeyDown('ArrowRight')) this.x += 180 * dt;
  if (isKeyDown('ArrowLeft'))  this.x -= 180 * dt;
  if (this.hitTest(wall1)) this.x = oldX;
  if (isKeyDown('ArrowDown'))  this.y += 180 * dt;
  if (isKeyDown('ArrowUp'))    this.y -= 180 * dt;
  if (this.hitTest(wall1)) this.y = oldY;
  if (this.hitTest(keyItem)) { _root.hasKey = true; keyItem.destroy(); }
  if (this.hitTest(door) && _root.hasKey) gotoAndStop(2);
};`
  },
  shooter: {
    label: 'Space Shooter',
    emoji: '🚀',
    hint: 'Steer Left/Right and click or press FIRE to blast alien waves!',
    code: `// Actor: ship (Actor Pool shooting + hitTest)
var cool = 0;
this.onUpdate = function(dt) {
  cool = Math.max(0, cool - dt);
  if (isKeyDown('ArrowLeft'))  this.x -= 250 * dt;
  if (isKeyDown('ArrowRight')) this.x += 250 * dt;
  if ((isKeyDown(' ') || isMouseDown) && cool <= 0) {
    var b = !bullet1.visible ? bullet1 : bullet2;
    b.visible = true; b.x = this.x + 14; b.y = this.y - 12;
    cool = 0.22; playSound(0);
  }
};`
  },
  runner: {
    label: 'Flappy / Runner',
    emoji: '🐤',
    hint: 'Click the stage or hit Flap to fly through the scrolling green pipes!',
    code: `// Actor: bird + scrolling pipe pair
this.vy = 0;
this.onUpdate = function(dt) {
  this.vy += 900 * dt; this.y += this.vy * dt;
  this.rotation = clamp(this.vy * 0.08, -30, 70);
  if (this.hitTest(pipeTop) || this.hitTest(pipeBot)) {
    saveGame('best_flappy', Math.max(loadGame('best_flappy', 0), score));
    gotoAndStop(2);
  }
};`
  },
  clicker: {
    label: 'Clicker / Target',
    emoji: '🎯',
    hint: 'Click the moving gem for combos, or buy +1/s Auto-Miners with coins!',
    code: `// Actor: cookieGem (squash feedback + passive income)
var timer = 0;
this.onClick = function() {
  addScore(_root.clickPower || 1);
  this.scaleX = 0.8; this.scaleY = 0.8;
  spawnParticle({ x: this.x + 20, y: this.y + 20, color: '#fbbf24' });
};
this.onUpdate = function(dt) {
  this.scaleX = lerp(this.scaleX, 1, 12 * dt);
  this.scaleY = lerp(this.scaleY, 1, 12 * dt);
  timer += dt; if (timer >= 1) { timer = 0; addScore(_root.autoRate || 0); }
};`
  },
  pong: {
    label: 'Pong / Breakout',
    emoji: '🏓',
    hint: 'Slide paddle Left/Right (or hover) to bounce the ball into bricks!',
    code: `// Actor: ball (reflection + brick destruction)
this.vx = 4; this.vy = -4;
this.onUpdate = function() {
  if (this.x <= 0 || this.x + this.width >= 800) this.vx *= -1;
  if (this.y <= 0) this.vy *= -1;
  if (this.hitTest(paddle) && this.vy > 0) {
    this.vy = -Math.abs(this.vy);
    this.vx = ((this.x - paddle.x) - 35) * 0.14;
  }
  if (this.hitTest(brick1)) { brick1.destroy(); this.vy *= -1; addScore(20); }
};`
  },
  quiz: {
    label: 'Quiz / Story',
    emoji: '📜',
    hint: 'Click choices to branch frames with gotoAndStop() & track score!',
    code: `// Frame 1 Script: stop();
// Choice Actor Script:
this.onClick = function() {
  playSound(0);
  if (this.name === 'btnCorrect') {
    addScore(100);
    gotoAndStop(2); // Victory Screen
  } else {
    gotoAndStop(3); // Try Again Screen
  }
};`
  }
};

export const GameBlueprintsSimulator: React.FC<GameBlueprintsSimulatorProps> = ({
  initialGenre = 'platformer',
}) => {
  const [genre, setGenre] = useState<GameGenreDemoId>(initialGenre);
  const [score, setScore] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<string>(GENRE_META[initialGenre].hint);
  const [showCode, setShowCode] = useState<boolean>(false);
  const [autoRate, setAutoRate] = useState<number>(0);
  const [quizStep, setQuizStep] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<{ left: boolean; right: boolean; up: boolean; down: boolean; action: boolean }>({
    left: false,
    right: false,
    up: false,
    down: false,
    action: false,
  });

  // Mutable simulation state inside ref for smooth 60fps canvas rendering
  const simRef = useRef<any>({});

  useEffect(() => {
    setGenre(initialGenre);
  }, [initialGenre]);

  const initSimState = (g: GameGenreDemoId) => {
    setScore(0);
    setAutoRate(0);
    setQuizStep(0);
    setStatusMsg(GENRE_META[g].hint);

    if (g === 'platformer') {
      simRef.current = {
        px: 36,
        py: 120,
        vx: 0,
        vy: 0,
        grounded: false,
        coinCollected: false,
        tick: 0,
      };
    } else if (g === 'topdown') {
      simRef.current = {
        px: 28,
        py: 76,
        hasKey: false,
        won: false,
      };
    } else if (g === 'shooter') {
      simRef.current = {
        sx: 152,
        cool: 0,
        bullets: [] as { x: number; y: number }[],
        enemies: [
          { x: 40, y: 18, dx: 55 },
          { x: 150, y: 38, dx: -65 },
          { x: 250, y: 20, dx: 60 },
        ],
        sparks: [] as { x: number; y: number; vx: number; vy: number; life: number }[],
      };
    } else if (g === 'runner') {
      simRef.current = {
        by: 80,
        vy: 0,
        pipeX: 300,
        gapY: 75,
        passed: false,
        dead: false,
      };
    } else if (g === 'clicker') {
      simRef.current = {
        tx: 145,
        ty: 68,
        scale: 1,
        timer: 0,
        auto: 0,
        sparks: [] as { x: number; y: number; vx: number; vy: number; life: number }[],
      };
    } else if (g === 'pong') {
      simRef.current = {
        padX: 130,
        bx: 165,
        by: 120,
        vx: 145,
        vy: -155,
        bricks: [
          { x: 25, y: 22, alive: true, c: '#f43f5e' },
          { x: 88, y: 22, alive: true, c: '#f59e0b' },
          { x: 151, y: 22, alive: true, c: '#10b981' },
          { x: 214, y: 22, alive: true, c: '#3b82f6' },
          { x: 277, y: 22, alive: true, c: '#a855f7' },
        ],
      };
    } else {
      simRef.current = {};
    }
  };

  useEffect(() => {
    initSimState(genre);
  }, [genre]);

  useEffect(() => {
    if (genre === 'quiz') return;
    let rafId: number;
    let last = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const W = canvas.width;
        const H = canvas.height;
        const s = simRef.current;
        const inp = inputRef.current;

        ctx.fillStyle = '#07090f';
        ctx.fillRect(0, 0, W, H);

        // Subtle grid
        ctx.strokeStyle = 'rgba(255,255,255,0.04)';
        ctx.lineWidth = 1;
        for (let gx = 0; gx < W; gx += 28) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, H);
          ctx.stroke();
        }
        for (let gy = 0; gy < H; gy += 28) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(W, gy);
          ctx.stroke();
        }

        if (genre === 'platformer') {
          s.tick += dt;
          const speed = 175;
          if (inp.left) s.px -= speed * dt;
          if (inp.right) s.px += speed * dt;
          s.px = Math.max(8, Math.min(W - 30, s.px));

          if ((inp.up || inp.action) && s.grounded) {
            s.vy = -340;
            s.grounded = false;
          }

          s.vy += 880 * dt;
          s.py += s.vy * dt;
          s.grounded = false;

          // Ground
          if (s.py + 24 >= H - 18) {
            s.py = H - 18 - 24;
            s.vy = 0;
            s.grounded = true;
          }
          // Floating platform (x: 135..245, y: 102)
          if (s.px + 22 > 135 && s.px < 245 && s.py + 24 >= 102 && s.py + 24 <= 118 && s.vy >= 0) {
            s.py = 102 - 24;
            s.vy = 0;
            s.grounded = true;
          }

          // Draw ground & platform
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(0, H - 18, W, 18);
          ctx.fillStyle = '#10b981';
          ctx.fillRect(0, H - 18, W, 3);
          ctx.fillStyle = '#334155';
          ctx.fillRect(135, 102, 110, 10);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(135, 102, 110, 3);

          // Spike hazard at bottom x=275..297
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.moveTo(275, H - 18);
          ctx.lineTo(286, H - 36);
          ctx.lineTo(297, H - 18);
          ctx.fill();
          if (s.px + 20 > 277 && s.px < 295 && s.py + 24 > H - 34) {
            s.px = 28;
            s.py = 90;
            s.vy = 0;
            setStatusMsg('Ouch! hitTest(spike) respawned player at start.');
          }

          // Coin on platform
          if (!s.coinCollected) {
            const cy = 76 + Math.sin(s.tick * 5) * 4;
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(190, cy, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fef08a';
            ctx.stroke();
            if (Math.hypot(s.px + 11 - 190, s.py + 12 - cy) < 20) {
              s.coinCollected = true;
              setScore(prev => prev + 50);
              setStatusMsg('Coin collected! addScore(50) + coin.destroy()');
            }
          }

          // Player
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(s.px, s.py, 22, 24);
          ctx.fillStyle = '#fff';
          ctx.fillRect(s.px + 5, s.py + 6, 4, 4);
          ctx.fillRect(s.px + 13, s.py + 6, 4, 4);
        } else if (genre === 'topdown') {
          const oldX = s.px;
          const oldY = s.py;
          const spd = 145;
          if (inp.left) s.px -= spd * dt;
          if (inp.right) s.px += spd * dt;
          s.px = Math.max(8, Math.min(W - 28, s.px));
          // Wall collision X
          if (s.px + 20 > 120 && s.px < 142 && s.py + 20 > 35 && s.py < 135) s.px = oldX;

          if (inp.up) s.py -= spd * dt;
          if (inp.down) s.py += spd * dt;
          s.py = Math.max(8, Math.min(H - 28, s.py));
          // Wall collision Y
          if (s.px + 20 > 120 && s.px < 142 && s.py + 20 > 35 && s.py < 135) s.py = oldY;

          // Wall
          ctx.fillStyle = '#475569';
          ctx.fillRect(120, 35, 22, 100);
          ctx.strokeStyle = '#94a3b8';
          ctx.strokeRect(120, 35, 22, 100);

          // Key item
          if (!s.hasKey) {
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(195, 118, 16, 16);
            ctx.fillStyle = '#000';
            ctx.font = 'bold 10px sans-serif';
            ctx.fillText('🔑', 195, 130);
            if (s.px + 20 > 195 && s.px < 211 && s.py + 20 > 118 && s.py < 134) {
              s.hasKey = true;
              setScore(prev => prev + 25);
              setStatusMsg('_root.hasKey = true! Now touch the green Door.');
            }
          }

          // Door
          ctx.fillStyle = s.hasKey ? '#10b981' : '#7f1d1d';
          ctx.fillRect(290, 62, 26, 44);
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 9px monospace';
          ctx.fillText(s.hasKey ? 'OPEN' : 'LOCK', 291, 88);
          if (s.hasKey && !s.won && s.px + 20 > 290) {
            s.won = true;
            setScore(prev => prev + 100);
            setStatusMsg('Door unlocked -> gotoAndStop("Level2")!');
          }

          // Hero
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(s.px, s.py, 20, 20);
          ctx.strokeStyle = '#fff';
          ctx.strokeRect(s.px, s.py, 20, 20);
        } else if (genre === 'shooter') {
          s.cool = Math.max(0, s.cool - dt);
          if (inp.left) s.sx -= 200 * dt;
          if (inp.right) s.sx += 200 * dt;
          s.sx = Math.max(16, Math.min(W - 44, s.sx));

          if ((inp.action || inp.up) && s.cool <= 0) {
            s.bullets.push({ x: s.sx + 13, y: H - 36 });
            s.cool = 0.22;
          }

          // Update bullets
          for (let i = s.bullets.length - 1; i >= 0; i--) {
            s.bullets[i].y -= 280 * dt;
            ctx.fillStyle = '#22d3ee';
            ctx.fillRect(s.bullets[i].x, s.bullets[i].y, 4, 12);
            if (s.bullets[i].y < -15) s.bullets.splice(i, 1);
          }

          // Update enemies
          s.enemies.forEach((en: any) => {
            en.x += en.dx * dt;
            if (en.x < 12 || en.x > W - 36) en.dx *= -1;
            ctx.fillStyle = '#f43f5e';
            ctx.fillRect(en.x, en.y, 24, 18);
            ctx.fillStyle = '#fff';
            ctx.fillRect(en.x + 4, en.y + 5, 4, 4);
            ctx.fillRect(en.x + 16, en.y + 5, 4, 4);

            for (let b = s.bullets.length - 1; b >= 0; b--) {
              const bl = s.bullets[b];
              if (bl.x + 4 > en.x && bl.x < en.x + 24 && bl.y < en.y + 18 && bl.y + 12 > en.y) {
                s.bullets.splice(b, 1);
                for (let p = 0; p < 6; p++) {
                  s.sparks.push({
                    x: en.x + 12,
                    y: en.y + 9,
                    vx: (Math.random() - 0.5) * 140,
                    vy: (Math.random() - 0.5) * 140,
                    life: 0.35,
                  });
                }
                en.x = 20 + Math.random() * (W - 60);
                setScore(prev => prev + 30);
                setStatusMsg('Hit! spawnParticle() + bullet.destroy() (+30 pts)');
              }
            }
          });

          // Particles
          for (let i = s.sparks.length - 1; i >= 0; i--) {
            const p = s.sparks[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt;
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(p.x, p.y, 3, 3);
            if (p.life <= 0) s.sparks.splice(i, 1);
          }

          // Ship
          ctx.fillStyle = '#60a5fa';
          ctx.beginPath();
          ctx.moveTo(s.sx + 15, H - 36);
          ctx.lineTo(s.sx + 30, H - 12);
          ctx.lineTo(s.sx, H - 12);
          ctx.closePath();
          ctx.fill();
        } else if (genre === 'runner') {
          if (!s.dead) {
            if (inp.action || inp.up) {
              s.vy = -210;
              inp.action = false;
              inp.up = false;
            }
            s.vy += 650 * dt;
            s.by += s.vy * dt;
            s.pipeX -= 125 * dt;

            if (s.pipeX < -32) {
              s.pipeX = W + 10;
              s.gapY = 48 + Math.random() * (H - 115);
              s.passed = false;
            }
            if (!s.passed && s.pipeX + 28 < 68) {
              s.passed = true;
              setScore(prev => prev + 1);
              setStatusMsg('Cleared pipe! addScore(1) + saveGame("best", score)');
            }

            // Collision with ground, ceiling, or pipes
            const hitPipe = 84 > s.pipeX && 68 < s.pipeX + 28 && (s.by < s.gapY || s.by + 16 > s.gapY + 54);
            if (hitPipe || s.by < 0 || s.by + 16 > H) {
              s.dead = true;
              setStatusMsg('Crashed! Hit Reset (or Flap) to try again.');
            }
          } else if (inp.action || inp.up) {
            inp.action = false;
            inp.up = false;
            initSimState('runner');
          }

          // Pipes
          ctx.fillStyle = '#22c55e';
          ctx.fillRect(s.pipeX, 0, 28, s.gapY);
          ctx.fillRect(s.pipeX, s.gapY + 54, 28, H - (s.gapY + 54));

          // Bird
          ctx.save();
          ctx.translate(76, s.by + 8);
          ctx.rotate(Math.max(-0.45, Math.min(0.85, s.vy * 0.0025)));
          ctx.fillStyle = s.dead ? '#ef4444' : '#facc15';
          ctx.fillRect(-10, -8, 20, 16);
          ctx.fillStyle = '#f97316';
          ctx.fillRect(6, -2, 7, 5);
          ctx.restore();
        } else if (genre === 'clicker') {
          s.scale += (1 - s.scale) * 12 * dt;
          s.timer += dt;
          if (s.timer >= 1) {
            s.timer = 0;
            if (s.auto > 0) setScore(prev => prev + s.auto);
          }

          // Target Gem
          ctx.save();
          ctx.translate(s.tx + 22, s.ty + 22);
          ctx.scale(s.scale, s.scale);
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.moveTo(0, -22);
          ctx.lineTo(22, 0);
          ctx.lineTo(0, 22);
          ctx.lineTo(-22, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#fef3c7';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();

          for (let i = s.sparks.length - 1; i >= 0; i--) {
            const p = s.sparks[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt;
            ctx.fillStyle = '#fde047';
            ctx.fillRect(p.x, p.y, 4, 4);
            if (p.life <= 0) s.sparks.splice(i, 1);
          }
        } else if (genre === 'pong') {
          if (inp.left) s.padX -= 220 * dt;
          if (inp.right) s.padX += 220 * dt;
          s.padX = Math.max(4, Math.min(W - 74, s.padX));

          s.bx += s.vx * dt;
          s.by += s.vy * dt;
          if (s.bx <= 6 || s.bx >= W - 6) s.vx *= -1;
          if (s.by <= 6) s.vy *= -1;
          if (s.by > H + 12) {
            s.bx = 165;
            s.by = 115;
            s.vy = -155;
            setStatusMsg('Missed! Resetting ball velocity.');
          }
          // Paddle bounce
          if (s.by + 6 >= H - 22 && s.by <= H - 10 && s.bx >= s.padX && s.bx <= s.padX + 70 && s.vy > 0) {
            s.vy = -Math.abs(s.vy);
            s.vx = (s.bx - (s.padX + 35)) * 4.5;
          }

          // Bricks
          s.bricks.forEach((b: any) => {
            if (!b.alive) return;
            ctx.fillStyle = b.c;
            ctx.fillRect(b.x, b.y, 52, 14);
            if (s.bx + 6 > b.x && s.bx - 6 < b.x + 52 && s.by + 6 > b.y && s.by - 6 < b.y + 14) {
              b.alive = false;
              s.vy *= -1;
              setScore(prev => prev + 25);
              setStatusMsg('Brick broken! hitTest(brick) -> brick.destroy() (+25)');
            }
          });

          // Paddle & Ball
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(s.padX, H - 18, 70, 9);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(s.bx, s.by, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [genre]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = e.currentTarget.width / rect.width;
    const scaleY = e.currentTarget.height / rect.height;
    const cx = (e.clientX - rect.left) * scaleX;
    const cy = (e.clientY - rect.top) * scaleY;

    if (genre === 'runner') {
      inputRef.current.action = true;
    } else if (genre === 'shooter') {
      simRef.current.bullets?.push({ x: simRef.current.sx + 13, y: e.currentTarget.height - 36 });
    } else if (genre === 'clicker') {
      const s = simRef.current;
      if (Math.hypot(cx - (s.tx + 22), cy - (s.ty + 22)) < 34) {
        s.scale = 0.72;
        setScore(prev => prev + 10);
        setStatusMsg('Clicked gem! +10 coins (squash & spawnParticle)');
        for (let i = 0; i < 6; i++) {
          s.sparks.push({
            x: cx,
            y: cy,
            vx: (Math.random() - 0.5) * 140,
            vy: (Math.random() - 0.5) * 140,
            life: 0.35,
          });
        }
      }
    }
  };

  const handleCanvasMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (genre !== 'pong') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * e.currentTarget.width;
    simRef.current.padX = Math.max(4, Math.min(e.currentTarget.width - 74, cx - 35));
  };

  const setKey = (k: 'left' | 'right' | 'up' | 'down' | 'action', val: boolean) => {
    inputRef.current[k] = val;
  };

  return (
    <div className="space-y-3 bg-[#111115] p-4 rounded-2xl border border-gray-800 text-xs">
      <div className="flex items-center justify-between border-b border-gray-800 pb-2">
        <span className="font-bold text-emerald-400 flex items-center gap-1.5">
          <Icons.Gamepad2 size={14} />
          <span>Playable Game Genres Simulator</span>
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-emerald-300 font-bold bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/30">
            Score: {score}
          </span>
          <button
            onClick={() => setShowCode(prev => !prev)}
            className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
              showCode
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-gray-800 text-gray-300 border-gray-700 hover:text-white'
            }`}
          >
            {showCode ? 'Hide Code' : 'View Script'}
          </button>
        </div>
      </div>

      {/* Genre Switcher Pills */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 no-scrollbar">
        {(Object.keys(GENRE_META) as GameGenreDemoId[]).map(g => (
          <button
            key={g}
            onClick={() => setGenre(g)}
            className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-all flex items-center gap-1 ${
              genre === g
                ? 'bg-emerald-600 text-white shadow'
                : 'bg-gray-900 text-gray-400 hover:text-white border border-gray-800'
            }`}
          >
            <span>{GENRE_META[g].emoji}</span>
            <span>{GENRE_META[g].label}</span>
          </button>
        ))}
      </div>

      {/* Hint / Telemetry Strip */}
      <div className="bg-black/70 px-3 py-1.5 rounded-lg border border-gray-800 text-[10px] text-emerald-300 font-mono truncate">
        {statusMsg}
      </div>

      {/* Playable Viewport OR Quiz Interactive Stage */}
      {genre === 'quiz' ? (
        <div className="bg-gray-950 rounded-xl border border-gray-800 p-4 h-44 flex flex-col justify-between">
          {quizStep === 0 && (
            <>
              <div className="space-y-1">
                <span className="text-[9px] font-mono text-purple-400 uppercase">Frame 1 • stop();</span>
                <h5 className="text-sm font-bold text-white">Which function locks playback on a Menu Frame?</h5>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    setScore(prev => prev + 100);
                    setQuizStep(1);
                    setStatusMsg('btnA.onClick -> addScore(100); gotoAndStop(2);');
                  }}
                  className="p-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-left font-bold text-emerald-200"
                >
                  A) stop()
                </button>
                <button
                  onClick={() => {
                    setQuizStep(2);
                    setStatusMsg('btnB.onClick -> gotoAndStop(3); (Wrong Frame)');
                  }}
                  className="p-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 border border-gray-700 text-left font-bold text-gray-300"
                >
                  B) shakeCamera()
                </button>
              </div>
            </>
          )}
          {quizStep === 1 && (
            <div className="m-auto text-center space-y-2">
              <div className="text-2xl">🏆</div>
              <p className="font-bold text-emerald-300">Frame 2 (Victory!): stop() pauses the timeline cleanly!</p>
              <button
                onClick={() => initSimState('quiz')}
                className="px-3 py-1 bg-gray-800 hover:bg-gray-700 rounded-lg text-[10px] font-bold text-white"
              >
                gotoAndStop(1) Restart
              </button>
            </div>
          )}
          {quizStep === 2 && (
            <div className="m-auto text-center space-y-2">
              <div className="text-2xl">💥</div>
              <p className="font-bold text-amber-300">Frame 3 (Try Again!): shakeCamera() shakes the screen, not frames.</p>
              <button
                onClick={() => setQuizStep(0)}
                className="px-3 py-1 bg-amber-600 hover:bg-amber-500 rounded-lg text-[10px] font-bold text-black"
              >
                gotoAndStop(1) Try Again
              </button>
            </div>
          )}
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          width={340}
          height={176}
          onClick={handleCanvasClick}
          onMouseMove={handleCanvasMove}
          className="w-full h-44 bg-gray-950 rounded-xl border border-gray-800 cursor-crosshair block"
        />
      )}

      {/* On-Screen Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        {genre === 'clicker' ? (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (score >= 20) {
                  setScore(prev => prev - 20);
                  const next = autoRate + 5;
                  setAutoRate(next);
                  simRef.current.auto = next;
                  setStatusMsg(`Upgraded! Auto-income now +${next} coins/sec`);
                } else {
                  setStatusMsg('Need 20 coins to buy +5/sec Auto-Miner!');
                }
              }}
              className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 rounded-xl font-bold text-[11px]"
            >
              ⚡ Buy +5/s Auto-Miner (20 pts)
            </button>
          </div>
        ) : genre === 'quiz' ? (
          <span className="text-[10px] text-gray-400">Click an answer card above to trigger frame navigation.</span>
        ) : (
          <div className="flex items-center gap-1.5 select-none">
            {(genre === 'platformer' || genre === 'topdown' || genre === 'shooter' || genre === 'pong') && (
              <button
                onMouseDown={() => setKey('left', true)}
                onMouseUp={() => setKey('left', false)}
                onMouseLeave={() => setKey('left', false)}
                onTouchStart={() => setKey('left', true)}
                onTouchEnd={() => setKey('left', false)}
                className="px-2.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-white rounded-xl font-bold active:scale-95"
              >
                ◀
              </button>
            )}
            {genre === 'topdown' && (
              <>
                <button
                  onMouseDown={() => setKey('up', true)}
                  onMouseUp={() => setKey('up', false)}
                  onMouseLeave={() => setKey('up', false)}
                  onTouchStart={() => setKey('up', true)}
                  onTouchEnd={() => setKey('up', false)}
                  className="px-2.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-white rounded-xl font-bold active:scale-95"
                >
                  ▲
                </button>
                <button
                  onMouseDown={() => setKey('down', true)}
                  onMouseUp={() => setKey('down', false)}
                  onMouseLeave={() => setKey('down', false)}
                  onTouchStart={() => setKey('down', true)}
                  onTouchEnd={() => setKey('down', false)}
                  className="px-2.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-white rounded-xl font-bold active:scale-95"
                >
                  ▼
                </button>
              </>
            )}
            {(genre === 'platformer' || genre === 'topdown' || genre === 'shooter' || genre === 'pong') && (
              <button
                onMouseDown={() => setKey('right', true)}
                onMouseUp={() => setKey('right', false)}
                onMouseLeave={() => setKey('right', false)}
                onTouchStart={() => setKey('right', true)}
                onTouchEnd={() => setKey('right', false)}
                className="px-2.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-white rounded-xl font-bold active:scale-95"
              >
                ▶
              </button>
            )}
            {(genre === 'platformer' || genre === 'shooter' || genre === 'runner') && (
              <button
                onMouseDown={() => setKey('action', true)}
                onMouseUp={() => setKey('action', false)}
                onMouseLeave={() => setKey('action', false)}
                onTouchStart={() => setKey('action', true)}
                onTouchEnd={() => setKey('action', false)}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-[11px] active:scale-95"
              >
                {genre === 'platformer' ? 'Jump' : genre === 'shooter' ? 'FIRE' : 'Flap!'}
              </button>
            )}
          </div>
        )}

        <button
          onClick={() => initSimState(genre)}
          className="text-[10px] text-gray-400 hover:text-white underline font-mono"
        >
          Reset Demo
        </button>
      </div>

      {/* Live ClipAnim Code Strip */}
      {showCode && (
        <pre className="bg-black/95 border border-gray-800 rounded-xl p-2.5 text-[10px] font-mono text-emerald-300 overflow-x-auto leading-relaxed">
          <code>{GENRE_META[genre].code}</code>
        </pre>
      )}
    </div>
  );
};


