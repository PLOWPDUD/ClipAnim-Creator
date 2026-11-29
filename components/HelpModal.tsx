import React from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '../Icons';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenTutorial?: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ isOpen, onClose, onOpenTutorial }) => {
  const { t } = useTranslation();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200 p-4">
      <div className="bg-[#1e1e1e] w-[600px] max-w-full max-h-[85vh] rounded-3xl shadow-2xl border border-gray-700 flex flex-col overflow-hidden relative">
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-700 bg-[#252525]">
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <Icons.Help className="text-[#FF3B30]" />
            {t('help.title')}
          </h2>
          <div className="flex items-center gap-2">
            {onOpenTutorial && (
              <button
                onClick={() => {
                  onClose();
                  onOpenTutorial();
                }}
                className="px-3 py-1.5 bg-gradient-to-r from-[var(--accent-color)] to-orange-500 hover:opacity-90 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow"
              >
                <Icons.GraduationCap size={15} />
                <span>Open Tutorial</span>
              </button>
            )}
            <button onClick={onClose} className="text-gray-400 hover:text-white p-2 rounded-full hover:bg-gray-700 transition-colors">
              <Icons.X size={24} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="overflow-y-auto p-6 space-y-8 no-scrollbar">
            {/* Interactive Tutorial Promo Banner */}
            {onOpenTutorial && (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-gray-800 to-gray-800/80 border border-gray-700 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[var(--accent-color)]/20 text-[var(--accent-color)] flex items-center justify-center shrink-0">
                    <Icons.GraduationCap size={22} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">Interactive Animation Tutorial</h4>
                    <p className="text-[11px] text-gray-400">Step-by-step interactive lessons with live canvas simulations.</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    onClose();
                    onOpenTutorial();
                  }}
                  className="px-3.5 py-1.5 bg-[var(--accent-color)] hover:opacity-90 text-white rounded-xl text-xs font-bold shrink-0 transition-all shadow"
                >
                  Start Tutorial
                </button>
              </div>
            )}
            
            {/* Tools Section */}
            {/* Tools Section */}
            <section>
                <h3 className="text-[#FF3B30] font-bold uppercase tracking-wider text-sm mb-4 border-b border-gray-700 pb-2">{t('help.tools', 'Creative Tools')}</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <ShortcutItem icon={Icons.Pencil} label={t('toolbar.brush', 'Brush')} k="B" />
                    <ShortcutItem icon={Icons.Eraser} label={t('toolbar.eraser', 'Eraser')} k="E" />
                    <ShortcutItem icon={Icons.PaintBucket} label={t('toolbar.fill', 'Paint Bucket')} k="G" />
                    <ShortcutItem icon={Icons.Pipette} label={t('toolbar.eyedropper', 'Eyedropper')} k="I" />
                    <ShortcutItem icon={Icons.MousePointer2} label={t('toolbar.select', 'Select Tool')} k="V" />
                    <ShortcutItem icon={Icons.Lasso} label={t('toolbar.lasso', 'Lasso Select')} k="L" />
                    <ShortcutItem icon={Icons.Wand2} label={t('toolbar.wand', 'Magic Wand')} k="W" />
                    <ShortcutItem icon={Icons.Square} label={t('toolbar.shapes', 'Shapes')} k="U" />
                    <ShortcutItem icon={Icons.Type} label={t('toolbar.text', 'Text Tool')} k="T" />
                    <ShortcutItem icon={Icons.Ruler} label={t('toolbar.ruler', 'Straight Ruler')} k="R / Shift" />
                </div>
            </section>

            {/* Canvas Control */}
            <section>
                <h3 className="text-[#FF3B30] font-bold uppercase tracking-wider text-sm mb-4 border-b border-gray-700 pb-2">{t('help.canvas', 'Canvas & Navigation')}</h3>
                <div className="space-y-2.5">
                    <KeyRow label="Straight Ruler Lines" value="Hold Shift / R (Snap 0°, 45°, 90°)" />
                    <KeyRow label="Quick-Hold Line Snap" value="Pause 420ms at end of stroke" />
                    <KeyRow label="Consecutive Ruler Segments" value="Shift + Click canvas" />
                    <KeyRow label={t('help.pan', 'Pan Canvas')} value={t('help.rightClickDrag', 'Right-Click Drag / Space + Drag')} />
                    <KeyRow label={t('help.zoom', 'Zoom In / Out')} value={t('help.ctrlScrollPinch', 'Ctrl + Scroll / Pinch Zoom')} />
                    <KeyRow label={t('help.playPause', 'Play / Pause Animation')} value={t('help.spacebar', 'Spacebar')} />
                    <KeyRow label={t('help.nextPrev', 'Next / Prev Frame')} value={t('help.arrowKeys', 'Arrow Keys / . ,')} />
                    <KeyRow label="New Keyframe / Insert Frame" value="N" />
                    <KeyRow label={t('help.toggleOnion', 'Toggle Onion Skinning')} value="O" />
                    <KeyRow label={t('help.toggleGrid', 'Toggle Alignment Grid')} value="G (when brush idle)" />
                    <KeyRow label={t('help.focusMode', 'Zen Focus Mode')} value="F" />
                    <KeyRow label="Audio-Sync Frame Markers" value="♫ Sync button on timeline" />
                </div>
            </section>

            {/* Selection & Transform Actions */}
            <section>
                <h3 className="text-[#FF3B30] font-bold uppercase tracking-wider text-sm mb-4 border-b border-gray-700 pb-2">{t('help.actions', 'Actions & Selections')}</h3>
                <div className="space-y-2.5">
                    <KeyRow label={t('help.paste', 'Paste Artwork / Paste into Wand Gap')} value={`${t('keys.ctrl', 'Ctrl')} + V`} />
                    <KeyRow label={t('help.copy', 'Copy Selected Artwork')} value={`${t('keys.ctrl', 'Ctrl')} + C`} />
                    <KeyRow label="Cut Selected Artwork" value={`${t('keys.ctrl', 'Ctrl')} + X`} />
                    <KeyRow label="Manual Selection Rotation" value="Top Blue Knob / Slider / 90°" />
                    <KeyRow label="Selection Opacity Slider" value="Toolbar Slider (0%–100%)" />
                    <KeyRow label="Commit Selection onto Layer" value="Enter / Esc / Checkmark" />
                    <KeyRow label="Convert Selection to Symbol" value="Make Symbol Button" />
                    <KeyRow label="Deselect / Unselect Specific Gap" value="Click gap again with Wand" />
                    <KeyRow label={t('help.delete', 'Delete Selection / Active Frame')} value={t('help.delBackspace', 'Del / Backspace')} />
                    <KeyRow label={t('help.undo', 'Undo Stroke')} value={`${t('keys.ctrl', 'Ctrl')} + Z`} />
                    <KeyRow label={t('help.redo', 'Redo Stroke')} value={`${t('keys.ctrl', 'Ctrl')} + Shift + Z / Ctrl + Y`} />
                    <KeyRow label={t('help.save', 'Save Project')} value={`${t('keys.ctrl', 'Ctrl')} + S`} />
                    <KeyRow label={t('help.export', 'Export Movie / APK / EXE')} value={`${t('keys.ctrl', 'Ctrl')} + Shift + E`} />
                </div>
            </section>

             {/* Features Guide */}
             <section>
                <h3 className="text-[#FF3B30] font-bold uppercase tracking-wider text-sm mb-4 border-b border-gray-700 pb-2">{t('help.howTo', 'Features & Master Guide')}</h3>
                <div className="space-y-4 text-sm text-gray-300">
                    <div className="flex gap-3">
                        <div className="p-2 bg-blue-500/20 text-blue-400 rounded-xl h-fit shrink-0"><Icons.Wand2 size={20} /></div>
                        <div>
                            <p className="font-bold text-white">{t('help.magicWandTitle', 'Magic Wand & Pasting into Gaps')}</p>
                            <p className="text-gray-400 text-xs leading-relaxed mt-0.5">
                                {t('help.magicWandDesc', 'Click any enclosed shape or color gap with the Magic Wand (W) to select it. Click an already selected gap to unselect it, or click outside the canvas to select the outer perimeter. Press Ctrl+V (or tap "Paste into Gap") to paste and mask any clipboard image or photo directly into your gap!')}
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <div className="p-2 bg-cyan-500/20 text-cyan-400 rounded-xl h-fit shrink-0"><Icons.Ruler size={20} /></div>
                        <div>
                            <p className="font-bold text-white">{t('help.rulerTitle', 'Straight Undisrupted Line Ruler')}</p>
                            <p className="text-gray-400 text-xs leading-relaxed mt-0.5">
                                {t('help.rulerDesc', 'Draw perfectly straight lines with any brush or eraser! Toggle Ruler mode (R) or hold Shift while drawing. Features magnetic angle snapping (0°, 45°, 90°), live HUD measurement (length in px and angle in °), continuous Shift+Click line segments, and quick-hold snapping (pause 420ms at stroke end).')}
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <div className="p-2 bg-purple-500/20 text-purple-400 rounded-xl h-fit shrink-0"><Icons.RotateCw size={20} /></div>
                        <div>
                            <p className="font-bold text-white">{t('help.selectionTransformsTitle', 'Manual Rotation & Real-time Opacity')}</p>
                            <p className="text-gray-400 text-xs leading-relaxed mt-0.5">
                                {t('help.selectionTransformsDesc', 'Every active selection has a manual rotation handle at the top for smooth dragging, a 360° precision slider, a quick 90° button, and a real-time opacity slider from 0% to 100%.')}
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <div className="p-2 bg-amber-500/20 text-amber-400 rounded-xl h-fit shrink-0"><Icons.Box size={20} /></div>
                        <div>
                            <p className="font-bold text-white">{t('help.interactiveSymbolsTitle', 'Interactive Symbols & Game Scripting')}</p>
                            <p className="text-gray-400 text-xs leading-relaxed mt-0.5">
                                {t('help.interactiveSymbolsDesc', 'Convert any drawing or masked gap into an Actor Symbol, attach frame targets, write custom scripts, and export playable HTML games.')}
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl h-fit shrink-0"><Icons.Image size={20} /></div>
                        <div>
                            <p className="font-bold text-white">{t('help.importImageTitle', 'Import Artwork & Textures')}</p>
                            <p className="text-gray-400 text-xs leading-relaxed mt-0.5">{t('help.importImageDesc', 'Import reference images, drag & drop files onto canvas, or paste directly into active wand tool gaps.')}</p>
                        </div>
                    </div>
                     <div className="flex gap-3">
                        <div className="p-2 bg-rose-500/20 text-rose-400 rounded-xl h-fit shrink-0"><Icons.Music size={20} /></div>
                        <div>
                            <p className="font-bold text-white">{t('help.addAudioTitle', 'Audio Studio & Voiceover')}</p>
                            <p className="text-gray-400 text-xs leading-relaxed mt-0.5">{t('help.addAudioDesc', 'Record microphone audio directly to frames or import MP3/WAV tracks with live waveforms.')}</p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <div className="p-2 bg-pink-500/20 text-pink-400 rounded-xl h-fit shrink-0"><Icons.Volume2 size={20} /></div>
                        <div>
                            <p className="font-bold text-white">{t('help.audioSyncTitle', 'Audio-Sync Timeline Markers & Active Frame Cues')}</p>
                            <p className="text-gray-400 text-xs leading-relaxed mt-0.5">{t('help.audioSyncDesc', 'Timeline markers and frame cards dynamically highlight in real time whenever an active audio track is playing. See colored audio ribbons, track-specific sync badges, exact audio cue offsets (+0.35s), and animated equalizer wave pulses for precision lip-syncing and sound effect timing.')}</p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <div className="p-2 bg-cyan-500/20 text-cyan-400 rounded-xl h-fit shrink-0"><Icons.FolderDown size={20} /></div>
                        <div>
                            <p className="font-bold text-white">{t('help.projectFileTitle', 'Project Backup & Restoration')}</p>
                            <p className="text-gray-400 text-xs leading-relaxed mt-0.5">{t('help.projectFileDesc', 'Save anytime to local browser storage, and export .canim JSON archives for safe keeping.')}</p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <div className="p-2 bg-indigo-500/20 text-indigo-400 rounded-xl h-fit shrink-0"><Icons.FileVideo size={20} /></div>
                        <div>
                            <p className="font-bold text-white">{t('help.importVideoTitle', 'Import Video & Rotoscoping')}</p>
                            <p className="text-gray-400 text-xs leading-relaxed mt-0.5">{t('help.importVideoDesc', 'Import MP4/MOV videos to extract frame-by-frame tracing outlines and guides.')}</p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <div className="p-2 bg-teal-500/20 text-teal-400 rounded-xl h-fit shrink-0"><Icons.Sparkles size={20} /></div>
                        <div>
                            <p className="font-bold text-white">{t('help.soundLibraryTitle', 'Free Sound Effects Library')}</p>
                            <p className="text-gray-400 text-xs leading-relaxed mt-0.5">{t('help.soundLibraryDesc', 'Search and preview thousands of free creative commons sounds from Freesound.')}</p>
                        </div>
                    </div>
                </div>
            </section>

        </div>
        
        <div className="p-6 border-t border-gray-700 bg-[#252525] text-center">
            <button onClick={onClose} className="w-full py-3 bg-[#FF3B30] text-white font-bold rounded-xl hover:bg-red-600 transition-colors">
                {t('help.gotIt')}
            </button>
        </div>
      </div>
    </div>
  );
};

const ShortcutItem = ({ icon: Icon, label, k }: { icon: any, label: string, k: string }) => (
    <div className="flex items-center gap-3 bg-gray-800 p-3 rounded-xl border border-gray-700">
        <Icon size={20} className="text-gray-400" />
        <div className="flex-1">
            <div className="font-bold text-white text-sm">{label}</div>
        </div>
        <kbd className="bg-black/50 px-2 py-1 rounded text-xs font-mono text-gray-300 font-bold min-w-[24px] text-center border border-gray-600">
            {k}
        </kbd>
    </div>
);

const KeyRow = ({ label, value }: { label: string, value: string }) => (
    <div className="flex justify-between items-center border-b border-gray-800 last:border-0 pb-2 last:pb-0">
        <span className="text-gray-300 text-sm font-medium">{label}</span>
        <span className="text-xs font-mono text-[#FF3B30] bg-[#FF3B30]/10 px-2 py-1 rounded border border-[#FF3B30]/20">
            {value}
        </span>
    </div>
);