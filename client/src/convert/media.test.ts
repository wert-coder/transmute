import { describe, expect, it } from 'vitest';
import { videoArgs } from './converters/media';
import { defaultOptions } from './options';

describe('media conversion arguments', () => {
  it('encodes WebM with VP8 for the in-browser engine', () => {
    const { args } = videoArgs('webm', defaultOptions(), false);
    expect(args).toContain('libvpx');
    expect(args).not.toContain('libvpx-vp9');
    expect(args).toContain('libopus');
  });

  it('uses H.264 and fast start for the MP4 family', () => {
    for (const target of ['mp4', 'm4v', 'mov', 'mkv']) {
      const { args } = videoArgs(target, defaultOptions(), false);
      expect(args).toContain('libx264');
      expect(args).toContain('+faststart');
    }
  });

  it('rounds odd source dimensions up to an even size', () => {
    const { args } = videoArgs('mp4', defaultOptions(), false);
    expect(args).toContain('scale=ceil(iw/2)*2:ceil(ih/2)*2');
  });

  it('uses the requested height with an even width', () => {
    const options = { ...defaultOptions(), resolution: '720' };
    expect(videoArgs('mp4', options, false).args).toContain('scale=-2:720');
  });

  it('drops audio when the source is a GIF', () => {
    const args = videoArgs('mp4', defaultOptions(), true).args;
    expect(args).toContain('-an');
    expect(args).not.toContain('-c:a');
    expect(videoArgs('mp4', defaultOptions(), false).args).toContain('-c:a');
  });

  it('flattens alpha for VP8 and MPEG-4 output', () => {
    for (const target of ['webm', 'avi']) {
      const { args } = videoArgs(target, defaultOptions(), true);
      expect(args).toContain('yuv420p');
    }
  });

  it('builds the GIF filter from the chosen frame rate and height', () => {
    const options = { ...defaultOptions(), gifFps: '24', resolution: '720' };
    const { args, label } = videoArgs('gif', options, false);
    expect(args.join(' ')).toContain('fps=24');
    expect(args.join(' ')).toContain('scale=-1:720');
    expect(label).toBe('24 fps');
  });

  it('rejects unknown targets', () => {
    expect(() => videoArgs('bogus', defaultOptions(), false)).toThrow(/Unsupported video target/);
  });
});
