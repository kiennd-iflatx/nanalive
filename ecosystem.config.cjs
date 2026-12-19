// pm2 file for the live machine: `pm2 start ecosystem.config.cjs` (both) or `--only nana-brain` / `--only nana-stream`; `pm2 save`.
// Secrets (RESIDENT_BRIDGE_KEY, CLAUDE_API_KEY) are read from nana-live/.env by the programs themselves; none is written here.
module.exports = {
  apps: [
    {
      name: 'nana-brain',
      cwd: __dirname,
      script: 'brain/src/main.js',
      env: { NANA_GAME_URL: 'http://127.0.0.1:3600' },
      autorestart: true, restart_delay: 3000, max_restarts: 50, kill_timeout: 5000,
    },
    {
      name: 'nana-stream',
      cwd: __dirname,
      script: 'stream/launch.js',
      env: { NANA_GAME_URL: 'http://127.0.0.1:3600', NANA_KBPS: '5000', NANA_FPS: '30' },
      autorestart: true, restart_delay: 5000, max_restarts: 50, kill_timeout: 8000,
    },
  ],
};
