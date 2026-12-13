export default {
  resolve: {
    alias: {
      '@': import.meta.dirname,
    },
  },
  test: {
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{ts,tsx}', 'server/**/*.ts', 'shared/**/*.ts', 'server.ts'],
      exclude: ['**/*.d.ts'],
      thresholds: {
        statements: 80,
        branches: 68,
        functions: 72,
        lines: 82,
      },
    },
  },
};
