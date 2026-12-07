import { assertNotAborted } from '../errors';
import { gunzipSync } from 'fflate';

type FFmpegInstance = import('@ffmpeg/ffmpeg').FFmpeg;

let instance: FFmpegInstance | null = null;
let loading: Promise<FFmpegInstance> | null = null;
let progressHandler: ((value: number) => void) | null = null;
let logLines: string[] = [];

function coreBase(): string {
  return `${import.meta.env.BASE_URL}ffmpeg/`;
}

async function createInstance(): Promise<FFmpegInstance> {
  const { FFmpeg } = await import('@ffmpeg/ffmpeg');
  const ffmpeg = new FFmpeg();
  ffmpeg.on('log', ({ message }) => {
    logLines.push(message);
    if (logLines.length > 40) logLines.shift();
  });
  ffmpeg.on('progress', ({ progress }) => {
    if (progressHandler && Number.isFinite(progress)) {
      progressHandler(Math.max(0, Math.min(0.995, progress)));
    }
  });
  return ffmpeg;
}

async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const gzipped = bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (!gzipped) return bytes;
  if (typeof DecompressionStream !== 'undefined') {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  return gunzipSync(bytes);
}

/**
 * The core is shipped gzipped so every file stays under Cloudflare Pages' 25 MiB limit.
 * A raw .wasm is still accepted as a fallback for older local builds.
 */
async function fetchWasm(): Promise<Uint8Array> {
  const compressed = await fetch(`${coreBase()}ffmpeg-core.wasm.gz`);
  if (compressed.ok) {
    return inflate(new Uint8Array(await compressed.arrayBuffer()));
  }
  const raw = await fetch(`${coreBase()}ffmpeg-core.wasm`);
  if (!raw.ok) {
    throw new Error('The local ffmpeg engine files are missing from this deployment.');
  }
  return new Uint8Array(await raw.arrayBuffer());
}

async function loadInstance(): Promise<FFmpegInstance> {
  if (instance?.loaded) return instance;

  const fresh = await createInstance();
  const coreURL = `${coreBase()}ffmpeg-core.js`;
  let wasmURL = '';
  try {
    wasmURL = URL.createObjectURL(
      new Blob([await fetchWasm() as BlobPart], { type: 'application/wasm' }),
    );
    await fresh.load({ coreURL, wasmURL });
  } catch (error) {
    fresh.terminate();
    throw new Error(
      `The media engine could not start. ${(error as Error).message || ''} Try Chrome, Edge or Brave, and check that the app is served over http(s).`,
    );
  } finally {
    if (wasmURL) URL.revokeObjectURL(wasmURL);
  }
  instance = fresh;
  return fresh;
}

async function engine(): Promise<FFmpegInstance> {
  if (!loading) {
    loading = loadInstance().finally(() => {
      loading = null;
    });
  }
  return loading;
}

function resetEngine(): void {
  try {
    instance?.terminate();
  } catch {
    /* ignore */
  }
  instance = null;
  progressHandler = null;
}

export interface MediaRunOptions {
  file: Blob;
  inputName: string;
  outputName: string;
  args: string[];
  onProgress?: (value: number) => void;
  onLog?: (line: string) => void;
  signal?: AbortSignal;
}

export async function runFfmpeg(options: MediaRunOptions): Promise<Uint8Array> {
  if (options.signal) assertNotAborted(options.signal);
  logLines = [];
  const ffmpeg = await engine();
  if (options.signal) assertNotAborted(options.signal);

  progressHandler = options.onProgress ?? null;
  options.onProgress?.(0.01);

  const input = new Uint8Array(await options.file.arrayBuffer());
  await ffmpeg.writeFile(options.inputName, input);

  const abort = new Promise<never>((_, reject) => {
    options.signal?.addEventListener(
      'abort',
      () => {
        resetEngine();
        reject(new DOMException('Conversion cancelled', 'AbortError'));
      },
      { once: true },
    );
  });

  try {
    const command = ['-hide_banner', '-i', options.inputName, ...options.args, options.outputName];
    const code = await Promise.race([ffmpeg.exec(command), abort]);
    if (code !== 0) {
      throw new Error('This media file could not be converted.');
    }
    const output = await ffmpeg.readFile(options.outputName);
    if (!(output instanceof Uint8Array) || !output.length) {
      throw new Error('The media engine produced an empty file.');
    }
    options.onProgress?.(1);
    return output;
  } catch (error) {
    // A crashed or failed ffmpeg run can leave the worker unusable, so the
    // next attempt starts from a fresh engine instead of failing every time.
    resetEngine();
    if (!(error instanceof DOMException && error.name === 'AbortError')) {
      console.error('[ffmpeg] conversion failed', logLines.join('\n'), error);
    }
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string' && error
          ? error
          : 'Media conversion failed.';
    const detail = logLines
      .filter((line) =>
        /error|invalid|unknown encoder|unsupported|not supported|unable|could not|no such file/i.test(
          line,
        ),
      )
      .slice(-1)[0]
      ?.replace(/^input\.[a-z0-9]+:\s*/i, '');
    throw new Error(detail && !message.includes(detail) ? `${message} ${detail}` : message);
  } finally {
    progressHandler = null;
    try {
      await ffmpeg.deleteFile(options.inputName);
      await ffmpeg.deleteFile(options.outputName);
    } catch {
      /* files may not exist after a failure */
    }
    options.onLog?.(logLines.slice(-1)[0] || '');
  }
}

export function mediaEngineIsWarm(): boolean {
  return Boolean(instance?.loaded);
}
