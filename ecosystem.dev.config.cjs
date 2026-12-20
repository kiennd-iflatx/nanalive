// pm2 for the TEST stack (docs/VISITORS.md wave 0): `npm run dev:up` / `npm run dev:down` (scripts/dev-stack.js) — only while testing.
// Every number comes from ONE place, brain/config.dev.json (NANA_PROFILE=dev merges it over brain/config.json). Never `pm2 save` while
// it is up (a reboot must not bring the test stack back). The live (ecosystem.config.cjs: nana-app / nana-brain / nana-stream) is
// never started, stopped or restarted from here. Under NANA_PROFILE=dev the push URLs (YouTube / Twitch / Kick) are dropped by
// the programs themselves (brain/src/config.js loadEnvFile, stream/launch.js); they are also blanked below.
const path = require('node:path');
const dev = require('./brain/config.dev.json');
const d = dev.dev, s = d.stream;
const common = {
  cwd: __dirname,
  autorestart: true,
  exp_backoff_restart_delay: 1000,
  max_restarts: 20,
  min_uptime: 20000,
  merge_logs: true,
  log_date_format: 'YYYY-MM-DD HH:mm:ss',
};
const log = (n) => path.join(d.logDir, `${n}.log`);
const base = { NANA_PROFILE: 'dev', NANA_LOG_DIR: d.logDir, NANA_RTMP_URL: '', NANA_TWITCH_URL: '', NANA_KICK_URL: '' };
const appUrl = `http://127.0.0.1:${d.appPort}`;
module.exports = {
  apps: [
    {
      ...common,
      name: 'nana-dev-app',
      script: 'app/server.js',
      env: { ...base, NANA_APP_PORT: String(d.appPort), NANA_APP_DIST: d.appDist },
      out_file: log('app'), error_file: log('app'),
      kill_timeout: 5000,
    },
    {
      ...common,
      name: 'nana-dev-brain',
      script: 'brain/src/main.js',
      env: { ...base, NANA_GAME_URL: appUrl, NANA_TEST_PORT: String(dev.testPort), NANA_HLS_PORT: String(dev.hls.port) },
      out_file: log('brain'), error_file: log('brain'),
      kill_timeout: 8000,
    },
    {
      ...common,
      name: 'nana-dev-stream',
      script: 'stream/launch.js',
      env: {
        ...base, NANA_PAGE: 'app', NANA_PAGE_URL: appUrl, NANA_GAME_URL: appUrl, NANA_STAGE: 'v2', NANA_CHROME_FLAGS: '--lang=vi',
        NANA_SIZE: s.size, NANA_FPS: String(s.fps), NANA_BITRATE_K: String(s.bitrateK), NANA_PORT_OFFSET: String(s.portOffset),
        NANA_DISPLAY_NUM: String(s.display), NANA_MTX_PATH: s.path, NANA_MTX_CONFIG: s.mtxConfig, NANA_SINK: s.sink, NANA_CHROME_PREFIX: s.chromePrefix, NANA_MTX_HLS_HOST: s.hlsHost || '127.0.0.1',
      },
      out_file: log('stream'), error_file: log('stream'),
      kill_timeout: 15000,
    },
  ],
};
