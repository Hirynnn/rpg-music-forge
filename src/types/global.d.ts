import type { RpgApi } from '../../electron/preload/index';

declare global {
  interface Window {
    rpgApi: RpgApi;
  }
}

export {};
