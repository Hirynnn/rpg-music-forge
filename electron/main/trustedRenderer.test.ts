import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { isTrustedRendererUrl } from './trustedRenderer';

describe('renderer origin policy', () => {
  const htmlPath = path.resolve('dist/index.html');

  it('allows only the packaged renderer file', () => {
    expect(isTrustedRendererUrl(pathToFileURL(htmlPath).toString(), htmlPath)).toBe(true);
    expect(isTrustedRendererUrl(pathToFileURL(path.resolve('secret.html')).toString(), htmlPath)).toBe(false);
  });

  it('allows the configured local Vite origin and rejects remote origins', () => {
    expect(isTrustedRendererUrl('http://localhost:5173/', htmlPath, 'http://localhost:5173/')).toBe(true);
    expect(isTrustedRendererUrl('https://example.com/', htmlPath, 'http://localhost:5173/')).toBe(false);
    expect(isTrustedRendererUrl('http://localhost:5174/', htmlPath, 'http://localhost:5173/')).toBe(false);
  });
});
