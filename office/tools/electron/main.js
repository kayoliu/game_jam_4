// 社畜的一天 Windows 版（Electron 外殼，單人 + 多人）
// build-exe.ps1 會把這個檔、package.json、icon.png 和 HTML 版（dist\html）放進 Electron 的 resources\app\
//   resources\app\game\index.html、game\src\…、game\server\server.mjs
// 啟動時在這台電腦開多人房間伺服器（Electron 內建 Node，不用另外裝），遊戲視窗連 http://localhost:埠/
// 所以主選單會有多人模式：同網路的朋友用瀏覽器開房間畫面上顯示的網址就能加入
// 固定先用 5180 埠，存檔（localStorage）跟著網址走，被佔用才換別的
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('node:path');
const net = require('node:net');
const { pathToFileURL } = require('node:url');

const GAME_DIR = path.join(__dirname, 'game');
const PREFERRED_PORT = 5180;

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// 只能開一個視窗；再點一次 exe 就把原本的視窗叫到前面
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;

function portFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.once('listening', () => s.close(() => resolve(true)));
    s.listen(port);
  });
}

function anyFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, () => { const { port } = s.address(); s.close(() => resolve(port)); });
  });
}

function waitForServer(port, ms = 8000) {
  const until = Date.now() + ms;
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      const sock = net.connect(port, '127.0.0.1');
      sock.once('connect', () => { sock.destroy(); resolve(); });
      sock.once('error', () => { sock.destroy(); if (Date.now() > until) reject(new Error('伺服器沒有啟動')); else setTimeout(tryOnce, 100); });
    };
    tryOnce();
  });
}

async function startServer() {
  const port = (await portFree(PREFERRED_PORT)) ? PREFERRED_PORT : await anyFreePort();
  process.env.PORT = String(port); // server.mjs 載入時讀 PORT
  await import(pathToFileURL(path.join(GAME_DIR, 'server', 'server.mjs')).href);
  await waitForServer(port);
  return port;
}

function createWindow(port) {
  win = new BrowserWindow({
    width: 1376,
    height: 820,
    minWidth: 960,
    minHeight: 560,
    backgroundColor: '#0b0c12',
    title: '社畜的一天',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  win.setMenu(null);
  // F11 全螢幕、Ctrl+R 重新整理（卡住時用）
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); event.preventDefault(); }
    else if (input.key === 'Escape' && win.isFullScreen()) { win.setFullScreen(false); }
    else if (input.control && input.key.toLowerCase() === 'r') { win.webContents.reload(); event.preventDefault(); }
  });
  // 外部連結用系統瀏覽器開，不在遊戲視窗裡亂跳
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.loadURL(`http://localhost:${port}/index.html`);
}

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  try {
    createWindow(await startServer());
  } catch (err) {
    const { dialog } = require('electron');
    dialog.showErrorBox('社畜的一天', `遊戲啟動失敗：${err.message}`);
    app.quit();
  }
});

app.on('window-all-closed', () => app.quit());
