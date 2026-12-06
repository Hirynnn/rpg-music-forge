import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

export interface AppDataPaths {
  root: string;
  databaseDir: string;
  databaseFile: string;
  portraitsDir: string;
  campaignsDir: string;
  exportsDir: string;
  backupsDir: string;
  settingsDir: string;
  logsDir: string;
}

let cachedPaths: AppDataPaths | null = null;

export function getAppDataPaths(customRoot?: string): AppDataPaths {
  if (cachedPaths && !customRoot) {
    return cachedPaths;
  }

  const root = customRoot || path.join(app.getPath('userData'), 'RPG Music Forge Data');
  const paths: AppDataPaths = {
    root,
    databaseDir: path.join(root, 'database'),
    databaseFile: path.join(root, 'database', 'rpg.sqlite'),
    portraitsDir: path.join(root, 'characters', 'portraits'),
    campaignsDir: path.join(root, 'campaigns'),
    exportsDir: path.join(root, 'exports'),
    backupsDir: path.join(root, 'backups'),
    settingsDir: path.join(root, 'settings'),
    logsDir: path.join(root, 'logs'),
  };

  for (const dir of [
    paths.root,
    paths.databaseDir,
    paths.portraitsDir,
    paths.campaignsDir,
    paths.exportsDir,
    paths.backupsDir,
    paths.settingsDir,
    paths.logsDir,
  ]) {
    fs.mkdirSync(dir, { recursive: true });
  }

  if (!customRoot) {
    cachedPaths = paths;
  }
  return paths;
}
