import React, { useRef, useEffect, useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Frame, AudioTrack, BackgroundSettings } from '../types';
import { Icons } from '../Icons';
import { Waveform } from './Waveform';

interface TimelineProps {
  frames: Frame[];
  currentFrameIndex: number;
  onSelectFrame: (index: number) => void;
  onAddFrame: () => void;
  onDeleteFrame: (index: number) => void;
  onCopyFrame: (index: number) => void;
  onTweenFrame: (index: number) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  isLooping: boolean;
  onToggleLoop: () => void;
  audioTracks: AudioTrack[];
  onAddAudioTrack: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveAudioTrack: (id: string) => void;
  onUpdateAudioTrack: (id: string, updates: Partial<AudioTrack>) => void;
  onCutAudioTrack: (id: string, cutTime: number) => void;
  onOpenAudioEditor: () => void;
  onUpdateFrameDuration: (index: number, multiplier: number) => void;
  fps: number;
  isFocusMode?: boolean;
  onOpenFrameManager: () => void;
  onOpenRecorder: () => void;
  onOpenSoundLibrary: () => void;
  background: BackgroundSettings;
  backgroundImage: string | null;
}

export const Timeline: React.FC<TimelineProps> = ({
  frames,
  currentFrameIndex,
  onSelectFrame,
  onAddFrame,
  onDeleteFrame,
  onCopyFrame,
  onTweenFrame,
  isPlaying,
  onTogglePlay,
  isLooping,
  onToggleLoop,
  audioTracks,
  onAddAudioTrack,
  onUpdateAudioTrack,
  onOpenAudioEditor,
  onUpdateFrameDuration,
  fps,
  isFocusMode = false,
  onOpenFrameManager,
  onOpenRecorder,
  onOpenSoundLibrary,
  background,
  backgroundImage
}) => {
  const { t } = useTranslation();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const [showAudio, setShowAudio] = useState(false);
  const [draggingTrackId, setDraggingTrackId] = useState<string | null>(null);
  const [draggingFadeId, setDraggingFadeId] = useState<string | null>(null);
  const [fadeType, setFadeType] = useState<'in' | 'out' | null>(null);
  const [draggingTrimId, setDraggingTrimId] = useState<string | null>(null);
  const [trimType, setTrimType] = useState<'start' | 'end' | null>(null);
  
  const [isScrubbingFrames, setIsScrubbingFrames] = useState(false);
  const scrubStartXRef = useRef<number>(0);
  const scrubStartScrollLeftRef = useRef<number>(0);
  
  const [dragStartX, setDragStartX] = useState(0);
  const [dragStartStartTime, setDragStartStartTime] = useState(0);
  const [dragStartFade, setDragStartFade] = useState(0);
  const [dragStartOffset, setDragStartOffset] = useState(0);
  const [dragStartDuration, setDragStartDuration] = useState(0);

  // Audio-Sync Highlight State
  const [activeAudioTrackId, setActiveAudioTrackId] = useState<string>('all');
  const [isAudioSyncHighlightEnabled, setIsAudioSyncHighlightEnabled] = useState(true);

  // Sync active audio track selection when tracks change
  useEffect(() => {
    if (audioTracks.length === 1 && activeAudioTrackId === 'all') {
      setActiveAudioTrackId(audioTracks[0].id);
    } else if (audioTracks.length > 0 && activeAudioTrackId !== 'all' && !audioTracks.some(t => t.id === activeAudioTrackId)) {
      setActiveAudioTrackId(audioTracks[0].id);
    }
  }, [audioTracks, activeAudioTrackId]);

  // Compute frame timings matching durationMultiplier holds and fps
  const frameTimings = useMemo(() => {
    let currentTime = 0;
    return frames.map((f, i) => {
      const duration = (f.durationMultiplier || 1) / fps;
      const start = currentTime;
      currentTime += duration;
      return {
        index: i,
        startTime: start,
        duration,
        endTime: currentTime,
      };
    });
  }, [frames, fps]);

  const totalAnimationDuration = useMemo(() => {
    return frameTimings.length > 0 ? frameTimings[frameTimings.length - 1].endTime : 0;
  }, [frameTimings]);

  // Helper to query audio playback state for any frame index
  const getAudioForFrame = (frameIndex: number) => {
    if (!isAudioSyncHighlightEnabled || audioTracks.length === 0) return null;
    const timing = frameTimings[frameIndex];
    if (!timing) return null;

    const tracksToCheck = activeAudioTrackId === 'all'
      ? audioTracks
      : audioTracks.filter(t => t.id === activeAudioTrackId);

    const matchingTracks = tracksToCheck.filter(track => {
      const trackEnd = track.startTime + track.duration;
      return timing.startTime < trackEnd && timing.endTime > track.startTime;
    });

    if (matchingTracks.length === 0) return null;

    const primaryTrack = matchingTracks[0];
    const offsetInTrack = Math.max(0, Math.min(primaryTrack.duration, timing.startTime - primaryTrack.startTime));
    const audioFileTime = primaryTrack.offset + offsetInTrack;

    return {
      tracks: matchingTracks,
      primaryTrack,
      offsetInTrack,
      audioFileTime,
      isCurrentlyPlaying: frameIndex === currentFrameIndex,
    };
  };

  const activeAudioForCurrentFrame = getAudioForFrame(currentFrameIndex);

  const FRAME_WIDTH = 66; // 64px width + 2px margin

  // Auto scroll to active frame
  useEffect(() => {
    if (scrollContainerRef.current && !isScrubbingFrames) {
      const activeElement = scrollContainerRef.current.children[currentFrameIndex] as HTMLElement;
      if (activeElement) {
        activeElement.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }, [currentFrameIndex, isScrubbingFrames]);

  const handleAudioPointerDown = (e: React.PointerEvent, track: AudioTrack) => {
    e.stopPropagation();
    setDraggingTrackId(track.id);
    setDragStartX(e.clientX);
    setDragStartStartTime(track.startTime);
  };

  const handleFadePointerDown = (e: React.PointerEvent, track: AudioTrack, type: 'in' | 'out') => {
    e.stopPropagation();
    setDraggingFadeId(track.id);
    setFadeType(type);
    setDragStartX(e.clientX);
    setDragStartFade(type === 'in' ? (track.fadeIn || 0) : (track.fadeOut || 0));
  };

  const handleTrimPointerDown = (e: React.PointerEvent, track: AudioTrack, type: 'start' | 'end') => {
    e.stopPropagation();
    setDraggingTrimId(track.id);
    setTrimType(type);
    setDragStartX(e.clientX);
    setDragStartStartTime(track.startTime);
    setDragStartOffset(track.offset);
    setDragStartDuration(track.duration);
  };

  const handleFramesPointerDown = (e: React.PointerEvent) => {
    if (isFocusMode) return;
    
    // Don't start scrubbing if we're clicking the "Add Frame" button
    const target = e.target as HTMLElement;
    if (target.closest('.add-frame-btn')) return;

    setIsScrubbingFrames(true);
    scrubStartXRef.current = e.clientX;
    scrubStartScrollLeftRef.current = scrollContainerRef.current?.scrollLeft || 0;
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    
    // Calculate initial frame under pointer
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
    const scrollLeft = (e.currentTarget as HTMLDivElement).scrollLeft;
    const x = e.clientX - rect.left + scrollLeft - (rect.width / 2);
    const frameIndex = Math.min(frames.length - 1, Math.max(0, Math.round(x / FRAME_WIDTH)));
    onSelectFrame(frameIndex);
  };

  const handleTimelinePointerMove = (e: React.PointerEvent) => {
    if (isScrubbingFrames) {
      const scrollContainer = scrollContainerRef.current;
      if (!scrollContainer) return;

      const dx = e.clientX - scrubStartXRef.current;
      scrollContainer.scrollLeft = scrubStartScrollLeftRef.current - (dx * 1.5); // 1.5x sensitivity for mobile

      // Calculate frame at center (red line)
      const frameIndex = Math.min(frames.length - 1, Math.max(0, Math.round(scrollContainer.scrollLeft / FRAME_WIDTH)));
      if (frameIndex !== currentFrameIndex) {
        onSelectFrame(frameIndex);
      }
    } else if (draggingTrackId) {
      const dx = e.clientX - dragStartX;
      const startFrame = Math.round(dragStartStartTime * fps + dx / FRAME_WIDTH);
      const newStartTime = Math.max(0, startFrame / fps);
      onUpdateAudioTrack(draggingTrackId, { startTime: newStartTime });
    } else if (draggingFadeId && fadeType) {
      const dx = e.clientX - dragStartX;
      const dt = (fadeType === 'in' ? dx : -dx) / FRAME_WIDTH / fps;
      const newFade = Math.max(0, dragStartFade + dt);
      onUpdateAudioTrack(draggingFadeId, { [fadeType === 'in' ? 'fadeIn' : 'fadeOut']: newFade });
    } else if (draggingTrimId && trimType) {
      const dx = e.clientX - dragStartX;
      const df = Math.round(dx / FRAME_WIDTH);
      const dt = df / fps;
      
      if (trimType === 'start') {
        const newStartTime = Math.max(0, dragStartStartTime + dt);
        const actualDt = newStartTime - dragStartStartTime;
        const newOffset = Math.max(0, dragStartOffset + actualDt);
        const newDuration = Math.max(0.1, dragStartDuration - actualDt);
        onUpdateAudioTrack(draggingTrimId, { startTime: newStartTime, offset: newOffset, duration: newDuration });
      } else {
        const newDuration = Math.max(0.1, dragStartDuration + dt);
        onUpdateAudioTrack(draggingTrimId, { duration: newDuration });
      }
    }
  };

  const handleTimelinePointerUp = () => {
    setDraggingTrackId(null);
    setDraggingFadeId(null);
    setFadeType(null);
    setDraggingTrimId(null);
    setTrimType(null);
    setIsScrubbingFrames(false);
  };

  return (
    <div 
        className={`flex flex-col shrink-0 bg-transparent pb-4 pb-[env(safe-area-inset-bottom)] transition-all duration-300 ${isFocusMode ? 'pt-0 pointer-events-none' : 'pt-8 pointer-events-auto'}`}
        onPointerMove={handleTimelinePointerMove}
        onPointerUp={handleTimelinePointerUp}
        onPointerLeave={handleTimelinePointerUp}
    >
      {!isFocusMode && (
        <div className="h-12 flex items-center px-4 justify-between animate-in fade-in slide-in-from-bottom-2 select-none">
          <div className="flex items-center space-x-1.5 bg-black/50 rounded-xl p-1 backdrop-blur-md border border-white/10 shadow-lg">
              <button 
                  onClick={onOpenFrameManager}
                  className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
                  title={t('layers.title', 'Frame Overview')}
              >
                  <Icons.FrameGrid size={16} />
              </button>
              <button 
                  onClick={() => setShowAudio(!showAudio)}
                  className={`p-1.5 rounded-lg relative transition-colors ${showAudio ? 'text-[var(--accent-color)] bg-white/10' : 'text-gray-300 hover:text-white hover:bg-white/10'}`}
                  title={t('timeline.audio', 'Audio Timeline')}
              >
                  <Icons.Music size={16} />
                  {audioTracks.length > 0 && (
                      <span className="absolute top-1 right-1 w-2 h-2 bg-blue-500 rounded-full border border-black animate-pulse" />
                  )}
              </button>
              <button 
                  onClick={onToggleLoop}
                  className={`p-1.5 rounded-lg transition-colors ${isLooping ? 'text-[var(--accent-color)] bg-white/10' : 'text-gray-300 hover:text-white hover:bg-white/10'}`}
                  title={isLooping ? t('timeline.loop', 'Loop On') : t('timeline.loop', 'Loop Off')}
              >
                  <Icons.Repeat size={16} />
              </button>

              {/* Audio-Sync Active Track Selector & Toggle */}
              {audioTracks.length > 0 && (
                <button 
                  onClick={() => {
                    if (!isAudioSyncHighlightEnabled) {
                      setIsAudioSyncHighlightEnabled(true);
                      return;
                    }
                    if (activeAudioTrackId === 'all' && audioTracks.length > 1) {
                      setActiveAudioTrackId(audioTracks[0].id);
                    } else if (audioTracks.length > 1) {
                      const currIdx = audioTracks.findIndex(t => t.id === activeAudioTrackId);
                      if (currIdx >= 0 && currIdx < audioTracks.length - 1) {
                        setActiveAudioTrackId(audioTracks[currIdx + 1].id);
                      } else {
                        setActiveAudioTrackId('all');
                      }
                    } else {
                      setIsAudioSyncHighlightEnabled(!isAudioSyncHighlightEnabled);
                    }
                  }}
                  className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-semibold transition-all border ${
                    isAudioSyncHighlightEnabled
                      ? 'bg-indigo-600/25 border-indigo-500/50 text-indigo-300 hover:bg-indigo-600/35 hover:text-white shadow-sm'
                      : 'bg-black/30 border-white/10 text-gray-400 hover:text-gray-200'
                  }`}
                  title="Audio Sync: Highlights frames currently played by the active audio track on timeline markers. Click to switch track or toggle."
                >
                  <Icons.Volume2 size={13} className={activeAudioForCurrentFrame ? 'text-cyan-400 animate-pulse' : 'text-indigo-400'} />
                  <span className="text-[10px] hidden sm:inline">Sync:</span>
                  <span className="text-[10px] font-bold text-white truncate max-w-[80px]">
                    {activeAudioTrackId === 'all'
                      ? 'All Tracks'
                      : (audioTracks.find(t => t.id === activeAudioTrackId)?.name || 'Track')}
                  </span>
                  {activeAudioTrackId !== 'all' && (
                    <span 
                      className="w-2 h-2 rounded-full shrink-0 shadow-sm"
                      style={{ backgroundColor: audioTracks.find(t => t.id === activeAudioTrackId)?.color || '#3b82f6' }}
                    />
                  )}
                </button>
              )}
          </div>
          
          {/* Main Playback Transport Cluster */}
          <div className="flex items-center gap-1.5">
              <button
                  onClick={() => onSelectFrame(0)}
                  disabled={currentFrameIndex === 0}
                  className="p-1.5 rounded-xl bg-black/40 hover:bg-black/60 disabled:opacity-30 text-gray-200 hover:text-white transition-colors border border-white/10 flex items-center"
                  title="Jump to Start (Home)"
              >
                  <Icons.ChevronLeft size={14} className="-mr-1.5" />
                  <Icons.ChevronLeft size={14} />
              </button>
              <button
                  onClick={() => onSelectFrame(Math.max(0, currentFrameIndex - 1))}
                  disabled={currentFrameIndex === 0}
                  className="p-1.5 rounded-xl bg-black/40 hover:bg-black/60 disabled:opacity-30 text-gray-200 hover:text-white transition-colors border border-white/10"
                  title="Previous Frame (<)"
              >
                  <Icons.ChevronLeft size={16} />
              </button>

              <button 
                  onClick={onTogglePlay}
                  className={`
                      flex items-center justify-center w-11 h-11 rounded-full shadow-[0_0_15px_rgba(255,59,48,0.4)]
                      transition-all duration-150 transform hover:scale-105 active:scale-95 border-2 border-[#121212] z-30 cursor-pointer
                      ${isPlaying ? 'bg-white text-red-600' : 'bg-[#FF3B30] text-white'}
                  `}
                  title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
              >
                  {isPlaying ? <Icons.Pause size={20} fill="currentColor" /> : <Icons.Play size={20} fill="currentColor" className="ml-0.5"/>}
              </button>

              <button
                  onClick={() => onSelectFrame(Math.min(frames.length - 1, currentFrameIndex + 1))}
                  disabled={currentFrameIndex === frames.length - 1}
                  className="p-1.5 rounded-xl bg-black/40 hover:bg-black/60 disabled:opacity-30 text-gray-200 hover:text-white transition-colors border border-white/10"
                  title="Next Frame (>)"
              >
                  <Icons.ChevronRight size={16} />
              </button>
              <button
                  onClick={() => onSelectFrame(frames.length - 1)}
                  disabled={currentFrameIndex === frames.length - 1}
                  className="p-1.5 rounded-xl bg-black/40 hover:bg-black/60 disabled:opacity-30 text-gray-200 hover:text-white transition-colors border border-white/10 flex items-center"
                  title="Jump to End (End)"
              >
                  <Icons.ChevronRight size={14} />
                  <Icons.ChevronRight size={14} className="-ml-1.5" />
              </button>
          </div>

          <div className="flex items-center space-x-1 bg-black/50 rounded-xl p-1 backdrop-blur-md border border-white/10 shadow-lg">
                <div className="flex items-center space-x-1 px-2 border-r border-white/10 mr-0.5">
                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">{t('timeline.frames', 'Hold')}</span>
                    <input 
                      type="number" 
                      min="1" 
                      max="100" 
                      value={frames[currentFrameIndex]?.durationMultiplier || 1}
                      onChange={(e) => onUpdateFrameDuration(currentFrameIndex, parseInt(e.target.value) || 1)}
                      className="w-9 bg-black/60 text-white text-xs font-mono font-bold rounded px-1 py-0.5 border border-white/20 text-center focus:outline-none focus:border-[var(--accent-color)]"
                      title="Frame Hold Multiplier"
                    />
                </div>
               <button onClick={() => onDeleteFrame(currentFrameIndex)} className="p-1.5 hover:bg-red-500/20 hover:text-red-400 rounded-lg text-gray-300 transition-colors" disabled={frames.length <= 1} title={t('common.delete', 'Delete Frame')}>
                  <Icons.Trash2 size={16} />
               </button>
               <button onClick={() => onCopyFrame(currentFrameIndex)} className="p-1.5 hover:bg-white/10 rounded-lg text-gray-300 hover:text-white transition-colors" title={t('layers.duplicate', 'Duplicate Frame')}>
                  <Icons.Copy size={16} />
               </button>
               <button onClick={() => onTweenFrame(currentFrameIndex)} className="p-1.5 hover:bg-purple-500/20 text-purple-400 hover:text-purple-300 rounded-lg transition-colors" title={t('toolbar.wand', 'Auto In-Between Tween')}>
                  <Icons.Wand2 size={16} />
               </button>
          </div>
        </div>
      )}

      {!isFocusMode && (
        <div className="px-4 mb-2 flex flex-col gap-1 animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center gap-4">
            <div className="flex-1 relative flex items-center h-4">
              {/* Audio range tracks under slider */}
              {audioTracks.length > 0 && isAudioSyncHighlightEnabled && (
                <div className="absolute inset-x-0 h-1.5 rounded-full overflow-hidden pointer-events-none bg-black/40">
                  {audioTracks.map(track => {
                    const totalDur = totalAnimationDuration > 0 ? totalAnimationDuration : 1;
                    const leftPct = Math.min(100, Math.max(0, (track.startTime / totalDur) * 100));
                    const widthPct = Math.min(100 - leftPct, Math.max(1, (track.duration / totalDur) * 100));
                    const isTrackActive = activeAudioTrackId === 'all' || activeAudioTrackId === track.id;

                    return (
                      <div 
                        key={track.id}
                        className={`absolute top-0 bottom-0 rounded-full transition-opacity ${
                          isTrackActive ? 'opacity-95 ring-1 ring-white/40' : 'opacity-25'
                        }`}
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          backgroundColor: track.color || '#3b82f6'
                        }}
                      />
                    );
                  })}
                </div>
              )}

              <input 
                type="range" 
                min="0" 
                max={frames.length - 1} 
                value={currentFrameIndex} 
                onChange={(e) => onSelectFrame(parseInt(e.target.value))}
                className="w-full h-1.5 bg-transparent rounded-full appearance-none accent-[var(--accent-color)] cursor-pointer hover:bg-black/20 transition-colors z-10"
                title={t('timeline.scrubFrames')}
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Active Audio Playback Frame Status Badge */}
              {activeAudioForCurrentFrame && (
                <span 
                  className="text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1 border shadow-sm transition-all"
                  style={{ 
                    backgroundColor: `${activeAudioForCurrentFrame.primaryTrack.color || '#3b82f6'}25`,
                    borderColor: `${activeAudioForCurrentFrame.primaryTrack.color || '#3b82f6'}99`,
                    color: activeAudioForCurrentFrame.primaryTrack.color || '#3b82f6'
                  }}
                  title={`Audio Synced at Frame ${currentFrameIndex + 1}: ${activeAudioForCurrentFrame.primaryTrack.name}`}
                >
                  <Icons.Volume2 size={11} className={isPlaying ? 'animate-bounce' : ''} />
                  <span className="font-mono">{activeAudioForCurrentFrame.offsetInTrack.toFixed(2)}s</span>
                  <span className="truncate max-w-[60px] hidden md:inline text-white/90">
                    {activeAudioForCurrentFrame.primaryTrack.name}
                  </span>
                </span>
              )}

              <span className="text-[10px] text-white font-mono whitespace-nowrap opacity-80 bg-black/40 px-2 py-0.5 rounded border border-white/10">
                {t('timeline.frames')} {currentFrameIndex + 1} / {frames.length}
              </span>
            </div>
          </div>
        </div>
      )}

      {showAudio && !isFocusMode && (
        <div className="mb-2 flex flex-col gap-1 px-2 animate-in fade-in slide-in-from-bottom-2">
            <div className="flex justify-between items-center bg-black/60 backdrop-blur-md p-1 rounded text-xs">
                <span className="text-gray-200 font-bold uppercase tracking-wider px-2">{t('timeline.audio')}</span>
                <div className="flex gap-2">
                    <button 
                        onClick={onOpenSoundLibrary}
                        className="flex items-center space-x-1 text-purple-400 hover:text-purple-300 px-2 border-r border-white/10 pr-3"
                    >
                        <Icons.Music size={12} />
                        <span>{t('timeline.backpack')}</span>
                    </button>
                    <button 
                        onClick={onOpenRecorder}
                        className="flex items-center space-x-1 text-red-400 hover:text-red-300 px-2 border-r border-white/10 pr-3"
                    >
                        <Icons.Mic size={12} />
                        <span>{t('timeline.recordAudio')}</span>
                    </button>
                    <button 
                        onClick={() => audioInputRef.current?.click()}
                        className="flex items-center space-x-1 text-blue-400 hover:text-blue-300 px-2 border-r border-white/10 pr-3"
                    >
                        <Icons.Plus size={12} />
                        <span>{t('timeline.importAudio')}</span>
                    </button>
                    <button 
                        onClick={onOpenAudioEditor}
                        className="flex items-center space-x-1 text-green-400 hover:text-green-300 px-2"
                    >
                        <Icons.Maximize2 size={12} />
                        <span>{t('common.advanced', 'Advanced')}</span>
                    </button>
                </div>
                <input ref={audioInputRef} type="file" accept="audio/*" className="hidden" onChange={onAddAudioTrack} />
            </div>

            <div className="max-h-48 overflow-y-auto no-scrollbar space-y-1">
                {audioTracks.map((track) => (
                    <div key={track.id} className="h-12 flex relative overflow-hidden bg-black/50 backdrop-blur-md border border-white/10 rounded group">
                        <div className="w-36 shrink-0 border-r border-white/10 flex flex-col justify-center px-2 z-20 bg-black/20">
                            <div className="flex items-center mb-1">
                                <Icons.Volume2 size={10} className="text-gray-300 mr-1" />
                                <span className="text-[9px] text-gray-100 truncate flex-1">{track.name}</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <span className="text-[8px] text-gray-400 font-mono">{Math.round(track.volume * 100)}%</span>
                                <div className="flex-1 h-1 bg-gray-800 rounded-full overflow-hidden">
                                    <div className="h-full bg-[var(--accent-color)]" style={{ width: `${track.volume * 100}%` }} />
                                </div>
                            </div>
                        </div>
                        <div className="flex-1 relative overflow-hidden"> 
                            {/* Playhead line for audio section */}
                            <div className="absolute top-0 bottom-0 left-1/2 w-px bg-[#FF3B30]/40 z-30 pointer-events-none transform -translate-x-1/2" />
                            <div 
                                className="absolute inset-y-0 left-[50vw] flex items-center transition-transform duration-100"
                                style={{ transform: `translateX(-${currentFrameIndex * FRAME_WIDTH}px)` }}
                            >
                                <div 
                                    className="h-full flex items-center gap-0.5 rounded px-2 cursor-grab active:cursor-grabbing group/clip" 
                                    style={{ 
                                        position: 'absolute',
                                        left: `${track.startTime * fps * FRAME_WIDTH}px`,
                                        width: `${track.duration * fps * FRAME_WIDTH}px`, 
                                        backgroundColor: `${track.color}40`,
                                        border: `1px solid ${track.color}80`
                                    }}
                                    onPointerDown={(e) => handleAudioPointerDown(e, track)}
                                >
                                    {/* Fade visualization */}
                                    <svg className="absolute inset-0 w-full h-full pointer-events-none overflow-visible opacity-50">
                                        {track.fadeIn && (
                                            <line 
                                                x1="0" y1="100%" 
                                                x2={`${(track.fadeIn / track.duration) * 100}%`} y2="0" 
                                                stroke="white" strokeWidth="1" strokeDasharray="2 2"
                                            />
                                        )}
                                        {track.fadeOut && (
                                            <line 
                                                x1={`${(1 - track.fadeOut / track.duration) * 100}%`} y1="0" 
                                                x2="100%" y2="100%" 
                                                stroke="white" strokeWidth="1" strokeDasharray="2 2"
                                            />
                                        )}
                                    </svg>

                                    {/* Trim Handles */}
                                    <div 
                                        className="absolute inset-y-0 left-0 w-8 hover:bg-white/30 cursor-col-resize z-20 touch-none flex items-center justify-start group/handle"
                                        onPointerDown={(e) => handleTrimPointerDown(e, track, 'start')}
                                    >
                                        <div className="w-1.5 h-6 bg-white/40 rounded-full ml-1.5 group-hover/handle:bg-white/60 transition-colors" />
                                    </div>
                                    <div 
                                        className="absolute inset-y-0 right-0 w-8 hover:bg-white/30 cursor-col-resize z-20 touch-none flex items-center justify-end group/handle"
                                        onPointerDown={(e) => handleTrimPointerDown(e, track, 'end')}
                                    >
                                        <div className="w-1.5 h-6 bg-white/40 rounded-full mr-1.5 group-hover/handle:bg-white/60 transition-colors" />
                                    </div>

                                    {/* Fade Handles */}
                                    <div 
                                        className="absolute top-0 w-3 h-3 rounded-full bg-white/70 border border-black/50 cursor-col-resize z-30 opacity-0 group-hover/clip:opacity-100 transition-opacity"
                                        style={{ left: `${(track.fadeIn || 0) / track.duration * 100}%`, transform: 'translateX(-50%)' }}
                                        onPointerDown={(e) => handleFadePointerDown(e, track, 'in')}
                                        title={t('timeline.fadeIn')}
                                    />
                                    <div 
                                        className="absolute top-0 w-3 h-3 rounded-full bg-white/70 border border-black/50 cursor-col-resize z-30 opacity-0 group-hover/clip:opacity-100 transition-opacity"
                                        style={{ right: `${(track.fadeOut || 0) / track.duration * 100}%`, transform: 'translateX(50%)' }}
                                        onPointerDown={(e) => handleFadePointerDown(e, track, 'out')}
                                        title={t('timeline.fadeOut')}
                                    />

                                    <div className="absolute top-0 left-0 px-1 text-[8px] text-white/60 pointer-events-none z-10">
                                        {track.startTime.toFixed(1)}s
                                    </div>
                                    <Waveform url={track.url} color={track.color} duration={track.duration} offset={track.offset} />
                                </div>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
      )}

      <div className={`relative w-full overflow-hidden h-24`}>
        <div 
            ref={scrollContainerRef}
            className={`absolute inset-0 flex items-center px-[50vw] overflow-x-auto overflow-y-hidden no-scrollbar touch-none`}
            onPointerDown={handleFramesPointerDown}
        >
            {frames.map((frame, index) => {
                const tagColor = frame.colorTag ? (
                    frame.colorTag.startsWith('#') ? frame.colorTag : 
                    frame.colorTag === 'red' ? '#FF3B30' :
                    frame.colorTag === 'orange' ? '#FF9500' :
                    frame.colorTag === 'yellow' ? '#FFCC00' :
                    frame.colorTag === 'green' ? '#34C759' :
                    frame.colorTag === 'cyan' ? '#5AC8FA' :
                    frame.colorTag === 'blue' ? '#007AFF' :
                    frame.colorTag === 'purple' ? '#AF52DE' :
                    frame.colorTag === 'pink' ? '#FF2D55' : undefined
                ) : undefined;

                const audioInfo = getAudioForFrame(index);
                const isFramePlayingAudio = Boolean(audioInfo && currentFrameIndex === index);

                return (
                <div 
                    key={frame.id}
                    onClick={() => onSelectFrame(index)}
                    className={`
                        relative flex-shrink-0 w-16 h-20 mx-0.5 rounded-[4px] overflow-hidden border transition-all duration-150 select-none
                        ${isFocusMode ? 'pointer-events-none opacity-20 border-gray-500' : 'cursor-pointer hover:opacity-100 border-gray-600 opacity-80 scale-95 shadow-md'}
                        ${!isFocusMode && currentFrameIndex === index ? 'border-[var(--accent-color)] ring-2 ring-[var(--accent-color)]/50 scale-100 z-10 shadow-lg !opacity-100' : ''}
                        ${isFocusMode && currentFrameIndex === index ? 'opacity-50 scale-100 border-white' : ''}
                        ${audioInfo && !isFocusMode ? 'ring-1' : ''}
                    `}
                    style={{
                      ...(audioInfo && !isFocusMode ? {
                        borderColor: isFramePlayingAudio ? (audioInfo.primaryTrack.color || '#3b82f6') : `${audioInfo.primaryTrack.color || '#3b82f6'}88`,
                        boxShadow: isFramePlayingAudio 
                          ? `0 0 16px ${audioInfo.primaryTrack.color || '#3b82f6'}cc, inset 0 0 8px ${audioInfo.primaryTrack.color || '#3b82f6'}44`
                          : undefined
                      } : {})
                    }}
                    title={audioInfo ? `Frame ${index + 1} • Audio: ${audioInfo.primaryTrack.name} (+${audioInfo.offsetInTrack.toFixed(2)}s)` : undefined}
                >
                    {tagColor && (
                        <div className="absolute top-0 left-0 right-0 h-1.5 z-20" style={{ backgroundColor: tagColor }} />
                    )}

                    {/* Audio Track Visual Ribbon on Timeline Marker */}
                    {audioInfo && (
                        <div 
                          className={`absolute left-0 right-0 z-20 flex items-center justify-between px-1 transition-all ${
                            tagColor ? 'top-1.5' : 'top-0'
                          } ${isFramePlayingAudio ? 'h-3 bg-gradient-to-r from-black/85 via-black/70 to-black/85' : 'h-1.5'}`}
                          style={{
                            borderTop: isFramePlayingAudio ? `2px solid ${audioInfo.primaryTrack.color || '#3b82f6'}` : undefined,
                            backgroundColor: isFramePlayingAudio ? undefined : `${audioInfo.primaryTrack.color || '#3b82f6'}bb`
                          }}
                        >
                          {isFramePlayingAudio && (
                            <>
                              <span className="text-[7px] font-mono font-bold text-white tracking-tighter truncate max-w-[42px]">
                                {audioInfo.offsetInTrack.toFixed(1)}s
                              </span>
                              <div className="flex items-end gap-[1px] h-2">
                                <span className="w-0.5 bg-white rounded-full h-full animate-[pulse_0.4s_ease-in-out_infinite]" />
                                <span className="w-0.5 bg-white rounded-full h-2/3 animate-[pulse_0.3s_ease-in-out_infinite_0.1s]" />
                                <span className="w-0.5 bg-white rounded-full h-4/5 animate-[pulse_0.5s_ease-in-out_infinite_0.2s]" />
                              </div>
                            </>
                          )}
                        </div>
                    )}

                    <div 
                        className="absolute inset-0"
                        style={{ 
                            background: (frame.background || background).type === 'gradient3' ? ((frame.background || background).gradientColors ? `linear-gradient(to bottom right, ${(frame.background || background).gradientColors!.join(', ')})` : '#ffffff') : ((frame.background || background).color === 'transparent' ? 'transparent' : (frame.background || background).color)
                        }}
                    >
                        {(frame.backgroundImage || backgroundImage) && (
                            <img src={frame.backgroundImage || backgroundImage!} alt="" className="absolute inset-0 w-full h-full object-cover pointer-events-none" />
                        )}
                        {frame.thumbnailUrl && (
                            <img src={frame.thumbnailUrl} alt={`Frame ${index + 1}`} className="relative w-full h-full object-contain pointer-events-none" />
                        )}
                    </div>

                    {frame.label && (
                        <span 
                            className="absolute top-1 left-0.5 max-w-[50px] truncate text-[7px] font-bold text-white px-1 rounded-sm z-10 shadow"
                            style={{ backgroundColor: tagColor || '#4b5563' }}
                        >
                            {frame.label}
                        </span>
                    )}

                    {(frame.durationMultiplier && frame.durationMultiplier > 1) && (
                        <span className="absolute bottom-0.5 left-0.5 text-[7px] font-bold text-black bg-amber-400 px-0.5 rounded-sm z-10">
                            {frame.durationMultiplier}x
                        </span>
                    )}

                    <div className="absolute bottom-0.5 right-0.5 flex items-center gap-0.5 z-10">
                        {audioInfo && (
                            <span 
                              className={`text-[7px] font-bold px-1 rounded-sm flex items-center gap-0.5 shadow-sm transition-all ${
                                isFramePlayingAudio 
                                  ? 'text-white bg-black/90 ring-1 ring-white/60 animate-pulse' 
                                  : 'text-white bg-black/75'
                              }`}
                              style={{ borderLeft: `2px solid ${audioInfo.primaryTrack.color || '#3b82f6'}` }}
                              title={`Audio: ${audioInfo.primaryTrack.name} (+${audioInfo.offsetInTrack.toFixed(2)}s)`}
                            >
                              <Icons.Volume2 size={8} style={{ color: audioInfo.primaryTrack.color || '#3b82f6' }} />
                              {isFramePlayingAudio && <span className="font-mono text-[7px]">ON</span>}
                            </span>
                        )}
                        <span className={`text-[8px] font-bold px-1 rounded-sm ${
                          isFramePlayingAudio 
                            ? 'text-black bg-white font-extrabold ring-1 ring-white' 
                            : 'text-[#121212] bg-white/90'
                        }`}>
                            {index + 1}
                        </span>
                    </div>
                </div>
            );
            })}
            
             <div 
                onClick={onAddFrame}
                className="add-frame-btn flex-shrink-0 w-16 h-20 mx-0.5 flex items-center justify-center bg-[#FF3B30] border border-[#FF3B30] rounded-[4px] cursor-pointer hover:opacity-90 text-white shadow-lg transition-all scale-95 pointer-events-auto opacity-100 z-20"
            >
                <Icons.Plus size={32} strokeWidth={3} />
            </div>
        </div>
        
        {/* Audio Sync Live Playhead HUD Badge */}
        {activeAudioForCurrentFrame && !isFocusMode && (
          <div className="absolute top-1 left-1/2 -translate-x-1/2 z-30 pointer-events-none flex flex-col items-center animate-in fade-in zoom-in-95 duration-150 select-none">
            <div 
              className="px-2 py-0.5 rounded-full text-[9px] font-bold text-white shadow-xl flex items-center gap-1.5 backdrop-blur-md border"
              style={{ 
                backgroundColor: `${activeAudioForCurrentFrame.primaryTrack.color || '#3b82f6'}33`,
                borderColor: `${activeAudioForCurrentFrame.primaryTrack.color || '#3b82f6'}bb`,
                boxShadow: `0 0 12px ${activeAudioForCurrentFrame.primaryTrack.color || '#3b82f6'}66`
              }}
            >
              <div className="flex items-end gap-[1.5px] h-2">
                <span className="w-0.5 bg-white rounded-full h-full animate-[pulse_0.4s_ease-in-out_infinite]" />
                <span className="w-0.5 bg-white rounded-full h-2/3 animate-[pulse_0.3s_ease-in-out_infinite_0.1s]" />
                <span className="w-0.5 bg-white rounded-full h-4/5 animate-[pulse_0.5s_ease-in-out_infinite_0.2s]" />
              </div>
              <span className="font-mono text-cyan-300">
                {activeAudioForCurrentFrame.offsetInTrack.toFixed(2)}s
              </span>
              <span className="text-gray-200 truncate max-w-[90px]">
                {activeAudioForCurrentFrame.primaryTrack.name}
              </span>
              {isPlaying && (
                <span className="text-[7px] bg-red-500 text-white px-1 rounded-full font-bold uppercase tracking-wider animate-pulse">
                  PLAYING
                </span>
              )}
            </div>
            {/* Pointer needle */}
            <div 
              className="w-1.5 h-1.5 rotate-45 -mt-0.5 border-r border-b"
              style={{ 
                backgroundColor: `${activeAudioForCurrentFrame.primaryTrack.color || '#3b82f6'}44`,
                borderColor: `${activeAudioForCurrentFrame.primaryTrack.color || '#3b82f6'}bb`
              }}
            />
          </div>
        )}

        <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-[#FF3B30] z-20 pointer-events-none transform -translate-x-1/2 shadow-[0_0_8px_rgba(255,59,48,0.8)]" />
      </div>
    </div>
  );
};
