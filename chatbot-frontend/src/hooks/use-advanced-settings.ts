import {
  AI_PROVIDER_OPTIONS,
  DEFAULT_AI_PROVIDER,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
} from "@/lib/validation-schemas";
import { useCallback, useReducer } from "react";

// Types
export type AIProvider = (typeof AI_PROVIDER_OPTIONS)[number];
export type WebSearchProvider = "openai" | "firecrawl" | "all";

export interface AdvancedSettings {
  aiProvider: AIProvider;
  model: string;
  enableWebSearch: boolean;
  webSearchProvider: WebSearchProvider;
  enableCodeInterpreter: boolean;
}

// Action types
export type AdvancedSettingsAction =
  | { type: "SET_PROVIDER"; payload: AIProvider }
  | { type: "SET_MODEL"; payload: string }
  | { type: "SET_WEB_SEARCH"; payload: boolean }
  | { type: "SET_WEB_SEARCH_PROVIDER"; payload: WebSearchProvider }
  | { type: "SET_CODE_INTERPRETER"; payload: boolean }
  | { type: "RESET_TO_DEFAULTS" }
  | { type: "LOAD_SETTINGS"; payload: AdvancedSettings };

// Initial state factory
const createInitialState = (override?: Partial<AdvancedSettings>): AdvancedSettings => ({
  aiProvider: DEFAULT_AI_PROVIDER,
  model:
    DEFAULT_AI_PROVIDER === "openai"
      ? DEFAULT_OPENAI_MODEL
      : DEFAULT_AI_PROVIDER === "gemini"
        ? DEFAULT_GEMINI_MODEL
        : "",
  enableWebSearch: false,
  webSearchProvider: "firecrawl",
  enableCodeInterpreter: DEFAULT_AI_PROVIDER === "openai",
  ...override,
});

// Reducer function
function advancedSettingsReducer(
  state: AdvancedSettings,
  action: AdvancedSettingsAction,
): AdvancedSettings {
  switch (action.type) {
    case "SET_PROVIDER": {
      const newProvider = action.payload;
      const baseState = {
        ...state,
        aiProvider: newProvider,
      };

      // Provider-specific logic
      if (newProvider === "openai") {
        return {
          ...baseState,
          model: DEFAULT_OPENAI_MODEL,
          enableCodeInterpreter: true,
          // Keep existing web search settings for OpenAI
        };
      } else if (newProvider === "gemini") {
        return {
          ...baseState,
          model: DEFAULT_GEMINI_MODEL,
          enableCodeInterpreter: false,
          enableWebSearch: false,
          webSearchProvider: "firecrawl",
        };
      } else {
        // OpenRouter or other providers
        return {
          ...baseState,
          model: "",
          enableCodeInterpreter: false,
          enableWebSearch: false,
          webSearchProvider: "firecrawl",
        };
      }
    }

    case "SET_MODEL":
      return {
        ...state,
        model: action.payload,
      };

    case "SET_WEB_SEARCH": {
      const enableWebSearch = action.payload;
      return {
        ...state,
        enableWebSearch,
        // Reset web search provider if disabling
        webSearchProvider: enableWebSearch ? state.webSearchProvider : "firecrawl",
      };
    }

    case "SET_WEB_SEARCH_PROVIDER":
      return {
        ...state,
        webSearchProvider: action.payload,
      };

    case "SET_CODE_INTERPRETER":
      return {
        ...state,
        enableCodeInterpreter: action.payload,
      };

    case "RESET_TO_DEFAULTS":
      return createInitialState();

    case "LOAD_SETTINGS":
      return action.payload;

    default:
      return state;
  }
}

// Custom hook
export function useAdvancedSettings(initialSettings?: Partial<AdvancedSettings>) {
  const [settings, dispatch] = useReducer(
    advancedSettingsReducer,
    createInitialState(initialSettings),
  );

  // Action creators
  const setProvider = useCallback((provider: AIProvider) => {
    dispatch({ type: "SET_PROVIDER", payload: provider });
  }, []);

  const setModel = useCallback((model: string) => {
    dispatch({ type: "SET_MODEL", payload: model });
  }, []);

  const setWebSearch = useCallback((enabled: boolean) => {
    dispatch({ type: "SET_WEB_SEARCH", payload: enabled });
  }, []);

  const setWebSearchProvider = useCallback((provider: WebSearchProvider) => {
    dispatch({ type: "SET_WEB_SEARCH_PROVIDER", payload: provider });
  }, []);

  const setCodeInterpreter = useCallback((enabled: boolean) => {
    dispatch({ type: "SET_CODE_INTERPRETER", payload: enabled });
  }, []);

  const resetToDefaults = useCallback(() => {
    dispatch({ type: "RESET_TO_DEFAULTS" });
  }, []);

  const loadSettings = useCallback((newSettings: AdvancedSettings) => {
    dispatch({ type: "LOAD_SETTINGS", payload: newSettings });
  }, []);

  // Helper functions
  const isOpenAIProvider = settings.aiProvider === "openai";
  const isOpenRouterProvider = settings.aiProvider === "openrouter";
  const isGeminiProvider = settings.aiProvider === "gemini";

  const requiresModel =
    settings.aiProvider !== DEFAULT_AI_PROVIDER || settings.aiProvider === "openrouter";

  return {
    settings,
    actions: {
      setProvider,
      setModel,
      setWebSearch,
      setWebSearchProvider,
      setCodeInterpreter,
      resetToDefaults,
      loadSettings,
    },
    computed: {
      isOpenAIProvider,
      isOpenRouterProvider,
      isGeminiProvider,
      requiresModel,
    },
  };
}
