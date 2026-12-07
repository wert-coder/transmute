import type { ConvertContext } from '../types';
import { stringOption } from '../options';
import { runFfmpeg } from '../lib/ffmpeg';
import { replaceExtension, bytesToBlob } from '../lib/files';

const AUDIO = ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus', 'aiff'];
const VIDEO = ['mp4', 'webm', 'mov', 'mkv', 'avi', 'm4v'];

function mimeFor(ext: string): string {
  const map: Record<string, string> = {
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    flac: 'audio/flac',
    m4a: 'audio/mp4',
    aac: 'audio/aac',
    opus: 'audio/opus',
    aiff: 'audio/aiff',
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    mkv: 'video/x-matroska',
    avi: 'video/x-msvideo',
    m4v: 'video/x-m4v',
    gif: 'image/gif',
  };
  return map[ext] || 'application/octet-stream';
}

function bitrate(options: ConvertContext['options']): string {
  return `${stringOption(options, 'audioBitrate') || '192'}k`;
}

function quality(options: ConvertContext['options']): { crf: string; label: string } {
  switch (stringOption(options, 'mediaQuality')) {
    case 'high':
      return { crf: '20', label: 'high' };
    case 'small':
      return { crf: '32', label: 'small' };
    default:
      return { crf: '26', label: 'balanced' };
  }
}

function audioArgs(target: string, options: ConvertContext['options']): string[] {
  const rate = bitrate(options);
  switch (target) {
    case 'mp3':
      return ['-vn', '-c:a', 'libmp3lame', '-b:a', rate];
    case 'wav':
      return ['-vn', '-c:a', 'pcm_s16le'];
    case 'ogg':
      return ['-vn', '-c:a', 'libvorbis', '-q:a', '5'];
    case 'flac':
      return ['-vn', '-c:a', 'flac'];
    case 'm4a':
      return ['-vn', '-c:a', 'aac', '-b:a', rate];
    case 'aac':
      return ['-vn', '-c:a', 'aac', '-b:a', rate];
    case 'opus':
      return ['-vn', '-c:a', 'libopus', '-b:a', rate];
    case 'aiff':
      return ['-vn', '-c:a', 'pcm_s16be'];
    default:
      throw new Error(`Unsupported audio target: ${target}`);
  }
}

function heightFor(options: ConvertContext['options']): number | null {
  switch (stringOption(options, 'resolution')) {
    case '1080':
      return 1080;
    case '720':
      return 720;
    case '480':
      return 480;
    default:
      return null;
  }
}

export function videoArgs(
  target: string,
  options: ConvertContext['options'],
  fromGif: boolean,
): { args: string[]; label: string } {
  const { crf, label } = quality(options);
  const rate = bitrate(options);
  const height = heightFor(options);
  // H.264 and VP8 use 4:2:0 chroma, which needs even dimensions. Source
  // video and GIFs are often odd-sized, so round up when no height is set.
  const scale = [
    '-vf',
    height ? `scale=-2:${height}` : 'scale=ceil(iw/2)*2:ceil(ih/2)*2',
  ];
  const noAudio = fromGif ? ['-an'] : [];
  const audioCodec = fromGif ? [] : ['-c:a', 'aac', '-b:a', rate];

  if (target === 'gif') {
    const gifHeight = height || 480;
    const fps = stringOption(options, 'gifFps') || '15';
    return {
      args: [
        '-vf',
        `fps=${fps},scale=-1:${gifHeight}:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=256[p];[s1][p]paletteuse=dither=bayer`,
        '-loop',
        '0',
      ],
      label: `${fps} fps`,
    };
  }

  if (target === 'mp4' || target === 'm4v' || target === 'mov' || target === 'mkv') {
    return {
      args: [
        ...scale,
        ...noAudio,
        '-c:v',
        'libx264',
        '-preset',
        'veryfast',
        '-crf',
        crf,
        '-pix_fmt',
        'yuv420p',
        ...audioCodec,
        '-movflags',
        '+faststart',
      ],
      label,
    };
  }
  if (target === 'webm') {
    return {
      args: [
        ...scale,
        ...noAudio,
        '-c:v',
        'libvpx',
        '-crf',
        crf,
        '-b:v',
        '0',
        '-pix_fmt',
        'yuv420p',
        ...(fromGif ? [] : ['-c:a', 'libopus', '-b:a', rate]),
      ],
      label,
    };
  }
  if (target === 'avi') {
    return {
      args: [
        ...scale,
        ...noAudio,
        '-c:v',
        'mpeg4',
        '-q:v',
        '4',
        '-pix_fmt',
        'yuv420p',
        ...(fromGif ? [] : ['-c:a', 'libmp3lame', '-b:a', rate]),
      ],
      label,
    };
  }
  throw new Error(`Unsupported video target: ${target}`);
}

async function convertMedia(ctx: ConvertContext, kind: 'audio' | 'video' | 'extract'): Promise<{
  blob: Blob;
  filename: string;
  notes: string[];
}> {
  const { file, from, to, options, onProgress, signal, log } = ctx;
  const notes: string[] = [];
  log('Loading the media engine. First use fetches the local ffmpeg.wasm core.', 0.01);
  const inputName = `input.${from}`;
  const outputName = `output.${to}`;
  let args: string[];

  if (kind === 'audio') {
    args = audioArgs(to, options);
  } else if (kind === 'extract') {
    args = audioArgs(to, options);
    notes.push('Audio was extracted; video is not included.');
  } else {
    const result = videoArgs(to, options, from === 'gif');
    args = result.args;
    if (to !== 'gif') notes.push(`Video preset: ${result.label}.`);
  }

  const bytes = await runFfmpeg({
    file,
    inputName,
    outputName,
    args,
    signal,
    onProgress: (value) => onProgress(0.05 + value * 0.93),
    onLog: (line) => {
      if (line) log(line.slice(0, 120), 0.5);
    },
  });

  notes.push('Processed entirely in this tab by ffmpeg.wasm; large files can take a while.');
  onProgress(1);
  return {
    blob: bytesToBlob(bytes, mimeFor(to)),
    filename: replaceExtension(file.name, to),
    notes,
  };
}

export const audioConverter = {
  id: 'audio-convert',
  label: 'Audio converter',
  engine: 'ffmpeg.wasm',
  category: 'audio' as const,
  from: AUDIO,
  to: AUDIO,
  options: ['mediaQuality', 'audioBitrate'],
  async run(ctx: ConvertContext) {
    return convertMedia(ctx, 'audio');
  },
};

export const videoConverter = {
  id: 'video-convert',
  label: 'Video converter',
  engine: 'ffmpeg.wasm',
  category: 'video' as const,
  from: [...VIDEO, 'gif'],
  to: [...VIDEO, 'gif'],
  options: ['mediaQuality', 'resolution', 'gifFps', 'audioBitrate'],
  async run(ctx: ConvertContext) {
    return convertMedia(ctx, 'video');
  },
};

export const videoToAudio = {
  id: 'video-audio',
  label: 'Extract audio',
  engine: 'ffmpeg.wasm',
  category: 'video' as const,
  from: VIDEO,
  to: AUDIO,
  options: ['audioBitrate'],
  async run(ctx: ConvertContext) {
    return convertMedia(ctx, 'extract');
  },
};
