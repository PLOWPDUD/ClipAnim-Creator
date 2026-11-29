import * as Mp4Muxer from 'mp4-muxer';
import {
  Actor,
  AudioTrack,
  BackgroundSettings,
  Frame,
  Layer,
  ProjectData,
} from '../types';
import { compositeLayers } from './drawingUtils';

export type Mp4Quality = 'low' | 'medium' | 'high';

export interface ExportMp4Options {
  quality?: Mp4Quality;
  transparent?: boolean;
  onProgress?: (pct: number) => void;
  isCancelled?: () => boolean;
}

export interface ExportMp4Result {
  blob: Blob;
  ext: 'mp4' | 'webm';
}

const BITRATE_MAP: Record<Mp4Quality, number> = {
  low: 1_000_000,
  medium: 4_000_000,
  high: 10_000_000,
};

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
  scaleX: number,
  scaleY: number,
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
    ctx.translate(
      (actor.x + actor.width / 2) * scaleX,
      (actor.y + actor.height / 2) * scaleY
    );
    ctx.rotate(((actor.rotation || 0) * Math.PI) / 180);
    ctx.scale((actor.scaleX ?? 1) * scaleX, (actor.scaleY ?? 1) * scaleY);
    ctx.globalAlpha = Math.max(0, Math.min(1, actor.opacity ?? 1));
    ctx.drawImage(img, -actor.width / 2, -actor.height / 2, actor.width, actor.height);
    ctx.restore();
  }
};

const paintBackground = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  background: BackgroundSettings,
  transparent: boolean
) => {
  ctx.clearRect(0, 0, width, height);
  if (transparent) return;

  if (background.type === 'gradient3' && background.gradientColors) {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, background.gradientColors[0]);
    gradient.addColorStop(0.5, background.gradientColors[1]);
    gradient.addColorStop(1, background.gradientColors[2]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  } else if (background.color && background.color !== 'transparent') {
    ctx.fillStyle = background.color;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
  }
};

/**
 * Renders and encodes any ClipAnim ProjectData (animation, painting, or game)
 * into a playable MP4 (or WebM fallback) Blob.
 */
export const exportProjectToMp4Blob = async (
  project: ProjectData,
  options: ExportMp4Options = {}
): Promise<ExportMp4Result> => {
  const {
    quality = 'medium',
    transparent = false,
    onProgress,
    isCancelled = () => false,
  } = options;

  const baseWidth = project.canvasSize?.width || 800;
  const baseHeight = project.canvasSize?.height || 600;
  const exportWidth = Math.max(2, Math.floor(baseWidth / 2) * 2);
  const exportHeight = Math.max(2, Math.floor(baseHeight / 2) * 2);
  const scaleX = exportWidth / baseWidth;
  const scaleY = exportHeight / baseHeight;

  const fps = project.fps && project.fps > 0 ? project.fps : 12;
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

  const total = frames.length;
  const compositeFrames: { dataUrl: string; frameIndex: number; frameBg: BackgroundSettings }[] = [];

  for (let i = 0; i < total; i++) {
    if (isCancelled()) {
      throw new Error('EXPORT_CANCELLED');
    }
    const frame = frames[i];
    const dataUrl = await compositeLayers(
      frame,
      layers,
      baseWidth,
      baseHeight,
      background,
      backgroundImage,
      !transparent,
      project.layerFolders
    );
    compositeFrames.push({
      dataUrl,
      frameIndex: i,
      frameBg: frame.background || background,
    });
    onProgress?.(Math.round(((i + 1) / total) * 30));
  }

  const actorImageCache = new Map<string, HTMLImageElement | null>();

  // 1. Attempt WebCodecs + mp4-muxer with standard H.264 (AVC1) profiles
  if (typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') {
    let videoEncoder: VideoEncoder | null = null;
    let audioEncoder: AudioEncoder | null = null;

    try {
      const videoCandidates = [
        { encoderCodec: 'avc1.42e028', muxerCodec: 'avc' as const },
        { encoderCodec: 'avc1.4d0028', muxerCodec: 'avc' as const },
        { encoderCodec: 'avc1.640028', muxerCodec: 'avc' as const },
        { encoderCodec: 'avc1.42e02a', muxerCodec: 'avc' as const },
        { encoderCodec: 'avc1.4d002a', muxerCodec: 'avc' as const },
        { encoderCodec: 'avc1.64002a', muxerCodec: 'avc' as const },
        { encoderCodec: 'avc1.42e01f', muxerCodec: 'avc' as const },
        { encoderCodec: 'avc1.4d001f', muxerCodec: 'avc' as const },
        { encoderCodec: 'avc1.64001f', muxerCodec: 'avc' as const },
        { encoderCodec: 'avc1.640033', muxerCodec: 'avc' as const },
        { encoderCodec: 'avc1.420028', muxerCodec: 'avc' as const },
        { encoderCodec: 'avc1.42001f', muxerCodec: 'avc' as const },
        { encoderCodec: 'avc1.42001e', muxerCodec: 'avc' as const },
      ];

      let selectedVideo: { encoderCodec: string; muxerCodec: 'avc' } | null = null;
      for (const cand of videoCandidates) {
        try {
          const support = await VideoEncoder.isConfigSupported({
            codec: cand.encoderCodec,
            width: exportWidth,
            height: exportHeight,
            bitrate: BITRATE_MAP[quality],
            framerate: fps,
            avc: { format: 'avc' },
          });
          if (support.supported) {
            selectedVideo = cand;
            break;
          }
        } catch {
          try {
            const fallbackSupport = await VideoEncoder.isConfigSupported({
              codec: cand.encoderCodec,
              width: exportWidth,
              height: exportHeight,
              bitrate: BITRATE_MAP[quality],
              framerate: fps,
            });
            if (fallbackSupport.supported) {
              selectedVideo = cand;
              break;
            }
          } catch {
            // continue testing next candidate
          }
        }
      }

      if (selectedVideo) {
        let selectedAudio: { encoderCodec: string; muxerCodec: 'aac'; sampleRate: number } | null = null;
        if (audioTracks.length > 0 && typeof AudioEncoder !== 'undefined') {
          const audioCandidates = [
            { encoderCodec: 'mp4a.40.2', muxerCodec: 'aac' as const, sampleRate: 44100 },
            { encoderCodec: 'mp4a.40.2', muxerCodec: 'aac' as const, sampleRate: 48000 },
          ];

          for (const cand of audioCandidates) {
            try {
              const support = await AudioEncoder.isConfigSupported({
                codec: cand.encoderCodec,
                numberOfChannels: 2,
                sampleRate: cand.sampleRate,
                bitrate: 128_000,
              });
              if (support.supported) {
                selectedAudio = cand;
                break;
              }
            } catch {
              // ignore check error
            }
          }
        }

        interface RenderEntry {
          dataUrl: string;
          frameIndex: number;
          frameBg: BackgroundSettings;
          durationMicros: number;
        }

        const renderEntries: RenderEntry[] = compositeFrames.map((cf, i) => {
          const mult = frames[i]?.durationMultiplier || 1;
          const durMicros = Math.max(1, Math.round((mult * 1_000_000) / fps));
          return {
            dataUrl: cf.dataUrl,
            frameIndex: cf.frameIndex,
            frameBg: cf.frameBg,
            durationMicros: durMicros,
          };
        });

        // Ensure minimum duration of 1.0s with standard frame cadence so paintings & short clips play reliably in all media players
        const initialTotalDurationSec = renderEntries.reduce((acc, e) => acc + e.durationMicros, 0) / 1_000_000;
        if (initialTotalDurationSec < 1.0 && renderEntries.length > 0) {
          const originalEntries = [...renderEntries];
          let currentDur = initialTotalDurationSec;
          while (currentDur < 1.0) {
            for (const item of originalEntries) {
              renderEntries.push({ ...item });
              currentDur += item.durationMicros / 1_000_000;
              if (currentDur >= 1.0) break;
            }
          }
        }

        const muxer = new Mp4Muxer.Muxer({
          target: new Mp4Muxer.ArrayBufferTarget(),
          video: {
            codec: selectedVideo.muxerCodec,
            width: exportWidth,
            height: exportHeight,
            frameRate: fps,
          },
          audio: selectedAudio
            ? {
                codec: selectedAudio.muxerCodec,
                numberOfChannels: 2,
                sampleRate: selectedAudio.sampleRate,
              }
            : undefined,
          fastStart: 'in-memory',
          firstTimestampBehavior: 'offset',
        });

        const frameDurationsMap = new Map<number, number>();

        videoEncoder = new VideoEncoder({
          output: (chunk, meta) => {
            const duration =
              chunk.duration && chunk.duration > 0
                ? chunk.duration
                : frameDurationsMap.get(chunk.timestamp) || Math.round(1_000_000 / fps);

            const data = new Uint8Array(chunk.byteLength);
            chunk.copyTo(data);
            muxer.addVideoChunkRaw(data, chunk.type, chunk.timestamp, duration, meta);
          },
          error: (e) => {
            console.error('VideoEncoder error', e);
          },
        });

        videoEncoder.configure({
          codec: selectedVideo.encoderCodec,
          width: exportWidth,
          height: exportHeight,
          bitrate: BITRATE_MAP[quality],
          framerate: fps,
          avc: { format: 'avc' },
        });

        const canvas = document.createElement('canvas');
        canvas.width = exportWidth;
        canvas.height = exportHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('No context');

        let currentTimestampMicros = 0;
        const frameImgCache = new Map<string, HTMLImageElement | null>();

        for (let i = 0; i < renderEntries.length; i++) {
          if (isCancelled()) {
            throw new Error('EXPORT_CANCELLED');
          }
          const entry = renderEntries[i];
          let img = frameImgCache.get(entry.dataUrl);
          if (img === undefined) {
            img = await loadImage(entry.dataUrl);
            frameImgCache.set(entry.dataUrl, img);
          }

          paintBackground(ctx, exportWidth, exportHeight, entry.frameBg, false);
          if (img) {
            ctx.drawImage(img, 0, 0, exportWidth, exportHeight);
          }

          if (actors.length > 0) {
            await drawActorsForFrame(ctx, actors, entry.frameIndex, scaleX, scaleY, actorImageCache);
          }

          const frameTimestamp = currentTimestampMicros;
          const frameDuration = entry.durationMicros;
          frameDurationsMap.set(frameTimestamp, frameDuration);

          const frame = new VideoFrame(canvas, {
            timestamp: frameTimestamp,
            duration: frameDuration,
          });

          const isKeyFrame = i === 0 || i % Math.max(1, fps * 2) === 0;
          videoEncoder.encode(frame, { keyFrame: isKeyFrame });
          frame.close();

          currentTimestampMicros += frameDuration;
          onProgress?.(30 + Math.round(((i + 1) / renderEntries.length) * 55));
        }

        await videoEncoder.flush();

        if (selectedAudio && audioTracks.length > 0) {
          try {
            const targetSampleRate = selectedAudio.sampleRate;
            audioEncoder = new AudioEncoder({
              output: (chunk, meta) => {
                const duration =
                  chunk.duration && chunk.duration > 0
                    ? chunk.duration
                    : Math.round((1024 / targetSampleRate) * 1_000_000);
                const data = new Uint8Array(chunk.byteLength);
                chunk.copyTo(data);
                muxer.addAudioChunkRaw(data, chunk.type, chunk.timestamp, duration, meta);
              },
              error: (e) => console.error('AudioEncoder error', e),
            });

            audioEncoder.configure({
              codec: selectedAudio.encoderCodec,
              numberOfChannels: 2,
              sampleRate: selectedAudio.sampleRate,
              bitrate: 128_000,
            });

            const totalVideoDurationSec = Math.max(0.1, currentTimestampMicros / 1_000_000);
            const offlineCtx = new OfflineAudioContext(
              2,
              Math.max(1, Math.ceil(totalVideoDurationSec * targetSampleRate)),
              targetSampleRate
            );

            for (const track of audioTracks) {
              try {
                const response = await fetch(track.url);
                const arrayBuffer = await response.arrayBuffer();
                const audioBuffer = await offlineCtx.decodeAudioData(arrayBuffer);

                const source = offlineCtx.createBufferSource();
                source.buffer = audioBuffer;

                const gainNode = offlineCtx.createGain();
                gainNode.gain.value = track.volume;

                if ((track.fadeIn ?? 0) > 0) {
                  gainNode.gain.setValueAtTime(0, track.startTime);
                  gainNode.gain.linearRampToValueAtTime(track.volume, track.startTime + (track.fadeIn ?? 0));
                }
                if ((track.fadeOut ?? 0) > 0) {
                  gainNode.gain.setValueAtTime(track.volume, track.startTime + track.duration - (track.fadeOut ?? 0));
                  gainNode.gain.linearRampToValueAtTime(0, track.startTime + track.duration);
                }

                source.connect(gainNode);
                gainNode.connect(offlineCtx.destination);

                const safeOffset = Math.max(0, Math.min(audioBuffer.duration - 0.01, track.offset || 0));
                const safeDuration = Math.min(track.duration, audioBuffer.duration - safeOffset);
                if (safeDuration > 0) {
                  source.start(track.startTime, safeOffset, safeDuration);
                }
              } catch (e) {
                console.warn('Track audio decoding error:', e);
              }
            }

            const renderedBuffer = await offlineCtx.startRendering();
            const channelData0 = renderedBuffer.getChannelData(0);
            const channelData1 =
              renderedBuffer.numberOfChannels > 1 ? renderedBuffer.getChannelData(1) : channelData0;

            const bufferSize = 1024 * 4;
            for (let i = 0; i < renderedBuffer.length; i += bufferSize) {
              const size = Math.min(bufferSize, renderedBuffer.length - i);
              const planarData = new Float32Array(size * 2);
              planarData.set(channelData0.subarray(i, i + size), 0);
              planarData.set(channelData1.subarray(i, i + size), size);

              const audioData = new AudioData({
                format: 'f32-planar',
                sampleRate: targetSampleRate,
                numberOfFrames: size,
                numberOfChannels: 2,
                timestamp: Math.round((i / targetSampleRate) * 1_000_000),
                data: planarData,
              });
              audioEncoder.encode(audioData);
              audioData.close();
            }
            await audioEncoder.flush();
          } catch (audioErr) {
            console.warn('Audio processing encountered an issue, continuing video finalization:', audioErr);
          }
        }

        onProgress?.(95);
        muxer.finalize();

        const { buffer } = muxer.target;
        if (buffer && buffer.byteLength > 1000) {
          onProgress?.(100);
          return {
            blob: new Blob([buffer], { type: 'video/mp4' }),
            ext: 'mp4',
          };
        }
        throw new Error('Muxed MP4 output buffer was empty');
      }
    } catch (webcodecsError: any) {
      if (webcodecsError?.message === 'EXPORT_CANCELLED') {
        throw webcodecsError;
      }
      console.warn('WebCodecs MP4 export failed, falling back to MediaRecorder:', webcodecsError);
    } finally {
      try {
        if (videoEncoder && videoEncoder.state !== 'closed') videoEncoder.close();
      } catch {
        // ignore close error
      }
      try {
        if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
      } catch {
        // ignore close error
      }
    }
  }

  // 2. Universal Fallback using MediaRecorder
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = exportWidth;
  exportCanvas.height = exportHeight;
  const ctx = exportCanvas.getContext('2d');
  if (!ctx) throw new Error('Could not create canvas context');

  const stream = exportCanvas.captureStream(fps);
  let audioContext: AudioContext | null = null;
  let destination: MediaStreamAudioDestinationNode | null = null;

  if (audioTracks.length > 0) {
    audioContext = new AudioContext();
    destination = audioContext.createMediaStreamDestination();
    const audioTrack = destination.stream.getAudioTracks()[0];
    if (audioTrack) {
      stream.addTrack(audioTrack);
    }
  }

  const mp4MimeTypes = [
    'video/mp4;codecs=avc1',
    'video/mp4;codecs=avc1.42001e',
    'video/mp4;codecs=avc1.4d401f',
    'video/mp4;codecs=h264',
    'video/mp4',
  ];

  const supportedMp4Mime = mp4MimeTypes.find(
    (type) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)
  );
  const selectedMimeType = supportedMp4Mime || 'video/webm;codecs=vp9';
  const isRealMp4 = Boolean(supportedMp4Mime);
  const ext: 'mp4' | 'webm' = isRealMp4 ? 'mp4' : 'webm';
  const blobMimeType = isRealMp4 ? 'video/mp4' : 'video/webm';

  const mediaRecorder = new MediaRecorder(stream, {
    mimeType: selectedMimeType,
    videoBitsPerSecond: BITRATE_MAP[quality],
  });

  const chunks: BlobPart[] = [];
  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const stoppedPromise = new Promise<Blob>((resolve) => {
    mediaRecorder.onstop = () => {
      resolve(new Blob(chunks, { type: blobMimeType }));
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
          console.error('Audio mixing error in MP4 fallback', e);
        }
      }
    }

    for (let i = 0; i < compositeFrames.length; i++) {
      if (isCancelled()) {
        mediaRecorder.stop();
        throw new Error('EXPORT_CANCELLED');
      }
      const cf = compositeFrames[i];
      const img = await loadImage(cf.dataUrl);

      paintBackground(ctx, exportWidth, exportHeight, cf.frameBg, transparent);
      if (img) {
        ctx.drawImage(img, 0, 0, exportWidth, exportHeight);
      }
      if (actors.length > 0) {
        await drawActorsForFrame(ctx, actors, cf.frameIndex, scaleX, scaleY, actorImageCache);
      }

      const mult = frames[i]?.durationMultiplier || 1;
      await new Promise((r) => setTimeout(r, Math.max(1000 / fps, (mult * 1000) / fps)));
      onProgress?.(30 + Math.round(((i + 1) / total) * 65));
    }

    // Pad short clips to >= 1s
    const approxDur = frames.reduce((acc, f) => acc + (f.durationMultiplier || 1) / fps, 0);
    if (approxDur < 1.0) {
      await new Promise((r) => setTimeout(r, Math.round((1.0 - approxDur) * 1000)));
    } else {
      await new Promise((r) => setTimeout(r, 200));
    }

    mediaRecorder.stop();
    const blob = await stoppedPromise;
    onProgress?.(100);
    return { blob, ext };
  } finally {
    if (audioContext && audioContext.state !== 'closed') {
      audioContext.close().catch(() => {});
    }
  }
};
