import type { PreviewAddon } from 'storybook/internal/csf';

export interface PhotoContrastOptions {
  /** Neither measure this story nor show a panel for it. */
  disable?: boolean;
  /** What a text that is too weak does to a test run: nothing, a warning, or a failure. Default: 'todo'. */
  test?: 'off' | 'todo' | 'error';
  /** 'AA' asks for 4.5 and 3 for large words, 'AAA' for 7 and 4.5. Default: 'AA'. */
  level?: 'AA' | 'AAA';
  /** A CSS selector: these elements, and what is inside them, are left out. */
  ignore?: string;
}

export interface PhotoContrastTypes {
  parameters: { photoContrast?: PhotoContrastOptions };
}

export default function photoContrast(): PreviewAddon<PhotoContrastTypes>;
