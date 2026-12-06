export type Category =
  | 'image'
  | 'document'
  | 'data'
  | 'audio'
  | 'video'
  | 'ebook'
  | 'subtitle';

export type OptionValue = string | number | boolean;
export type OptionValues = Record<string, OptionValue>;

export interface Format {
  ext: string;
  label: string;
  category: Category;
  mime: string;
  note?: string;
}

export interface OptionChoice {
  value: string;
  label: string;
  hint?: string;
}

export interface OptionDef {
  key: string;
  label: string;
  group: string;
  type: 'select' | 'toggle' | 'number' | 'text';
  default: OptionValue;
  /** Render text inputs as a masked password field. */
  secret?: boolean;
  choices?: OptionChoice[];
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  placeholder?: string;
  help?: string;
}

export interface ConvertContext {
  file: File;
  from: string;
  to: string;
  options: OptionValues;
  onProgress: (value: number) => void;
  signal: AbortSignal;
  log: (message: string, progress?: number) => void;
}

export interface ConvertResult {
  blob: Blob;
  filename: string;
  notes?: string[];
}

export interface Converter {
  id: string;
  label: string;
  engine: string;
  category: Category;
  from: string[];
  to: string[];
  options: string[];
  /** Optional runtime gate, evaluated when the matrix is built. */
  available?: () => boolean;
  unavailableReason?: string;
  run: (ctx: ConvertContext) => Promise<ConvertResult>;
}

export interface Edge {
  from: string;
  to: string;
  converterId: string;
  converterLabel: string;
  engine: string;
  category: Category;
  options: OptionDef[];
  available: boolean;
  unavailableReason?: string;
}

export interface Matrix {
  formats: Format[];
  edges: Edge[];
  converters: Array<{
    id: string;
    label: string;
    engine: string;
    category: Category;
    from: string[];
    to: string[];
    available: boolean;
    unavailableReason?: string;
  }>;
  generatedAt: string;
}

export type ItemStatus =
  | 'ready'
  | 'queued'
  | 'working'
  | 'done'
  | 'error'
  | 'cancelled';

export interface ConversionItem {
  id: string;
  file: File;
  from: string;
  target: string;
  status: ItemStatus;
  progress: number;
  message?: string;
  error?: string;
  notes?: string[];
  result?: ConvertResult;
  durationMs?: number;
  startedAt?: number;
}
