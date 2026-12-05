const { app, BrowserWindow, ipcMain, screen, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

// Mejor soporte de transparencia en Linux
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-transparent-visuals');
}

// Evitar instancias duplicadas al hacer doble clic en el ícono
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.show();
    }
  });
}

const APP_NAME = 'Orbi';
const APP_ID = 'com.orbi.app';
const LEGACY_APP_DIR = 'burbujas-semaforo';

if (process.platform === 'win32') {
  app.setAppUserModelId(APP_ID);
}

const DEFAULT_SETTINGS = {
  alwaysOnTop: true,
  bubbleSize: 'md',      // 'sm' (64px) | 'md' (78px) | 'lg' (96px)
  glassOpacity: 0.42,    // 0.18 - 0.85
  openAtLogin: true
};

let overlayWindow = null;
let hitRegions = [];
let interactiveLock = false;
let isIgnoringMouse = true;
let pollTimer = null;
let currentSettings = { ...DEFAULT_SETTINGS };

function getDataFilePath() {
  return path.join(app.getPath('userData'), 'bubbles.json');
}

function getSettingsFilePath() {
  return path.join(app.getPath('userData'), 'settings.json');
}

function loadBubblesFromDisk() {
  try {
    const filePath = getDataFilePath();
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.error('Error cargando burbujas:', err);
  }
  return null;
}

function saveBubblesToDisk(bubbles) {
  try {
    fs.writeFileSync(getDataFilePath(), JSON.stringify(bubbles, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error guardando burbujas:', err);
    return false;
  }
}

function loadSettingsFromDisk() {
  try {
    const filePath = getSettingsFilePath();
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      return { ...DEFAULT_SETTINGS, ...parsed };
    }
  } catch (err) {
    console.error('Error cargando ajustes:', err);
  }
  return { ...DEFAULT_SETTINGS };
}

function saveSettingsToDisk(settings) {
  try {
    fs.writeFileSync(getSettingsFilePath(), JSON.stringify(settings, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error guardando ajustes:', err);
    return false;
  }
}

// Copia burbujas y ajustes de la versión anterior (Burbujas Semáforo) para no perder nada
function migrateLegacyData() {
  try {
    const legacyDir = path.join(app.getPath('appData'), LEGACY_APP_DIR);
    const currentDir = app.getPath('userData');
    if (!fs.existsSync(legacyDir) || path.resolve(legacyDir) === path.resolve(currentDir)) return;

    fs.mkdirSync(currentDir, { recursive: true });
    for (const file of ['bubbles.json', 'settings.json']) {
      const from = path.join(legacyDir, file);
      const to = path.join(currentDir, file);
      if (fs.existsSync(from) && !fs.existsSync(to)) {
        fs.copyFileSync(from, to);
      }
    }
  } catch (err) {
    console.error('Error migrando datos de la versión anterior:', err);
  }
}

function applyAutoStart(enabled) {
  try {
    if (process.platform === 'win32' || process.platform === 'darwin') {
      app.setLoginItemSettings({
        openAtLogin: Boolean(enabled),
        name: APP_NAME,
        path: process.execPath,
        args: [app.getAppPath()]
      });
    } else if (process.platform === 'linux') {
      const autostartDir = path.join(os.homedir(), '.config', 'autostart');
      const desktopFile = path.join(autostartDir, 'orbi.desktop');
      const legacyFile = path.join(autostartDir, `${LEGACY_APP_DIR}.desktop`);
      if (fs.existsSync(legacyFile)) {
        fs.unlinkSync(legacyFile);
      }
      if (enabled) {
        fs.mkdirSync(autostartDir, { recursive: true });
        const content = `[Desktop Entry]
Type=Application
Name=${APP_NAME}
Exec="${process.execPath}" "${app.getAppPath()}"
Hidden=false
NoDisplay=false
X-GNOME-Autostart-enabled=true
`;
        fs.writeFileSync(desktopFile, content, 'utf-8');
      } else if (fs.existsSync(desktopFile)) {
        fs.unlinkSync(desktopFile);
      }
    }
  } catch (err) {
    console.error('Error configurando inicio automático:', err);
  }
}

function applyWindowLayer(alwaysOnTop) {
  if (!overlayWindow || overlayWindow.isDestroyed()) return;
  if (alwaysOnTop) {
    overlayWindow.setAlwaysOnTop(true, 'screen-saver');
    overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  } else {
    overlayWindow.setAlwaysOnTop(false);
    overlayWindow.blur();
  }
}

function setMouseIgnore(ignore) {
  if (!overlayWindow || overlayWindow.isDestroyed()) return;
  if (isIgnoringMouse === ignore) return;
  isIgnoringMouse = ignore;
  if (ignore) {
    overlayWindow.setIgnoreMouseEvents(true, { forward: true });
  } else {
    overlayWindow.setIgnoreMouseEvents(false);
  }
}

function startHitTestingLoop() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = setInterval(() => {
    if (!overlayWindow || overlayWindow.isDestroyed() || !overlayWindow.isVisible()) return;

    if (interactiveLock) {
      setMouseIgnore(false);
      return;
    }

    const cursor = screen.getCursorScreenPoint();
    const bounds = overlayWindow.getBounds();
    const relX = cursor.x - bounds.x;
    const relY = cursor.y - bounds.y;

    const insideAny = hitRegions.some(
      (r) => relX >= r.left && relX <= r.right && relY >= r.top && relY <= r.bottom
    );

    setMouseIgnore(!insideAny);
  }, 45);
}

function createOverlayWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { x, y, width, height } = primaryDisplay.workArea;

  overlayWindow = new BrowserWindow({
    x,
    y,
    width,
    height,
    title: APP_NAME,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    skipTaskbar: false,
    alwaysOnTop: currentSettings.alwaysOnTop,
    hasShadow: false,
    focusable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  applyWindowLayer(currentSettings.alwaysOnTop);
  overlayWindow.loadFile(path.join(__dirname, 'index.html'));

  overlayWindow.setIgnoreMouseEvents(true, { forward: true });
  isIgnoringMouse = true;

  startHitTestingLoop();

  overlayWindow.on('closed', () => {
    if (pollTimer) clearInterval(pollTimer);
    overlayWindow = null;
  });
}

// IPC handlers
ipcMain.handle('bubbles:load', () => loadBubblesFromDisk());
ipcMain.handle('bubbles:save', (_event, bubbles) => saveBubblesToDisk(bubbles));

ipcMain.handle('settings:load', () => currentSettings);

ipcMain.handle('settings:update', (_event, partial) => {
  const prev = { ...currentSettings };
  currentSettings = { ...currentSettings, ...partial };
  saveSettingsToDisk(currentSettings);

  if (prev.alwaysOnTop !== currentSettings.alwaysOnTop) {
    applyWindowLayer(currentSettings.alwaysOnTop);
  }
  if (prev.openAtLogin !== currentSettings.openAtLogin) {
    applyAutoStart(currentSettings.openAtLogin);
  }
  return currentSettings;
});

ipcMain.on('overlay:update-hit-regions', (_event, regions) => {
  if (Array.isArray(regions)) {
    hitRegions = regions;
  }
});

ipcMain.on('overlay:set-interactive-lock', (_event, locked) => {
  interactiveLock = Boolean(locked);
  if (interactiveLock) {
    setMouseIgnore(false);
  }
});

ipcMain.on('app:quit', () => {
  app.quit();
});

app.whenReady().then(() => {
  migrateLegacyData();
  currentSettings = loadSettingsFromDisk();
  applyAutoStart(currentSettings.openAtLogin);

  const delay = process.platform === 'linux' ? 200 : 0;
  setTimeout(() => {
    createOverlayWindow();

    // Atajo global: mostrar/ocultar burbujas
    globalShortcut.register('CommandOrControl+Shift+B', () => {
      if (!overlayWindow || overlayWindow.isDestroyed()) return;
      if (overlayWindow.isVisible()) {
        overlayWindow.hide();
      } else {
        overlayWindow.show();
      }
    });

    // Atajo global: alternar siempre encima / detrás de ventanas
    globalShortcut.register('CommandOrControl+Shift+P', () => {
      if (!overlayWindow || overlayWindow.isDestroyed()) return;
      currentSettings.alwaysOnTop = !currentSettings.alwaysOnTop;
      saveSettingsToDisk(currentSettings);
      applyWindowLayer(currentSettings.alwaysOnTop);
      overlayWindow.webContents.send('settings:changed', currentSettings);
    });
  }, delay);
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (pollTimer) clearInterval(pollTimer);
});

app.on('window-all-closed', () => {
  app.quit();
});
