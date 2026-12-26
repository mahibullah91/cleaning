import { copyFileSync, cpSync, rmSync } from 'node:fs';

// Cloudflare Workers Assets rejects the SPA _redirects rule, while Pages needs it.
// Build a separate Pages directory so both deployments can use the same Vite build.
rmSync('dist-pages', { recursive: true, force: true });
cpSync('dist', 'dist-pages', { recursive: true });
copyFileSync('pages/_redirects', 'dist-pages/_redirects');
console.log('Prepared dist-pages with the Pages _redirects file.');
