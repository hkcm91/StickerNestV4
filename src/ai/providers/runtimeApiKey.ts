/**
 * Runtime API key helpers
 * Allows reading keys injected at runtime (StickerNestConfig/sessionStorage/parent VITE_ENV).
 */

export type RuntimeApiProvider = 'replicate' | 'openai' | 'anthropic' | 'google';

const ENV_VAR_BY_PROVIDER: Record<RuntimeApiProvider, string> = {
  replicate: 'VITE_REPLICATE_API_TOKEN',
  openai: 'VITE_OPENAI_API_KEY',
  anthropic: 'VITE_ANTHROPIC_API_KEY',
  google: 'VITE_GOOGLE_API_KEY',
};

function readRuntimeEnvVar(name: string): string | null {
  if (typeof window === 'undefined') return null;

  const win = window as unknown as {
    StickerNestConfig?: Record<string, string>;
    parent?: { VITE_ENV?: Record<string, string> };
  };

  if (win.StickerNestConfig?.[name]) {
    return win.StickerNestConfig[name];
  }

  try {
    const stored = sessionStorage.getItem(`sn_${name}`);
    if (stored) return stored;
  } catch {
    // Ignore storage access errors (e.g., blocked)
  }

  try {
    const stored = localStorage.getItem(`sn_${name}`);
    if (stored) return stored;
  } catch {
    // Ignore storage access errors (e.g., blocked)
  }

  if (win.parent?.VITE_ENV?.[name]) {
    return win.parent.VITE_ENV[name];
  }

  return null;
}

export function getRuntimeApiKey(provider: RuntimeApiProvider): string | null {
  const envVar = ENV_VAR_BY_PROVIDER[provider];
  return readRuntimeEnvVar(envVar);
}
