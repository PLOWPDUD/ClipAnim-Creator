import JSZip from 'jszip';
import gifshot from 'gifshot';
import {
  Actor,
  AudioTrack,
  BackgroundSettings,
  Frame,
  Layer,
  ProjectData,
} from '../types';
import { compositeLayers } from './drawingUtils';
import { exportProjectToMp4Blob, Mp4Quality } from './mp4Exporter';
import { generateLiveHtmlGame } from './htmlGameExporter';
import { exportWindowsGameExe, exportDesktopGamePackageZip } from './windowsExeExporter';
import { exportAndroidApk, exportAndroidStudioProjectZip } from './androidApkExporter';

export type BatchExportFormat =
  | 'mp4'
  | 'webm'
  | 'gif'
  | 'png'
  | 'png-seq'
  | 'html'
  | 'exe'
  | 'desktop-package'
  | 'apk'
  | 'android-project'
  | 'project-zip';

export interface BatchFormatOption {
  id: BatchExportFormat;
  label: string;
  shortLabel: string;
  ext: string;
  suffix?: string;
  category: 'video' | 'image' | 'game' | 'archive';
  description: string;
}

export const BATCH_EXPORT_FORMATS: BatchFormatOption[] = [
  {
    id: 'mp4',
    label: 'MP4 Video (.mp4)',
    shortLabel: 'MP4',
    ext: 'mp4',
    category: 'video',
    description: 'Standard H.264 / AAC video for any player or social platform',
  },
  {
    id: 'webm',
    label: 'WebM Video (.webm)',
    shortLabel: 'WebM',
    ext: 'webm',
    category: 'video',
    description: 'Web-optimized video (supports transparent background)',
  },
  {
    id: 'gif',
    label: 'Animated GIF (.gif)',
    shortLabel: 'GIF',
    ext: 'gif',
    category: 'image',
    description: 'Looping animated GIF for web, chat, and stickers',
  },
  {
    id: 'png',
    label: 'PNG Image (.png)',
    shortLabel: 'PNG',
    ext: 'png',
    category: 'image',
    description: 'Lossless crisp single-frame artwork image',
  },
  {
    id: 'png-seq',
    label: 'PNG Sequence (.zip)',
    shortLabel: 'PNG Seq',
    ext: 'zip',
    suffix: '_frames',
    category: 'image',
    description: 'Every frame as numbered lossless PNG files inside a ZIP',
  },
  {
    id: 'html',
    label: 'HTML5 Game (.html)',
    shortLabel: 'HTML5',
    ext: 'html',
    category: 'game',
    description: 'Self-contained offline playable HTML5 game or interactive scene',
  },
  {
    id: 'exe',
    label: 'Windows App (.exe)',
    shortLabel: 'EXE',
    ext: 'exe',
    category: 'game',
    description: 'Standalone native Windows executable',
  },
  {
    id: 'desktop-package',
    label: 'Desktop Game Bundle (.zip)',
    shortLabel: 'Desktop ZIP',
    ext: 'zip',
    suffix: '_desktop',
    category: 'game',
    description: 'Zero-browser standalone desktop runner archive',
  },
  {
    id: 'apk',
    label: 'Android App (.apk)',
    shortLabel: 'APK',
    ext: 'apk',
    category: 'game',
    description: 'Installable Android APK package',
  },
  {
    id: 'android-project',
    label: 'Android Studio Project (.zip)',
    shortLabel: 'Android ZIP',
    ext: 'zip',
    suffix: '_AndroidStudio',
    category: 'game',
    description: 'Full Android Studio Gradle / Kotlin project archive',
  },
  {
    id: 'project-zip',
    label: 'Project Backup (.zip)',
    shortLabel: 'Project ZIP',
    ext: 'zip',
    suffix: '_project',
    category: 'archive',
    description: 'Full editable source archive (layers, frames, audio, scripts)',
  },
];

export const BATCH_FORMAT_MAP: Record<BatchExportFormat, BatchFormatOption> = BATCH_EXPORT_FORMATS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BatchExportFormat, BatchFormatOption>
);

export const getDefaultBatchFormatForProject = (
  projectType?: 'animation' | 'painting' | 'game'
): BatchExportFormat => {
  if (projectType === 'painting') return 'png';
  if (projectType === 'game') return 'html';
  return 'mp4';
};

export const getExpectedFileName = (
  projectName: string,
  format: BatchExportFormat
): string => {
  const clean = projectName.replace(/[<>:"/\\|?*\x00-\x1F]/g, '').trim() || 'Untitled';
  const meta = BATCH_FORMAT_MAP[format];
  return `${clean}${meta.suffix || ''}.${meta.ext}`;
};

export interface BatchExportItemOptions {
  quality?: Mp4Quality;
  transparent?: boolean;
  onProgress?: (pct: number) => void;
  isCancelled?: () => boolean;
}

export interface BatchExportItemResult {
  blob: Blob;
  ext: string;
  suffix?: string;
}

const loadImage = (src: string): Promise<HTMLImageElement | null> => {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
};

const drawActorsForFrame = async (
  ctx: CanvasRenderingContext2D,
  actors: Actor[],
  frameIndex: number,
  imageCache: Map<string, HTMLImageElement | null>
) => {
  for (const actor of actors) {
    if (actor.targetFrame !== undefined && actor.targetFrame !== frameIndex) continue;

    let currentDataUrl = actor.dataUrl;
    if (actor.isAnimated && actor.symbolFrames && actor.symbolFrames.length > 0) {
      const symFrame = actor.symbolFrames[frameIndex % actor.symbolFrames.length];
      if (symFrame?.thumbnailUrl) {
        currentDataUrl = symFrame.thumbnailUrl;
      }
    }
    if (!currentDataUrl) continue;

    let img = imageCache.get(currentDataUrl);
    if (img === undefined) {
      img = await loadImage(currentDataUrl);
      imageCache.set(currentDataUrl, img);
    }
    if (!img) continue;

    ctx.save();
    ctx.translate(actor.x + actor.width / 2, actor.y + actor.height / 2);
    ctx.rotate(((actor.rotation || 0) * Math.PI) / 180);
    ctx.scale(actor.scaleX ?? 1, actor.scaleY ?? 1);
    ctx.globalAlpha = Math.max(0, Math.min(1, actor.opacity ?? 1));
    ctx.drawImage(img, -actor.width / 2, -actor.height / 2, actor.width, actor.height);
    ctx.restore();
  }
};

const renderFullProjectFrames = async (
  project: ProjectData,
  transparent: boolean,
  onProgress?: (pct: number) => void,
  isCancelled: () => boolean = () => false
): Promise<string[]> => {
  const width = project.canvasSize?.width || 800;
  const height = project.canvasSize?.height || 600;
  const layers: Layer[] =
    project.layers && project.layers.length > 0
      ? project.layers
      : [{ id: '1', name: 'Layer 1', isVisible: true, isLocked: false, opacity: 1, blendMode: 'source-over' }];
  const frames: Frame[] =
    project.frames && project.frames.length > 0
      ? project.frames
      : [{ id: 'blank-0', layers: {} }];
  const background: BackgroundSettings = project.background || { type: 'color', color: '#ffffff' };
  const backgroundImage = project.backgroundImage || null;
  const actors: Actor[] = project.actors || [];
  const actorImageCache = new Map<string, HTMLImageElement | null>();

  const out: string[] = [];
  for (let i = 0; i < frames.length; i++) {
    if (isCancelled()) throw new Error('EXPORT_CANCELLED');

    const baseDataUrl = await compositeLayers(
      frames[i],
      layers,
      width,
      height,
      background,
      backgroundImage,
      !transparent,
      project.layerFolders
    );

    if (actors.length > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const baseImg = await loadImage(baseDataUrl);
        if (baseImg) ctx.drawImage(baseImg, 0, 0, width, height);
        await drawActorsForFrame(ctx, actors, i, actorImageCache);
        out.push(canvas.toDataURL('image/png'));
      } else {
        out.push(baseDataUrl);
      }
    } else {
      out.push(baseDataUrl);
    }

    onProgress?.(Math.round(((i + 1) / frames.length) * 100));
  }

  return out;
};

const dataUrlToBlob = (dataUrl: string): Blob => {
  const [header, base64Data] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const byteCharacters = atob(base64Data);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  return new Blob([new Uint8Array(byteNumbers)], { type: mime });
};

/**
 * Exports any ClipAnim ProjectData into the requested BatchExportFormat Blob.
 */
export const exportProjectToFormatBlob = async (
  project: ProjectData,
  format: BatchExportFormat,
  options: BatchExportItemOptions = {}
): Promise<BatchExportItemResult> => {
  const {
    quality = 'medium',
    transparent = false,
    onProgress,
    isCancelled = () => false,
  } = options;

  if (isCancelled()) throw new Error('EXPORT_CANCELLED');

  const safeWidth = project.canvasSize?.width || 800;
  const safeHeight = project.canvasSize?.height || 600;
  const safeFps = project.fps && project.fps > 0 ? project.fps : 12;
  const layers: Layer[] =
    project.layers && project.layers.length > 0
      ? project.layers
      : [{ id: '1', name: 'Layer 1', isVisible: true, isLocked: false, opacity: 1, blendMode: 'source-over' }];
  const frames: Frame[] =
    project.frames && project.frames.length > 0
      ? project.frames
      : [{ id: 'blank-0', layers: {} }];
  const background: BackgroundSettings = project.background || { type: 'color', color: '#ffffff' };
  const backgroundImage = project.backgroundImage || null;
  const audioTracks: AudioTrack[] = project.audioTracks || [];
  const actors: Actor[] = project.actors || [];

  switch (format) {
    case 'mp4': {
      const res = await exportProjectToMp4Blob(project, {
        quality,
        transparent,
        onProgress,
        isCancelled,
      });
      return { blob: res.blob, ext: res.ext };
    }

    case 'png': {
      onProgress?.(20);
      const singleProject: ProjectData = {
        ...project,
        frames: [frames[0]],
      };
      const rendered = await renderFullProjectFrames(
        singleProject,
        transparent,
        (pct) => onProgress?.(20 + Math.round(pct * 0.6)),
        isCancelled
      );
      const blob = dataUrlToBlob(rendered[0]);
      onProgress?.(100);
      return { blob, ext: 'png' };
    }

    case 'png-seq': {
      const rendered = await renderFullProjectFrames(
        project,
        transparent,
        (pct) => onProgress?.(Math.round(pct * 0.65)),
        isCancelled
      );
      if (isCancelled()) throw new Error('EXPORT_CANCELLED');

      const seqZip = new JSZip();
      rendered.forEach((dataUrl, i) => {
        const base64Data = dataUrl.split(',')[1];
        seqZip.file(`frame_${String(i + 1).padStart(4, '0')}.png`, base64Data, { base64: true });
      });

      const zipBlob = await seqZip.generateAsync({ type: 'blob' }, (meta) => {
        onProgress?.(65 + Math.round(meta.percent * 0.35));
      });
      onProgress?.(100);
      return { blob: zipBlob, ext: 'zip', suffix: '_frames' };
    }

    case 'gif': {
      const rendered = await renderFullProjectFrames(
        project,
        transparent,
        (pct) => onProgress?.(Math.round(pct * 0.4)),
        isCancelled
      );
      if (isCancelled()) throw new Error('EXPORT_CANCELLED');

      const qualityMap: Record<Mp4Quality, number> = {
        low: 30,
        medium: 10,
        high: 1,
      };

      const gifBlob = await new Promise<Blob>((resolve, reject) => {
        gifshot.createGIF(
          {
            images: rendered,
            gifWidth: safeWidth,
            gifHeight: safeHeight,
            frameDuration: 1 / safeFps,
            numWorkers: 2,
            quality: qualityMap[quality],
          },
          (obj: any) => {
            if (obj.error) {
              reject(new Error(obj.errorMsg || String(obj.error)));
            } else {
              fetch(obj.image)
                .then((res) => res.blob())
                .then(resolve)
                .catch(reject);
            }
          }
        );
      });
      onProgress?.(100);
      return { blob: gifBlob, ext: 'gif' };
    }

    case 'webm': {
      const rendered = await renderFullProjectFrames(
        project,
        transparent,
        (pct) => onProgress?.(Math.round(pct * 0.35)),
        isCancelled
      );
      if (isCancelled()) throw new Error('EXPORT_CANCELLED');

      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = safeWidth;
      exportCanvas.height = safeHeight;
      const ctx = exportCanvas.getContext('2d');
      if (!ctx) throw new Error('Could not create canvas context');

      const stream = exportCanvas.captureStream(safeFps);
      let audioContext: AudioContext | null = null;
      let destination: MediaStreamAudioDestinationNode | null = null;

      if (audioTracks.length > 0) {
        audioContext = new AudioContext();
        destination = audioContext.createMediaStreamDestination();
        const audioTrack = destination.stream.getAudioTracks()[0];
        if (audioTrack) stream.addTrack(audioTrack);
      }

      const selectedMimeType =
        ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(
          (m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)
        ) || 'video/webm';

      const bitrateMap: Record<Mp4Quality, number> = {
        low: 1_000_000,
        medium: 6_000_000,
        high: 16_000_000,
      };

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: selectedMimeType,
        videoBitsPerSecond: bitrateMap[quality],
      });

      const chunks: BlobPart[] = [];
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const stoppedPromise = new Promise<Blob>((resolve) => {
        mediaRecorder.onstop = () => {
          resolve(new Blob(chunks, { type: selectedMimeType }));
        };
      });

      mediaRecorder.start();

      try {
        if (audioContext && destination) {
          for (const track of audioTracks) {
            try {
              const response = await fetch(track.url);
              const arrayBuffer = await response.arrayBuffer();
              const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
              const source = audioContext.createBufferSource();
              source.buffer = audioBuffer;
              const gain = audioContext.createGain();
              gain.gain.value = track.volume;

              const startTime = audioContext.currentTime;
              if ((track.fadeIn ?? 0) > 0) {
                gain.gain.setValueAtTime(0, startTime + track.startTime);
                gain.gain.linearRampToValueAtTime(track.volume, startTime + track.startTime + (track.fadeIn ?? 0));
              }
              if ((track.fadeOut ?? 0) > 0) {
                gain.gain.setValueAtTime(track.volume, startTime + track.startTime + track.duration - (track.fadeOut ?? 0));
                gain.gain.linearRampToValueAtTime(0, startTime + track.startTime + track.duration);
              }
              source.connect(gain);
              gain.connect(destination);
              source.start(startTime + track.startTime, track.offset, track.duration);
            } catch (e) {
              console.warn('WebM audio track error:', e);
            }
          }
        }

        for (let i = 0; i < rendered.length; i++) {
          if (isCancelled()) {
            mediaRecorder.stop();
            throw new Error('EXPORT_CANCELLED');
          }
          const img = await loadImage(rendered[i]);
          ctx.clearRect(0, 0, safeWidth, safeHeight);
          if (!transparent) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, safeWidth, safeHeight);
          }
          if (img) ctx.drawImage(img, 0, 0, safeWidth, safeHeight);

          const mult = frames[i]?.durationMultiplier || 1;
          await new Promise((r) => setTimeout(r, Math.max(1000 / safeFps, (mult * 1000) / safeFps)));
          onProgress?.(35 + Math.round(((i + 1) / rendered.length) * 60));
        }

        const approxDur = frames.reduce((acc, f) => acc + (f.durationMultiplier || 1) / safeFps, 0);
        if (approxDur < 1.0) {
          await new Promise((r) => setTimeout(r, Math.round((1.0 - approxDur) * 1000)));
        } else {
          await new Promise((r) => setTimeout(r, 200));
        }

        mediaRecorder.stop();
        const blob = await stoppedPromise;
        onProgress?.(100);
        return { blob, ext: 'webm' };
      } finally {
        if (audioContext && audioContext.state !== 'closed') {
          audioContext.close().catch(() => {});
        }
      }
    }

    case 'html': {
      const res = await generateLiveHtmlGame({
        projectName: project.name || 'Untitled',
        frames,
        layers,
        actors,
        projectScript: project.projectScript || '',
        fps: safeFps,
        canvasSize: { width: safeWidth, height: safeHeight },
        background,
        backgroundImage,
        audioTracks,
        transparent,
        touchButtons: project.touchButtons,
        onProgress,
      });
      if (res.url) URL.revokeObjectURL(res.url);
      onProgress?.(100);
      return { blob: res.blob, ext: 'html' };
    }

    case 'exe': {
      const res = await exportWindowsGameExe({
        projectName: project.name || 'Untitled',
        frames,
        layers,
        actors,
        projectScript: project.projectScript || '',
        fps: safeFps,
        canvasSize: { width: safeWidth, height: safeHeight },
        background,
        backgroundImage,
        audioTracks,
        transparent,
        touchButtons: project.touchButtons,
        exeOptions: { gameTitle: project.name || 'Game' },
        onProgress,
      });
      if (res.url) URL.revokeObjectURL(res.url);
      if (res.icoUrl) URL.revokeObjectURL(res.icoUrl);
      onProgress?.(100);
      return { blob: res.blob, ext: 'exe' };
    }

    case 'desktop-package': {
      const res = await exportDesktopGamePackageZip({
        projectName: project.name || 'Untitled',
        frames,
        layers,
        actors,
        projectScript: project.projectScript || '',
        fps: safeFps,
        canvasSize: { width: safeWidth, height: safeHeight },
        background,
        backgroundImage,
        audioTracks,
        transparent,
        touchButtons: project.touchButtons,
        exeOptions: { gameTitle: project.name || 'Game' },
        onProgress,
      });
      if (res.url) URL.revokeObjectURL(res.url);
      onProgress?.(100);
      return { blob: res.blob, ext: 'zip', suffix: '_desktop' };
    }

    case 'apk': {
      const cleanPkg =
        (project.name || 'game').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'game';
      const res = await exportAndroidApk({
        projectName: project.name || 'Untitled',
        frames,
        layers,
        actors,
        projectScript: project.projectScript || '',
        fps: safeFps,
        canvasSize: { width: safeWidth, height: safeHeight },
        background,
        backgroundImage,
        audioTracks,
        transparent,
        touchButtons: project.touchButtons,
        apkOptions: {
          appName: project.name || 'Game',
          packageName: `com.clipanim.${cleanPkg}`,
          orientation: safeHeight > safeWidth ? 'portrait' : 'landscape',
          fullscreen: true,
          keepScreenOn: true,
        },
        onProgress,
      });
      if (res.url) URL.revokeObjectURL(res.url);
      onProgress?.(100);
      return { blob: res.blob, ext: 'apk' };
    }

    case 'android-project': {
      const cleanPkg =
        (project.name || 'game').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'game';
      const res = await exportAndroidStudioProjectZip({
        projectName: project.name || 'Untitled',
        frames,
        layers,
        actors,
        projectScript: project.projectScript || '',
        fps: safeFps,
        canvasSize: { width: safeWidth, height: safeHeight },
        background,
        backgroundImage,
        audioTracks,
        transparent,
        touchButtons: project.touchButtons,
        apkOptions: {
          appName: project.name || 'Game',
          packageName: `com.clipanim.${cleanPkg}`,
          orientation: safeHeight > safeWidth ? 'portrait' : 'landscape',
          fullscreen: true,
          keepScreenOn: true,
        },
        onProgress,
      });
      if (res.url) URL.revokeObjectURL(res.url);
      onProgress?.(100);
      return { blob: res.blob, ext: 'zip', suffix: '_AndroidStudio' };
    }

    case 'project-zip': {
      onProgress?.(25);
      const backupZip = new JSZip();
      const jsonString = JSON.stringify(project, null, 2);
      backupZip.file('project.json', jsonString);
      backupZip.file(
        'manifest.json',
        JSON.stringify(
          {
            id: project.id,
            name: project.name,
            type: project.type || 'animation',
            lastModified: project.lastModified,
            canvasSize: project.canvasSize,
            fps: project.fps,
            frameCount: frames.length,
            layerCount: layers.length,
          },
          null,
          2
        )
      );
      const zipBlob = await backupZip.generateAsync(
        { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } },
        (meta) => onProgress?.(25 + Math.round(meta.percent * 0.75))
      );
      onProgress?.(100);
      return { blob: zipBlob, ext: 'zip', suffix: '_project' };
    }
  }
};
