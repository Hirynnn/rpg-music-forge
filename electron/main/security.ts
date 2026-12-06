import { safeStorage } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB

export function resolveSafePath(baseDir: string, targetName: string): string {
  const sanitized = path.basename(targetName);
  const resolved = path.resolve(baseDir, sanitized);
  const resolvedBase = path.resolve(baseDir);
  if (!resolved.startsWith(resolvedBase + path.sep) && resolved !== resolvedBase) {
    throw new Error('Caminho inválido: tentativa de path traversal detectada.');
  }
  return resolved;
}

export function validateImageUpload(filePath: string, buffer: Buffer): string {
  const ext = path.extname(filePath).toLowerCase();
  if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
    throw new Error('Formato de imagem não suportado. Use JPG, PNG ou WebP.');
  }
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('A imagem deve ter entre 1 byte e 8 MB.');
  }
  // Magic byte verification
  const isJpg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (!isJpg && !isPng && !isWebp) {
    throw new Error('Conteúdo do arquivo não corresponde a uma imagem JPG, PNG ou WebP válida.');
  }
  return ext;
}

export function saveEncryptedSecret(secretFile: string, secretValue: string): void {
  if (!secretValue.trim()) {
    if (fs.existsSync(secretFile)) {
      fs.unlinkSync(secretFile);
    }
    return;
  }

  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('O armazenamento protegido do sistema operacional não está disponível. A chave Gemini não foi salva.');
  }
  const encrypted = safeStorage.encryptString(secretValue.trim());
  fs.writeFileSync(secretFile, JSON.stringify({ encrypted: true, data: encrypted.toString('base64') }), {
    mode: 0o600,
  });
}

export function loadEncryptedSecret(secretFile: string): string | null {
  if (!fs.existsSync(secretFile)) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(secretFile, 'utf8')) as {
      encrypted: boolean;
      data: string;
    };
    if (!raw?.data || !raw.encrypted) return null;
    if (safeStorage.isEncryptionAvailable()) {
      return safeStorage.decryptString(Buffer.from(raw.data, 'base64'));
    }
    return null;
  } catch {
    return null;
  }
}

export function redactSecrets(text: string): string {
  return text
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_API_KEY]')
    .replace(/gsk_[A-Za-z0-9]{20,}/g, '[REDACTED_API_KEY]')
    .replace(/sk-ant-[A-Za-z0-9_-]{20,}/g, '[REDACTED_API_KEY]');
}
