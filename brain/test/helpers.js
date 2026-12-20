import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../src/config.js';
import { mkTmp } from '../src/util.js';

export function tmpCfg(overrides = {}) {
  const data = mkTmp('nana-test-');
  return loadConfig(undefined, { dataDir: data, ...overrides });
}
