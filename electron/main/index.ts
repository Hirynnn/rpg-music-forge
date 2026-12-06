import { app, BrowserWindow, shell } from 'electron';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { registerIpcHandlers } from '../ipc';
import { RpgDatabase } from '../services/database';
import { GeminiService } from '../services/geminiService';
import { MusicBrainzProvider } from '../services/musicCatalog';
import { RpgRepository } from '../services/repositories';
import { getAppDataPaths } from './paths';
import { needsGpuSandboxWorkaround } from './platformWorkarounds';
import { isTrustedRendererUrl } from './trustedRenderer';

let mainWindow: BrowserWindow | null = null;
let database: RpgDatabase | null = null;

// Windows Insider builds 26200/26300 currently crash Chromium's sandboxed GPU
// process. Keep this narrowly scoped; the renderer remains sandboxed.
if (needsGpuSandboxWorkaround(process.platform, os.release())) {
  app.commandLine.appendSwitch('disable-gpu-sandbox');
}

async function bootstrap(): Promise<void> {
  const paths = getAppDataPaths();
  database = await RpgDatabase.open(paths.databaseFile, paths.backupsDir);
  const repo = new RpgRepository(database);
  const musicProvider = new MusicBrainzProvider(database);
  const gemini = new GeminiService();

  registerIpcHandlers({
    db: database,
    repo,
    paths,
    musicProvider,
    gemini,
  });

  createWindow();
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#141311',
    title: 'RPG Music Forge',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const rendererFile = path.join(app.getAppPath(), 'dist/index.html');
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (!isTrustedRendererUrl(targetUrl, rendererFile, devServerUrl)) event.preventDefault();
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadURL(pathToFileURL(path.join(__dirname, '../../dist/index.html')).toString());
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(bootstrap).catch((err) => {
  console.error('Erro fatal na inicialização do RPG Music Forge:', err);
  app.quit();
});

app.on('window-all-closed', () => {
  if (database) {
    database.close();
    database = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
