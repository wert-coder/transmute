import type { ConversionItem, OptionValues } from './types';
import { friendlyError } from './errors';
import { converterById, edgeFor } from './registry';
import { isAbortError, uniqueFilename } from './lib/files';

export interface RunnerHooks {
  onUpdate: (item: ConversionItem) => void;
  onBatchProgress?: (done: number, total: number) => void;
}

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export class ConversionRunner {
  private running = false;
  private cancelled = false;
  private controller: AbortController | null = null;
  private hooks: RunnerHooks;

  constructor(hooks: RunnerHooks) {
    this.hooks = hooks;
  }

  get isRunning(): boolean {
    return this.running;
  }

  async run(
    items: ConversionItem[],
    options: OptionValues,
    reservedNames: Iterable<string> = [],
  ): Promise<void> {
    if (this.running) return;
    this.running = true;
    this.cancelled = false;
    const usedNames = new Set<string>();
    for (const name of reservedNames) {
      if (name) usedNames.add(name);
    }
    let completed = 0;

    try {
      for (const item of items) {
        if (item.status === 'done') {
          if (item.result?.filename) usedNames.add(item.result.filename);
          completed += 1;
          continue;
        }
        if (this.cancelled) {
          item.status = 'cancelled';
          item.progress = 0;
          item.error = undefined;
          this.hooks.onUpdate(item);
          completed += 1;
          this.hooks.onBatchProgress?.(completed, items.length);
          continue;
        }

        const edge = edgeFor(item.from, item.target);
        if (!edge) {
          item.status = 'error';
          item.error = `No converter handles ${item.from.toUpperCase()} to ${item.target.toUpperCase()} yet.`;
          this.hooks.onUpdate(item);
          completed += 1;
          this.hooks.onBatchProgress?.(completed, items.length);
          continue;
        }
        const converter = converterById(edge.converterId);
        if (!converter) {
          item.status = 'error';
          item.error = 'The converter for this pair is missing from this build.';
          this.hooks.onUpdate(item);
          completed += 1;
          this.hooks.onBatchProgress?.(completed, items.length);
          continue;
        }

        this.controller = new AbortController();
        const started = now();
        item.status = 'working';
        item.progress = 0;
        item.error = undefined;
        item.notes = undefined;
        item.startedAt = Date.now();
        item.message = 'Preparing…';
        this.hooks.onUpdate(item);

        try {
          const result = await converter.run({
            file: item.file,
            from: item.from,
            to: item.target,
            options,
            signal: this.controller.signal,
            onProgress: (value) => {
              const next = Math.max(0, Math.min(1, value));
              if (next - item.progress >= 0.01 || next >= 1) {
                item.progress = next;
                this.hooks.onUpdate(item);
              }
            },
            log: (message, progress) => {
              item.message = message;
              if (typeof progress === 'number') item.progress = Math.max(item.progress, progress);
              this.hooks.onUpdate(item);
            },
          });

          if (this.cancelled || this.controller.signal.aborted) {
            item.status = 'cancelled';
            item.progress = 0;
            item.message = undefined;
          } else {
            item.result = {
              ...result,
              filename: uniqueFilename(result.filename, usedNames),
            };
            item.notes = result.notes;
            item.status = 'done';
            item.progress = 1;
            item.message = undefined;
          }
        } catch (error) {
          if (this.cancelled || isAbortError(error) || this.controller.signal.aborted) {
            item.status = 'cancelled';
            item.progress = 0;
            item.message = undefined;
          } else {
            item.status = 'error';
            item.error = friendlyError(error);
            item.message = undefined;
          }
        } finally {
          item.durationMs = Math.max(1, Math.round(now() - started));
          this.controller = null;
          this.hooks.onUpdate(item);
        }

        completed += 1;
        this.hooks.onBatchProgress?.(completed, items.length);
        await new Promise((resolve) => window.setTimeout(resolve, 30));
      }
    } finally {
      this.running = false;
      this.controller = null;
    }
  }

  cancel(): void {
    this.cancelled = true;
    this.controller?.abort();
  }
}
