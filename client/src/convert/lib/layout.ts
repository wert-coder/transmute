import type { OptionValues } from '../types';
import { stringOption } from '../options';

export interface PageLayout {
  pageSize: string;
  orientation: string;
  margin: string;
}

export function canonicalLayout(options: OptionValues, sizeKey = 'pageSize'): PageLayout {
  return {
    pageSize: stringOption(options, sizeKey) || 'a4',
    orientation: stringOption(options, 'orientation') || 'auto',
    margin: stringOption(options, 'margin') || 'normal',
  };
}
