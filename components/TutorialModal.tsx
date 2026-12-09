import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '../Icons';
import {
  SquashStretchSimulator,
  InteractiveMiniCanvas,
  TweeningCurveSimulator,
  GameScriptSimulator,
  GameBlueprintsSimulator,
  SymbolFrameBindingSimulator,
  SpritesheetAtlasSimulator,
  GameGenreDemoId
} from './tutorial/TutorialSimulators';

export interface TutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartInteractiveTour: (mode?: 'all' | 'painting' | 'games') => void;
}

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface LessonCodeBlock {
  title: string;
  target: 'Global Script' | 'Frame Script' | 'Actor Script' | 'Setup / Tips';
  code: string;
}

interface Lesson {
  id: string;
  title: string;
  category: 'basics' | 'drawing' | 'animation' | 'audio' | 'games' | 'advanced';
  icon: any;
  duration: string;
  summary: string;
  keyTakeaways: string[];
  quiz?: QuizQuestion;
  steps: {
    title: string;
    description: string;
    tip?: string;
    demoType?: 'bouncingBall' | 'miniCanvas' | 'layers' | 'timeline' | 'tweening' | 'gameScript' | 'gameBlueprints' | 'symbolBinding' | 'spritesheet';
    demoGenre?: GameGenreDemoId;
    codeBlocks?: LessonCodeBlock[];
  }[];
}

export const TutorialModal: React.FC<TutorialModalProps> = ({
  isOpen,
  onClose,
  onStartInteractiveTour,
}) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'lessons' | 'sandbox' | 'shortcuts' | 'faq'>('lessons');
  const [selectedLessonId, setSelectedLessonId] = useState<string>('quickstart');
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedCodeKey, setCopiedCodeKey] = useState<string | null>(null);

  // Practice Sandbox mode state
  const [sandboxTool, setSandboxTool] = useState<'squash' | 'canvas' | 'tween' | 'game' | 'blueprints' | 'symbols' | 'spritesheet'>('squash');

  // Quiz state for the active lesson
  const [selectedQuizAnswer, setSelectedQuizAnswer] = useState<number | null>(null);
  const [showQuizFeedback, setShowQuizFeedback] = useState<boolean>(false);

  // Completed lessons tracking
  const [completedLessons, setCompletedLessons] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('clipanim_tutorial_completed_lessons');
      return saved ? JSON.parse(saved) : ['quickstart'];
    } catch {
      return ['quickstart'];
    }
  });

  // Save completed lessons
  useEffect(() => {
    try {
      localStorage.setItem('clipanim_tutorial_completed_lessons', JSON.stringify(completedLessons));
    } catch (e) {
      console.error(e);
    }
  }, [completedLessons]);

  // Reset quiz state when switching lessons
  useEffect(() => {
    setSelectedQuizAnswer(null);
    setShowQuizFeedback(false);
  }, [selectedLessonId]);

  if (!isOpen) return null;

  const lessons: Lesson[] = [
    {
      id: 'quickstart',
      category: 'basics',
      title: 'Your First Animation in 3 Minutes',
      duration: '3 min',
      icon: Icons.Sparkles,
      summary: 'Learn the core workflow: draw, add frames, check onion skins, and preview your animated masterpiece.',
      keyTakeaways: [
        'Animations are sequences of frames played at rapid speed (FPS).',
        'Use the + button on the timeline to create new frames.',
        'Toggle Onion Skinning (O) to see the previous frame as a drawing guide.',
      ],
      quiz: {
        question: 'What is the primary benefit of Onion Skinning in 2D animation?',
        options: [
          'It saves file compression size on export.',
          'It displays faint outlines of previous/upcoming frames to guide smooth in-between drawing.',
          'It automatically fills shapes with gradient colors.'
        ],
        correctIndex: 1,
        explanation: 'Onion Skinning renders previous frames in faint red and upcoming frames in green, letting you trace smooth motion transitions without guessing!'
      },
      steps: [
        {
          title: '1. Create a Keyframe & Draw',
          description: 'Select the Brush (B) from the left toolbar, pick a vibrant color, and draw your first character or object on Canvas frame 1.',
          tip: 'Tip: Keep your initial sketches loose and simple to nail down key poses before adding intricate lines.',
          demoType: 'miniCanvas'
        },
        {
          title: '2. Add Next Frame with Onion Skinning',
          description: 'Click the "+" icon on the bottom timeline. Turn on Onion Skinning (or press O) to see a faint red ghost of your previous drawing.',
          tip: 'Onion skinning eliminates guesswork and ensures consistent volume between drawings.',
          demoType: 'bouncingBall'
        },
        {
          title: '3. Draw Progressive Motion',
          description: 'Draw the subject slightly shifted or deformed (e.g., a ball stretching down as it falls toward the ground).',
          tip: 'Use Squash & Stretch to convey weight, speed, and elasticity.',
          demoType: 'bouncingBall'
        },
        {
          title: '4. Preview and Set Frame Rate (FPS)',
          description: 'Hit the Play button (or press Spacebar) to loop your animation! Adjust the FPS slider (12 FPS is classic animation standard, 24 FPS is cinema smooth).',
          tip: 'You can adjust project frame rate anytime without losing any drawings.',
          demoType: 'timeline'
        }
      ]
    },
    {
      id: 'brushes',
      category: 'drawing',
      title: 'Mastering Brushes, Shapes & Symmetry',
      duration: '4 min',
      icon: Icons.Brush,
      summary: 'Explore 10+ artistic brush engines, line stabilization, shape generators, and real-time symmetry mirrors.',
      keyTakeaways: [
        'Customize brush size with sliders or bracket keys [ and ].',
        'Enable Line Smoothing to remove stylus jitter and ink clean curves.',
        'Symmetry modes allow instant drawing of mirrored characters, mecha, and mandala patterns.',
      ],
      quiz: {
        question: 'Which shortcut keys allow you to quickly change brush size on the fly?',
        options: [
          'Bracket keys [ and ]',
          'Ctrl + Plus / Minus',
          'Shift + Space'
        ],
        correctIndex: 0,
        explanation: 'Pressing [ decreases brush size and ] increases brush size immediately while drawing.'
      },
      steps: [
        {
          title: '1. Choosing the Right Brush Engine',
          description: 'ClipAnim offers specialized brushes: Classic Inking Pen, Textured Pencil, Marker, Airbrush, Pixel Art Grid, Calligraphy Nib, and Spray Can. Click the brush icon to switch engines.',
          tip: 'For pixel art games, select the Pixel Brush and pick a low resolution canvas (e.g., 64x64 or 128x128).',
          demoType: 'miniCanvas'
        },
        {
          title: '2. Line Smoothing & Jitter Control',
          description: 'Use the Smoothing slider on the top brush options bar. Low smoothing gives raw responsive sketching; high smoothing calculates crisp bezier curves.',
          tip: 'High smoothing is perfect for professional inking and clean lineart.',
          demoType: 'miniCanvas'
        },
        {
          title: '3. Real-Time Symmetry Mirrors',
          description: 'Activate Symmetry in Vertical, Horizontal, Quad, or Radial modes. Every stroke you draw mirrors automatically across axes in real-time.',
          tip: 'Great for drawing vehicles, character faces, wings, and kaleidoscopic visual effects.',
          demoType: 'miniCanvas'
        },
        {
          title: '4. Fill Bucket with Tolerance & Opacity',
          description: 'Fill closed shapes with one click (G). Adjust Tolerance to fill anti-aliased sketches without leaving ugly white fringe pixels.',
          tip: 'Hold the eyedropper tool (I) on any canvas pixel to sample that exact color.',
          demoType: 'miniCanvas'
        }
      ]
    },
    {
      id: 'onionskin',
      category: 'animation',
      title: 'Onion Skinning & 12 Principles of Animation',
      duration: '5 min',
      icon: Icons.Ghost,
      summary: 'Harness color-coded ghosting and apply traditional Disney animation principles like Squash & Stretch, Anticipation, and Arcs.',
      keyTakeaways: [
        'Red ghosting shows previous frames; Green ghosting shows upcoming frames.',
        'Squash and stretch conveys weight, mass, and flexibility while maintaining consistent volume.',
        'Anticipation prepares the audience for a major movement (e.g. crouching before a jump).',
      ],
      quiz: {
        question: 'During Squash & Stretch, what must happen to the overall volume of the animated object?',
        options: [
          'Volume should shrink to zero on impact.',
          'Volume must stay consistent (compressing horizontally when squashed, elongating vertically when stretched).',
          'Volume should double every frame.'
        ],
        correctIndex: 1,
        explanation: 'Maintaining constant volume is the core rule of Squash & Stretch: an object widens as it squashes to maintain realistic mass!'
      },
      steps: [
        {
          title: '1. Reading the Color Coded Ghosts',
          description: 'When Onion Skin is enabled, past frames are tinted in red and future frames are tinted in green with customizable opacities.',
          tip: 'Open Project Settings to adjust ghost frame count (up to 5 frames before and after).',
          demoType: 'bouncingBall'
        },
        {
          title: '2. Squash and Stretch in Action',
          description: 'When an object speeds up or hits an obstacle, deform its shape along the trajectory. Elongate during rapid velocity and squash flat on contact.',
          tip: 'An elongated shape feels fast, while a squashed shape conveys strong impact.',
          demoType: 'bouncingBall'
        },
        {
          title: '3. Anticipation & Follow-Through',
          description: 'Before a character jumps or punches, draw 1-2 frames of winding backward (anticipation). After the peak action, add decaying overshoot frames (follow-through).',
          tip: 'Anticipation lets the viewer\'s eyes prepare for sudden rapid action.',
          demoType: 'bouncingBall'
        }
      ]
    },
    {
      id: 'layers',
      category: 'drawing',
      title: 'Multi-Layer Stacking & Blend Modes',
      duration: '4 min',
      icon: Icons.Layers,
      summary: 'Keep backgrounds, characters, ink lineart, and shadow highlights organized on independent canvas layers.',
      keyTakeaways: [
        'Layers keep your sketch, lineart, colors, and background scenery separated.',
        'Use the Multiply blend mode for natural shading and shadows.',
        'Use Screen and Add blend modes for glowing magical effects and lighting.',
      ],
      quiz: {
        question: 'Which blend mode is best suited for painting realistic shadows over colored artwork?',
        options: [
          'Multiply',
          'Screen',
          'Difference'
        ],
        correctIndex: 0,
        explanation: 'Multiply multiplies color values together, creating deep, natural shadows that preserve underlying ink and flat color tones.'
      },
      steps: [
        {
          title: '1. Structuring Your Layer Stack',
          description: 'Open the Layer Panel on the right. Create separate layers for: Background (bottom), Flat Colors (middle), Ink Lineart (top), and Highlights/FX (topmost).',
          tip: 'Lock your Background layer so you never accidentally erase scenery while animating characters.',
          demoType: 'layers'
        },
        {
          title: '2. Blend Modes for Lighting & Shading',
          description: 'Change layer blend modes in the Layer Settings dropdown. Multiply blends shadows into underlying colors seamlessly; Screen/Overlay creates radiant highlights.',
          tip: 'Adjust layer opacity slider to make subtle transparent shadows or translucent water/glass.',
          demoType: 'layers'
        },
        {
          title: '3. Layer Visibility & Duplicate',
          description: 'Hide or isolate individual layers while sketching. Duplicate any layer to experiment with alternate color palettes without losing originals.',
          tip: 'Reorder layers anytime by dragging their grip handles up or down in the stack.',
          demoType: 'layers'
        }
      ]
    },
    {
      id: 'wand-gaps-guide',
      category: 'drawing',
      title: 'Magic Wand, Gap Selections & Pasting Images',
      duration: '4 min',
      icon: Icons.Wand2,
      summary: 'Master enclosed gap detection, multi-gap selection/deselection, pasting images into wand cavities, and manual rotation/opacity transforms.',
      keyTakeaways: [
        'Click inside enclosed linework or background gaps with the Magic Wand (W) to auto-select color regions.',
        'Click additional gaps to multi-select them; click an already-selected gap again to deselect it cleanly.',
        'Paste any copied image (Ctrl+V) directly into selected gaps with perfect masking and aspect fitting.',
        'Fine-tune selection opacity with the slider and rotate freely using the top knob, 360° slider, or 90° button.',
      ],
      quiz: {
        question: 'How do you paste a copied photo or artwork into a cavity selected by the Magic Wand?',
        options: [
          'Select the gap with the Magic Wand, then press Ctrl+V or click "Paste into Gap" in the floating toolbar.',
          'Export your canvas as a video and re-import it.',
          'Double-click the brush tool.'
        ],
        correctIndex: 0,
        explanation: 'Once you select one or more gaps with the Magic Wand (W), pressing Ctrl+V or clicking "Paste into Gap" automatically masks and fits the clipboard image into your selected bounds!'
      },
      steps: [
        {
          title: '1. Magic Wand (W) Gap Detection',
          description: 'Select the Magic Wand tool (W). Click inside any enclosed area (like a character outline, window frame, or background space). ClipAnim performs a high-precision flood-fill to highlight that exact cavity.',
          tip: 'You can also select the outer canvas gap to composite background textures behind your art.',
          demoType: 'miniCanvas'
        },
        {
          title: '2. Multi-Gap Selection & Deselecting',
          description: 'Click multiple cavities to combine them into a single compound selection. If you clicked an area by accident, simply click it again to unselect that specific gap without losing the rest!',
          tip: 'Use "Unselect All" on the floating toolbar or press Esc to clear all selected gaps.',
          demoType: 'miniCanvas'
        },
        {
          title: '3. Pasting Images Directly into Gaps',
          description: 'Copy any image from your web browser or another layer (Ctrl+C). With your wand gap selected, press Ctrl+V or click "Paste into Gap". The image automatically scales and masks into the selected geometry.',
          tip: 'On tablets and mobile, tapping the Paste icon in the selection toolbar opens your device photo gallery.',
          demoType: 'miniCanvas'
        },
        {
          title: '4. Manual Rotation Knob & Opacity Slider',
          description: 'Drag the top circular knob above the selection box to rotate freely by hand. Or use the 0-360° slider and 90° quick rotate button. Slide the Opacity slider (0-100%) to blend semi-transparent overlays.',
          tip: 'Press Enter or click Commit to bake the pasted graphic or transform onto your active canvas layer.',
          demoType: 'miniCanvas'
        }
      ]
    },
    {
      id: 'symbols-frame-targets',
      category: 'advanced',
      title: 'Symbol Architecture & Target Frame Placement',
      duration: '5 min',
      icon: Icons.Library,
      summary: 'Create reusable Graphic & MovieClip Symbols, instantiate them across specific timeline frames, and manage stage actor instances.',
      keyTakeaways: [
        'Symbols are saved in your project library and can be placed on stage multiple times without duplicating memory.',
        'Assign a targetFrame parameter to bind an actor to a specific level, dialogue frame, or game screen.',
        'Actors on "All Frames" persist across the entire timeline; actors with a target frame only appear when that frame is active.',
      ],
      quiz: {
        question: 'If you want a boss monster to appear ONLY on Frame 3 of your timeline, how do you configure its targetFrame?',
        options: [
          'Delete the symbol from frames 1 and 2 manually.',
          'Set its targetFrame dropdown in the Symbol Panel to "Frame 3".',
          'Create 3 separate project files.'
        ],
        correctIndex: 1,
        explanation: 'Setting targetFrame to Frame 3 binds the actor instance strictly to Frame 3. It will automatically hide on all other frames!'
      },
      steps: [
        {
          title: '1. Converting Drawings into Symbols',
          description: 'Select any drawing on stage and click "Convert to Symbol" (or press F8). Choose Graphic for static props and buttons, or MovieClip for animated character rigs.',
          tip: 'Symbols are saved in your Symbol Panel and persist with your project file.',
          demoType: 'symbolBinding'
        },
        {
          title: '2. Instantiating on Specific Target Frames',
          description: 'In the Symbol Panel, click "+ Frame X" to place the symbol directly onto the currently active timeline frame. You can also re-assign any actor\'s target frame anytime using the dropdown.',
          tip: 'Use "+ All Frames" for HUD elements, scoreboards, and player avatars that stay on screen throughout the game.',
          demoType: 'symbolBinding'
        },
        {
          title: '3. Filtering Symbols by Frame',
          description: 'Use the "Frame X Only" filter tab in the Symbol Panel to focus strictly on actors assigned to the active frame.',
          tip: 'Keeps large projects with dozens of level assets organized and easy to navigate.',
          demoType: 'symbolBinding'
        }
      ]
    },
    {
      id: 'audio-studio',
      category: 'audio',
      title: 'Audio Studio, Microphone & Sound Timing',
      duration: '4 min',
      icon: Icons.Music,
      summary: 'Add multi-track sound effects, record custom microphone voiceovers, view audio waveforms, and sync audio cues to timeline frames.',
      keyTakeaways: [
        'Add multiple audio tracks for dialogue, sound effects, and background music.',
        'Audio-Sync markers dynamically highlight frames currently played by active audio tracks.',
        'Use live microphone recording and the Sound Library to enrich animations with custom audio.',
      ],
      quiz: {
        question: 'How do Audio-Sync timeline frame markers help when aligning sound effects?',
        options: [
          'They highlight active audio frames with colored ribbons, live equalizer pulses, and millisecond timestamps.',
          'They automatically delete all frames without audio.',
          'They convert MP3 files into sprite sheets.'
        ],
        correctIndex: 0,
        explanation: 'Audio-Sync markers highlight the exact playback span of active tracks across your timeline frames, making frame-accurate sound timing effortless.'
      },
      steps: [
        {
          title: '1. Multi-Track Audio Timeline & Frame Highlighting',
          description: 'Click the Music note icon in the top navigation bar. Add background music tracks, sound effects, and voice tracks synced to timeline frames. On the timeline, audio-sync markers highlight the exact frame span with colored ribbons, animated equalizer waves, and millisecond timestamps (+0.4s) while playing or scrubbing.',
          tip: 'Use the "♫ Sync" pill button on the timeline to isolate highlights to a single track (like Dialogue) or sync all tracks simultaneously.',
          demoType: 'timeline'
        },
        {
          title: '2. Live Microphone Recording',
          description: 'Click the Mic icon to record your voice. ClipAnim counts down and captures live audio, automatically generating a waveform track.',
          tip: 'Wear headphones while recording voiceovers to avoid audio feedback loops.',
          demoType: 'timeline'
        },
        {
          title: '3. Sound Effects Library & Waveform Fades',
          description: 'Browse the built-in Sound Library or import MP3/WAV clips. Adjust track volume, trim offsets, and smooth Fade-In / Fade-Out curves directly in the Audio Studio.',
          tip: 'Use the split tool at the playhead to cut sound clips cleanly and match visual action beats.',
          demoType: 'timeline'
        }
      ]
    },
    {
      id: 'tweening',
      category: 'advanced',
      title: 'Tween Studio: Motion, Shape & Classic Tweens',
      duration: '4 min',
      icon: Icons.Wand2,
      summary: 'Generate automated in-betweens using Motion Tweens (transformations & motion blur), Shape Tweens (organic vector morphing), and Classic Tweens (Flash-style arcs & spins).',
      keyTakeaways: [
        'Motion Tween: Interpolates position, scale, and rotation with multi-sample studio motion blur.',
        'Shape Tween: Morphs vector contours and organic silhouettes using Liquify, Contour, and Dissolve modes.',
        'Classic Tween: Animates along parabolic arcs, anchor registration points, and multi-turn spins (CW/CCW).',
      ],
      quiz: {
        question: 'Which tween mode should you use if you want to morph a star into a circle or deform an organic blob?',
        options: [
          'Shape Tween (with Liquify or Contour morphing)',
          'Classic Tween (Straight Line)',
          'Static Frame Hold'
        ],
        correctIndex: 0,
        explanation: 'Shape Tweens analyze and morph vector contours, hulls, and organic silhouettes directly between keyframes!'
      },
      steps: [
        {
          title: '1. Choosing the Right Tween Mode',
          description: 'Click the Magic Wand icon on the timeline. Select between Motion Tween (for symbols and props), Shape Tween (for organic morphs and transforming vector drawings), or Classic Tween (for parabolic jumping arcs and multi-spin turns).',
          tip: 'Use the interactive simulation viewport to preview your exact motion curves before generating in-betweens.',
          demoType: 'tweening'
        },
        {
          title: '2. Motion Blur & Easing Curves',
          description: 'Enable Studio Motion Blur to automatically smooth high-velocity movements and eliminate visual stepping. Select easing curves like Ease-In-Out, Bounce, or Elastic.',
          tip: 'Choose from presets like "Action Streak" or "Smooth Float" for instant cinematic timing.',
          demoType: 'tweening'
        },
        {
          title: '3. Classic Arcs, Anchors & Spins',
          description: 'In Classic Tween mode, configure Trajectory Arcs (Jump Arc Up, Gravity Drop Down, S-Wave) and Anchor Points (Bottom ground contact, top pendulum, center of mass) to achieve traditional Disney-quality physics.',
          tip: 'Set Spin Count to +1 or +2 to animate 360°/720° rotations effortlessly.',
          demoType: 'tweening'
        }
      ]
    },
    {
      id: 'games-engine-handbook',
      category: 'games',
      title: 'Game Engine & Complete Scripting Handbook',
      duration: '6 min',
      icon: Icons.Code,
      summary: 'Master how ClipAnim games work under the hood: Global/Frame/Actor scripts, built-in physics & collision APIs, juice helpers, and the Actor Pool pattern.',
      keyTakeaways: [
        'ClipAnim scripts run in 3 scopes: Project Global Script (runs once on boot), Frame Script (runs when entering a frame), and Actor Script (controls a specific actor).',
        'Every actor is accessible globally by its exact Actor Name (e.g. player, enemy1, coin, door) or via getActor("name").',
        'ClipAnim executes ClipAnim JS, Flash 8 AS2 (onClipEvent, _x, _root), CreateJS HTML5 (this.on("tick"), exportRoot), and AS3 interchangeably.',
        'Pre-place projectiles/enemies on stage and toggle this.visible = true/false (Actor Pooling) since all actors exist on stage at startup.'
      ],
      quiz: {
        question: 'How should you spawn bullets or respawn defeated enemies in ClipAnim scripts?',
        options: [
          'Pre-place bullet/enemy actors on stage, hide them with visible = false, then toggle visible = true and reset their x/y when needed.',
          'Call createNewActorFromScratch() dynamically at runtime.',
          'Draw pixels directly onto a PNG file.'
        ],
        correctIndex: 0,
        explanation: 'ClipAnim uses an Actor Pool pattern: place your actors (bullet1, bullet2, enemy1) in the Symbol Panel beforehand and recycle them using visible, x, and y!'
      },
      steps: [
        {
          title: '1. The 3 Script Scopes & Naming Rules',
          description: 'Open Script Editor (bottom/right dock or click an Actor\'s code icon). Put shared stats (_root.stageW, _root.hasKey, addTouchButton) in Project Global Script, scene locks (stop()) in Frame Script, and per-object gameplay loops in Actor Scripts.',
          tip: 'Never put spaces in Actor names you want to script (use player, coin_1, or bossShip so you can reference them directly by name!).',
          demoType: 'gameBlueprints',
          demoGenre: 'platformer',
          codeBlocks: [
            {
              title: 'Where Each Script Runs',
              target: 'Global Script',
              code: `// 1. PROJECT GLOBAL SCRIPT — Runs once when game starts
_root.stageW = 800; // Match your Project Settings width
_root.stageH = 600; // Match your Project Settings height
setScore(0);
_root.lives = 3;
_root.hasKey = false;

// 2. FRAME SCRIPT (click any frame -> Frame Script) — Runs on frame entry
stop(); // Locks timeline on Menu / Level 1 until gotoAndStop() is called`
            },
            {
              title: 'Actor Lifecycle & Movement Callbacks',
              target: 'Actor Script',
              code: `// 3. ACTOR SCRIPT — Runs on this specific Symbol instance ("this")
this.onLoad = function() {
  this.speed = 240; // pixels per second
};

// Runs ~60fps every tick; dt = seconds since last frame (~0.016s)
this.onUpdate = function(dt) {
  if (isKeyDown('ArrowRight') || isKeyDown('d')) this.x += this.speed * dt;
  if (isKeyDown('ArrowLeft')  || isKeyDown('a')) this.x -= this.speed * dt;
};

this.onClick = function() {
  playSound(0); // Play Audio Track #0
};`
            }
          ]
        },
        {
          title: '2. Complete Actor & World API Cheat Sheet',
          description: 'Every Actor context has built-in coordinates, physics velocity, transforms, collision tests, and timeline navigation—plus global utilities for particles, camera shake, audio, math, and local saves.',
          tip: 'Use gotoAndStopSymbol(n) to change a character\'s own sprite frame without accidentally jumping the main game level timeline!',
          demoType: 'gameScript',
          codeBlocks: [
            {
              title: 'Actor Properties, Methods & Timeline Controls',
              target: 'Setup / Tips',
              code: `// PROPERTIES on "this" (also AS2 aliases _x, _y, _rotation, _alpha, _visible):
this.x; this.y; this.width; this.height; // Position & bounding box size
this.vx; this.vy;                        // Auto-applied each frame (px/tick)
this.scaleX; this.scaleY;                // Scale (1 = 100%, -1 flips sprite!)
this.rotation; this.opacity; this.visible;

// COLLISION & MATH METHODS:
this.hitTest(otherActor);       // AABB box overlap with another actor
this.hitTestPoint(mouseX, mouseY); // Point-in-box check (rotation-aware)
this.distanceTo(otherActor);    // Center-to-center pixel distance
this.lookAt(mouseX, mouseY);    // Rotates actor to face a point
this.destroy();                 // Sets this.visible = false

// TIMELINE VS SYMBOL FRAMES:
gotoAndStop(2);                 // Jump MAIN timeline to Frame 2 & pause
gotoAndPlay('win');             // Jump MAIN timeline to frame labeled 'win'
this.gotoAndPlaySymbol(1);      // Play this actor's own MovieClip frames
this.gotoAndStopSymbol(3);      // Freeze this actor on its 3rd pose frame`
            },
            {
              title: 'Global Input, Juice, Audio & Save API',
              target: 'Setup / Tips',
              code: `// INPUT:
isKeyDown(' ') || isKeyDown('ArrowUp') || isKeyDown('w')
keys['ArrowLeft'] || keys['KeyA']
mouseX; mouseY; isMouseDown;

// SCORE, SAVES & MATH:
addScore(10); setScore(0); getScore();
saveGame('highscore', score);
var best = loadGame('highscore', 0);
lerp(a, b, 0.15); clamp(val, min, max); randomInt(1, 10);

// JUICE & AUDIO:
shakeCamera(12, 300); // Intensity 12px for 300ms
spawnParticle({ x: this.x, y: this.y, vx: 2, vy: -4, size: 6, color: '#fbbf24', life: 25, gravity: 0.2 });
playSound(0, { volume: 0.9, loop: false }); // Index or Track Name`
            }
          ]
        }
      ]
    },
    {
      id: 'game-platformer',
      category: 'games',
      title: 'Game 1: Side-Scrolling Platformer',
      duration: '8 min',
      icon: Icons.Gamepad2,
      summary: 'Build a complete Mario-style 2D platformer with gravity, jumping, solid ledges, animated coins, patrolling enemies, spikes, and a level goal door.',
      keyTakeaways: [
        'Track vertical velocity (this.vy) and add gravity * dt every frame, then clamp downward landings onto platform tops.',
        'Flip sprite facing direction cleanly with this.scaleX = 1 or -1 when moving left/right.',
        'Bind player & ground to "All Frames", and level-specific coins/enemies/doors to specific Target Frames.'
      ],
      quiz: {
        question: 'In platformer collision code, why do we check `this.vy >= 0` before snapping the player onto a platform top?',
        options: [
          'So the player only lands on top while falling downward, letting them jump up through one-way ledges smoothly.',
          'Because negative velocity means the game has crashed.',
          'To delete the platform after landing.'
        ],
        correctIndex: 0,
        explanation: 'Checking `this.vy >= 0` ensures landing logic only triggers when descending onto a ledge!'
      },
      steps: [
        {
          title: '1. Stage Setup & Level Frame Initialization',
          description: 'Create 2+ frames: Frame 1 (Level 1), Frame 2 (Level 2 / Victory). On Frame 1 place actors named: player, ground, plat1, plat2, coin1, enemy1, spike1, door. Put Global Script once, and put stop() in each Frame Script.',
          tip: 'Set player to targetFrame = "All Frames" in the Symbol Panel if you want your hero to carry over smoothly across multiple levels!',
          demoType: 'gameBlueprints',
          demoGenre: 'platformer',
          codeBlocks: [
            {
              title: 'Stage Constants & Mobile Jump/Move Controls',
              target: 'Global Script',
              code: `_root.stageW = 800;
_root.stageH = 600;
setScore(0);

// Optional touch controls for mobile & Test Movie D-Pad
addTouchButton({ label: 'JUMP', key: ' ', color: 'green', size: 'lg', position: 'right' });`
            },
            {
              title: 'Level 1 Frame Setup',
              target: 'Frame Script',
              code: `stop(); // Stay on Level 1 while player plays
if (player) {
  player.x = 60;
  player.y = 420;
  player.vy = 0;
}`
            }
          ]
        },
        {
          title: '2. Player Gravity, Jumping & Platform Landings',
          description: 'Paste this into your player Actor Script. It applies smooth horizontal running, gravity acceleration, Space/Up/W jumping when grounded, one-way or solid platform landings, hazard respawns, and reaching the exit door.',
          tip: 'Tip: Add any extra platforms you create (plat2, plat3) to the `platforms` array at the top of onUpdate!',
          demoType: 'gameBlueprints',
          demoGenre: 'platformer',
          codeBlocks: [
            {
              title: 'Actor: player — Full Platformer Controller',
              target: 'Actor Script',
              code: `this.vy = 0;
this.grounded = false;
var GRAVITY = 1400;
var JUMP_FORCE = -580;
var MOVE_SPEED = 270;

this.onUpdate = function(dt) {
  // 1. Horizontal movement & sprite flip
  if (isKeyDown('ArrowRight') || isKeyDown('d')) {
    this.x += MOVE_SPEED * dt;
    this.scaleX = Math.abs(this.scaleX);
  }
  if (isKeyDown('ArrowLeft') || isKeyDown('a')) {
    this.x -= MOVE_SPEED * dt;
    this.scaleX = -Math.abs(this.scaleX);
  }
  this.x = clamp(this.x, 0, (_root.stageW || 800) - this.width);

  // 2. Jump when standing on solid ground/platform
  if ((isKeyDown(' ') || isKeyDown('ArrowUp') || isKeyDown('w')) && this.grounded) {
    this.vy = JUMP_FORCE;
    this.grounded = false;
    playSound(0, { volume: 0.7 });
    spawnParticle({ x: this.x + this.width / 2, y: this.y + this.height, vy: 1, color: '#cbd5e1', life: 15 });
  }

  // 3. Apply gravity & integrate Y
  var prevBottom = this.y + this.height;
  this.vy += GRAVITY * dt;
  this.y += this.vy * dt;
  this.grounded = false;

  // 4. Platform & Ground collision list (add all your ledge actor names!)
  var solids = [ground, plat1, plat2].filter(Boolean);
  for (var i = 0; i < solids.length; i++) {
    var s = solids[i];
    if (s.visible !== false && this.hitTest(s) && this.vy >= 0 && prevBottom <= s.y + 18) {
      this.y = s.y - this.height;
      this.vy = 0;
      this.grounded = true;
    }
  }

  // 5. Hazard / Pitfall respawn
  if ((spike1 && this.hitTest(spike1)) || this.y > (_root.stageH || 600) + 40) {
    shakeCamera(10, 250);
    this.x = 60;
    this.y = 420;
    this.vy = 0;
  }

  // 6. Goal Door -> Next Level!
  if (door && this.hitTest(door)) {
    addScore(100);
    gotoAndStop(2);
  }
};`
            }
          ]
        },
        {
          title: '3. Collectible Coins & Patrolling Enemies',
          description: 'Make coins bob gently up and down using Math.sin and burst into golden sparks when collected. Make enemy monsters patrol back and forth and either damage the player or get stomped from above!',
          tip: 'Stomp mechanic: Check `player.vy > 0 && (player.y + player.height) < (this.y + this.height * 0.65)` to let Mario-style stomps defeat enemies!',
          demoType: 'gameBlueprints',
          demoGenre: 'platformer',
          codeBlocks: [
            {
              title: 'Actor: coin1 — Bobbing Collectible Pickup',
              target: 'Actor Script',
              code: `var baseY = this.y;
var time = 0;

this.onUpdate = function(dt) {
  if (!this.visible) return;
  time += dt;
  this.y = baseY + Math.sin(time * 5) * 6;

  if (player && this.hitTest(player)) {
    addScore(50);
    playSound(0);
    for (var i = 0; i < 8; i++) {
      spawnParticle({ x: this.x + this.width / 2, y: this.y + this.height / 2, color: '#fbbf24', life: 22 });
    }
    this.destroy();
  }
};`
            },
            {
              title: 'Actor: enemy1 — Patrol & Stomp Combat',
              target: 'Actor Script',
              code: `var startX = this.x;
var minX = startX - 90;
var maxX = startX + 90;
var dir = 1;

this.onUpdate = function(dt) {
  if (!this.visible) return;
  this.x += dir * 95 * dt;
  if (this.x > maxX) dir = -1;
  if (this.x < minX) dir = 1;
  this.scaleX = dir;

  if (player && this.hitTest(player)) {
    // Stomping enemy from above defeats it!
    if (player.vy > 0 && player.y + player.height < this.y + this.height * 0.65) {
      player.vy = -380;
      addScore(75);
      shakeCamera(6, 150);
      this.destroy();
    } else {
      // Otherwise knock player back to spawn
      shakeCamera(12, 300);
      player.x = 60; player.y = 420; player.vy = 0;
    }
  }
};`
            }
          ]
        }
      ]
    },
    {
      id: 'game-topdown-rpg',
      category: 'games',
      title: 'Game 2: Top-Down RPG, Maze & Dungeon Explorer',
      duration: '7 min',
      icon: Icons.Compass,
      summary: 'Create Zelda-style top-down adventures with smooth wall sliding, chasing enemies, interactable NPCs, key pickups, and locked room doors.',
      keyTakeaways: [
        'Always resolve X movement and wall collisions BEFORE Y movement so the hero glides smoothly along walls instead of getting stuck.',
        'Use `distanceTo(hero) < 85 && isKeyDown("e")` to trigger NPC dialogue or treasure chests.',
        'Store quest flags like `_root.hasKey = true` in `_root` so any frame or door can read them.'
      ],
      quiz: {
        question: 'Why do top-down games check wall collisions separately after moving X and after moving Y?',
        options: [
          'So holding diagonal keys slides smoothly along a wall instead of freezing completely.',
          'Because JavaScript cannot add X and Y at the same time.',
          'To invert screen colors.'
        ],
        correctIndex: 0,
        explanation: 'Separating X and Y axis checks lets your hero keep sliding along the open axis whenever the blocked axis collides with a wall!'
      },
      steps: [
        {
          title: '1. Axis-Separated Movement & Wall Sliding',
          description: 'Place actors named hero, wall1, wall2, wall3, keyItem, npc, and lockedDoor on Frame 1. Add stop() to Frame 1 Script and attach the sliding controller to hero.',
          tip: 'For 8-way diagonal normalization, multiply speed by 0.7071 when both horizontal and vertical keys are held.',
          demoType: 'gameBlueprints',
          demoGenre: 'topdown',
          codeBlocks: [
            {
              title: 'RPG Quest Flags & Interact Mobile Button',
              target: 'Global Script',
              code: `_root.stageW = 800;
_root.stageH = 600;
_root.hasKey = false;
_root.questDone = false;
addTouchButton({ label: 'TALK / USE', key: 'e', color: 'amber', size: 'md', position: 'right' });`
            },
            {
              title: 'Actor: hero — Smooth Wall-Sliding RPG Explorer',
              target: 'Actor Script',
              code: `var SPEED = 210;

this.onUpdate = function(dt) {
  var walls = [wall1, wall2, wall3].filter(Boolean);
  var dx = 0, dy = 0;
  if (isKeyDown('ArrowRight') || isKeyDown('d')) dx += 1;
  if (isKeyDown('ArrowLeft')  || isKeyDown('a')) dx -= 1;
  if (isKeyDown('ArrowDown')  || isKeyDown('s')) dy += 1;
  if (isKeyDown('ArrowUp')    || isKeyDown('w')) dy -= 1;

  // Normalize diagonal speed
  if (dx !== 0 && dy !== 0) { dx *= 0.7071; dy *= 0.7071; }

  // Move X, then test walls
  var oldX = this.x;
  this.x = clamp(this.x + dx * SPEED * dt, 0, (_root.stageW || 800) - this.width);
  for (var i = 0; i < walls.length; i++) {
    if (this.hitTest(walls[i])) { this.x = oldX; break; }
  }

  // Move Y, then test walls
  var oldY = this.y;
  this.y = clamp(this.y + dy * SPEED * dt, 0, (_root.stageH || 600) - this.height);
  for (var j = 0; j < walls.length; j++) {
    if (this.hitTest(walls[j])) { this.y = oldY; break; }
  }

  // Flip character horizontally
  if (dx !== 0) this.scaleX = dx > 0 ? Math.abs(this.scaleX) : -Math.abs(this.scaleX);

  // Unlock door with collected Key
  if (lockedDoor && this.hitTest(lockedDoor) && _root.hasKey) {
    playSound(0);
    addScore(150);
    gotoAndStop(2); // Enter Next Room / Dungeon Floor 2!
  }
};`
            }
          ]
        },
        {
          title: '2. Keys, NPCs & Chasing Dungeon Monsters',
          description: 'Hook up key pickups, NPC expression/dialogue triggers when pressing E nearby, and smart enemies that patrol until hero gets within 240px.',
          tip: 'Create a 2-frame MovieClip for dialogueBox (Frame 1 hidden/blank, Frame 2 text banner) and toggle it via `dialogueBox.gotoAndStopSymbol(2)`!',
          demoType: 'gameBlueprints',
          demoGenre: 'topdown',
          codeBlocks: [
            {
              title: 'Actor: keyItem & npc — Pickup + E-Key Interaction',
              target: 'Actor Script',
              code: `// --- Put on actor: keyItem ---
this.onUpdate = function() {
  if (this.visible && hero && this.hitTest(hero)) {
    _root.hasKey = true;
    addScore(50);
    playSound(0);
    spawnParticle({ x: this.x + 16, y: this.y + 16, color: '#fbbf24', life: 25 });
    this.destroy();
  }
};

// --- Put on actor: npc (with MovieClip dialogue frame 1=closed, 2=open) ---
this.onUpdate = function() {
  if (!hero) return;
  if (this.distanceTo(hero) < 90 && isKeyDown('e')) {
    if (dialogueBox) dialogueBox.gotoAndStopSymbol(2);
    _root.questDone = true;
  }
};`
            },
            {
              title: 'Actor: slimeEnemy — Proximity Chase AI',
              target: 'Actor Script',
              code: `this.onUpdate = function(dt) {
  if (!this.visible || !hero) return;
  var dist = this.distanceTo(hero);
  if (dist < 240 && dist > 4) {
    var angle = Math.atan2(hero.y - this.y, hero.x - this.x);
    this.x += Math.cos(angle) * 105 * dt;
    this.y += Math.sin(angle) * 105 * dt;
  }
  if (this.hitTest(hero)) {
    shakeCamera(14, 300);
    hero.x = 40; hero.y = 40; // Respawn at room entrance
  }
};`
            }
          ]
        }
      ]
    },
    {
      id: 'game-space-shooter',
      category: 'games',
      title: 'Game 3: Space Shooter & Multi-Phase Boss Fight',
      duration: '8 min',
      icon: Icons.Zap,
      summary: 'Code an arcade shoot-em-up with mouse-aim or Spacebar fire, bullet pools, respawning enemy waves, explosions, and a multi-phase Boss.',
      keyTakeaways: [
        'Use pre-placed bullet1, bullet2, bullet3 actors hidden offstage (visible = false) and recycle whichever one is free when firing.',
        'Call `this.lookAt(mouseX, mouseY)` to aim a top-down twin-stick turret straight toward the cursor!',
        'Track `this.hp` on a Boss actor to trigger Phase 2 enraged movement below 50% HP.'
      ],
      quiz: {
        question: 'Which ClipAnim method automatically rotates an actor so its nose points toward the mouse cursor?',
        options: [
          'this.lookAt(mouseX, mouseY)',
          'this.flipVertical()',
          'this.gotoAndStop(mouseX)'
        ],
        correctIndex: 0,
        explanation: 'this.lookAt(mouseX, mouseY) calculates atan2 and assigns this.rotation in degrees immediately!'
      },
      steps: [
        {
          title: '1. Ship Controls & Bullet Pool Firing',
          description: 'Place a player ship named ship, plus 3 laser actors named bullet1, bullet2, bullet3, and enemies enemy1, enemy2. Put shoot cooldown and pool cycling directly on ship.',
          tip: 'You can make bullets shoot straight up (top-down vertical shmup) OR shoot toward mouseX/mouseY (360° twin-stick arena shooter) just by setting `b.dirX` and `b.dirY`!',
          demoType: 'gameBlueprints',
          demoGenre: 'shooter',
          codeBlocks: [
            {
              title: 'Shooter Setup & Mobile Fire Button',
              target: 'Global Script',
              code: `_root.stageW = 800;
_root.stageH = 600;
setScore(0);
addTouchButton({ label: 'FIRE', key: ' ', color: 'red', size: 'lg', position: 'right' });`
            },
            {
              title: 'Actor: ship — Smooth Flight + 3-Bullet Pool',
              target: 'Actor Script',
              code: `var cooldown = 0;

this.onUpdate = function(dt) {
  cooldown = Math.max(0, cooldown - dt);
  if (isKeyDown('ArrowLeft')  || isKeyDown('a')) this.x -= 320 * dt;
  if (isKeyDown('ArrowRight') || isKeyDown('d')) this.x += 320 * dt;
  if (isKeyDown('ArrowUp')    || isKeyDown('w')) this.y -= 260 * dt;
  if (isKeyDown('ArrowDown')  || isKeyDown('s')) this.y += 260 * dt;

  this.x = clamp(this.x, 10, (_root.stageW || 800) - this.width - 10);
  this.y = clamp(this.y, 120, (_root.stageH || 600) - this.height - 10);

  // Optional 360-degree aim toward mouse cursor:
  // this.lookAt(mouseX, mouseY);

  if ((isKeyDown(' ') || isMouseDown) && cooldown <= 0) {
    var pool = [bullet1, bullet2, bullet3].filter(Boolean);
    for (var i = 0; i < pool.length; i++) {
      if (!pool[i].visible) {
        pool[i].visible = true;
        pool[i].x = this.x + this.width / 2 - pool[i].width / 2;
        pool[i].y = this.y - 16;
        cooldown = 0.18;
        playSound(0, { volume: 0.5 });
        break;
      }
    }
  }
};`
            }
          ]
        },
        {
          title: '2. Bullet Projectiles, Waves & Boss Battle',
          description: 'Paste the bullet script onto bullet1, bullet2, and bullet3 (hidden at start). Add enemy wave wrapping onto enemy1/enemy2, and create a Boss actor for Frame 2!',
          tip: 'Swap `b.y -= 560 * dt` with `angleBetween` + cos/sin to fire aimed shots in any direction!',
          demoType: 'gameBlueprints',
          demoGenre: 'shooter',
          codeBlocks: [
            {
              title: 'Actors: bullet1, bullet2, bullet3 — Laser & Hit Detection',
              target: 'Actor Script',
              code: `this.visible = false; // Hidden in pool until fired

this.onUpdate = function(dt) {
  if (!this.visible) return;
  this.y -= 620 * dt;
  if (this.y < -40) { this.visible = false; return; }

  var targets = [enemy1, enemy2].filter(Boolean);
  for (var i = 0; i < targets.length; i++) {
    var e = targets[i];
    if (e.visible && this.hitTest(e)) {
      this.visible = false;
      addScore(50);
      shakeCamera(7, 150);
      for (var p = 0; p < 10; p++) {
        spawnParticle({ x: e.x + e.width / 2, y: e.y + e.height / 2, color: '#f97316', life: 24 });
      }
      // Respawn enemy at top with random X
      e.y = -60;
      e.x = randomInt(40, (_root.stageW || 800) - 90);
      break;
    }
  }
};`
            },
            {
              title: 'Actor: boss — Multi-Phase Boss Fight',
              target: 'Actor Script',
              code: `this.hp = 12;
var dir = 1;

this.onUpdate = function(dt) {
  if (!this.visible) return;
  var enrage = this.hp <= 6 ? 1.85 : 1.0;
  this.x += dir * 150 * enrage * dt;
  if (this.x < 30 || this.x > (_root.stageW || 800) - this.width - 30) dir *= -1;
  this.opacity = this.hp <= 6 ? 0.85 + Math.sin(Date.now() * 0.02) * 0.15 : 1;

  var bullets = [bullet1, bullet2, bullet3].filter(Boolean);
  for (var i = 0; i < bullets.length; i++) {
    if (bullets[i].visible && this.hitTest(bullets[i])) {
      bullets[i].visible = false;
      this.hp -= 1;
      addScore(100);
      shakeCamera(9, 180);
      spawnParticle({ x: this.x + this.width / 2, y: this.y + this.height / 2, color: '#ef4444', life: 20 });
      if (this.hp <= 0) {
        this.destroy();
        addScore(1000);
        gotoAndStop(3); // Victory Screen!
      }
    }
  }
};`
            }
          ]
        }
      ]
    },
    {
      id: 'game-endless-runner',
      category: 'games',
      title: 'Game 4: Endless Runner & Flappy Dodger',
      duration: '6 min',
      icon: Icons.Wind,
      summary: 'Build addictive one-button arcade games: Flappy Bird tap-to-flap physics, ground runners with obstacle hurdles, and persistent Best High Scores.',
      keyTakeaways: [
        'Keep the player horizontally fixed and scroll obstacles (`pipeTop`, `pipeBot`, `crate`) leftward for infinite runner feel.',
        'Wrap obstacles back to `x = stageW + 60` once offscreen left, randomizing gap height with `randomInt`.',
        'Persist top scores across browser reloads using `saveGame("best", val)` and `loadGame("best", 0)`.'
      ],
      quiz: {
        question: 'How do endless runners create infinite levels without generating thousands of new frames?',
        options: [
          'They scroll obstacles left and recycle them back to the right edge with randomized heights once they pass x < -width.',
          'They require users to draw 10,000 frames manually.',
          'They disable FPS.'
        ],
        correctIndex: 0,
        explanation: 'Wrapping and randomizing obstacle actors back to the right side creates an endless arcade loop with just 2–3 actors!'
      },
      steps: [
        {
          title: '1. Flappy Bird / Dino Jump Physics',
          description: 'Place a character named bird on Frame 1, pipes pipeTop and pipeBot, and draw a "Game Over / Retry" screen on Frame 2. Use Frame 1 Script with stop() and attach this flap script to bird.',
          tip: 'Want a Ground Dino Runner instead? Clamp bird.y <= 460 and allow Spacebar jump only when bird.y >= 459!',
          demoType: 'gameBlueprints',
          demoGenre: 'runner',
          codeBlocks: [
            {
              title: 'Actor: bird — Flap Physics & Tilt',
              target: 'Actor Script',
              code: `this.vy = 0;
var wasPressed = false;

this.onUpdate = function(dt) {
  var pressedNow = isKeyDown(' ') || isKeyDown('ArrowUp') || isMouseDown;
  // Trigger flap once per press (not continuously while held)
  if (pressedNow && !wasPressed) {
    this.vy = -360;
    playSound(0, { volume: 0.6 });
    spawnParticle({ x: this.x, y: this.y + this.height / 2, vx: -2, color: '#fef08a', life: 16 });
  }
  wasPressed = pressedNow;

  this.vy += 1050 * dt;
  this.y += this.vy * dt;
  this.rotation = clamp(this.vy * 0.1, -30, 75);

  if (this.y < 0 || this.y + this.height > (_root.stageH || 600)) {
    var best = loadGame('flappy_best', 0);
    if (score > best) saveGame('flappy_best', score);
    shakeCamera(14, 300);
    gotoAndStop(2); // Game Over frame!
  }
};`
            }
          ]
        },
        {
          title: '2. Synchronized Scrolling Pipe Pairs & Retry Button',
          description: 'Drive both pipeTop and pipeBot from pipeTop\'s update loop so their gap is always perfectly aligned! Add a Retry button on Frame 2 to reset score and jump back to Frame 1.',
          tip: 'Increase scrollSpeed slightly as score rises (`220 + score * 4`) for classic arcade difficulty scaling!',
          demoType: 'gameBlueprints',
          demoGenre: 'runner',
          codeBlocks: [
            {
              title: 'Actor: pipeTop — Scrolling Gap Pair & Scoring',
              target: 'Actor Script',
              code: `var GAP_SIZE = 155;
var scored = false;

this.onUpdate = function(dt) {
  var speed = 220 + Math.min(200, score * 4);
  this.x -= speed * dt;

  // Keep bottom pipe locked beneath top pipe gap
  if (pipeBot) {
    pipeBot.x = this.x;
    pipeBot.y = this.y + this.height + GAP_SIZE;
  }

  // Point scored when pipe passes bird
  if (!scored && bird && this.x + this.width < bird.x) {
    scored = true;
    addScore(1);
    playSound(0, { playbackRate: 1.4 });
  }

  // Wrap around when leaving left side
  if (this.x < -this.width - 20) {
    this.x = (_root.stageW || 800) + 40;
    this.y = randomInt(-this.height + 90, 220 - this.height);
    scored = false;
  }

  // Crash test
  if (bird && (bird.hitTest(this) || (pipeBot && bird.hitTest(pipeBot)))) {
    var best = loadGame('flappy_best', 0);
    if (score > best) saveGame('flappy_best', score);
    shakeCamera(14, 300);
    gotoAndStop(2);
  }
};`
            },
            {
              title: 'Actor: retryBtn (on Frame 2) — Restart Run',
              target: 'Actor Script',
              code: `this.onClick = function() {
  setScore(0);
  if (bird) { bird.y = 240; bird.vy = 0; bird.rotation = 0; }
  if (pipeTop) pipeTop.x = 760;
  gotoAndStop(1);
};`
            }
          ]
        }
      ]
    },
    {
      id: 'game-clicker-reaction',
      category: 'games',
      title: 'Game 5: Clicker, Tycoon & Reaction Target',
      duration: '6 min',
      icon: Icons.Coins,
      summary: 'Code tactile Cookie-Clicker / Idle Tycoon upgrades with juicy squash feedback, plus Whack-a-Mole reaction target games with countdown timers.',
      keyTakeaways: [
        'Squash an actor on click (`this.scaleX = 0.8`) and smoothly `lerp` back toward `1.0` every frame for crisp Nintendo-style feel.',
        'Accumulate `dt` seconds inside `onUpdate(dt)` to drive passive idle income or countdown timers accurately.',
        'Teleport targets randomly inside safe screen margins using `randomInt` for Whack-a-Mole / Aim Trainer games.'
      ],
      quiz: {
        question: 'How do you smoothly animate a clicked button bouncing back to normal size inside `onUpdate(dt)`?',
        options: [
          'this.scaleX = lerp(this.scaleX, 1, 12 * dt);',
          'this.scaleX = 0;',
          'delete this.scaleX;'
        ],
        correctIndex: 0,
        explanation: 'lerp(current, 1, 12 * dt) smoothly interpolates the scale back to 1.0 every frame after a click squash!'
      },
      steps: [
        {
          title: '1. Juicy Clicker Gem + Idle Auto-Upgrade Shop',
          description: 'Place cookieBtn (main clickable gem/cookie) and upgradeBtn (shop button) on Frame 1. Initialize `_root.clickPower = 1`, `_root.autoRate = 0`, and `_root.upgradeCost = 25` in Global Script.',
          tip: 'Save progress automatically every few ticks with `saveGame("idle_coins", score)` so players keep their empire!',
          demoType: 'gameBlueprints',
          demoGenre: 'clicker',
          codeBlocks: [
            {
              title: 'Idle Economy Initialization',
              target: 'Global Script',
              code: `_root.clickPower = 1;
_root.autoRate = 0;
_root.upgradeCost = 25;
setScore(loadGame('idle_coins', 0));`
            },
            {
              title: 'Actors: cookieBtn & upgradeBtn — Clicker Loop & Shop',
              target: 'Actor Script',
              code: `// --- Put on actor: cookieBtn ---
var tickTimer = 0;
this.onClick = function() {
  addScore(_root.clickPower);
  this.scaleX = 0.8; this.scaleY = 0.8; // Tactile squash!
  playSound(0);
  for (var i = 0; i < 6; i++) {
    spawnParticle({ x: mouseX, y: mouseY, color: '#fbbf24', life: 20 });
  }
};
this.onUpdate = function(dt) {
  this.scaleX = lerp(this.scaleX, 1, 14 * dt);
  this.scaleY = lerp(this.scaleY, 1, 14 * dt);
  tickTimer += dt;
  if (tickTimer >= 1) {
    tickTimer -= 1;
    if (_root.autoRate > 0) addScore(_root.autoRate);
    saveGame('idle_coins', score);
  }
};

// --- Put on actor: upgradeBtn ---
this.onClick = function() {
  if (score >= _root.upgradeCost) {
    addScore(-_root.upgradeCost);
    _root.autoRate += 5;
    _root.upgradeCost = Math.round(_root.upgradeCost * 1.6);
    this.scaleX = 1.25; this.scaleY = 1.25;
  } else {
    shakeCamera(5, 120); // Not enough coins!
  }
};`
            }
          ]
        },
        {
          title: '2. Whack-a-Target Aim Trainer with 30s Timer',
          description: 'Want a fast reflex target shooter instead? Attach this script to a target actor—clicking it awards combo points and teleports it instantly, while a 30-second countdown ends the round on Frame 2!',
          tip: 'Shrink the target slightly (`this.scaleX = Math.max(0.5, 1 - score * 0.002)`) as the player\'s score rises!',
          demoType: 'gameBlueprints',
          demoGenre: 'clicker',
          codeBlocks: [
            {
              title: 'Actor: target — Whack-a-Mole + Round Timer',
              target: 'Actor Script',
              code: `var timeLeft = 30;
var relocateTimer = 1.6;

this.onClick = function() {
  addScore(10);
  playSound(0);
  spawnParticle({ x: mouseX, y: mouseY, color: '#38bdf8', life: 18 });
  this.x = randomInt(40, (_root.stageW || 800) - this.width - 40);
  this.y = randomInt(60, (_root.stageH || 600) - this.height - 40);
  relocateTimer = 1.6;
};

this.onUpdate = function(dt) {
  timeLeft -= dt;
  relocateTimer -= dt;
  if (relocateTimer <= 0) {
    this.x = randomInt(40, (_root.stageW || 800) - this.width - 40);
    this.y = randomInt(60, (_root.stageH || 600) - this.height - 40);
    relocateTimer = 1.4;
  }
  if (timeLeft <= 0) {
    saveGame('target_best', Math.max(loadGame('target_best', 0), score));
    gotoAndStop(2); // Round Over summary!
  }
};`
            }
          ]
        }
      ]
    },
    {
      id: 'game-physics-puzzle',
      category: 'games',
      title: 'Game 6: Pong, Breakout & Drag-and-Drop Puzzles',
      duration: '7 min',
      icon: Icons.Grid,
      summary: 'Implement elastic ball reflections for Pong/Breakout brick-breakers, plus mouse-drag slot-snapping jigsaw and logic puzzles.',
      keyTakeaways: [
        'Reflect ball direction with `this.vx *= -1` or `this.vy *= -1`, and compute paddle hit angle using `(ballCenter - paddleCenter)`.',
        'Use universal drag tracking (`dragging` + `onPointerDown` + `!isMouseDown`) so drag-and-drop works identically in Preview AND exported `.html` games.',
        'Lock puzzle pieces into goal slots cleanly using `this.distanceTo(slot1) < 40`.'
      ],
      quiz: {
        question: 'In Breakout or Pong, what makes a paddle bounce aim the ball left or right depending on where the ball hit it?',
        options: [
          'Calculating `(ballCenterX - paddleCenterX)` to set the new horizontal velocity `this.vx`.',
          'Setting `this.vx = 0` on every bounce.',
          'Calling `gotoAndPlay(1)`.'
        ],
        correctIndex: 0,
        explanation: 'Measuring how far off-center the ball hit the paddle gives players true skill-based control over bounce angles!'
      },
      steps: [
        {
          title: '1. Breakout / Pong Ball Reflection & Bricks',
          description: 'Place actors named paddle, ball, and bricks brick1, brick2, brick3, brick4 on Frame 1. Set Frame 1 to stop(). The ball bounces off walls, spins off the paddle, and shatters bricks!',
          tip: 'Let players steer the paddle with EITHER Arrow Keys or Mouse movement so both desktop and touchscreens feel awesome.',
          demoType: 'gameBlueprints',
          demoGenre: 'pong',
          codeBlocks: [
            {
              title: 'Actor: paddle — Hybrid Mouse & Keyboard Control',
              target: 'Actor Script',
              code: `this.onUpdate = function(dt) {
  if (isKeyDown('ArrowLeft'))  this.x -= 420 * dt;
  if (isKeyDown('ArrowRight')) this.x += 420 * dt;
  if (isMouseDown || mouseX > 0) {
    this.x = lerp(this.x, mouseX - this.width / 2, 16 * dt);
  }
  this.x = clamp(this.x, 0, (_root.stageW || 800) - this.width);
};`
            },
            {
              title: 'Actor: ball — Elastic Bounce & Brick Breaker',
              target: 'Actor Script',
              code: `var bvx = 240;
var bvy = -260;

this.onUpdate = function(dt) {
  var W = _root.stageW || 800;
  var H = _root.stageH || 600;
  this.x += bvx * dt;
  this.y += bvy * dt;

  if (this.x <= 0) { this.x = 0; bvx = Math.abs(bvx); }
  if (this.x + this.width >= W) { this.x = W - this.width; bvx = -Math.abs(bvx); }
  if (this.y <= 0) { this.y = 0; bvy = Math.abs(bvy); }

  // Paddle bounce with aim spin
  if (paddle && this.hitTest(paddle) && bvy > 0) {
    bvy = -Math.abs(bvy) * 1.03; // Slight speed up!
    var offset = (this.x + this.width / 2) - (paddle.x + paddle.width / 2);
    bvx = offset * 5.2;
    playSound(0);
  }

  // Brick collision
  var bricks = [brick1, brick2, brick3, brick4].filter(Boolean);
  var remaining = 0;
  for (var i = 0; i < bricks.length; i++) {
    if (!bricks[i].visible) continue;
    remaining++;
    if (this.hitTest(bricks[i])) {
      bricks[i].destroy();
      remaining--;
      bvy *= -1;
      addScore(50);
      spawnParticle({ x: bricks[i].x + 25, y: bricks[i].y + 10, color: '#38bdf8', life: 20 });
      break;
    }
  }
  if (remaining === 0) gotoAndStop(2); // Stage Clear!

  if (this.y > H) { // Missed ball -> reset
    this.x = W / 2; this.y = H / 2; bvx = 220; bvy = -240;
  }
};`
            }
          ]
        },
        {
          title: '2. Drag-and-Drop Slot-Snapping Puzzle',
          description: 'Build matching puzzles, dress-up games, or wiring mini-games! Put this script on draggable piece actors (`piece1`, `piece2`) paired with target slots (`slot1`, `slot2`).',
          tip: 'ClipAnim Preview also supports classic Flash `this.startDrag(true)` / `stopDrag()`, while this pointer flag approach works identically in both Preview AND exported `.html` games!',
          demoType: 'gameBlueprints',
          demoGenre: 'pong',
          codeBlocks: [
            {
              title: 'Actor: piece1 — Drag & Snap into slot1',
              target: 'Actor Script',
              code: `var dragging = false;
var locked = false;
var startX = this.x, startY = this.y;

this.onPointerDown = function() {
  if (!locked) dragging = true;
};

this.onUpdate = function() {
  if (locked || !dragging) return;

  if (isMouseDown) {
    this.x = mouseX - this.width / 2;
    this.y = mouseY - this.height / 2;
  } else {
    dragging = false;
    // Check distance to matching slot actor
    if (slot1 && this.distanceTo(slot1) < 48) {
      this.x = slot1.x + (slot1.width - this.width) / 2;
      this.y = slot1.y + (slot1.height - this.height) / 2;
      locked = true;
      _root.piecesSolved = (_root.piecesSolved || 0) + 1;
      addScore(100);
      playSound(0);
      if (_root.piecesSolved >= 3) gotoAndStop(2); // Puzzle Solved!
    } else {
      // Snap back to tray if dropped outside slot
      this.x = startX; this.y = startY;
    }
  }
};`
            }
          ]
        }
      ]
    },
    {
      id: 'game-visual-novel-quiz',
      category: 'games',
      title: 'Game 7: Quizzes, Visual Novels & Escape Rooms',
      duration: '6 min',
      icon: Icons.MessageCircle,
      summary: 'Build branching visual novels, trivia quizzes, and point-and-click escape rooms using frames as scenes, portrait mood switching, and inventory flags.',
      keyTakeaways: [
        'Draw each quiz question, dialogue beat, or room view on its own Timeline Frame and add `stop()` to its Frame Script.',
        'Bind room-specific objects and choice buttons using `targetFrame` in the Symbol Panel so they only appear in their matching scene.',
        'Switch a MovieClip character\'s facial expression without changing the scene frame using `portrait.gotoAndStopSymbol(frame)`.'
      ],
      quiz: {
        question: 'If a character MovieClip (`heroPortrait`) has 3 facial expressions (Happy, Shocked, Sad), how do you switch to Shocked (Frame 2) without leaving the current dialogue scene?',
        options: [
          'heroPortrait.gotoAndStopSymbol(2)',
          'gotoAndStop(2)',
          'this.destroy()'
        ],
        correctIndex: 0,
        explanation: 'gotoAndStopSymbol(2) jumps inside the actor\'s own MovieClip frames while keeping the main story timeline paused on the current scene!'
      },
      steps: [
        {
          title: '1. Quiz & Visual Novel Choice Branching',
          description: 'Arrange your story or quiz across Timeline Frames (Frame 1 = Intro/Q1, Frame 2 = Good Route, Frame 3 = Bad Route). Attach `stop()` to every scene Frame Script so the game waits for player clicks.',
          tip: 'Use `gotoAndStop("ending_good")` with frame labels or `gotoAndStop(4)` with 1-based frame numbers.',
          demoType: 'gameBlueprints',
          demoGenre: 'quiz',
          codeBlocks: [
            {
              title: 'Frame Script on Scene / Question Frames',
              target: 'Frame Script',
              code: `stop(); // Wait for player choice!
if (heroPortrait) heroPortrait.gotoAndStopSymbol(1); // Neutral expression`
            },
            {
              title: 'Actors: choiceBtnA & choiceBtnB — Branch & Mood Shift',
              target: 'Actor Script',
              code: `// --- Put on choiceBtnA (Correct / Kind Choice) ---
this.onClick = function() {
  addScore(100);
  _root.trust = (_root.trust || 0) + 1;
  if (heroPortrait) heroPortrait.gotoAndStopSymbol(2); // Happy smile!
  playSound(0);
  gotoAndStop(2);
};

// --- Put on choiceBtnB (Wrong / Risky Choice) ---
this.onClick = function() {
  if (heroPortrait) heroPortrait.gotoAndStopSymbol(3); // Shocked expression!
  shakeCamera(8, 200);
  gotoAndStop(3);
};`
            }
          ]
        },
        {
          title: '2. Point-and-Click Escape Room Inventory System',
          description: 'Turn any multi-frame illustration into a mystery Escape Room! Players click around Room 1 (Frame 1) and Room 2 (Frame 2) to inspect clues, pick up items, and unlock secret doors.',
          tip: 'Draw Left/Right navigation arrow actors (`navRightBtn`, `navLeftBtn`) bound to specific frames so players can pan between walls of a room!',
          demoType: 'symbolBinding',
          codeBlocks: [
            {
              title: 'Escape Room Clue Item & Locked Safe Actors',
              target: 'Actor Script',
              code: `// --- Put on actor: hiddenCrowbar (targetFrame = Frame 1) ---
this.onClick = function() {
  _root.hasCrowbar = true;
  playSound(0);
  spawnParticle({ x: mouseX, y: mouseY, color: '#a855f7', life: 20 });
  this.destroy();
};

// --- Put on actor: lockedCrate (targetFrame = Frame 2) ---
this.onClick = function() {
  if (_root.hasCrowbar) {
    playSound(0);
    addScore(250);
    gotoAndStop(4); // Escaped Victory Screen!
  } else {
    shakeCamera(6, 150); // Needs crowbar first!
  }
};`
            }
          ]
        }
      ]
    },
    {
      id: 'game-mobile-audio-export',
      category: 'games',
      title: 'Game 8: Mobile Controls, Sprite States & Exporting',
      duration: '5 min',
      icon: Icons.Smartphone,
      summary: 'Polish your game with custom virtual touchpad buttons, multi-frame MovieClip animations (idle/run/jump), SFX triggers, and standalone .html / .exe / .apk exports.',
      keyTakeaways: [
        'Call `addTouchButton(...)` in Project Global Script to spawn crisp colored buttons (red, blue, green, amber, purple, cyan) for mobile/tablet players.',
        'Trigger sound effects imported in your Audio Studio anytime by track index (`playSound(0)`) or exact track name (`playSound("laser.mp3")`).',
        'Export standalone games via Export Studio as Offline `.html`, Windows `.exe`, or Android `.apk`!'
      ],
      quiz: {
        question: 'Which script function adds custom on-screen action buttons for mobile and touch controls?',
        options: [
          'addTouchButton({ label: "DASH", key: "Shift", color: "cyan", size: "md", position: "right" })',
          'drawMobileButtonPlease()',
          'createKeyboard()'
        ],
        correctIndex: 0,
        explanation: 'addTouchButton lets you create custom labeled touch controls mapped directly to any key that your game scripts read via isKeyDown()!'
      },
      steps: [
        {
          title: '1. Custom Virtual Gamepad & MovieClip Sprite States',
          description: 'Make your game 100% playable on phones and desktop keyboards simultaneously! Then drive animated MovieClip actors (with multiple symbol frames) so your hero switches between Idle, Run, and Jump loops dynamically.',
          tip: 'Colors supported in addTouchButton: "red", "blue", "green", "amber", "purple", "cyan". Sizes: "sm", "md", "lg". Positions: "left", "right".',
          demoType: 'gameScript',
          codeBlocks: [
            {
              title: 'Custom Mobile Touchpad Buttons',
              target: 'Global Script',
              code: `// Spawn custom touch buttons mapped to keyboard keys:
addTouchButton({ label: 'JUMP', key: ' ', color: 'green', size: 'lg', position: 'right' });
addTouchButton({ label: 'DASH', key: 'z', color: 'cyan',  size: 'md', position: 'right' });
addTouchButton({ label: 'USE',  key: 'e', color: 'amber', size: 'sm', position: 'left' });`
            },
            {
              title: 'MovieClip Animated Sprite State Switcher',
              target: 'Actor Script',
              code: `// Requires an Animated MovieClip Symbol (e.g. frames 1-2 = idle, 3-6 = run)
var state = 'idle';

this.onUpdate = function(dt) {
  var moving = isKeyDown('ArrowLeft') || isKeyDown('ArrowRight');
  if (moving && state !== 'run') {
    state = 'run';
    this.gotoAndPlaySymbol(3);
  } else if (!moving && state !== 'idle') {
    state = 'idle';
    this.gotoAndPlaySymbol(1);
  }
};`
            }
          ]
        },
        {
          title: '2. Test Movie & Multi-Platform Game Exporting',
          description: 'Press the Gamepad icon ("Test Movie") in the top bar to test gameplay, stats HUD, frame jumps, audio, and touch controls live. Once everything plays smoothly, open Export Studio (Ctrl+Shift+E) to publish:',
          tip: 'Check "Stats" inside Test Movie to inspect live FPS, Score, and Active Frame number while debugging!',
          demoType: 'timeline',
          codeBlocks: [
            {
              title: 'Pre-Export Game Release Checklist',
              target: 'Setup / Tips',
              code: `// 1. Add stop(); to menu, gameplay, and victory Frame Scripts.
// 2. Test keyboard (Arrows/WASD/Space) AND on-screen Touch D-Pad.
// 3. Open Export Studio -> Choose:
//    • Interactive Game (.html): Offline single-file web/itch.io build
//    • Desktop Executable (.exe): Windows standalone game package
//    • Android App (.apk): Touch-ready mobile package
//    • Spritesheet + Starling XML: Export art rigs to Phaser/Godot/Unity`
            }
          ]
        }
      ]
    },
    {
      id: 'spritesheet-xml-guide',
      category: 'advanced',
      title: 'Adobe Animate Spritesheet & XML Export',
      duration: '4 min',
      icon: Icons.FileArchive,
      summary: 'Master the asset workflow for game engines like Phaser, PixiJS, Unity, and Godot by packing frames into Starling XML texture atlases.',
      keyTakeaways: [
        'Spritesheets merge multiple animation frames into a single image to maximize GPU performance.',
        'The matching XML file maps exact sub-rectangles (x, y, width, height) of each frame.',
        'Compatible with Adobe Animate, Starling, Phaser, PixiJS, Unity, and Godot.',
      ],
      quiz: {
        question: 'Why are texture atlases (spritesheets + XML) preferred in game development over separate PNG files?',
        options: [
          'They combine hundreds of drawings into a single texture, drastically reducing GPU draw calls and boosting FPS.',
          'They prevent users from playing the game.',
          'They convert 2D drawings into 3D models.'
        ],
        correctIndex: 0,
        explanation: 'By bundling all frames into one image, the GPU only needs 1 draw call instead of hundreds, resulting in ultra-fast performance on mobile and web games.'
      },
      steps: [
        {
          title: '1. Export Spritesheet from ClipAnim',
          description: 'Click "Export" or open the Symbol panel and select "Export Spritesheet". ClipAnim automatically arranges all frames into a tight, rectangular grid using smart bin-packing algorithms.',
          tip: 'You can customize Padding (space between frames) and export transparent PNG sheets for clean overlays.',
          demoType: 'spritesheet'
        },
        {
          title: '2. Starling XML Metadata Format',
          description: 'ClipAnim generates a standard Starling XML file mapping frame subtextures:\n\n<TextureAtlas imagePath="spritesheet.png">\n  <SubTexture name="frame_00" x="0" y="0" width="64" height="64" />\n</TextureAtlas>',
          tip: 'Load directly into Phaser using scene.load.atlas("hero", "sheet.png", "sheet.xml").',
          demoType: 'spritesheet'
        }
      ]
    },
    {
      id: 'exporting',
      category: 'basics',
      title: 'Exporting Movies, GIFs & Standalone Games',
      duration: '2 min',
      icon: Icons.Download,
      summary: 'Render finished projects as MP4 videos, animated GIFs, standalone offline HTML5 games, or project archives.',
      keyTakeaways: [
        'MP4 (H.264) is universally supported for Instagram, TikTok, YouTube, and mobile devices.',
        'Interactive Game (.html) exports a standalone, offline-ready file playable in any browser.',
        'Project Backup (.canim) lets you back up raw projects with full layer history and audio.',
      ],
      quiz: {
        question: 'Where is your animation rendering processed when you click Export in ClipAnim?',
        options: [
          '100% locally inside your browser on your own device for complete privacy.',
          'Uploaded to a public cloud server.',
          'Sent via email.'
        ],
        correctIndex: 0,
        explanation: 'All video, GIF, and game rendering is processed client-side inside your browser, keeping your creative work completely private and offline-capable.'
      },
      steps: [
        {
          title: '1. Opening the Export Studio',
          description: 'Click "Export" in the top action bar or press Ctrl+Shift+E. Choose between MP4 Video, WebM, Animated GIF, PNG Sequence (ZIP), or Interactive Game (.html).',
          tip: 'Select High Quality for crystal-sharp lines or Balanced for quick web sharing.',
          demoType: 'timeline'
        },
        {
          title: '2. Project Backup & Archive (.canim)',
          description: 'Always download a .canim Project Backup before starting new projects so you can reopen and edit all layers, audio tracks, and symbols in the future.',
          tip: 'You can drag and drop any saved .canim file back into ClipAnim anytime to resume work.',
          demoType: 'timeline'
        }
      ]
    }
  ];

  const currentLesson = lessons.find(l => l.id === selectedLessonId) || lessons[0];
  const isCurrentCompleted = completedLessons.includes(currentLesson.id);
  const safeStepIndex = Math.min(activeStepIndex, currentLesson.steps.length - 1);
  const activeStep = currentLesson.steps[safeStepIndex];

  const handleCopyCode = async (key: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCodeKey(key);
      setTimeout(() => {
        setCopiedCodeKey(prev => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const filteredLessons = lessons.filter(l => {
    const matchesCategory = categoryFilter === 'all' || l.category === categoryFilter;
    const matchesSearch = searchQuery.trim() === '' ||
      l.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      l.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      l.keyTakeaways.some(k => k.toLowerCase().includes(searchQuery.toLowerCase())) ||
      l.steps.some(s => s.title.toLowerCase().includes(searchQuery.toLowerCase()) || s.description.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const toggleCompleteLesson = (id: string) => {
    setCompletedLessons(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleNextStep = () => {
    if (activeStepIndex < currentLesson.steps.length - 1) {
      setActiveStepIndex(prev => prev + 1);
    } else {
      // Automatically mark current as completed and advance
      if (!completedLessons.includes(currentLesson.id)) {
        setCompletedLessons(prev => [...prev, currentLesson.id]);
      }
      const currIdx = lessons.findIndex(l => l.id === currentLesson.id);
      if (currIdx < lessons.length - 1) {
        setSelectedLessonId(lessons[currIdx + 1].id);
        setActiveStepIndex(0);
      }
    }
  };

  const handlePrevStep = () => {
    if (activeStepIndex > 0) {
      setActiveStepIndex(prev => prev - 1);
    }
  };

  // Calculate user mastery rank
  const completionPercentage = Math.round((completedLessons.length / lessons.length) * 100);
  const getMasteryRank = () => {
    if (completionPercentage >= 100) return { title: 'Master Animation Director', color: 'from-amber-400 to-yellow-500', badge: '🏆 MASTER' };
    if (completionPercentage >= 70) return { title: 'Game & VFX Architect', color: 'from-purple-400 to-pink-500', badge: '⭐ EXPERT' };
    if (completionPercentage >= 40) return { title: 'Keyframe Virtuoso', color: 'from-blue-400 to-cyan-500', badge: '🔷 SKILLED' };
    if (completionPercentage >= 15) return { title: 'Junior Inker', color: 'from-emerald-400 to-teal-500', badge: '🌱 APPRENTICE' };
    return { title: 'Creative Novice', color: 'from-gray-400 to-gray-500', badge: '🎨 NOVICE' };
  };

  const rank = getMasteryRank();

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 backdrop-blur-md animate-in fade-in duration-200 p-2 sm:p-4 md:p-6 select-none">
      <div className="bg-[#161618] w-[1140px] max-w-full h-[94vh] max-h-[880px] rounded-3xl shadow-2xl border border-gray-800 flex flex-col overflow-hidden text-white relative">
        
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between px-6 py-3.5 border-b border-gray-800 bg-[#1f1f23]/95 backdrop-blur-md gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[var(--accent-color)] to-amber-400 flex items-center justify-center text-white shadow-lg shadow-[var(--accent-color)]/20">
              <Icons.GraduationCap size={22} className="stroke-[2.5]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg md:text-xl font-black text-white tracking-tight">
                  {t('tutorial.title', 'ClipAnim Academy & Master Guide')}
                </h2>
                <span className={`px-2 py-0.5 rounded-full bg-gradient-to-r ${rank.color} text-black font-black text-[9px] uppercase tracking-wider shadow-sm`}>
                  {rank.badge}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <span>{rank.title}</span>
                <span>•</span>
                <span className="text-amber-400 font-mono font-bold">
                  {completedLessons.length}/{lessons.length} Completed ({completionPercentage}%)
                </span>
              </div>
            </div>
          </div>

          {/* Top Actions & Spotlight Tours */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => {
                onClose();
                onStartInteractiveTour('painting');
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-pink-500/20 hover:bg-pink-500/30 text-pink-300 border border-pink-500/30 rounded-xl text-xs font-bold transition-all shadow-sm hover:scale-[1.02] active:scale-[0.98]"
              title="Launch on-screen spotlight tour for Painting & Inking"
            >
              <Icons.Brush size={14} className="text-pink-400" />
              <span>Painting Tour</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onStartInteractiveTour('games');
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold transition-all shadow-sm hover:scale-[1.02] active:scale-[0.98]"
              title="Launch on-screen spotlight tour for Interactive Games & Scripting"
            >
              <Icons.Gamepad2 size={14} className="text-emerald-400" />
              <span>Game Dev Tour</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onStartInteractiveTour('all');
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--accent-color)] hover:opacity-90 text-white rounded-xl text-xs font-bold transition-all shadow-md hover:scale-[1.02] active:scale-[0.98]"
              title="Launch complete on-screen spotlight tour"
            >
              <Icons.Compass size={14} />
              <span>Full UI Tour</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800 transition-colors ml-1"
            >
              <Icons.X size={20} />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center justify-between px-6 py-2 border-b border-gray-800 bg-[#19191d] text-xs">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('lessons')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-bold transition-all ${
                activeTab === 'lessons'
                  ? 'bg-white text-black shadow'
                  : 'text-gray-400 hover:text-white hover:bg-gray-800'
              }`}
            >
              <Icons.BookOpen size={14} />
              <span>Guided Curriculum ({lessons.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('sandbox')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-bold transition-all ${
                activeTab === 'sandbox'
                  ? 'bg-amber-400 text-black shadow'
                  : 'text-gray-400 hover:text-white hover:bg-gray-800'
              }`}
            >
              <Icons.Sparkles size={14} className={activeTab === 'sandbox' ? 'text-black' : 'text-amber-400'} />
              <span>Interactive Sandbox Lab</span>
            </button>

            <button
              onClick={() => setActiveTab('shortcuts')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-bold transition-all ${
                activeTab === 'shortcuts'
                  ? 'bg-white text-black shadow'
                  : 'text-gray-400 hover:text-white hover:bg-gray-800'
              }`}
            >
              <Icons.Monitor size={14} />
              <span>Hotkeys & Gestures</span>
            </button>

            <button
              onClick={() => setActiveTab('faq')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-bold transition-all ${
                activeTab === 'faq'
                  ? 'bg-white text-black shadow'
                  : 'text-gray-400 hover:text-white hover:bg-gray-800'
              }`}
            >
              <Icons.Help size={14} />
              <span>Animation FAQ</span>
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2 text-gray-400 text-xs font-mono">
            <div className="w-24 bg-gray-800 rounded-full h-2 overflow-hidden">
              <div className="bg-[var(--accent-color)] h-full transition-all" style={{ width: `${completionPercentage}%` }} />
            </div>
            <span>{completionPercentage}% complete</span>
          </div>
        </div>

        {/* ======================================================== */}
        {/* Tab 1: Guided Lessons Curriculum */}
        {/* ======================================================== */}
        {activeTab === 'lessons' && (
          <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
            
            {/* Left Sidebar: Lesson Directory */}
            <div className="w-full md:w-80 border-r border-gray-800 bg-[#131316] flex flex-col shrink-0">
              
              {/* Search & Filter */}
              <div className="p-3 border-b border-gray-800 space-y-2">
                <div className="relative">
                  <Icons.Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search lessons, topics, tools..."
                    className="w-full bg-gray-900 border border-gray-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[var(--accent-color)]"
                  />
                  {searchQuery && (
                    <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white">
                      <Icons.X size={12} />
                    </button>
                  )}
                </div>

                {/* Category Filter Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-[10px]">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'basics', label: 'Basics' },
                    { id: 'drawing', label: 'Drawing' },
                    { id: 'animation', label: 'Animation' },
                    { id: 'audio', label: 'Audio' },
                    { id: 'games', label: 'Games & Code' },
                    { id: 'advanced', label: 'Advanced' }
                  ].map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap transition-colors ${
                        categoryFilter === cat.id
                          ? 'bg-gray-700 text-white font-bold'
                          : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800/60'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Lesson Items List */}
              <div className="flex-1 overflow-y-auto p-2 space-y-1.5 no-scrollbar">
                {filteredLessons.map((lesson, idx) => {
                  const isSelected = lesson.id === currentLesson.id;
                  const isCompleted = completedLessons.includes(lesson.id);
                  const IconComponent = lesson.icon;

                  return (
                    <button
                      key={lesson.id}
                      onClick={() => {
                        setSelectedLessonId(lesson.id);
                        setActiveStepIndex(0);
                      }}
                      className={`w-full text-left p-2.5 rounded-2xl transition-all flex items-start gap-3 border ${
                        isSelected
                          ? 'bg-gray-800/90 border-[var(--accent-color)]/60 text-white shadow-lg'
                          : 'bg-gray-900/40 border-transparent text-gray-300 hover:bg-gray-800/50 hover:text-white'
                      }`}
                    >
                      <div className={`p-2 rounded-xl shrink-0 relative ${
                        isSelected ? 'bg-[var(--accent-color)] text-white' : 'bg-gray-800 text-gray-400'
                      }`}>
                        <IconComponent size={16} />
                        {isCompleted && (
                          <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 text-white rounded-full flex items-center justify-center text-[9px] shadow">
                            ✓
                          </span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                            Lesson {idx + 1}
                          </span>
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 font-mono">
                            {lesson.duration}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-white truncate leading-snug">
                          {lesson.title}
                        </h4>
                        <p className="text-[10px] text-gray-400 line-clamp-1 mt-0.5">
                          {lesson.summary}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Main Stage: Selected Lesson Detail */}
            <div className="flex-1 flex flex-col min-h-0 bg-[#161618] overflow-y-auto p-6 space-y-6 no-scrollbar">
              
              {/* Lesson Banner */}
              <div className="p-5 rounded-3xl bg-gradient-to-r from-gray-800/90 to-gray-900/90 border border-gray-700/60 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1.5 max-w-xl">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--accent-color)]/20 text-[var(--accent-color)] text-[10px] font-bold uppercase tracking-wider border border-[var(--accent-color)]/30">
                      {currentLesson.category}
                    </span>
                    <span className="text-xs text-gray-400 flex items-center gap-1 font-mono">
                      <Icons.Clock size={13} /> {currentLesson.duration}
                    </span>
                    {isCurrentCompleted && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold flex items-center gap-1 border border-emerald-500/30">
                        <Icons.Check size={11} /> Completed
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl md:text-2xl font-black text-white">
                    {currentLesson.title}
                  </h3>
                  <p className="text-xs text-gray-300 leading-relaxed">
                    {currentLesson.summary}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => toggleCompleteLesson(currentLesson.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 ${
                      isCurrentCompleted
                        ? 'bg-emerald-600/30 border-emerald-500/50 text-emerald-300 hover:bg-emerald-600/40'
                        : 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700 hover:text-white'
                    }`}
                  >
                    <Icons.Check size={14} className={isCurrentCompleted ? 'text-emerald-400' : 'text-gray-400'} />
                    <span>{isCurrentCompleted ? 'Completed' : 'Mark as Done'}</span>
                  </button>

                  <button
                    onClick={() => {
                      onClose();
                      if (currentLesson.category === 'games' || currentLesson.id === 'spritesheet-xml-guide' || currentLesson.id === 'symbols-frame-targets') {
                        onStartInteractiveTour('games');
                      } else if (currentLesson.category === 'drawing' || currentLesson.category === 'basics') {
                        onStartInteractiveTour('painting');
                      } else {
                        onStartInteractiveTour('all');
                      }
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 bg-[var(--accent-color)] hover:opacity-90 text-white rounded-xl text-xs font-bold transition-all shadow-md hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <Icons.Compass size={14} />
                    <span>Try in Live Tour</span>
                  </button>
                </div>
              </div>

              {/* Step Navigator Bar */}
              <div className="flex items-center justify-between bg-gray-900/80 border border-gray-800 p-2 rounded-2xl">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {currentLesson.steps.map((step, idx) => {
                    const isActive = idx === safeStepIndex;
                    return (
                      <button
                        key={idx}
                        onClick={() => setActiveStepIndex(idx)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                          isActive
                            ? 'bg-[var(--accent-color)] text-white shadow'
                            : 'text-gray-400 hover:text-white hover:bg-gray-800'
                        }`}
                      >
                        <span className="w-4 h-4 rounded-full bg-black/30 flex items-center justify-center text-[10px]">
                          {idx + 1}
                        </span>
                        <span className="truncate max-w-[130px]">{step.title.split('.')[1] || step.title}</span>
                      </button>
                    );
                  })}
                </div>

                <span className="text-xs text-gray-400 font-mono px-3 shrink-0">
                  Step {safeStepIndex + 1} of {currentLesson.steps.length}
                </span>
              </div>

              {/* Active Step Content Card & Interactive Stage */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                
                {/* Left Column: Step Details & Explanation */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="bg-[#1f1f23] border border-gray-800 rounded-3xl p-6 shadow-xl space-y-4">
                    <h4 className="text-lg font-bold text-white flex items-center gap-2">
                      <span className="w-7 h-7 rounded-xl bg-[var(--accent-color)]/20 text-[var(--accent-color)] flex items-center justify-center text-sm font-black border border-[var(--accent-color)]/30">
                        {safeStepIndex + 1}
                      </span>
                      {activeStep.title}
                    </h4>

                    <p className="text-sm text-gray-300 leading-relaxed whitespace-pre-line font-normal">
                      {activeStep.description}
                    </p>

                    {/* Copy-Ready Game Code Blocks */}
                    {activeStep.codeBlocks && activeStep.codeBlocks.length > 0 && (
                      <div className="space-y-3 pt-1">
                        {activeStep.codeBlocks.map((block, bIdx) => {
                          const blockKey = `${currentLesson.id}_${safeStepIndex}_${bIdx}`;
                          const isCopied = copiedCodeKey === blockKey;
                          const badgeColor =
                            block.target === 'Global Script'
                              ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                              : block.target === 'Frame Script'
                              ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                              : block.target === 'Actor Script'
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                              : 'bg-amber-500/20 text-amber-300 border-amber-500/40';

                          return (
                            <div
                              key={blockKey}
                              className="rounded-2xl border border-gray-800 bg-[#0d0e12] overflow-hidden shadow-inner"
                            >
                              <div className="flex items-center justify-between gap-2 px-3.5 py-2 bg-[#161820] border-b border-gray-800">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${badgeColor}`}>
                                    {block.target}
                                  </span>
                                  <span className="text-xs font-bold text-gray-200 truncate">
                                    {block.title}
                                  </span>
                                </div>
                                <button
                                  onClick={() => handleCopyCode(blockKey, block.code)}
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all shrink-0 ${
                                    isCopied
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white'
                                  }`}
                                >
                                  {isCopied ? <Icons.Check size={12} /> : <Icons.Copy size={12} />}
                                  <span>{isCopied ? 'Copied!' : 'Copy Code'}</span>
                                </button>
                              </div>
                              <pre className="p-3.5 text-[11px] leading-relaxed font-mono text-gray-200 overflow-x-auto select-text">
                                <code>{block.code}</code>
                              </pre>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {activeStep.tip && (
                      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-3">
                        <Icons.Lightbulb size={18} className="text-amber-400 shrink-0 mt-0.5" />
                        <div className="leading-relaxed">
                          {activeStep.tip}
                        </div>
                      </div>
                    )}

                    {/* Step Navigation Controls */}
                    <div className="pt-4 border-t border-gray-800 flex items-center justify-between">
                      <button
                        onClick={handlePrevStep}
                        disabled={safeStepIndex === 0}
                        className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                          safeStepIndex === 0
                            ? 'opacity-40 cursor-not-allowed text-gray-500'
                            : 'bg-gray-800 hover:bg-gray-700 text-white'
                        }`}
                      >
                        <Icons.ChevronLeft size={16} />
                        <span>Previous Step</span>
                      </button>

                      <button
                        onClick={handleNextStep}
                        className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[var(--accent-color)] hover:opacity-90 text-white text-xs font-bold transition-all shadow-md hover:scale-[1.02]"
                      >
                        <span>{safeStepIndex === currentLesson.steps.length - 1 ? 'Complete Lesson' : 'Next Step'}</span>
                        <Icons.ChevronRight size={16} />
                      </button>
                    </div>
                  </div>

                  {/* Key Takeaways Box */}
                  <div className="bg-gray-900/60 border border-gray-800 rounded-3xl p-5 space-y-3">
                    <h5 className="text-xs font-bold uppercase tracking-wider text-gray-400 flex items-center gap-2">
                      <Icons.Check size={16} className="text-emerald-400" />
                      Core Rules for this Lesson
                    </h5>
                    <ul className="space-y-2 text-xs text-gray-300">
                      {currentLesson.keyTakeaways.map((takeaway, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-color)] mt-1.5 shrink-0" />
                          <span className="leading-relaxed">{takeaway}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Interactive Knowledge Check Quiz */}
                  {currentLesson.quiz && (
                    <div className="bg-gradient-to-br from-indigo-950/40 to-purple-950/40 border border-indigo-500/30 rounded-3xl p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1.5">
                          <Icons.Help size={15} />
                          Quick Knowledge Check
                        </span>
                        <span className="text-[10px] font-mono text-indigo-400">Test Your Understanding</span>
                      </div>

                      <p className="text-xs font-bold text-white">
                        {currentLesson.quiz.question}
                      </p>

                      <div className="space-y-1.5">
                        {currentLesson.quiz.options.map((option, optIdx) => {
                          const isSelected = selectedQuizAnswer === optIdx;
                          const isCorrect = optIdx === currentLesson.quiz?.correctIndex;

                          let btnStyle = 'bg-gray-900/80 border-gray-800 text-gray-300 hover:border-gray-600';
                          if (showQuizFeedback) {
                            if (isCorrect) btnStyle = 'bg-emerald-950/80 border-emerald-500 text-emerald-200 font-bold';
                            else if (isSelected) btnStyle = 'bg-red-950/80 border-red-500 text-red-200';
                          } else if (isSelected) {
                            btnStyle = 'bg-indigo-900/80 border-indigo-400 text-white font-bold';
                          }

                          return (
                            <button
                              key={optIdx}
                              onClick={() => {
                                setSelectedQuizAnswer(optIdx);
                                setShowQuizFeedback(true);
                                if (isCorrect && !completedLessons.includes(currentLesson.id)) {
                                  setCompletedLessons(prev => [...prev, currentLesson.id]);
                                }
                              }}
                              className={`w-full text-left p-2.5 rounded-xl border text-xs transition-all flex items-start gap-2 ${btnStyle}`}
                            >
                              <span className="w-5 h-5 rounded-lg bg-black/40 flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                                {String.fromCharCode(65 + optIdx)}
                              </span>
                              <span className="leading-snug">{option}</span>
                            </button>
                          );
                        })}
                      </div>

                      {showQuizFeedback && (
                        <div className={`p-3 rounded-2xl text-xs space-y-1 ${
                          selectedQuizAnswer === currentLesson.quiz.correctIndex
                            ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
                            : 'bg-amber-500/15 border border-amber-500/40 text-amber-300'
                        }`}>
                          <div className="font-bold flex items-center gap-1.5">
                            {selectedQuizAnswer === currentLesson.quiz.correctIndex ? (
                              <>
                                <Icons.Check size={14} className="text-emerald-400" />
                                <span>Correct! Great Job!</span>
                              </>
                            ) : (
                              <>
                                <Icons.Help size={14} className="text-amber-400" />
                                <span>Almost! Here is why:</span>
                              </>
                            )}
                          </div>
                          <p className="text-[11px] leading-relaxed text-gray-300">
                            {currentLesson.quiz.explanation}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Right Column: Interactive Simulators */}
                <div className="lg:col-span-5 space-y-4">
                  {/* Select appropriate simulator according to active step / lesson */}
                  {activeStep.demoType === 'bouncingBall' && <SquashStretchSimulator />}
                  {activeStep.demoType === 'miniCanvas' && <InteractiveMiniCanvas />}
                  {activeStep.demoType === 'tweening' && <TweeningCurveSimulator />}
                  {activeStep.demoType === 'gameScript' && <GameScriptSimulator />}
                  {activeStep.demoType === 'gameBlueprints' && (
                    <GameBlueprintsSimulator initialGenre={activeStep.demoGenre || 'platformer'} />
                  )}
                  {activeStep.demoType === 'symbolBinding' && <SymbolFrameBindingSimulator />}
                  {activeStep.demoType === 'spritesheet' && <SpritesheetAtlasSimulator />}
                  
                  {/* Fallback default simulator */}
                  {!activeStep.demoType && (
                    currentLesson.category === 'drawing' ? <InteractiveMiniCanvas /> : <SquashStretchSimulator />
                  )}

                  <div className="p-3.5 bg-gray-900/60 rounded-2xl border border-gray-800 text-[11px] text-gray-400 flex items-center gap-2">
                    <Icons.Check size={15} className="text-emerald-400 shrink-0" />
                    <span>Every simulator above runs live client-side so you can test concepts safely.</span>
                  </div>
                </div>

              </div>

            </div>

          </div>
        )}

        {/* ======================================================== */}
        {/* Tab 2: Interactive Sandbox Lab */}
        {/* ======================================================== */}
        {activeTab === 'sandbox' && (
          <div className="flex-1 overflow-y-auto p-6 space-y-6 no-scrollbar bg-[#161618]">
            <div className="max-w-4xl mx-auto space-y-6">
              
              {/* Sandbox Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-gray-900/90 rounded-2xl border border-gray-800">
                <div className="space-y-0.5">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Icons.Sparkles size={16} className="text-amber-400" />
                    Interactive Animation & Game Coding Sandbox
                  </h3>
                  <p className="text-xs text-gray-400">
                    Freely experiment with physics, easing algorithms, all 7 playable game genres, symbol frame binding, and spritesheet packers.
                  </p>
                </div>

                {/* Sandbox Tool Switcher */}
                <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-bold no-scrollbar">
                  {[
                    { id: 'squash', label: 'Squash & Stretch', icon: Icons.Sparkles },
                    { id: 'canvas', label: 'Drawing Canvas', icon: Icons.Brush },
                    { id: 'tween', label: 'Easing Curves', icon: Icons.Wand2 },
                    { id: 'blueprints', label: 'All Game Genres', icon: Icons.Code },
                    { id: 'game', label: 'Basic Scripting', icon: Icons.Gamepad2 },
                    { id: 'symbols', label: 'Frame Binding', icon: Icons.Library },
                    { id: 'spritesheet', label: 'Starling XML', icon: Icons.FileArchive },
                  ].map(t => (
                    <button
                      key={t.id}
                      onClick={() => setSandboxTool(t.id as any)}
                      className={`px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all whitespace-nowrap ${
                        sandboxTool === t.id
                          ? 'bg-amber-400 text-black shadow'
                          : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                      }`}
                    >
                      <t.icon size={13} />
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Sandbox Viewport */}
              <div className="bg-[#1f1f23] p-6 rounded-3xl border border-gray-800 shadow-2xl">
                {sandboxTool === 'squash' && <SquashStretchSimulator />}
                {sandboxTool === 'canvas' && <InteractiveMiniCanvas />}
                {sandboxTool === 'tween' && <TweeningCurveSimulator />}
                {sandboxTool === 'blueprints' && <GameBlueprintsSimulator />}
                {sandboxTool === 'game' && <GameScriptSimulator />}
                {sandboxTool === 'symbols' && <SymbolFrameBindingSimulator />}
                {sandboxTool === 'spritesheet' && <SpritesheetAtlasSimulator />}
              </div>

            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* Tab 3: Keyboard Shortcuts & Gestures */}
        {/* ======================================================== */}
        {activeTab === 'shortcuts' && (
          <div className="flex-1 overflow-y-auto p-6 space-y-6 no-scrollbar bg-[#161618]">
            <div className="max-w-4xl mx-auto space-y-6">
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Tools & Brushes */}
                <div className="bg-[#1f1f23] border border-gray-800 rounded-3xl p-5 space-y-4">
                  <h4 className="font-bold text-sm text-[var(--accent-color)] uppercase tracking-wider flex items-center gap-2 border-b border-gray-800 pb-2">
                    <Icons.Brush size={16} />
                    Creative Tool Keys
                  </h4>
                  <div className="space-y-2.5 text-xs">
                    <ShortcutRow label="Brush / Freehand Drawing" keyText="B" />
                    <ShortcutRow label="Straight Line Ruler Mode" keyText="R (or Hold Shift)" />
                    <ShortcutRow label="Quick-Hold Straight Snap" keyText="Hold still 420ms at stroke end" />
                    <ShortcutRow label="Consecutive Ruler Segments" keyText="Shift + Click canvas" />
                    <ShortcutRow label="Eraser Tool" keyText="E" />
                    <ShortcutRow label="Fill Bucket Tool" keyText="G" />
                    <ShortcutRow label="Eyedropper Color Picker" keyText="I" />
                    <ShortcutRow label="Rectangular Marquee Selection" keyText="V" />
                    <ShortcutRow label="Lasso Selection Tool" keyText="L" />
                    <ShortcutRow label="Magic Wand & Gap Select" keyText="W" />
                    <ShortcutRow label="Geometric Shapes Tool" keyText="U" />
                    <ShortcutRow label="Text Caption Tool" keyText="T" />
                    <ShortcutRow label="Increase / Decrease Brush Size" keyText="] and [" />
                  </div>
                </div>

                {/* Selection Transforms & Gap Pasting */}
                <div className="bg-[#1f1f23] border border-gray-800 rounded-3xl p-5 space-y-4">
                  <h4 className="font-bold text-sm text-[var(--accent-color)] uppercase tracking-wider flex items-center gap-2 border-b border-gray-800 pb-2">
                    <Icons.Wand2 size={16} />
                    Selection Transforms & Gap Pasting
                  </h4>
                  <div className="space-y-2.5 text-xs">
                    <ShortcutRow label="Detect & Select Wand Gap" keyText="W + Click" />
                    <ShortcutRow label="Multi-Gap Compound Selection" keyText="Click multiple gaps" />
                    <ShortcutRow label="Deselect Individual Gap" keyText="Click selected gap again" />
                    <ShortcutRow label="Paste Image into Wand Gap" keyText="Ctrl + V (or Toolbar Paste)" />
                    <ShortcutRow label="Copy / Cut Active Selection" keyText="Ctrl + C / Ctrl + X" />
                    <ShortcutRow label="Freehand Rotation Handle" keyText="Drag Top Knob" />
                    <ShortcutRow label="Rotate 360° & Quick 90°" keyText="Floating Toolbar Controls" />
                    <ShortcutRow label="Selection Opacity Slider" keyText="0% – 100% in Toolbar" />
                    <ShortcutRow label="Commit Transform onto Layer" keyText="Enter / Esc / Double Click" />
                    <ShortcutRow label="Delete Active Selection" keyText="Delete / Backspace" />
                  </div>
                </div>

                {/* Canvas Navigation & Gestures */}
                <div className="bg-[#1f1f23] border border-gray-800 rounded-3xl p-5 space-y-4">
                  <h4 className="font-bold text-sm text-[var(--accent-color)] uppercase tracking-wider flex items-center gap-2 border-b border-gray-800 pb-2">
                    <Icons.Monitor size={16} />
                    Canvas Navigation & Playback
                  </h4>
                  <div className="space-y-2.5 text-xs">
                    <ShortcutRow label="Pan Canvas Around" keyText="Right-Click Drag / Space + Drag" />
                    <ShortcutRow label="Precision Zoom In / Out" keyText="Ctrl + MouseWheel / Pinch" />
                    <ShortcutRow label="Play / Pause Animation Preview" keyText="Spacebar" />
                    <ShortcutRow label="Next / Previous Frame" keyText="Right Arrow (.) / Left Arrow (,)" />
                    <ShortcutRow label="Insert Blank Keyframe" keyText="N" />
                    <ShortcutRow label="Toggle Onion Skinning" keyText="O" />
                    <ShortcutRow label="Toggle Alignment Grid" keyText="G (when brush idle)" />
                    <ShortcutRow label="Toggle Zen Focus Mode" keyText="F" />
                  </div>
                </div>

                {/* Project File Actions */}
                <div className="bg-[#1f1f23] border border-gray-800 rounded-3xl p-5 space-y-4">
                  <h4 className="font-bold text-sm text-[var(--accent-color)] uppercase tracking-wider flex items-center gap-2 border-b border-gray-800 pb-2">
                    <Icons.Save size={16} />
                    Project, Symbols & Timeline
                  </h4>
                  <div className="space-y-2.5 text-xs">
                    <ShortcutRow label="Save Project Instantly" keyText="Ctrl + S" />
                    <ShortcutRow label="Undo / Redo Stroke" keyText="Ctrl + Z / Ctrl + Y (Ctrl+Shift+Z)" />
                    <ShortcutRow label="Convert Selection to Symbol" keyText="Make Symbol / F8" />
                    <ShortcutRow label="Bind Actor to Target Frame" keyText="+ Frame X in Symbol Panel" />
                    <ShortcutRow label="Audio-Sync Track Filter" keyText="♫ Sync Button in Timeline Header" />
                    <ShortcutRow label="Audio-Sync Live Playhead" keyText="Active Ribbon & Floating HUD" />
                    <ShortcutRow label="Open Export Movie Dialog" keyText="Ctrl + Shift + E" />
                    <ShortcutRow label="Open Help & Tutorial Center" keyText="H or ?" />
                  </div>
                </div>

              </div>

            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* Tab 4: FAQ & Pro Tips */}
        {/* ======================================================== */}
        {activeTab === 'faq' && (
          <div className="flex-1 overflow-y-auto p-6 space-y-6 no-scrollbar bg-[#161618]">
            <div className="max-w-3xl mx-auto space-y-4">
              
              {[
                {
                  q: 'How do I draw straight undisrupted lines like a ruler?',
                  a: 'ClipAnim offers several quick ways: 1) Press R or click the Ruler button in the toolbar to activate Ruler mode. 2) Hold Shift while drawing freehand with any brush or eraser. As you draw, an interactive Drafting HUD displays line length in pixels, angle in degrees, and magnetically snaps to 0°, 45°, 90°, and 180°. 3) On tablets or stylus pens, simply pause still for ~420ms at the end of any stroke to snap the line straight automatically! 4) Hold Shift and click the canvas to draw consecutive ruler segments.'
                },
                {
                  q: 'How do I paste an image directly into a Magic Wand gap or cavity?',
                  a: 'Click inside any enclosed linework or background region using the Magic Wand (W). Once selected, copy any image from your browser or another layer (Ctrl+C), then press Ctrl+V or click "Paste into Gap" on the floating selection toolbar. The image is instantly masked and scaled to fit the exact cavity bounds!'
                },
                {
                  q: 'Can I select multiple gaps or deselect a gap I clicked by accident?',
                  a: 'Yes! Clicking additional cavities adds them to your compound selection (with a live count badge in the toolbar). If you clicked a gap by mistake, simply click that same gap again with the Magic Wand to deselect it cleanly. You can also click "Unselect All" or press Esc.'
                },
                {
                  q: 'How do I rotate and adjust the transparency of a selection or pasted image?',
                  a: 'Drag the circular knob located directly above the top edge of your selection box to rotate freely by hand. You can also drag the 0–360° rotation slider or tap the 90° quick rotate button on the floating toolbar. Use the real-time Opacity slider (0% to 100%) to blend overlays or ghostly elements.'
                },
                {
                  q: 'How do I place actors and interactive buttons on specific frames only?',
                  a: 'Open the Symbol Panel, locate your symbol card, and click the "+ Frame X" button or adjust its targetFrame dropdown. This binds the actor strictly to that level, dialogue frame, or game screen.'
                },
                {
                  q: 'What is the best frame rate (FPS) to animate at?',
                  a: '12 FPS is the classic hand-drawn animation standard (known in traditional studios as "animating on twos" for 24fps film). It gives natural motion without requiring you to draw 60 individual pictures per second! For snappy action or video games, 24 FPS is ideal.'
                },
                {
                  q: 'How do the Audio-Sync timeline frame markers work?',
                  a: 'When you import or record audio tracks, ClipAnim calculates the exact playback span of each track across your timeline frames. Active audio frames display color-coded ribbons, track names, and audio timestamps (e.g., +0.35s). During playback or scrubbing, the currently playing frame card lights up with an animated soundwave halo and floating HUD badge so you can nail frame-accurate sound effects and action impacts.'
                },
                {
                  q: 'Where are my animations and drawings saved?',
                  a: 'ClipAnim automatically saves all your projects into your browser\'s local database (IndexedDB). For long-term backups, use the "Project Backup" export in Settings to download your .canim JSON archive.'
                }
              ].map((faq, i) => (
                <div key={i} className="bg-[#1f1f23] border border-gray-800 rounded-2xl p-5 space-y-2">
                  <h4 className="font-bold text-sm text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-[var(--accent-color)] text-white text-xs flex items-center justify-center font-bold">
                      Q
                    </span>
                    {faq.q}
                  </h4>
                  <p className="text-xs text-gray-300 leading-relaxed pl-7">
                    {faq.a}
                  </p>
                </div>
              ))}

            </div>
          </div>
        )}

        {/* Bottom Footer Bar */}
        <div className="px-6 py-3.5 border-t border-gray-800 bg-[#1f1f23] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <Icons.Check size={16} className="text-emerald-400" />
            <span>Need more help? Press <kbd className="bg-black/50 border border-gray-700 px-1.5 py-0.5 rounded text-gray-300 font-mono font-bold">H</kbd> anytime to reopen this academy.</span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => {
                onClose();
                onStartInteractiveTour('painting');
              }}
              className="px-3 py-1.5 bg-pink-500/20 hover:bg-pink-500/30 text-pink-300 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 border border-pink-500/30"
            >
              <Icons.Brush size={14} className="text-pink-400" />
              <span>Painting Tour</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onStartInteractiveTour('games');
              }}
              className="px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 border border-emerald-500/30"
            >
              <Icons.Gamepad2 size={14} className="text-emerald-400" />
              <span>Game Dev Tour</span>
            </button>

            <button
              onClick={() => {
                onClose();
                onStartInteractiveTour('all');
              }}
              className="px-3.5 py-1.5 bg-gray-800 hover:bg-gray-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 border border-gray-700"
            >
              <Icons.Compass size={14} />
              <span>Full UI Tour</span>
            </button>
            
            <button
              onClick={onClose}
              className="px-5 py-1.5 bg-[var(--accent-color)] hover:opacity-90 text-white font-bold text-xs rounded-xl transition-all shadow-md ml-2"
            >
              {t('help.gotIt', 'Got it, Let\'s Animate!')}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

const ShortcutRow: React.FC<{ label: string; keyText: string }> = ({ label, keyText }) => (
  <div className="flex items-center justify-between py-1.5 border-b border-gray-800/80 last:border-0">
    <span className="text-gray-300 font-medium">{label}</span>
    <kbd className="bg-black/60 border border-gray-700 text-gray-200 px-2 py-0.5 rounded text-[11px] font-mono font-bold shadow-sm">
      {keyText}
    </kbd>
  </div>
);
