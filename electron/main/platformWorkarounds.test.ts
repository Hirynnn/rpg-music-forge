import { describe, expect, it } from 'vitest';
import { needsGpuSandboxWorkaround } from './platformWorkarounds';

describe('needsGpuSandboxWorkaround', () => {
  it('limits the compatibility switch to affected Windows 26200 and 26300 builds', () => {
    expect(needsGpuSandboxWorkaround('win32', '10.0.26200')).toBe(true);
    expect(needsGpuSandboxWorkaround('win32', '10.0.26300')).toBe(true);
    expect(needsGpuSandboxWorkaround('win32', '10.0.26100')).toBe(false);
    expect(needsGpuSandboxWorkaround('win32', '10.0.26400')).toBe(false);
  });

  it('does not change the GPU sandbox on other platforms', () => {
    expect(needsGpuSandboxWorkaround('darwin', '10.0.26300')).toBe(false);
    expect(needsGpuSandboxWorkaround('linux', '10.0.26300')).toBe(false);
  });
});
