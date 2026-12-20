#!/usr/bin/env node
// watch-and-serve.mjs
// Watches all markdown files in content/ and restarts the server on change

import { spawn, execSync } from 'child_process';
import { watch } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { broadcastReload, WS_PORT } from './live-reload-server.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = join(__dirname, '..');

const VERBOSE = process.argv.includes('--verbose');
const CONTENT_DIR = join(ROOT_DIR, 'content');
const PORT = 8000;

let serverProcess = null;
let restarting = false;

function log(...args) {
  if (VERBOSE) console.log(...args);
}

function isServerRunning() {
  try {
    execSync(`lsof -i :${PORT} | grep LISTEN`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function killServer() {
  try {
    execSync('sudo pkill -f http.serv');
    log('Killed existing http.server');
  } catch (e) {
    log('No server to kill');
  }
}

function buildPosts() {
  log('Building posts...');
  const buildScript = join(__dirname, 'build-posts.mjs');
  execSync(`node ${buildScript}`, { cwd: ROOT_DIR, stdio: 'inherit' });
  log('Sending reload signal to browsers...');
  broadcastReload();
}

function startServer() {
  log('Starting server...');
  serverProcess = spawn('python3', ['-m', 'http.server', `${PORT}`], {
    cwd: ROOT_DIR,
    stdio: VERBOSE ? 'inherit' : 'ignore',
    detached: false,
  });
  log(`Server started on port ${PORT}`);
}

function restartServer() {
  if (restarting) return;
  restarting = true;
  if (isServerRunning()) {
    killServer();
  }
  buildPosts();
  startServer();
  broadcastReload();
  restarting = false;
}

function watchMarkdown(dir) {
  watch(dir, { recursive: true }, (eventType, filename) => {
    if (filename && filename.endsWith('.md')) {
      log(`Detected change: ${filename}`);
      restartServer();
    }
  });
  log(`Watching ${dir} for markdown changes...`);
}

// Initial build and server start
restartServer();
watchMarkdown(CONTENT_DIR);
console.log(`[dev] Live reload WebSocket running on ws://localhost:${WS_PORT}`);

// Keep process alive
process.stdin.resume();
