import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildMatrix, matrixAsText } from '../client/src/convert/registry';

const root = process.cwd();

describe('conversion matrix', () => {
  it('has a broad, connected set of converters', () => {
    const matrix = buildMatrix(true);
    expect(matrix.edges.length).toBeGreaterThan(120);
    expect(new Set(matrix.edges.map((edge) => edge.from)).size).toBeGreaterThan(25);
    expect(new Set(matrix.edges.map((edge) => edge.to)).size).toBeGreaterThan(15);
    for (const edge of matrix.edges) {
      expect(edge.from).not.toBe(edge.to);
      expect(edge.options.every((option) => option.key)).toBe(true);
    }
  });

  it('can write docs/MATRIX.md on demand', async () => {
    if (process.env.WRITE_MATRIX !== '1') return;
    const matrix = buildMatrix(true);
    const text = `${matrixAsText()}\n\n## Converters\n\n${matrix.converters
      .map(
        (converter) =>
          `- **${converter.label}** (\`${converter.id}\`, ${converter.engine}): ${converter.from.join(', ')} → ${converter.to.join(', ')}${converter.available ? '' : ' — unavailable in this runtime'}`,
      )
      .join('\n')}\n`;
    await mkdir(join(root, 'docs'), { recursive: true });
    await writeFile(join(root, 'docs/MATRIX.md'), text, 'utf8');
  });
});
