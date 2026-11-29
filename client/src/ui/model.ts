import type { ConversionItem } from '../convert/types';

export interface WorkItem extends ConversionItem {
  warning?: string;
}

export type View = 'convert' | 'tools' | 'help';

export type PdfTool = 'merge' | 'split' | 'rotate';

export type NoticeTone = 'info' | 'warning' | 'error' | 'success';

export interface Notice {
  id: string;
  tone: NoticeTone;
  text: string;
}
