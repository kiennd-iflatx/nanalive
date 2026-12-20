// pm2 for the live machine: `pm2 start ecosystem.config.cjs` (all three) or `--only nana-stream`; then `pm2 save`.
// Secrets (RESIDENT_BRIDGE_KEY, CLAUDE_API_KEY, NANA_RTMP_URL) are read from nana-live/.env by the programs themselves; none is written here.
// Order of dependence: nana-app (:7792) <- nana-brain (:7788/:7790) ; nana-stream films the app page.
// After a change in app/src: `npm run build --prefix app` then `pm2 restart nana-app`.
const common = {
  cwd: __dirname,
  autorestart: true,
  exp_backoff_restart_delay: 1000, // 1 s, growing on quick repeated crashes (resets after a stable run)
  max_restarts: 100,
  min_uptime: 20000,
  merge_logs: true,
  log_date_format: 'YYYY-MM-DD HH:mm:ss',
};
module.exports = {
  apps: [
    {
      ...common,
      name: 'nana-app',
      script: 'app/server.js',
      out_file: 'logs/app.log', error_file: 'logs/app.log',
      kill_timeout: 5000,
    },
    {
      ...common,
      name: 'nana-brain',
      script: 'brain/src/main.js',
      out_file: 'logs/brain.log', error_file: 'logs/brain.log',
      kill_timeout: 8000,
    },
    {
      ...common,
      name: 'nana-stream',
      script: 'stream/launch.js',
      env: { NANA_PAGE: 'app', NANA_STAGE: 'v2', NANA_CHROME_FLAGS: '--lang=vi', NANA_SIZE: '2560x1440', NANA_BITRATE_K: '16000', NANA_FPS: '30' },
      out_file: 'logs/stream.log', error_file: 'logs/stream.log',
      kill_timeout: 15000, // launcher stops Chrome/ffmpeg/Xvfb/MediaMTX (SIGKILL fallback after 3 s each)
    },
  ],
};
