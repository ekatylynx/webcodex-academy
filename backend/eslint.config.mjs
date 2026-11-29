import antfu from '@antfu/eslint-config'

export default antfu({
  type: 'lib', // не 'app' (это для фронта)
  typescript: true,
  stylistic: {
    indent: 2,
    quotes: 'single',
    semi: false, // Standard-стиль
  },
  ignores: ['dist/**', 'node_modules/**'],
}, {
  rules: {
    'no-console': 'off',
    'test/no-import-node-test': 'off',
  },
})
