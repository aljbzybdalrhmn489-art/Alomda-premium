import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';

export interface Wordmark {
  /** The merchant chose the typographic wordmark over the logo. */
  enabled: boolean;
  text: string;
  latin: string;
  tagline: string;
  /** The store's own logo as a small emblem above the typographic name. */
  emblem?: string;
}

const settingText = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/**
 * The header's brand settings (`header_wordmark*` in `twilight.json`), shared by
 * the header bar and the phone menu drawer so the two always show the same brand.
 */
export function useWordmark(): Wordmark {
  const { theme, store } = useTwilight();
  const s = theme?.settings as
    | {
        header_wordmark?: boolean;
        header_wordmark_text?: unknown;
        header_wordmark_latin?: unknown;
        header_wordmark_tagline?: unknown;
        header_wordmark_show_logo?: boolean;
      }
    | undefined;
  return {
    enabled: s?.header_wordmark === true,
    text: settingText(s?.header_wordmark_text),
    latin: settingText(s?.header_wordmark_latin),
    tagline: settingText(s?.header_wordmark_tagline),
    emblem: s?.header_wordmark_show_logo === true ? store?.logo : undefined,
  };
}
