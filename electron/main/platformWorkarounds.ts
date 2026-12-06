/**
 * Chromium's GPU sandbox currently crashes during startup on Windows builds
 * 26200 and 26300. Keep this workaround limited to those affected builds.
 */
export function needsGpuSandboxWorkaround(platform: NodeJS.Platform, osRelease: string): boolean {
  if (platform !== 'win32') return false;
  const build = Number(osRelease.split('.')[2]);
  return build === 26200 || build === 26300;
}
