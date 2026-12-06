import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function isTrustedRendererUrl(rawUrl: string, rendererFile: string, devServerUrl?: string): boolean {
  try {
    const url = new URL(rawUrl);
    if (url.protocol === 'file:') {
      return path.resolve(fileURLToPath(url)) === path.resolve(rendererFile);
    }
    if (!devServerUrl) return false;
    const dev = new URL(devServerUrl);
    return url.origin === dev.origin && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  } catch {
    return false;
  }
}
