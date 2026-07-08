import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export async function readEnvLocal() {
  try {
    const raw = await readFile(resolve('.env.local'), 'utf8');
    return Object.fromEntries(
      raw
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#'))
        .map((line) => {
          const [key, ...rest] = line.split('=');
          return [key.trim(), rest.join('=').trim()];
        })
    );
  } catch {
    return {};
  }
}

export async function readSecret(name) {
  const localEnv = await readEnvLocal();
  return process.env[name] || localEnv[name] || '';
}
