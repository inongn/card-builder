// CSS gate for docs/v2/css-conventions.md. Core rules only (no shared config): tokens-only values, no ids, no !important, BEM names, shallow selectors.
// Raw numbers are allowed inside custom-property definitions (`--x: 12px`) and nowhere else, so the value rules skip `--*` properties.

const RAW_LENGTH = '/(?<![\\w.#-])(?!100v[hw]\\b)-?\\d*\\.?\\d+(px|rem|em|in|ch|pt|ms|s|vw|vh|vmin|vmax|dvh|svh)\\b/';
const RAW_COLOUR = '/#[0-9a-f]{3,8}\\b|(rgba?|hsla?)\\(\\s*\\d|(rgba?|hsla?)\\(var\\([^)]*\\)\\s*,\\s*[\\d.]/i';
const NOT_CUSTOM = '/^(?!--)/';

export default {
  files: ['src/**/*.css'],
  // TODO(css-conventions.md): remove each entry as its stylesheet is converted
  ignoreFiles: [
    'src/features/builder/builder.css',
    'src/features/sheet/sheet.css',
    'src/features/print/print.css',
    'src/features/print/print-overrides.css',
    'src/features/debug/debug.css',
  ],
  rules: {
    'declaration-no-important': true,
    'selector-max-id': 0,
    'selector-max-compound-selectors': 3,
    'selector-no-qualifying-type': [true, { ignore: ['attribute'] }],
    'selector-class-pattern': [
      '^[a-z][a-z0-9]*(-[a-z0-9]+)*(__[a-z][a-z0-9]*(-[a-z0-9]+)*)?(--[a-z][a-z0-9]*(-[a-z0-9]+)*)?$',
      { message: (name) => `Class "${name}" is not block__element--modifier` },
    ],
    'max-nesting-depth': 1,
    'no-duplicate-selectors': true,
    'media-feature-name-disallowed-list': [['/^(min|max)-(width|height)$/'], { message: 'Use a @custom-media breakpoint from styles/tokens/media.css' }],
    'declaration-property-value-disallowed-list': [
      {
        [NOT_CUSTOM]: [RAW_LENGTH, RAW_COLOUR],
        'font-weight': ['/^(\\d+|bold|bolder|lighter|normal)$/'],
        'z-index': ['/^-?[1-9]\\d*$/'],
        'line-height': ['/^\\d*\\.?\\d+$/'],
      },
      { message: 'Raw value: use a token (styles/tokens/) or a component-local custom property' },
    ],
  },
  overrides: [
    {
      // Utilities that must win over component display rules, and the reduced-motion reset: each !important carries a comment
      files: ['src/styles/base.css'],
      rules: { 'declaration-no-important': null },
    },
    {
      // @font-face descriptors are not styling values
      files: ['src/styles/fonts.css'],
      rules: { 'declaration-property-value-disallowed-list': null },
    },
    {
      // Breakpoint definitions
      files: ['src/styles/tokens/media.css'],
      rules: { 'media-feature-name-disallowed-list': null },
    },
  ],
};
