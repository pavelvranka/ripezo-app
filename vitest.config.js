import { defineConfig } from 'vitest/config';

// Konfigurace testů. Testujeme čisté funkce z public/js/logic.js,
// takže stačí běžné Node prostředí (žádný prohlížeč/DOM není potřeba).
export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
  },
});
