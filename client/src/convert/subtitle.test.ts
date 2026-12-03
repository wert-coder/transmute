import { describe, expect, it } from 'vitest';
import type { ConvertContext } from './types';
import { subtitleConverter } from './converters/subtitle';

async function convert(text: string, from: string, to: string): Promise<string> {
  const ctx: ConvertContext = {
    file: new File([text], `captions.${from}`, { type: 'text/plain' }),
    from,
    to,
    options: {},
    onProgress: () => {},
    signal: new AbortController().signal,
    log: () => {},
  };
  const result = await subtitleConverter.run(ctx);
  expect(result.filename).toBe(`captions.${to}`);
  return result.blob.text();
}

const SRT = `1
00:00:01,250 --> 00:00:03,500
Hello <i>world</i>

2
00:00:04,000 --> 00:00:06,000
Second cue
`;

const VTT = `WEBVTT

00:00:01.250 --> 00:00:03.500
Hello world

00:00:04.000 --> 00:00:06.000
Second cue
`;

describe('subtitle converter', () => {
  it('converts SRT to WebVTT with decimal timestamps', async () => {
    const output = await convert(SRT, 'srt', 'vtt');
    expect(output.startsWith('WEBVTT\n\n')).toBe(true);
    expect(output).toContain('00:00:01.250 --> 00:00:03.500');
    expect(output).toContain('Hello <i>world</i>');
    expect(output).not.toContain('1\n00:00:01,250');
  });

  it('converts WebVTT to SRT', async () => {
    const output = await convert(VTT, 'vtt', 'srt');
    expect(output).toContain('1\n00:00:01,250 --> 00:00:03,500\nHello world');
    expect(output).toContain('2\n00:00:04,000 --> 00:00:06,000\nSecond cue');
  });

  it('converts ASS dialogue to SRT and strips override tags', async () => {
    const ass = `[Script Info]
Title: Example

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
Dialogue: 0,0:00:01.25,0:00:03.50,Default,,0,0,0,,{\\i1}Hello{\\i0}\\Nworld
Dialogue: 0,0:00:04.00,0:00:06.00,Default,,0,0,0,,Second cue
`;
    const output = await convert(ass, 'ass', 'srt');
    expect(output).toContain('1\n00:00:01,250 --> 00:00:03,500\nHello\nworld');
    expect(output).toContain('2\n00:00:04,000 --> 00:00:06,000\nSecond cue');
  });

  it('parses WebVTT timestamps without an hours component', async () => {
    const shortVtt = `WEBVTT

01:02.500 --> 01:04.250
Short form
`;
    const output = await convert(shortVtt, 'vtt', 'srt');
    expect(output).toContain('00:01:02,500 --> 00:01:04,250');
  });

  it('rejects files with no cues', async () => {
    await expect(convert('not a subtitle file', 'srt', 'vtt')).rejects.toThrow(
      /No subtitle cues/,
    );
  });
});
