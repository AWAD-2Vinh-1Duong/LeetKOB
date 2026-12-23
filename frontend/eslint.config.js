import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';

// ESLint only loads a default export from this file: the tool-config exception to the
// named-exports rule in AGENTS.md.
export default [
  { ignores: ['dist/**'] },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      'no-console': 'error',
    },
  },
  reactHooks.configs.flat.recommended,
  reactRefresh.configs.vite,
  // Named exports only (AGENTS.md section 3).
  {
    files: ['src/**/*.{js,jsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ExportDefaultDeclaration',
          message: 'Use a named export (AGENTS.md section 3).',
        },
      ],
    },
  },
  // shared/ is used by every feature and never reaches into one.
  {
    files: ['src/shared/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/features/*', '**/features/*', '@/app/*', '**/app/*'],
              message: 'shared/ may not import a feature or the app shell.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['vite.config.js', '**/*.test.js'],
    languageOptions: { globals: globals.node },
  },
];
