import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

/* the icon sprite is inlined so <use href="#..."> works on every page load with no extra request */
const inlineSprite = () => ({
  name: 'inline-sprite',
  transformIndexHtml: html => html.replace('<!--SPRITE-->', readFileSync('public/sprite.svg', 'utf8'))
});

export default defineConfig({ base: './', plugins: [inlineSprite()], build: { outDir: 'dist', emptyOutDir: true } });
