const SESSION_KEY_STORAGE = "byok:session-provider-keys";

type Provider = "openai" | "gemini" | "openrouter";

interface SessionKeyPayload {
  key: string;
  storedAt: number;
}

type SessionKeyMap = Partial<Record<Provider, SessionKeyPayload>>;

function readMap(): SessionKeyMap {
  if (typeof window === "undefined") {
    return {};
  }
  try {
    const raw = sessionStorage.getItem(SESSION_KEY_STORAGE);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as SessionKeyMap;
    return parsed;
  } catch {
    return {};
  }
}

function writeMap(map: SessionKeyMap) {
  if (typeof window === "undefined") {
    return;
  }
  if (!Object.keys(map).length) {
    sessionStorage.removeItem(SESSION_KEY_STORAGE);
    return;
  }
  sessionStorage.setItem(SESSION_KEY_STORAGE, JSON.stringify(map));
}

export const byokService = {
  setSessionKey(provider: Provider, key: string) {
    const map = readMap();
    map[provider] = { key, storedAt: Date.now() };
    writeMap(map);
  },
  getSessionKey(provider: Provider): string | null {
    const map = readMap();
    return map[provider]?.key ?? null;
  },
  clearSessionKey(provider: Provider) {
    const map = readMap();
    if (map[provider]) {
      delete map[provider];
      writeMap(map);
    }
  },
  hasSessionKey(provider: Provider): boolean {
    return !!readMap()[provider];
  },
  clearAll() {
    if (typeof window === "undefined") {
      return;
    }
    sessionStorage.removeItem(SESSION_KEY_STORAGE);
  },
  getSummary() {
    const map = readMap();
    return Object.entries(map).map(([provider, payload]) => ({
      provider: provider as Provider,
      storedAt: payload?.storedAt ?? 0,
    }));
  },
};
