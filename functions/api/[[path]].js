import app from '../../worker/index.js';

// Cloudflare Pages Functions entry point for /api and /api/*.
export const onRequest = (context) => app.fetch(context.request, context.env, context);
