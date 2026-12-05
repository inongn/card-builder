import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

/**
 * Must be empty by the end of the re-architecture. Remove entries as files are
 * deleted or rewritten.
 *
 * These are legacy source files under src/ that already fail lint. They are
 * excluded so that `npm run lint` can gate CI today. Do NOT fix their errors in
 * place; they are scheduled for deletion or rewrite per docs/REARCHITECTURE.md
 * section 6.
 */
const LEGACY_FILES = [
  'src/App.jsx',
  'src/components/AutoFitContent.jsx',
  'src/components/DebugDrawer.jsx',
  'src/components/PropertyExplorer.jsx',
  'src/components/PropertySelectionTree.jsx',
  'src/components/cards/ActivityCard.jsx',
  'src/components/cards/ActivitySheet.jsx',
  'src/components/cards/CharacterSheet.jsx',
  'src/components/cards/CompactPrintPage.jsx',
  'src/components/cards/DiceRoller.jsx',
  'src/components/cards/StatblockCard.jsx',
  'src/data/artworkData.js',
  'src/engine/CharacterBuilder.js',
  'src/engine/ExpressionEvaluator.js',
  'src/engine/helpers.js',
  'src/i18n.jsx',
  'src/screens/BuilderScreen.jsx',
  'src/screens/DashboardScreen.jsx',
  'src/screens/PrintScreen.jsx',
  'src/utils/cardUtils.jsx',
  'src/utils/diceUtils.js',
  'src/utils/mechanicFormatter.js',
  'src/utils/mechanicFormatterEs.js',
  'src/utils/sheetUtils.js',
]

// Build tooling and config: not shipped, runs in Node.
const nodeFiles = [
  'scripts/**/*.{js,mjs,cjs}',
  'tools/**/*.{js,mjs,cjs,ts}',
  'tests/**/*.{js,mjs,cjs,jsx,ts,tsx}',
  'vite.config.ts',
  'eslint.config.js',
]

export default defineConfig([
  globalIgnores(['dist', '.claude', ...LEGACY_FILES]),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      ...tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
    },
  },
  {
    files: nodeFiles,
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    // Tests interoperate with the untyped legacy engine (the golden oracle).
    files: ['tests/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
])
