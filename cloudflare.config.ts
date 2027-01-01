import { bindings, defineConfig, exports } from 'cf/config';

export default defineConfig(({ mode }) => ({
  worker: {
    name: 'holocron',
    entrypoint: './worker/index.ts',
    compatibilityDate: '2026-10-01',
    compatibilityFlags: ['nodejs_compat'],

    // API and WebSocket routes reach the Worker first; everything else is the
    // single-page app, so deep links like /b/ABC123 load index.html.
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*', '/ws/*'],
    },

    // One Durable Object per board. Its SQLite storage *is* the database.
    exports: {
      BoardObject: exports.durableObject({ storage: 'sqlite' }),
    },

    env: {
      BOARD: bindings.durableObject({
        worker: 'holocron',
        exportName: 'BoardObject',
      }),

      // Board creation is rate limited per client IP. So is looking boards up
      // (meta, export, socket), which slows down anyone guessing codes; the
      // limit leaves room for a whole team joining from one office address.
      CREATE_LIMITER: bindings.rateLimit({
        namespace: '1001',
        simple: { limit: 10, period: 60 },
      }),
      PROBE_LIMITER: bindings.rateLimit({
        namespace: '1002',
        simple: { limit: 300, period: 60 },
      }),

      // When every board is wiped. Self-hosters: change these and redeploy.
      // RESET_HOUR is 0–23 in RESET_TZ (an IANA time zone name).
      RESET_TZ: bindings.text('America/New_York'),
      RESET_HOUR: bindings.text('6'),
      // Optional Turnstile check on board creation. Off while empty. To turn
      // it on, put the widget's site key here and its secret in a Worker
      // secret named TURNSTILE_SECRET_KEY. See docs/self-hosting.md.
      TURNSTILE_SITE_KEY: bindings.text(''),

      // `npm run dev` only, never in a build: the values .dev.vars may set.
      // The Vite plugin reads that file only for bindings declared as secrets
      // (see .dev.vars.example).
      ...(mode === 'development' && {
        DEV_BOARD_TTL_SECONDS: bindings.secret(),
        TURNSTILE_SITE_KEY: bindings.secret(),
        TURNSTILE_SECRET_KEY: bindings.secret(),
      }),
    },

    observability: { enabled: true },
  },
}));
