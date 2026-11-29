import React, { useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import { ProjectMeta } from '../types';
import { Icons } from '../Icons';
import { loadProjectFromDB } from '../utils/db';
import { Mp4Quality } from '../utils/mp4Exporter';
import {
  BATCH_EXPORT_FORMATS,
  BATCH_FORMAT_MAP,
  BatchExportFormat,
  exportProjectToFormatBlob,
  getDefaultBatchFormatForProject,
  getExpectedFileName,
} from '../utils/projectBatchExporter';

interface BatchExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedProjects: ProjectMeta[];
  onRemoveProject: (id: string) => void;
  onClearSelection: () => void;
}

type ItemStatus = 'pending' | 'loading' | 'rendering' | 'done' | 'error';

interface ItemExportState {
  status: ItemStatus;
  progress: number;
  fileName?: string;
  byteSize?: number;
  errorMsg?: string;
}

const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const sanitizeFileName = (raw: string): string => {
  const cleaned = raw.replace(/[<>:"/\\|?*\x00-\x1F]/g, '').trim();
  return cleaned || 'Untitled';
};

const QUICK_ALL_PRESETS: { format: BatchExportFormat; label: string }[] = [
  { format: 'mp4', label: 'All MP4' },
  { format: 'png', label: 'All PNG' },
  { format: 'gif', label: 'All GIF' },
  { format: 'webm', label: 'All WebM' },
  { format: 'html', label: 'All HTML5' },
  { format: 'exe', label: 'All EXE' },
  { format: 'apk', label: 'All APK' },
  { format: 'project-zip', label: 'All Project ZIP' },
];

export const BatchExportModal: React.FC<BatchExportModalProps> = ({
  isOpen,
  onClose,
  selectedProjects,
  onRemoveProject,
  onClearSelection,
}) => {
  const [quality, setQuality] = useState<Mp4Quality>('medium');
  const [transparent, setTransparent] = useState(false);
  const [zipFileName, setZipFileName] = useState('ClipAnim_Export_Bundle');
  const [organizeByType, setOrganizeByType] = useState(false);
  const [itemFormats, setItemFormats] = useState<Record<string, BatchExportFormat>>({});

  const [isExporting, setIsExporting] = useState(false);
  const [overallProgress, setOverallProgress] = useState(0);
  const [currentProjectName, setCurrentProjectName] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [itemStates, setItemStates] = useState<Record<string, ItemExportState>>({});
  const [zipResult, setZipResult] = useState<{
    url: string;
    name: string;
    blob: Blob;
    count: number;
    failedCount: number;
  } | null>(null);
  const [zipPhase, setZipPhase] = useState<string>('');

  const cancelRef = useRef(false);

  const counts = useMemo(() => {
    let animations = 0;
    let paintings = 0;
    let games = 0;
    for (const p of selectedProjects) {
      if (p.type === 'painting') paintings++;
      else if (p.type === 'game') games++;
      else animations++;
    }
    return { animations, paintings, games };
  }, [selectedProjects]);

  // Keep per-item formats synced with selected projects while preserving existing choices
  useEffect(() => {
    setItemFormats((prev) => {
      const next: Record<string, BatchExportFormat> = {};
      for (const p of selectedProjects) {
        next[p.id] = prev[p.id] || getDefaultBatchFormatForProject(p.type);
      }
      return next;
    });
  }, [selectedProjects]);

  // Determine if all items share one format or if mixed
  const uniformFormat = useMemo<BatchExportFormat | 'mixed'>(() => {
    if (selectedProjects.length === 0) return 'mp4';
    const first = itemFormats[selectedProjects[0].id] || getDefaultBatchFormatForProject(selectedProjects[0].type);
    for (let i = 1; i < selectedProjects.length; i++) {
      const p = selectedProjects[i];
      const fmt = itemFormats[p.id] || getDefaultBatchFormatForProject(p.type);
      if (fmt !== first) return 'mixed';
    }
    return first;
  }, [selectedProjects, itemFormats]);

  // Summary counts by selected format
  const formatSummary = useMemo(() => {
    const map = new Map<BatchExportFormat, number>();
    for (const p of selectedProjects) {
      const fmt = itemFormats[p.id] || getDefaultBatchFormatForProject(p.type);
      map.set(fmt, (map.get(fmt) || 0) + 1);
    }
    return Array.from(map.entries());
  }, [selectedProjects, itemFormats]);

  useEffect(() => {
    if (!isOpen) return;
    setZipResult((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setIsExporting(false);
    setOverallProgress(0);
    setCurrentIndex(0);
    setCurrentProjectName('');
    setZipPhase('');
    cancelRef.current = false;

    const initial: Record<string, ItemExportState> = {};
    for (const p of selectedProjects) {
      initial[p.id] = { status: 'pending', progress: 0 };
    }
    setItemStates(initial);

    if (counts.animations > 0 && counts.paintings === 0 && counts.games === 0) {
      setZipFileName('ClipAnim_Animations_Bundle');
    } else if (counts.paintings > 0 && counts.animations === 0 && counts.games === 0) {
      setZipFileName('ClipAnim_Paintings_Bundle');
    } else if (counts.games > 0 && counts.animations === 0 && counts.paintings === 0) {
      setZipFileName('ClipAnim_Games_Bundle');
    } else {
      setZipFileName('ClipAnim_Export_Bundle');
    }
  }, [isOpen, selectedProjects.length, counts.animations, counts.paintings, counts.games]);

  useEffect(() => {
    return () => {
      if (zipResult?.url) {
        URL.revokeObjectURL(zipResult.url);
      }
    };
  }, [zipResult]);

  if (!isOpen) return null;

  const updateItemState = (id: string, patch: Partial<ItemExportState>) => {
    setItemStates((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || { status: 'pending', progress: 0 }), ...patch },
    }));
  };

  const handleSetAllFormats = (format: BatchExportFormat) => {
    const next: Record<string, BatchExportFormat> = {};
    for (const p of selectedProjects) {
      next[p.id] = format;
    }
    setItemFormats(next);
  };

  const handleResetSmartFormats = () => {
    const next: Record<string, BatchExportFormat> = {};
    for (const p of selectedProjects) {
      next[p.id] = getDefaultBatchFormatForProject(p.type);
    }
    setItemFormats(next);
  };

  const handleSetItemFormat = (projectId: string, format: BatchExportFormat) => {
    setItemFormats((prev) => ({
      ...prev,
      [projectId]: format,
    }));
  };

  const handleStartBatchExport = async () => {
    if (selectedProjects.length === 0 || isExporting) return;

    cancelRef.current = false;
    setIsExporting(true);
    setZipResult(null);
    setOverallProgress(0);
    setZipPhase('Preparing projects...');

    const resetStates: Record<string, ItemExportState> = {};
    for (const p of selectedProjects) {
      resetStates[p.id] = { status: 'pending', progress: 0 };
    }
    setItemStates(resetStates);

    const zip = new JSZip();
    const usedPaths = new Set<string>();
    let successCount = 0;
    let failedCount = 0;
    const total = selectedProjects.length;

    try {
      for (let i = 0; i < total; i++) {
        if (cancelRef.current) {
          setIsExporting(false);
          setZipPhase('');
          return;
        }

        const meta = selectedProjects[i];
        const targetFormat = itemFormats[meta.id] || getDefaultBatchFormatForProject(meta.type);
        const formatLabel = BATCH_FORMAT_MAP[targetFormat]?.shortLabel || targetFormat.toUpperCase();

        setCurrentIndex(i + 1);
        setCurrentProjectName(`${meta.name} (${formatLabel})`);
        setZipPhase(`Exporting ${i + 1} of ${total}: ${meta.name} -> ${formatLabel}`);
        updateItemState(meta.id, { status: 'loading', progress: 5 });

        try {
          const projectData = await loadProjectFromDB(meta.id);
          if (!projectData) {
            throw new Error('Project data not found in storage');
          }

          if (cancelRef.current) {
            setIsExporting(false);
            return;
          }

          updateItemState(meta.id, { status: 'rendering', progress: 10 });

          const { blob, ext, suffix } = await exportProjectToFormatBlob(projectData, targetFormat, {
            quality,
            transparent,
            isCancelled: () => cancelRef.current,
            onProgress: (pct) => {
              updateItemState(meta.id, { status: 'rendering', progress: pct });
              const base = (i / total) * 90;
              const slice = (pct / 100) * (90 / total);
              setOverallProgress(Math.min(90, Math.round(base + slice)));
            },
          });

          const baseName = sanitizeFileName(projectData.name || meta.name);
          const nameWithSuffix = `${baseName}${suffix || ''}`;
          const typeFolder =
            meta.type === 'painting'
              ? 'Paintings'
              : meta.type === 'game'
              ? 'Games'
              : 'Animations';

          let candidatePath = organizeByType
            ? `${typeFolder}/${nameWithSuffix}.${ext}`
            : `${nameWithSuffix}.${ext}`;

          let counter = 2;
          while (usedPaths.has(candidatePath.toLowerCase())) {
            candidatePath = organizeByType
              ? `${typeFolder}/${baseName} (${counter})${suffix || ''}.${ext}`
              : `${baseName} (${counter})${suffix || ''}.${ext}`;
            counter++;
          }
          usedPaths.add(candidatePath.toLowerCase());

          zip.file(candidatePath, blob);
          successCount++;

          updateItemState(meta.id, {
            status: 'done',
            progress: 100,
            fileName: candidatePath,
            byteSize: blob.size,
          });
        } catch (err: any) {
          if (err?.message === 'EXPORT_CANCELLED' || cancelRef.current) {
            setIsExporting(false);
            setZipPhase('');
            return;
          }
          console.error(`Failed to export "${meta.name}" as ${targetFormat}:`, err);
          failedCount++;
          updateItemState(meta.id, {
            status: 'error',
            progress: 0,
            errorMsg: err?.message || 'Export failed',
          });
        }
      }

      if (cancelRef.current) {
        setIsExporting(false);
        return;
      }

      if (successCount === 0) {
        setIsExporting(false);
        setZipPhase('');
        return;
      }

      setZipPhase('Bundling exported files into ZIP archive...');
      const zipBlob = await zip.generateAsync(
        {
          type: 'blob',
          compression: 'STORE',
        },
        (metadata) => {
          setOverallProgress(90 + Math.round((metadata.percent / 100) * 10));
        }
      );

      const cleanZipName = sanitizeFileName(zipFileName) || 'ClipAnim_Export_Bundle';
      const finalZipName = cleanZipName.toLowerCase().endsWith('.zip')
        ? cleanZipName
        : `${cleanZipName}.zip`;
      const url = URL.createObjectURL(zipBlob);

      setZipResult({
        url,
        name: finalZipName,
        blob: zipBlob,
        count: successCount,
        failedCount,
      });
      setOverallProgress(100);
      setZipPhase('');
      setIsExporting(false);
    } catch (err) {
      console.error('Batch ZIP export failed:', err);
      setIsExporting(false);
      setZipPhase('');
    }
  };

  const handleCancel = () => {
    if (isExporting) {
      cancelRef.current = true;
      setIsExporting(false);
      setZipPhase('');
    } else {
      onClose();
    }
  };

  const handleDownloadZip = () => {
    if (!zipResult) return;
    const a = document.createElement('a');
    a.href = zipResult.url;
    a.download = zipResult.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleShareZip = async () => {
    if (!zipResult) return;
    try {
      if (navigator.share) {
        const file = new File([zipResult.blob], zipResult.name, { type: 'application/zip' });
        const canShare = (navigator as any).canShare && (navigator as any).canShare({ files: [file] });
        if (canShare) {
          await navigator.share({
            title: zipResult.name,
            files: [file],
          });
          return;
        }
      }
      handleDownloadZip();
    } catch {
      handleDownloadZip();
    }
  };

  const videoFormats = BATCH_EXPORT_FORMATS.filter((f) => f.category === 'video');
  const imageFormats = BATCH_EXPORT_FORMATS.filter((f) => f.category === 'image');
  const gameFormats = BATCH_EXPORT_FORMATS.filter((f) => f.category === 'game');
  const archiveFormats = BATCH_EXPORT_FORMATS.filter((f) => f.category === 'archive');

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="bg-[#18181b] w-[860px] max-w-full max-h-[92vh] rounded-3xl shadow-2xl border border-gray-800 flex flex-col overflow-hidden relative">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 bg-[#202024]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#FF3B30] to-blue-600 flex items-center justify-center text-white shadow-lg">
              <Icons.FileArchive size={20} />
            </div>
            <div>
              <h2 className="text-lg font-black text-white tracking-tight">
                Batch Export Projects to ZIP
              </h2>
              <p className="text-xs text-gray-400">
                Choose export formats individually per item or apply one format to all selected projects
              </p>
            </div>
          </div>

          <button
            onClick={handleCancel}
            className="text-gray-400 hover:text-white p-2 rounded-full hover:bg-gray-800 transition-colors"
            title={isExporting ? 'Cancel Export' : 'Close'}
          >
            <Icons.X size={20} />
          </button>
        </div>

        {/* Success Screen Overlay */}
        {!isExporting && zipResult ? (
          <div className="p-8 flex flex-col items-center justify-center text-center space-y-5 flex-1 overflow-y-auto">
            <div className="w-20 h-20 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center shadow-[0_0_40px_rgba(16,185,129,0.25)]">
              <Icons.Check className="text-emerald-400" size={40} />
            </div>
            <div>
              <h3 className="text-2xl font-black text-white">ZIP Archive Ready!</h3>
              <p className="text-sm text-gray-400 mt-1">
                Bundled <span className="text-white font-bold">{zipResult.count}</span>{' '}
                {zipResult.count === 1 ? 'exported file' : 'exported files'} into{' '}
                <span className="font-mono text-blue-400">{zipResult.name}</span> (
                {formatBytes(zipResult.blob.size)})
              </p>
              {zipResult.failedCount > 0 && (
                <p className="text-xs text-amber-400 mt-1">
                  {zipResult.failedCount} item(s) could not be exported and were skipped.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                onClick={handleDownloadZip}
                className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-[#FF3B30] to-orange-500 hover:opacity-95 text-white font-bold text-sm flex items-center gap-2 shadow-lg shadow-red-500/25 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <Icons.Download size={18} />
                <span>Download ZIP ({formatBytes(zipResult.blob.size)})</span>
              </button>

              {typeof navigator !== 'undefined' && 'share' in navigator && (
                <button
                  onClick={handleShareZip}
                  className="px-5 py-3.5 rounded-2xl bg-gray-800 hover:bg-gray-700 border border-gray-700 text-white font-bold text-sm flex items-center gap-2 transition-all"
                >
                  <Icons.Share2 size={18} />
                  <span>Share</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-4 pt-3 text-xs">
              <button
                onClick={() => setZipResult(null)}
                className="text-gray-400 hover:text-white underline"
              >
                Adjust Formats &amp; Export Again
              </button>
              <button
                onClick={() => {
                  onClearSelection();
                  onClose();
                }}
                className="text-gray-400 hover:text-white underline"
              >
                Clear Selection &amp; Close
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Type Breakdown Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-gray-900/80 border border-gray-800">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-white mr-1">
                    {selectedProjects.length}{' '}
                    {selectedProjects.length === 1 ? 'Project' : 'Projects'} Selected:
                  </span>
                  {counts.animations > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-[#FF3B30]/15 text-[#FF3B30] border border-[#FF3B30]/30 font-bold flex items-center gap-1.5">
                      <Icons.Film size={12} />
                      {counts.animations} {counts.animations === 1 ? 'Animation' : 'Animations'}
                    </span>
                  )}
                  {counts.paintings > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30 font-bold flex items-center gap-1.5">
                      <Icons.Palette size={12} />
                      {counts.paintings} {counts.paintings === 1 ? 'Painting' : 'Paintings'}
                    </span>
                  )}
                  {counts.games > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-bold flex items-center gap-1.5">
                      <Icons.Gamepad2 size={12} />
                      {counts.games} {counts.games === 1 ? 'Game' : 'Games'}
                    </span>
                  )}
                </div>

                {!isExporting && (
                  <button
                    onClick={onClose}
                    className="text-xs font-bold text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    + Add / Edit Selection
                  </button>
                )}
              </div>

              {/* Apply Format to ALL Selected Items */}
              <div className="p-4 rounded-2xl bg-gray-900/80 border border-gray-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <span>Export Format for All</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-gray-800 text-gray-300 border border-gray-700 normal-case">
                        {uniformFormat === 'mixed'
                          ? 'Mixed per item'
                          : `All set to ${BATCH_FORMAT_MAP[uniformFormat]?.shortLabel}`}
                      </span>
                    </label>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      Set every item at once or customize each project individually in the list below
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isExporting || selectedProjects.length === 0}
                      onClick={handleResetSmartFormats}
                      className="px-2.5 py-1.5 rounded-xl bg-gray-800 hover:bg-gray-700 disabled:opacity-50 border border-gray-700 text-[11px] font-bold text-emerald-300 transition-colors"
                      title="Animation -> MP4, Painting -> PNG, Game -> HTML5"
                    >
                      Auto by Type
                    </button>

                    <select
                      disabled={isExporting || selectedProjects.length === 0}
                      value={uniformFormat === 'mixed' ? '' : uniformFormat}
                      onChange={(e) => {
                        if (e.target.value) {
                          handleSetAllFormats(e.target.value as BatchExportFormat);
                        }
                      }}
                      className="bg-gray-950 text-white text-xs font-bold rounded-xl px-3 py-1.5 border border-gray-700 focus:border-[#FF3B30] focus:outline-none cursor-pointer disabled:opacity-50"
                    >
                      {uniformFormat === 'mixed' && (
                        <option value="" disabled>
                          Apply format to all...
                        </option>
                      )}
                      <optgroup label="Video">
                        {videoFormats.map((f) => (
                          <option key={f.id} value={f.id}>
                            All: {f.label}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Image & Frames">
                        {imageFormats.map((f) => (
                          <option key={f.id} value={f.id}>
                            All: {f.label}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Playable Game & App">
                        {gameFormats.map((f) => (
                          <option key={f.id} value={f.id}>
                            All: {f.label}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="Project Source">
                        {archiveFormats.map((f) => (
                          <option key={f.id} value={f.id}>
                            All: {f.label}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                </div>

                {/* Quick Apply-to-All Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_ALL_PRESETS.map((preset) => {
                    const isActive = uniformFormat === preset.format;
                    return (
                      <button
                        key={preset.format}
                        type="button"
                        disabled={isExporting || selectedProjects.length === 0}
                        onClick={() => handleSetAllFormats(preset.format)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all disabled:opacity-50 ${
                          isActive
                            ? 'bg-[#FF3B30] text-white border-[#FF3B30] shadow-sm'
                            : 'bg-gray-800/80 hover:bg-gray-800 text-gray-300 border-gray-700'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Export Options (Quality, Transparency & ZIP Settings) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Quality & Transparency */}
                <div className="p-4 rounded-2xl bg-gray-900/60 border border-gray-800 space-y-2.5">
                  <label className="text-xs font-bold text-gray-300 uppercase tracking-wider block">
                    Video / GIF Quality
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['low', 'medium', 'high'] as Mp4Quality[]).map((q) => (
                      <button
                        key={q}
                        disabled={isExporting}
                        onClick={() => setQuality(q)}
                        className={`py-2 px-3 rounded-xl text-xs font-bold capitalize border transition-all disabled:opacity-50 ${
                          quality === q
                            ? 'bg-[#FF3B30] text-white border-[#FF3B30] shadow-md'
                            : 'bg-gray-800/80 text-gray-300 border-gray-700 hover:bg-gray-800'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      disabled={isExporting}
                      checked={transparent}
                      onChange={(e) => setTransparent(e.target.checked)}
                      className="rounded border-gray-700 bg-gray-800 text-[#FF3B30] focus:ring-0"
                    />
                    <span>Transparent background (for PNG, PNG Seq, WebM, GIF)</span>
                  </label>
                </div>

                {/* ZIP Options */}
                <div className="p-4 rounded-2xl bg-gray-900/60 border border-gray-800 space-y-2.5">
                  <label className="text-xs font-bold text-gray-300 uppercase tracking-wider block">
                    ZIP Archive Settings
                  </label>
                  <div className="flex items-center bg-gray-950 border border-gray-800 rounded-xl px-3 py-1.5">
                    <input
                      type="text"
                      disabled={isExporting}
                      value={zipFileName}
                      onChange={(e) => setZipFileName(e.target.value)}
                      placeholder="ClipAnim_Export_Bundle"
                      className="flex-1 bg-transparent text-xs text-white focus:outline-none disabled:opacity-50"
                    />
                    <span className="text-xs font-mono text-gray-500">.zip</span>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-gray-300 cursor-pointer select-none pt-1">
                    <input
                      type="checkbox"
                      disabled={isExporting}
                      checked={organizeByType}
                      onChange={(e) => setOrganizeByType(e.target.checked)}
                      className="rounded border-gray-700 bg-gray-800 text-[#FF3B30] focus:ring-0"
                    />
                    <span>Group into subfolders (Animations/, Paintings/, Games/)</span>
                  </label>
                </div>
              </div>

              {/* Overall Progress Bar (when exporting) */}
              {isExporting && (
                <div className="p-4 rounded-2xl bg-blue-950/30 border border-blue-500/30 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-blue-300 flex items-center gap-2">
                      <Icons.Loader2 size={14} className="animate-spin" />
                      <span>
                        {zipPhase || `Processing ${currentIndex} / ${selectedProjects.length}...`}
                      </span>
                    </span>
                    <span className="font-mono font-bold text-white">{overallProgress}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-gray-900 rounded-full overflow-hidden border border-gray-800">
                    <div
                      className="h-full bg-gradient-to-r from-[#FF3B30] via-orange-500 to-blue-500 transition-all duration-200"
                      style={{ width: `${overallProgress}%` }}
                    />
                  </div>
                  {currentProjectName && (
                    <p className="text-[11px] text-gray-400 truncate">
                      Currently exporting:{' '}
                      <span className="text-white font-semibold">{currentProjectName}</span>
                    </p>
                  )}
                </div>
              )}

              {/* Selected Projects Queue with Per-Item Format Selectors */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-400 font-bold uppercase tracking-wider">
                  <span>Export Queue ({selectedProjects.length})</span>
                  <div className="flex flex-wrap items-center gap-1.5 normal-case font-semibold text-[10px]">
                    {formatSummary.map(([fmt, cnt]) => (
                      <span
                        key={fmt}
                        className="px-2 py-0.5 rounded-full bg-gray-800 text-gray-300 border border-gray-700"
                      >
                        {cnt} {BATCH_FORMAT_MAP[fmt]?.shortLabel || fmt}
                      </span>
                    ))}
                  </div>
                </div>

                {selectedProjects.length === 0 ? (
                  <div className="p-8 text-center rounded-2xl bg-gray-900/50 border border-gray-800 text-gray-500 text-sm">
                    No projects selected. Select animations, paintings, or games from the workspace menu.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
                    {selectedProjects.map((project, idx) => {
                      const st = itemStates[project.id] || { status: 'pending', progress: 0 };
                      const isPainting = project.type === 'painting';
                      const isGame = project.type === 'game';
                      const chosenFormat =
                        itemFormats[project.id] || getDefaultBatchFormatForProject(project.type);
                      const expectedName = getExpectedFileName(project.name, chosenFormat);

                      return (
                        <div
                          key={project.id}
                          className={`flex items-center gap-3 p-2.5 rounded-2xl border transition-all ${
                            st.status === 'rendering' || st.status === 'loading'
                              ? 'bg-blue-950/20 border-blue-500/40'
                              : st.status === 'done'
                              ? 'bg-emerald-950/15 border-emerald-500/30'
                              : st.status === 'error'
                              ? 'bg-red-950/20 border-red-500/40'
                              : 'bg-gray-900/60 border-gray-800'
                          }`}
                        >
                          <span className="text-[11px] font-mono text-gray-500 w-5 text-center shrink-0">
                            {idx + 1}
                          </span>

                          {/* Thumbnail */}
                          <div className="w-12 h-9 rounded-lg bg-black/60 border border-gray-800 overflow-hidden shrink-0 flex items-center justify-center">
                            {project.thumbnailUrl ? (
                              <img
                                src={project.thumbnailUrl}
                                alt={project.name}
                                className="w-full h-full object-cover"
                              />
                            ) : isPainting ? (
                              <Icons.Palette size={16} className="text-purple-400" />
                            ) : isGame ? (
                              <Icons.Gamepad2 size={16} className="text-cyan-400" />
                            ) : (
                              <Icons.Film size={16} className="text-[#FF3B30]" />
                            )}
                          </div>

                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-white truncate">
                                {project.name}
                              </span>
                              <span
                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase shrink-0 ${
                                  isPainting
                                    ? 'bg-purple-500/20 text-purple-300'
                                    : isGame
                                    ? 'bg-cyan-500/20 text-cyan-300'
                                    : 'bg-[#FF3B30]/20 text-[#FF3B30]'
                                }`}
                              >
                                {isPainting ? 'Painting' : isGame ? 'Game' : 'Animation'}
                              </span>
                            </div>
                            <div className="text-[10px] text-gray-400 mt-0.5 truncate">
                              {st.status === 'done' && st.fileName ? (
                                <span className="text-emerald-400 font-mono">
                                  ✓ {st.fileName} ({formatBytes(st.byteSize || 0)})
                                </span>
                              ) : st.status === 'rendering' || st.status === 'loading' ? (
                                <span className="text-blue-300 font-mono">
                                  {st.status === 'loading'
                                    ? 'Loading project...'
                                    : `Exporting ${BATCH_FORMAT_MAP[chosenFormat]?.shortLabel}... ${st.progress}%`}
                                </span>
                              ) : st.status === 'error' ? (
                                <span className="text-red-400">{st.errorMsg || 'Export failed'}</span>
                              ) : (
                                <span className="font-mono text-gray-400">
                                  Output: {expectedName}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Per-Item Format Selector */}
                          <div className="shrink-0">
                            <select
                              disabled={isExporting}
                              value={chosenFormat}
                              onChange={(e) =>
                                handleSetItemFormat(project.id, e.target.value as BatchExportFormat)
                              }
                              aria-label={`Export format for ${project.name}`}
                              className="bg-gray-950 hover:bg-gray-900 text-white text-[11px] font-bold rounded-xl px-2.5 py-1.5 border border-gray-700 focus:border-[#FF3B30] focus:outline-none cursor-pointer disabled:opacity-50 max-w-[175px]"
                            >
                              <optgroup label="Video">
                                {videoFormats.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.label}
                                  </option>
                                ))}
                              </optgroup>
                              <optgroup label="Image & Frames">
                                {imageFormats.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.label}
                                  </option>
                                ))}
                              </optgroup>
                              <optgroup label="Playable Game & App">
                                {gameFormats.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.label}
                                  </option>
                                ))}
                              </optgroup>
                              <optgroup label="Project Source">
                                {archiveFormats.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {f.label}
                                  </option>
                                ))}
                              </optgroup>
                            </select>
                          </div>

                          {/* Status / Remove Button */}
                          {isExporting ? (
                            <div className="w-8 flex justify-end shrink-0">
                              {st.status === 'done' ? (
                                <Icons.Check size={16} className="text-emerald-400" />
                              ) : st.status === 'rendering' || st.status === 'loading' ? (
                                <Icons.Loader2 size={16} className="text-blue-400 animate-spin" />
                              ) : st.status === 'error' ? (
                                <Icons.X size={16} className="text-red-400" />
                              ) : (
                                <span className="text-[10px] text-gray-500 font-mono">...</span>
                              )}
                            </div>
                          ) : (
                            <button
                              onClick={() => onRemoveProject(project.id)}
                              className="p-1.5 rounded-lg text-gray-500 hover:text-red-400 hover:bg-gray-800 transition-colors shrink-0"
                              title="Remove from batch"
                            >
                              <Icons.X size={14} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-gray-800 bg-[#202024] flex items-center justify-between gap-4">
              <button
                onClick={handleCancel}
                className="px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 hover:text-white text-xs font-bold transition-colors"
              >
                {isExporting ? 'Cancel Export' : 'Back to Menu'}
              </button>

              <button
                disabled={isExporting || selectedProjects.length === 0}
                onClick={handleStartBatchExport}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#FF3B30] to-orange-500 hover:opacity-95 disabled:opacity-40 text-white text-xs font-black flex items-center gap-2 shadow-lg shadow-red-500/20 transition-all"
              >
                {isExporting ? (
                  <>
                    <Icons.Loader2 size={15} className="animate-spin" />
                    <span>Exporting ZIP ({overallProgress}%)...</span>
                  </>
                ) : (
                  <>
                    <Icons.FileArchive size={15} />
                    <span>
                      Export {selectedProjects.length}{' '}
                      {selectedProjects.length === 1 ? 'File' : 'Files'} as ZIP
                    </span>
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
