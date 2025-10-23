"use client";

import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { keysAPI } from "@/lib/api";
import {
  AI_PROVIDER_OPTIONS,
  DEFAULT_AI_PROVIDER,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
} from "@/lib/validation-schemas";
import { byokService } from "@/services/byok.service";
import type { APIKeyInfo } from "@/types/api-key";
import { CheckCircle2, Copy, KeyRound, Loader2, Lock, Plug, Server } from "lucide-react";

type Provider = (typeof AI_PROVIDER_OPTIONS)[number];
type StorageMode = "server" | "session";

interface ProviderState {
  key: string;
  storage: StorageMode;
  serverStored: boolean;
  sessionStored: boolean;
  createdAt?: string;
  lastUsedAt?: string | null;
  loading: boolean;
}

const PROVIDER_DETAILS: Record<Provider, { title: string; description: string }> = {
  openai: {
    title: "OpenAI",
    description:
      "Override the default Responses API key when you want per-instructor usage tracking or different billing scopes.",
  },
  gemini: {
    title: "Google Gemini",
    description:
      "Store a Gemini key for direct model calls or keep it in-session for lightweight experimentation.",
  },
  openrouter: {
    title: "OpenRouter",
    description:
      "Route requests through OpenRouter with either server-side encryption or session-only keys for BYOK scenarios.",
  },
} as const;

const OPENAI_MODEL_HINT = DEFAULT_OPENAI_MODEL;
const GEMINI_MODEL_HINT = DEFAULT_GEMINI_MODEL;

const buildInitialState = (): Record<Provider, ProviderState> => {
  const summary = new Map(
    byokService.getSummary().map((entry) => [entry.provider, entry.storedAt]),
  );
  return AI_PROVIDER_OPTIONS.reduce<Record<Provider, ProviderState>>(
    (acc, provider) => {
      const hasSession = summary.has(provider);
      acc[provider] = {
        key: "",
        storage: hasSession ? "session" : "server",
        serverStored: false,
        sessionStored: hasSession,
        createdAt: undefined,
        lastUsedAt: undefined,
        loading: false,
      };
      return acc;
    },
    {} as Record<Provider, ProviderState>,
  );
};

const formatTimestamp = (iso?: string | null) => {
  if (!iso) return "Never";
  try {
    return new Intl.DateTimeFormat("en", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
};

export default function SettingsPage() {
  const [providerStates, setProviderStates] =
    useState<Record<Provider, ProviderState>>(buildInitialState());
  const [loading, setLoading] = useState(true);

  const sessionSummary = useMemo(() => byokService.getSummary(), []);

  useEffect(() => {
    const loadKeys = async () => {
      setLoading(true);
      try {
        const response = await keysAPI.list();
        const serverKeys = response.data as APIKeyInfo[];
        setProviderStates((prev) => {
          const next = buildInitialState();
          AI_PROVIDER_OPTIONS.forEach((provider) => {
            next[provider] = {
              ...next[provider],
              ...prev[provider],
              key: "",
              loading: false,
            };
          });
          serverKeys.forEach((entry) => {
            const provider = entry.provider as Provider;
            if (!next[provider]) return;
            next[provider] = {
              ...next[provider],
              serverStored: true,
              storage: "server",
              createdAt: entry.created_at,
              lastUsedAt: entry.last_used_at,
              loading: false,
            };
          });
          return next;
        });
      } catch (error) {
        console.error(error);
        toast.error("Failed to load stored keys");
      } finally {
        setLoading(false);
      }
    };

    loadKeys();
  }, []);

  const updateState = (provider: Provider, partial: Partial<ProviderState>) => {
    setProviderStates((prev) => ({
      ...prev,
      [provider]: { ...prev[provider], ...partial },
    }));
  };

  const syncSessionFlags = () => {
    const summary = new Set(byokService.getSummary().map((entry) => entry.provider));
    setProviderStates((prev) => {
      const next = { ...prev } as Record<Provider, ProviderState>;
      AI_PROVIDER_OPTIONS.forEach((provider) => {
        next[provider] = {
          ...next[provider],
          sessionStored: summary.has(provider),
          storage: summary.has(provider) ? "session" : next[provider].storage,
        };
      });
      return next;
    });
  };

  const handleStorageToggle = (provider: Provider, mode: StorageMode) => {
    updateState(provider, { storage: mode });
  };

  const handleKeyChange = (provider: Provider, value: string) => {
    updateState(provider, { key: value });
  };

  const handleSave = async (provider: Provider) => {
    const state = providerStates[provider];
    const trimmedKey = state.key.trim();
    if (!trimmedKey) {
      toast.error("Enter an API key before saving");
      return;
    }

    updateState(provider, { loading: true });

    try {
      if (state.storage === "server") {
        const response = await keysAPI.upsert({
          provider,
          api_key: trimmedKey,
        });
        byokService.clearSessionKey(provider);
        updateState(provider, {
          key: "",
          serverStored: true,
          sessionStored: false,
          createdAt: response.data.created_at,
          lastUsedAt: response.data.last_used_at,
          loading: false,
        });
        toast.success("Key stored securely on the server");
      } else {
        byokService.setSessionKey(provider, trimmedKey);
        await keysAPI.delete(provider).catch(() => undefined);
        updateState(provider, {
          key: "",
          serverStored: false,
          sessionStored: true,
          loading: false,
        });
        toast.success("Session-only key saved in this browser");
      }
      syncSessionFlags();
    } catch (error) {
      console.error(error);
      toast.error("Unable to save key");
      updateState(provider, { loading: false });
    }
  };

  const handleDelete = async (provider: Provider) => {
    updateState(provider, { loading: true });
    try {
      await keysAPI.delete(provider).catch(() => undefined);
    } finally {
      byokService.clearSessionKey(provider);
      updateState(provider, {
        key: "",
        serverStored: false,
        sessionStored: false,
        createdAt: undefined,
        lastUsedAt: undefined,
        loading: false,
      });
      syncSessionFlags();
      toast.success("Provider key removed");
    }
  };

  const getModelHint = (provider: Provider) => {
    if (provider === "openai") return `Defaults to ${OPENAI_MODEL_HINT}`;
    if (provider === "gemini") return `Defaults to ${GEMINI_MODEL_HINT}`;
    return "Specify the OpenRouter route identifier";
  };

  return (
    <div className="container mx-auto px-6 py-10 space-y-8">
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="rounded-3xl bg-white shadow-xl border border-slate-200 p-8"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Model Providers & Keys</h1>
            <p className="mt-2 text-sm text-slate-700 max-w-2xl">
              Configure which API keys should be used when routing requests to different model
              providers. Keys can be stored securely on the server or kept in this browser session
              only.
            </p>
          </div>
          {sessionSummary.length > 0 && (
            <div className="bg-slate-100 border border-slate-200 rounded-2xl px-4 py-3 text-sm text-slate-700">
              <strong>Session Keys:</strong>
              <ul className="mt-1 space-y-1">
                {sessionSummary.map((entry) => (
                  <li key={entry.provider}>{entry.provider}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </motion.div>

      {loading && (
        <div className="flex items-center space-x-2 text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span className="text-sm">Loading provider information…</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {AI_PROVIDER_OPTIONS.map((provider) => {
          const state = providerStates[provider];
          const details = PROVIDER_DETAILS[provider];
          return (
            <Card key={provider} className="border border-slate-200 shadow-lg rounded-3xl">
              <CardHeader className="space-y-2">
                <CardTitle className="flex items-center justify-between text-lg font-semibold text-slate-900">
                  {details.title}
                  <span className="text-xs uppercase tracking-wide text-slate-500">{provider}</span>
                </CardTitle>
                <CardDescription className="text-sm text-slate-700">
                  {details.description}
                </CardDescription>
                <div className="flex flex-wrap gap-2 pt-2">
                  {state.serverStored && (
                    <Badge
                      variant="secondary"
                      className="bg-lime-100 text-lime-800 flex items-center gap-1"
                    >
                      <Lock className="h-3 w-3" /> Server stored
                    </Badge>
                  )}
                  {state.sessionStored && (
                    <Badge
                      variant="secondary"
                      className="bg-slate-200 text-slate-800 flex items-center gap-1"
                    >
                      <Plug className="h-3 w-3" /> Session key active
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="flex flex-col gap-3">
                  <Label className="text-sm font-medium text-slate-800">Storage Mode</Label>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={state.storage === "server" ? "default" : "outline"}
                      className="flex-1 flex items-center justify-center gap-2"
                      onClick={() => handleStorageToggle(provider, "server")}
                    >
                      <Server className="h-4 w-4" />
                      Server encrypted
                    </Button>
                    <Button
                      type="button"
                      variant={state.storage === "session" ? "default" : "outline"}
                      className="flex-1 flex items-center justify-center gap-2"
                      onClick={() => handleStorageToggle(provider, "session")}
                    >
                      <Plug className="h-4 w-4" />
                      This browser
                    </Button>
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="text-sm font-medium text-slate-800 flex items-center gap-2">
                    API Key
                    <Badge variant="outline" className="text-xs">
                      {provider === "openai"
                        ? `Default: ${DEFAULT_AI_PROVIDER === "openai" ? "Server" : "Env"}`
                        : provider === "gemini"
                          ? `Model hint: ${GEMINI_MODEL_HINT}`
                          : "Bring Your Own Key"}
                    </Badge>
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      type="password"
                      autoComplete="off"
                      placeholder={
                        provider === "openai"
                          ? "sk-..."
                          : provider === "gemini"
                            ? "AIzz..."
                            : "router/provider:model"
                      }
                      value={state.key}
                      onChange={(event) => handleKeyChange(provider, event.target.value)}
                      className="bg-white"
                    />
                    {state.sessionStored && (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          const sessionKey = byokService.getSessionKey(provider);
                          if (!sessionKey) {
                            toast.error("No session key available to copy");
                            return;
                          }
                          navigator.clipboard
                            .writeText(sessionKey)
                            .then(() => toast.success("Session key copied to clipboard"))
                            .catch(() => toast.error("Unable to copy key"));
                        }}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">{getModelHint(provider)}</p>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Created: {formatTimestamp(state.createdAt)}</span>
                  <span>Last used: {formatTimestamp(state.lastUsedAt)}</span>
                </div>

                <div className="flex gap-2">
                  <Button
                    className="flex-1"
                    onClick={() => handleSave(provider)}
                    disabled={state.loading}
                  >
                    {state.loading ? (
                      <span className="flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving…
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <KeyRound className="h-4 w-4" /> Save Key
                      </span>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleDelete(provider)}
                    disabled={state.loading || (!state.serverStored && !state.sessionStored)}
                  >
                    Remove
                  </Button>
                </div>

                {(state.serverStored || state.sessionStored) && (
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <CheckCircle2 className="h-4 w-4 text-lime-500" />
                    Active configuration in place
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
