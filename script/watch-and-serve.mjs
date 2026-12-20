#!/usr/bin/env node
// watch-and-serve.mjs
// Serves the site, and rebuilds posts and reloads the browser when content/
// markdown or the post template changes. http.server reads files on every
// request, so the server itself never needs restarting.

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

function log(...args) {
  if (VERBOSE) console.log(...args);
}

function isPortInUse() {
  try {
    execSync(`lsof -i :${PORT} | grep LISTEN`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function buildPosts() {
  log('Building posts...');
  const buildScript = join(__dirname, 'build-posts.mjs');
  try {
    execSync(`node ${buildScript}`, { cwd: ROOT_DIR, stdio: 'inherit' });
  } catch {
    // build-posts.mjs already printed the error; keep serving and watching
    console.error('[dev] Post build failed; fix the error and save again.');
  }
}

function rebuildAndReload() {
  buildPosts();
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
  serverProcess.on('exit', code => {
    console.error(`[dev] http.server exited (code ${code})`);
    process.exit(1);
  });
  log(`Server started on port ${PORT}`);
}

function watchMarkdown(dir) {
  watch(dir, { recursive: true }, (eventType, filename) => {
    if (filename && filename.endsWith('.md')) {
      log(`Detected change: ${filename}`);
      rebuildAndReload();
    }
  });
  log(`Watching ${dir} for markdown changes...`);
}

function watchPostTemplate() {
  watch(join(__dirname, 'post-template.html'), () => {
    log('Detected change: post-template.html');
    rebuildAndReload();
  });
}

// Stop only the server this script started
function stopServer() {
  if (serverProcess) {
    serverProcess.removeAllListeners('exit');
    serverProcess.kill();
  }
}
process.on('exit', stopServer);
process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));

if (isPortInUse()) {
  console.error(`[dev] Port ${PORT} is already in use. Stop that server first (lsof -i :${PORT}).`);
  process.exit(1);
}

// Initial build and server start
buildPosts();
startServer();
watchMarkdown(CONTENT_DIR);
watchPostTemplate();
console.log(`[dev] Live reload WebSocket running on ws://localhost:${WS_PORT}`);

// Keep process alive
process.stdin.resume();
