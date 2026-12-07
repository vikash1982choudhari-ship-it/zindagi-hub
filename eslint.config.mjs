import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'src/**/*', 'server/**/*', 'netlify/**/*', '*.ts', '*.tsx'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
