const nx = require('@nx/eslint-plugin');
const js = require('@eslint/js');
const eslintConfigPrettier = require('eslint-config-prettier');

const ronasitConfig = require('./.eslint.ronasit.cjs');
const constraints = require('./eslint.constraints.json');

module.exports = [
  {
    ignores: [
      '**/node_modules',
      '**/dist',
      '**/*.js',
      '**/*.cjs',
      '**/*.mjs',
      'apps/*/app.config.ts',
    ],
  },
  ...ronasitConfig,
  {
    plugins: {
      '@nx': nx,
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: [],
          depConstraints: constraints,
        },
      ],
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],

    rules: {
      '@stylistic/array-bracket-newline': 'off',
      '@stylistic/implicit-arrow-linebreak': 'off',
      '@stylistic/indent': 'off',
      '@stylistic/jsx-indent': 'off',
      '@stylistic/indent-binary-ops': 'off',
      '@stylistic/newline-per-chained-call': 'off',
      '@stylistic/function-paren-newline': 'off',
      '@stylistic/function-call-argument-newline': 'off',
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    ignores: ['libs/mobile/shared/ui/ui-kit/src/text/component.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react-native',
              importNames: ['Text'],
              message: 'Use AppText from the ui-kit.',
            },
            {
              name: 'react-native',
              importNames: ['FlatList', 'SectionList'],
              message: 'Use AppFlashList from the ui-kit or DateSectionList.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['libs/**/*.ts', 'libs/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'warn',
        {
          selector: 'ExportDefaultDeclaration',
          message: 'Use a named export. Only the route files in apps/mobile/app export default.',
        },
        {
          selector:
            "CallExpression[callee.name='createStyles'], CallExpression[callee.object.name='StyleSheet'][callee.property.name='create']",
          message: 'Style new code with className and the theme token classes.',
        },
      ],
    },
  },
  eslintConfigPrettier,
];
