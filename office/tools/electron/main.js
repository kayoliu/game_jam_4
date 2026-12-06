// 社畜的一天 Windows 版（Electron 外殼）
// build-exe.ps1 會把這個檔、package.json 和 itch 版遊戲檔放進 Electron 的 resources\app\
// 遊戲用 app://game/ 自訂協定載入：ES module 不能從 file:// 開，而且固定的網址讓存檔（localStorage）一直留著
const { app, BrowserWindow, Menu, protocol, net } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const GAME_DIR = path.join(__dirname, 'game');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// 只能開一個視窗；再點一次 exe 就把原本的視窗叫到前面
if (!app.requestSingleInstanceLock()) app.quit();

let win = null;

function createWindow() {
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
  // 遊戲裡的外部連結用系統瀏覽器開，不在遊戲視窗裡亂跳
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) require('electron').shell.openExternal(url);
    return { action: 'deny' };
  });
  win.loadURL('app://game/index.html');
}

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('app', (request) => {
    const { pathname } = new URL(request.url);
    const file = path.normalize(path.join(GAME_DIR, decodeURIComponent(pathname)));
    if (!file.startsWith(GAME_DIR + path.sep)) return new Response('Forbidden', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
});

app.on('window-all-closed', () => app.quit());
