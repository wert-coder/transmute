import type { ConvertContext } from '../types';
import { readTextSmart, replaceExtension } from '../lib/files';

interface Cue {
  start: number;
  end: number;
  text: string;
}

function parseTimestamp(value: string): number {
  // WebVTT allows both HH:MM:SS.mmm and MM:SS.mmm.
  const match = value.trim().match(/^(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{1,3})/);
  if (!match) return 0;
  const ms = Number(match[4].padEnd(3, '0').slice(0, 3));
  return (
    (match[1] ? Number(match[1]) : 0) * 3600000 +
    Number(match[2]) * 60000 +
    Number(match[3]) * 1000 +
    ms
  );
}

function formatSrtTime(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const hours = Math.floor(total / 3600000);
  const minutes = Math.floor((total % 3600000) / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
}

function formatVttTime(ms: number): string {
  return formatSrtTime(ms).replace(',', '.');
}

function formatAssTime(ms: number): string {
  const total = Math.max(0, Math.round(ms));
  const hours = Math.floor(total / 3600000);
  const minutes = Math.floor((total % 3600000) / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const centis = Math.floor((total % 1000) / 10);
  return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

function parseSrt(text: string): Cue[] {
  const blocks = text.replace(/\r\n?/g, '\n').trim().split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n');
    const timeIndex = lines.findIndex((line) => line.includes('-->'));
    if (timeIndex < 0) continue;
    const [start, end] = lines[timeIndex].split('-->');
    const body = lines
      .slice(timeIndex + 1)
      .join('\n')
      .trim();
    if (!body) continue;
    cues.push({ start: parseTimestamp(start), end: parseTimestamp(end), text: body });
  }
  return cues;
}

function parseVtt(text: string): Cue[] {
  const clean = text.replace(/\r\n?/g, '\n').replace(/^WEBVTT[^\n]*\n/, '');
  return parseSrt(clean);
}

function parseAss(text: string): Cue[] {
  const cues: Cue[] = [];
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  for (const line of lines) {
    if (!line.toLowerCase().startsWith('dialogue:')) continue;
    const parts = line.slice(line.indexOf(':') + 1).split(',');
    if (parts.length < 10) continue;
    const start = parseTimestamp(parts[1]);
    const end = parseTimestamp(parts[2]);
    const body = parts.slice(9).join(',');
    const clean = body
      .replace(/\{[^}]*\}/g, '')
      .replace(/\\[Nn]/g, '\n')
      .replace(/\\h/g, ' ')
      .replace(/\\[^Nn]/g, '')
      .trim();
    if (clean) cues.push({ start, end, text: clean });
  }
  return cues;
}

function serializeSrt(cues: Cue[]): string {
  return cues
    .map(
      (cue, index) =>
        `${index + 1}\n${formatSrtTime(cue.start)} --> ${formatSrtTime(cue.end)}\n${cue.text}\n`,
    )
    .join('\n');
}

function serializeVtt(cues: Cue[]): string {
  return `WEBVTT\n\n${cues
    .map((cue) => `${formatVttTime(cue.start)} --> ${formatVttTime(cue.end)}\n${cue.text}\n`)
    .join('\n')}`;
}

function serializeAss(cues: Cue[]): string {
  const header = `[Script Info]
Title: Transmute subtitles
ScriptType: v4.00+
WrapStyle: 0
ScaledBorderAndShadow: yes
PlayResX: 1920
PlayResY: 1080

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,48,&H00FFFFFF,&H000000FF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,2,0,2,20,20,20,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const body = cues
    .map((cue) => {
      const text = cue.text
        .replace(/\r\n?/g, '\n')
        .replaceAll('{', '(')
        .replaceAll('}', ')')
        .replace(/\n/g, '\\N');
      return `Dialogue: 0,${formatAssTime(cue.start)},${formatAssTime(cue.end)},Default,,0,0,0,,${text}`;
    })
    .join('\n');
  return `${header}${body}\n`;
}

export const subtitleConverter = {
  id: 'subtitle-transform',
  label: 'Subtitle converter',
  engine: 'Browser',
  category: 'subtitle' as const,
  from: ['srt', 'vtt', 'ass'],
  to: ['srt', 'vtt', 'ass'],
  options: [],
  async run(ctx: ConvertContext) {
    const { file, from, to, onProgress, signal } = ctx;
    onProgress(0.1);
    const text = await readTextSmart(file);
    if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
    let cues: Cue[];
    if (from === 'srt') cues = parseSrt(text);
    else if (from === 'vtt') cues = parseVtt(text);
    else cues = parseAss(text);
    if (!cues.length) throw new Error('No subtitle cues were found in this file.');
    onProgress(0.6);
    const output = to === 'srt' ? serializeSrt(cues) : to === 'vtt' ? serializeVtt(cues) : serializeAss(cues);
    onProgress(1);
    return {
      blob: new Blob([output], {
        type: to === 'srt' ? 'application/x-subrip' : to === 'vtt' ? 'text/vtt' : 'text/x-ssa',
      }),
      filename: replaceExtension(file.name, to),
      notes: [
        `${cues.length} cues converted.`,
        ...(to === 'ass' || from === 'ass' ? ['Styling and positioning are simplified.'] : []),
      ],
    };
  },
};
