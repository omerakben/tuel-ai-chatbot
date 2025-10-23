"use client";

import { FileUpload } from "@/components/file-upload";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EnhancedInput, EnhancedTextarea } from "@/components/ui/enhanced-form-fields";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VectorStoreStats } from "@/components/vector-store-stats";
import { chatbotAPI } from "@/lib/api";
import {
  GEMINI_MODEL_OPTIONS,
  OPENAI_MODEL_OPTIONS,
  OPENROUTER_PRESETS,
  PROVIDER_LABELS,
} from "@/lib/constants";
import {
  AI_PROVIDER_OPTIONS,
  DEFAULT_AI_PROVIDER,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
} from "@/lib/validation-schemas";
import { ChatbotFile, ChatbotURL } from "@/types/chatbot";
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Code,
  ExternalLink,
  Globe,
  Loader2,
  Plus,
  Settings,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export default function EditChatbotPage() {
  const router = useRouter();
  const params = useParams();
  const chatbotId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("basic");
  const [deleteFileId, setDeleteFileId] = useState<string | null>(null);
  const [deleteUrlId, setDeleteUrlId] = useState<string | null>(null);

  // Basic Info
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [courseId, setCourseId] = useState("");
  const [department, setDepartment] = useState("");
  const [instructorEmail, setInstructorEmail] = useState("");
  const [isPublished, setIsPublished] = useState(false);

  // Personality
  const [tone, setTone] = useState<"professional" | "friendly" | "concise" | "detailed">(
    "professional",
  );
  const [temperature, setTemperature] = useState([0.7]);
  const [maxTokens, setMaxTokens] = useState([500]);
  const [customInstructions, setCustomInstructions] = useState("");
  const [citationStyle, setCitationStyle] = useState<"APA" | "MLA" | "Chicago" | "Harvard">("APA");

  // Knowledge Sources
  const [existingFiles, setExistingFiles] = useState<ChatbotFile[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [existingUrls, setExistingUrls] = useState<ChatbotURL[]>([]);
  const [newUrls, setNewUrls] = useState<string[]>([""]);
  const [uploadProgress, setUploadProgress] = useState<{
    [key: string]: number;
  }>({});
  const [uploading, setUploading] = useState(false);

  // Advanced Settings
  const [aiProvider, setAiProvider] =
    useState<(typeof AI_PROVIDER_OPTIONS)[number]>(DEFAULT_AI_PROVIDER);
  const [model, setModel] = useState<string>(
    DEFAULT_AI_PROVIDER === "openai"
      ? DEFAULT_OPENAI_MODEL
      : DEFAULT_AI_PROVIDER === "gemini"
        ? DEFAULT_GEMINI_MODEL
        : "",
  );
  const [modelError, setModelError] = useState<string | null>(null);
  const [enableWebSearch, setEnableWebSearch] = useState(false);
  const [webSearchProvider, setWebSearchProvider] = useState<"openai" | "firecrawl" | "all">(
    "firecrawl",
  );
  const [enableCodeInterpreter, setEnableCodeInterpreter] = useState(false);

  const handleProviderChange = (value: (typeof AI_PROVIDER_OPTIONS)[number]) => {
    const previousWebSearch = enableWebSearch;
    setAiProvider(value);
    setModelError(null);

    if (value === "openai") {
      setModel(DEFAULT_OPENAI_MODEL);
      setEnableCodeInterpreter(true);
    } else if (value === "gemini") {
      setModel(DEFAULT_GEMINI_MODEL);
      setEnableCodeInterpreter(false);
    } else {
      setModel("");
      setEnableCodeInterpreter(false);
    }

    setEnableWebSearch(value === "openai" ? previousWebSearch : false);
    if (value !== "openai") {
      setWebSearchProvider("firecrawl");
    }
  };

  const providerModelOptions =
    aiProvider === "openai"
      ? OPENAI_MODEL_OPTIONS
      : aiProvider === "gemini"
        ? GEMINI_MODEL_OPTIONS
        : [];
  const isOpenAIProvider = aiProvider === "openai";
  const isOpenRouterProvider = aiProvider === "openrouter";

  useEffect(() => {
    const loadChatbot = async () => {
      try {
        const [chatbotRes, filesRes, urlsRes] = await Promise.all([
          chatbotAPI.get(chatbotId),
          chatbotAPI.listFiles(chatbotId),
          chatbotAPI.listUrls(chatbotId),
        ]);

        const chatbot = chatbotRes.data;
        setName(chatbot.name);
        setDescription(chatbot.description || "");
        setCourseId(chatbot.course_id || "");
        setDepartment(chatbot.department || "");
        setInstructorEmail(chatbot.instructor_email || "");
        setIsPublished(chatbot.is_published);
        setTone(chatbot.tone || "professional");
        setTemperature([chatbot.temperature || 0.7]);
        setMaxTokens([chatbot.max_tokens || 500]);
        setCustomInstructions(chatbot.custom_instructions || "");
        setCitationStyle(chatbot.citation_style || "APA");
        const provider = (chatbot.ai_provider ||
          DEFAULT_AI_PROVIDER) as (typeof AI_PROVIDER_OPTIONS)[number];
        setAiProvider(provider);
        const nextModel =
          chatbot.model ||
          (provider === "openai"
            ? DEFAULT_OPENAI_MODEL
            : provider === "gemini"
              ? DEFAULT_GEMINI_MODEL
              : "");
        setModel(nextModel);
        setModelError(null);

        const allowOpenAITools = provider === "openai";
        const webSearchEnabled = allowOpenAITools && (chatbot.enable_web_search || false);
        setEnableWebSearch(webSearchEnabled);
        setWebSearchProvider(
          webSearchEnabled
            ? (chatbot.web_search_provider as "openai" | "firecrawl" | "all") || "firecrawl"
            : "firecrawl",
        );
        setEnableCodeInterpreter(allowOpenAITools && (chatbot.enable_code_interpreter || false));

        setExistingFiles(filesRes.data.files || []);
        setExistingUrls(urlsRes.data.urls || []);
      } catch (error) {
        toast.error("Failed to load chatbot");
        console.error(error);
      } finally {
        setLoading(false);
      }
    };

    loadChatbot();
  }, [chatbotId]);

  const handleUpdate = async () => {
    if (!name.trim()) {
      toast.error("Please enter a chatbot name");
      return;
    }

    const trimmedModel = model.trim();
    const requiresModel = aiProvider !== DEFAULT_AI_PROVIDER || aiProvider === "openrouter";
    if (requiresModel && !trimmedModel) {
      setModelError("Please specify a model for the selected provider");
      toast.error("Model is required for this provider");
      return;
    }

    const isOpenAI = aiProvider === "openai";

    setSaving(true);
    try {
      // Update chatbot
      const chatbotData = {
        name,
        description,
        course_id: courseId,
        department,
        instructor_email: instructorEmail,
        tone,
        temperature: temperature[0],
        max_tokens: maxTokens[0],
        custom_instructions: customInstructions,
        citation_style: citationStyle,
        ai_provider: aiProvider,
        model: trimmedModel || undefined,
        enable_web_search: isOpenAI && enableWebSearch,
        web_search_provider: (isOpenAI && enableWebSearch ? webSearchProvider : "openai") as
          | "openai"
          | "firecrawl"
          | "all",
        enable_code_interpreter: isOpenAI && enableCodeInterpreter,
      };

      await chatbotAPI.update(chatbotId, chatbotData);

      // Upload new files - use batch upload for better performance
      if (newFiles.length > 0) {
        setUploading(true);
        try {
          if (newFiles.length > 1) {
            // Use batch upload for multiple files
            await chatbotAPI.uploadFilesBatch(chatbotId, newFiles, (progress) => {
              // Update overall progress
              const progressMap: { [key: string]: number } = {};
              newFiles.forEach((file) => {
                progressMap[file.name] = progress;
              });
              setUploadProgress(progressMap);
            });
          } else {
            // Single file upload
            const file = newFiles[0];
            await chatbotAPI.uploadFile(chatbotId, file, (progress) => {
              setUploadProgress({ [file.name]: progress });
            });
          }
          // Reload files to show newly uploaded ones
          const filesRes = await chatbotAPI.listFiles(chatbotId);
          setExistingFiles(filesRes.data.files || []);
          setNewFiles([]);
          setUploadProgress({});
        } finally {
          setUploading(false);
        }
      }

      // Add new URLs
      for (const url of newUrls.filter((u) => u.trim())) {
        await chatbotAPI.addUrl(chatbotId, url);
      }

      toast.success("Chatbot updated successfully!");
      router.push("/dashboard");
    } catch (error) {
      toast.error("Failed to update chatbot");
      console.error(error);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFile = async () => {
    if (!deleteFileId) return;

    try {
      await chatbotAPI.deleteFile(chatbotId, deleteFileId);
      setExistingFiles(existingFiles.filter((f) => f.id !== deleteFileId));
      toast.success("File deleted successfully");
    } catch {
      toast.error("Failed to delete file");
    } finally {
      setDeleteFileId(null);
    }
  };

  const handleDeleteUrl = async () => {
    if (!deleteUrlId) return;

    try {
      await chatbotAPI.deleteUrl(chatbotId, deleteUrlId);
      setExistingUrls(existingUrls.filter((u) => u.id !== deleteUrlId));
      toast.success("URL removed successfully");
    } catch {
      toast.error("Failed to remove URL");
    } finally {
      setDeleteUrlId(null);
    }
  };

  const handlePublishToggle = async () => {
    try {
      if (isPublished) {
        await chatbotAPI.unpublish(chatbotId);
        setIsPublished(false);
        toast.success("Chatbot unpublished");
      } else {
        await chatbotAPI.publish(chatbotId);
        setIsPublished(true);
        toast.success("Chatbot published");
      }
    } catch {
      toast.error("Failed to update publish status");
    }
  };

  const addUrl = () => {
    setNewUrls([...newUrls, ""]);
  };

  const updateUrl = (index: number, value: string) => {
    const urls = [...newUrls];
    urls[index] = value;
    setNewUrls(urls);
  };

  const removeUrl = (index: number) => {
    setNewUrls(newUrls.filter((_, i) => i !== index));
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-800/20 via-lime-500/15 to-slate-800/20 flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
        >
          <Loader2 className="h-8 w-8 text-slate-800" />
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-800/20 via-lime-500/15 to-slate-800/20 relative overflow-hidden">
      {/* Animated Background Elements */}
      <motion.div
        animate={{
          opacity: [0.03, 0.08, 0.03],
          scale: [1, 1.1, 1],
        }}
        transition={{
          duration: 25,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="absolute top-20 left-20 w-[400px] h-[400px] bg-gradient-to-r from-slate-800/10 to-lime-500/10 rounded-full blur-3xl"
      />
      <motion.div
        animate={{
          opacity: [0.02, 0.06, 0.02],
          scale: [1.1, 1, 1.1],
        }}
        transition={{
          duration: 30,
          repeat: Infinity,
          ease: "easeInOut",
          delay: 5,
        }}
        className="absolute bottom-20 right-20 w-[500px] h-[500px] bg-gradient-to-r from-lime-500/8 to-slate-800/8 rounded-full blur-3xl"
      />

      <div className="container mx-auto py-6 px-4 max-w-4xl relative z-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between mb-4">
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Link href="/dashboard">
                <Button
                  variant="ghost"
                  size="icon"
                  className="bg-white/90 hover:bg-white hover:shadow-lg transition-all duration-300 rounded-[1rem] border border-white/20"
                >
                  <ArrowLeft className="h-5 w-5 text-slate-800" />
                </Button>
              </Link>
            </motion.div>
            <div className="flex-1 text-center px-4">
              <motion.h1
                initial={{ opacity: 0, y: -10 }}
                animate={{
                  opacity: 1,
                  y: 0,
                }}
                transition={{
                  duration: 0.6,
                  delay: 0.1,
                }}
                className="text-3xl font-bold text-white mb-1 drop-shadow-lg"
              >
                Edit Chatbot
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="text-base text-white font-medium drop-shadow-md"
              >
                Update your AI course assistant configuration
              </motion.p>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                className={`rounded-[1rem] px-3 py-1 font-medium ${
                  isPublished
                    ? "bg-green-100 text-green-600 border-green-200"
                    : "bg-lime-500/20 text-lime-600 border-lime-500/30"
                }`}
              >
                {isPublished ? "Online" : "Draft"}
              </Badge>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button
                  variant="outline"
                  onClick={handlePublishToggle}
                  className={`rounded-[1rem] font-medium transition-all duration-300 ${
                    isPublished
                      ? "bg-red-50 hover:bg-red-100 border border-red-300 hover:border-red-400 text-red-600 hover:text-red-700 shadow-sm hover:shadow-md"
                      : "bg-white/90 hover:bg-white border-white/50 hover:shadow-lg"
                  }`}
                >
                  {isPublished ? "Unpublish" : "Publish"}
                </Button>
              </motion.div>
            </div>
          </div>
        </motion.div>

        {/* Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="w-full flex justify-center"
        >
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full max-w-[600px] mx-auto mb-8 bg-white/90 backdrop-blur-sm rounded-[2rem] p-1.5 shadow-xl border border-white/50 grid-cols-4 h-auto">
              <TabsTrigger
                value="basic"
                className="relative flex items-center gap-2 rounded-[1.2rem] px-6 py-3 transition-all duration-300 font-medium text-gray-700 hover:text-slate-800 data-[state=active]:bg-gradient-to-r data-[state=active]:from-lime-500 data-[state=active]:to-slate-800 data-[state=active]:text-white data-[state=active]:shadow-lg"
              >
                <Bot className="h-4 w-4" />
                <span>Basic Info</span>
              </TabsTrigger>
              <TabsTrigger
                value="personality"
                className="relative flex items-center gap-2 rounded-[1.2rem] px-6 py-3 transition-all duration-300 font-medium text-gray-700 hover:text-slate-800 data-[state=active]:bg-gradient-to-r data-[state=active]:from-slate-800 data-[state=active]:to-lime-500 data-[state=active]:text-white data-[state=active]:shadow-lg"
              >
                <Settings className="h-4 w-4" />
                <span>Personality</span>
              </TabsTrigger>
              <TabsTrigger
                value="knowledge"
                className="relative flex items-center gap-2 rounded-[1.2rem] px-6 py-3 transition-all duration-300 font-medium text-gray-700 hover:text-slate-800 data-[state=active]:bg-gradient-to-r data-[state=active]:from-lime-500 data-[state=active]:to-slate-800 data-[state=active]:text-white data-[state=active]:shadow-lg"
              >
                <BookOpen className="h-4 w-4" />
                <span>Knowledge</span>
              </TabsTrigger>
              <TabsTrigger
                value="advanced"
                className="relative flex items-center gap-2 rounded-[1.2rem] px-6 py-3 transition-all duration-300 font-medium text-gray-700 hover:text-slate-800 data-[state=active]:bg-gradient-to-r data-[state=active]:from-lime-500 data-[state=active]:to-slate-800 data-[state=active]:text-white data-[state=active]:shadow-lg"
              >
                <Zap className="h-4 w-4" />
                <span>Advanced</span>
              </TabsTrigger>
            </TabsList>

            {/* Basic Info Tab */}
            <TabsContent value="basic">
              <AnimatePresence mode="wait">
                <motion.div
                  key="basic"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.4 }}
                >
                  <Card className="shadow-xl border-0 bg-white/95 backdrop-blur-sm rounded-[2rem] overflow-hidden">
                    <CardHeader className="bg-gradient-to-r from-slate-800/10 to-lime-500/10 rounded-t-[2rem] px-6 py-6">
                      <CardTitle className="flex items-center space-x-3">
                        <motion.div
                          whileHover={{ rotate: 10, scale: 1.1 }}
                          className="w-10 h-10 bg-gradient-to-r from-slate-800 to-slate-800 rounded-[1rem] flex items-center justify-center shadow-lg"
                        >
                          <Bot className="w-5 h-5 text-lime-500" />
                        </motion.div>
                        <span className="text-xl font-bold text-gray-900">Basic Information</span>
                      </CardTitle>
                      <CardDescription className="text-sm mt-2 ml-13 text-gray-800 font-medium">
                        Update the essential details of your chatbot
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="px-6 py-6 space-y-6">
                      <motion.div
                        whileHover={{ scale: 1.01, y: -2 }}
                        className="space-y-6 p-6 border-2 border-slate-800/20 rounded-[1.5rem] bg-gradient-to-r from-white to-slate-100 shadow-lg hover:shadow-xl transition-all duration-300"
                      >
                        <div className="grid gap-6 lg:grid-cols-2">
                          <EnhancedInput
                            id="chatbot-name"
                            label="Chatbot Name"
                            required
                            placeholder="e.g., CS101 Assistant"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            errors={name.trim() ? [] : ["Chatbot name is required"]}
                            isValid={name.trim().length >= 3}
                            description="Choose a descriptive name for your course assistant"
                          />
                          <EnhancedInput
                            id="courseId"
                            label="Course ID"
                            required
                            placeholder="e.g., CS101"
                            value={courseId}
                            onChange={(e) => setCourseId(e.target.value)}
                            errors={courseId.trim() ? [] : ["Course ID is required"]}
                            isValid={courseId.trim().length > 0}
                            description="Official course identifier"
                          />
                          <EnhancedInput
                            id="department"
                            label="Department"
                            required
                            placeholder="e.g., Computer Science"
                            value={department}
                            onChange={(e) => setDepartment(e.target.value)}
                            errors={department.trim() ? [] : ["Department is required"]}
                            isValid={department.trim().length > 0}
                            description="Academic department"
                          />
                          <EnhancedInput
                            id="instructorEmail"
                            label="Instructor Email"
                            required
                            type="email"
                            placeholder="instructor@tuel.ai"
                            value={instructorEmail}
                            onChange={(e) => setInstructorEmail(e.target.value)}
                            errors={
                              instructorEmail.includes("@tuel.ai")
                                ? []
                                : ["Must be a valid @tuel.ai email"]
                            }
                            isValid={instructorEmail.includes("@tuel.ai")}
                            description="Must be a valid @tuel.ai email address"
                          />
                          <EnhancedTextarea
                            id="description"
                            label="Description"
                            placeholder="Brief description of what this chatbot helps with..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            errors={[]}
                            isValid={true}
                            rows={3}
                            description="Explain what this chatbot will help students with"
                          />
                        </div>
                      </motion.div>

                      <motion.div
                        whileHover={{ scale: 1.01, y: -2 }}
                        className="space-y-6 p-6 border-2 border-slate-800/20 rounded-[1.5rem] bg-gradient-to-r from-white to-slate-100 shadow-lg hover:shadow-xl transition-all duration-300"
                      >
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                          <div className="flex items-center space-x-4">
                            <motion.div
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              className="w-12 h-12 bg-gradient-to-br from-slate-800 to-lime-500 rounded-[1rem] flex items-center justify-center shadow-lg"
                            >
                              <Bot className="w-6 h-6 text-white" />
                            </motion.div>
                            <div>
                              <Label className="text-lg font-semibold text-gray-900">
                                Model Provider
                              </Label>
                              <p className="text-sm text-gray-700 max-w-md">
                                Choose the LLM vendor and model configuration for this chatbot.
                              </p>
                            </div>
                          </div>
                          <div className="w-full max-w-xs">
                            <Label className="text-sm font-medium text-gray-900">Provider</Label>
                            <Select
                              value={aiProvider}
                              onValueChange={(value) =>
                                handleProviderChange(value as (typeof AI_PROVIDER_OPTIONS)[number])
                              }
                            >
                              <SelectTrigger className="mt-1">
                                <SelectValue placeholder="Select provider" />
                              </SelectTrigger>
                              <SelectContent>
                                {AI_PROVIDER_OPTIONS.map((provider) => (
                                  <SelectItem key={provider} value={provider}>
                                    {PROVIDER_LABELS[provider]}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <div className="grid gap-6 lg:grid-cols-2">
                          {isOpenRouterProvider ? (
                            <EnhancedInput
                              id="openrouter-model-edit"
                              label="Router Model ID"
                              value={model}
                              placeholder="e.g., openrouter/auto"
                              description="Enter the route identifier from OpenRouter."
                              onChange={(event) => {
                                setModel(event.target.value);
                                setModelError(null);
                              }}
                              errors={modelError ? [modelError] : []}
                            />
                          ) : (
                            <div className="space-y-2">
                              <Label className="text-sm font-medium text-gray-900">Model</Label>
                              <Select
                                value={model || providerModelOptions[0]?.value || ""}
                                onValueChange={(value) => {
                                  setModel(value);
                                  setModelError(null);
                                }}
                              >
                                <SelectTrigger className="w-full">
                                  <SelectValue placeholder="Select a model" />
                                </SelectTrigger>
                                <SelectContent>
                                  {providerModelOptions.map((option) => (
                                    <SelectItem key={option.value} value={option.value}>
                                      {option.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              {modelError && <p className="text-xs text-red-600">{modelError}</p>}
                            </div>
                          )}

                          <div className="space-y-2">
                            <Label className="text-sm font-medium text-gray-900">
                              Provider Notes
                            </Label>
                            <div className="text-sm text-gray-700 space-y-1">
                              {isOpenAIProvider && (
                                <>
                                  <p>
                                    OpenAI Responses unlocks tool calling, vector stores, and
                                    advanced reasoning support.
                                  </p>
                                  <p className="text-xs text-gray-500">
                                    Configure organization-level defaults via Settings.
                                  </p>
                                </>
                              )}
                              {aiProvider === "gemini" && (
                                <>
                                  <p>
                                    Gemini offers fast, multimodal responses. Ensure your Google AI
                                    Studio project is provisioned.
                                  </p>
                                  <p className="text-xs text-gray-500">
                                    Store keys server-side or keep a session-only key for
                                    experiments.
                                  </p>
                                </>
                              )}
                              {isOpenRouterProvider && (
                                <>
                                  <p>
                                    Route traffic through community or premium models using your
                                    OpenRouter account.
                                  </p>
                                  <p className="text-xs text-gray-500">
                                    Manage encrypted storage via Settings → API Keys or stay
                                    session-only for local tests.
                                  </p>
                                </>
                              )}
                            </div>
                            {isOpenRouterProvider && (
                              <div className="flex flex-wrap gap-2 pt-2">
                                {OPENROUTER_PRESETS.map((preset) => (
                                  <Button
                                    key={preset}
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="rounded-full"
                                    onClick={() => {
                                      setModel(preset);
                                      setModelError(null);
                                    }}
                                  >
                                    {preset}
                                  </Button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>

                      <motion.div
                        whileHover={{ scale: 1.02, y: -2 }}
                        className="flex items-center justify-between p-6 border-2 border-slate-800/20 rounded-[1.5rem] bg-gradient-to-r from-white to-slate-800/5 hover:border-slate-800/40 hover:from-slate-800/5 hover:to-slate-800/10 transition-all duration-300 shadow-lg hover:shadow-xl"
                      >
                        <div className="flex items-center space-x-4">
                          <motion.div
                            whileHover={{ rotate: 10, scale: 1.1 }}
                            className="w-12 h-12 bg-gradient-to-br from-blue-700 to-blue-400 rounded-[1rem] flex items-center justify-center shadow-lg"
                          >
                            <Globe className="w-6 h-6 text-white" />
                          </motion.div>
                          <div className="space-y-2">
                            <Label className="text-lg font-semibold text-gray-900">
                              Web Search
                            </Label>
                            <p className="text-sm text-gray-700 max-w-md">
                              Allow the assistant to fetch current information during conversations.
                            </p>
                            {!isOpenAIProvider && (
                              <p className="text-xs text-gray-500">
                                Available when OpenAI is the selected provider.
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col items-center space-y-2">
                          <Switch
                            disabled={!isOpenAIProvider}
                            checked={isOpenAIProvider && enableWebSearch}
                            onCheckedChange={(checked) => {
                              if (!isOpenAIProvider) return;
                              setEnableWebSearch(checked);
                            }}
                            className="scale-110"
                          />
                          <span className="text-xs text-gray-500 font-medium">
                            {isOpenAIProvider && enableWebSearch ? "ON" : "OFF"}
                          </span>
                        </div>
                      </motion.div>

                      {isOpenAIProvider && enableWebSearch ? (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="ml-2"
                        >
                          <Label className="text-sm font-medium text-gray-900">
                            Preferred Provider
                          </Label>
                          <Select
                            value={webSearchProvider}
                            onValueChange={(value) =>
                              setWebSearchProvider(value as "openai" | "firecrawl" | "all")
                            }
                          >
                            <SelectTrigger className="mt-1 w-full md:w-72">
                              <SelectValue placeholder="Select provider" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="openai">OpenAI Web Search</SelectItem>
                              <SelectItem value="firecrawl">Firecrawl</SelectItem>
                              <SelectItem value="all">Let the model decide</SelectItem>
                            </SelectContent>
                          </Select>
                          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 mt-3">
                            <p className="text-sm text-blue-800 font-medium">
                              💡 Firecrawl offers enriched crawling and extraction for complex
                              pages.
                            </p>
                          </div>
                        </motion.div>
                      ) : null}

                      <motion.div
                        whileHover={{ scale: 1.02, y: -2 }}
                        className="flex items-center justify-between p-6 border-2 border-lime-500/20 rounded-[1.5rem] bg-gradient-to-r from-white to-lime-500/5 hover:border-lime-500/40 hover:from-lime-500/5 hover:to-lime-500/10 transition-all duration-300 shadow-lg hover:shadow-xl"
                      >
                        <div className="flex items-center space-x-4">
                          <motion.div
                            whileHover={{ rotate: 10, scale: 1.1 }}
                            className="w-12 h-12 bg-gradient-to-r from-lime-500 to-lime-600 rounded-[1rem] flex items-center justify-center shadow-lg"
                          >
                            <Code className="w-6 h-6 text-white" />
                          </motion.div>
                          <div className="space-y-2">
                            <Label className="text-lg font-semibold text-gray-900">
                              Code Interpreter
                            </Label>
                            <p className="text-sm text-gray-700 max-w-md">
                              Enable code execution and analysis for programming and data science
                              courses.
                            </p>
                            {!isOpenAIProvider && (
                              <p className="text-xs text-gray-500">
                                Only available when OpenAI is the selected provider.
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col items-center space-y-2">
                          <Switch
                            disabled={!isOpenAIProvider}
                            checked={isOpenAIProvider && enableCodeInterpreter}
                            onCheckedChange={(checked) => {
                              if (!isOpenAIProvider) return;
                              setEnableCodeInterpreter(checked);
                            }}
                            className="scale-110"
                          />
                          <span className="text-xs text-gray-500 font-medium">
                            {isOpenAIProvider && enableCodeInterpreter ? "ON" : "OFF"}
                          </span>
                        </div>
                      </motion.div>
                    </CardContent>
                  </Card>
                </motion.div>
              </AnimatePresence>
            </TabsContent>

            {/* Personality Tab */}
            <TabsContent value="personality">
              <AnimatePresence mode="wait">
                <motion.div
                  key="personality"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.4 }}
                >
                  <Card className="shadow-xl border-0 bg-white/95 backdrop-blur-sm rounded-[2rem] overflow-hidden">
                    <CardHeader className="bg-gradient-to-r from-lime-500/10 to-slate-800/10 rounded-t-[2rem] px-6 py-6">
                      <CardTitle className="flex items-center space-x-3">
                        <motion.div
                          whileHover={{ rotate: 10, scale: 1.1 }}
                          className="w-10 h-10 bg-gradient-to-r from-slate-800 to-lime-500 rounded-[1rem] flex items-center justify-center shadow-lg"
                        >
                          <Settings className="w-5 h-5 text-white" />
                        </motion.div>
                        <span className="text-xl font-bold text-gray-900">
                          Personality & Behavior
                        </span>
                      </CardTitle>
                      <CardDescription className="text-sm mt-2 ml-13 text-gray-800 font-medium">
                        Configure how your chatbot responds to students
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="px-6 py-6 space-y-6">
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="space-y-2"
                      >
                        <Label
                          htmlFor="tone"
                          className="text-sm font-medium text-gray-900 block mb-2"
                        >
                          Response Tone *
                        </Label>
                        <Select
                          value={tone}
                          onValueChange={(value) =>
                            setTone(value as "professional" | "friendly" | "concise" | "detailed")
                          }
                        >
                          <SelectTrigger
                            id="tone"
                            className="bg-white/80 h-12 rounded-[1rem] border-gray-300 hover:border-slate-800/50 focus:border-slate-800 transition-colors duration-200"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="professional">
                              Professional - Formal academic tone
                            </SelectItem>
                            <SelectItem value="friendly">
                              Friendly - Approachable and warm
                            </SelectItem>
                            <SelectItem value="concise">
                              Concise - Brief and to the point
                            </SelectItem>
                            <SelectItem value="detailed">
                              Detailed - Comprehensive explanations
                            </SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-sm text-gray-600 mt-2">
                          Choose the communication style for your chatbot
                        </p>
                      </motion.div>

                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="space-y-2"
                      >
                        <Label className="text-sm font-medium text-gray-900 block mb-2">
                          Creativity Level: {temperature[0].toFixed(1)}
                        </Label>
                        <div className="px-2">
                          <Slider
                            value={temperature}
                            onValueChange={setTemperature}
                            min={0}
                            max={1}
                            step={0.1}
                            className="w-full"
                          />
                        </div>
                        <p className="text-sm text-gray-600 mt-2">
                          Lower values make responses more focused and deterministic, higher values
                          more creative
                        </p>
                      </motion.div>

                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        className="space-y-2"
                      >
                        <Label className="text-sm font-medium text-gray-900 block mb-2">
                          Response Length: {maxTokens[0]} tokens
                        </Label>
                        <div className="px-2">
                          <Slider
                            value={maxTokens}
                            onValueChange={setMaxTokens}
                            min={50}
                            max={1000}
                            step={50}
                            className="w-full"
                          />
                        </div>
                        <p className="text-sm text-gray-600 mt-2">
                          Approximate length of chatbot responses (1 token ≈ 0.75 words)
                        </p>
                      </motion.div>

                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                        className="space-y-2"
                      >
                        <Label
                          htmlFor="citation"
                          className="text-sm font-medium text-gray-900 block mb-2"
                        >
                          Citation Style *
                        </Label>
                        <Select
                          value={citationStyle}
                          onValueChange={(value) =>
                            setCitationStyle(value as "APA" | "MLA" | "Chicago" | "Harvard")
                          }
                        >
                          <SelectTrigger
                            id="citation"
                            className="bg-white/80 h-12 rounded-[1rem] border-gray-300 hover:border-slate-800/50 focus:border-slate-800 transition-colors duration-200"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="APA">APA Style</SelectItem>
                            <SelectItem value="MLA">MLA Style</SelectItem>
                            <SelectItem value="Chicago">Chicago Style</SelectItem>
                            <SelectItem value="Harvard">Harvard Style</SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-sm text-gray-600 mt-2">
                          Academic citation format for references
                        </p>
                      </motion.div>

                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5 }}
                      >
                        <EnhancedTextarea
                          id="instructions"
                          label="Custom Instructions"
                          placeholder="Additional specific instructions for the chatbot behavior..."
                          value={customInstructions}
                          onChange={(e) => setCustomInstructions(e.target.value)}
                          errors={[]}
                          rows={4}
                          description="Optional: Provide specific guidance for how the chatbot should behave in your course context"
                        />
                      </motion.div>
                    </CardContent>
                  </Card>
                </motion.div>
              </AnimatePresence>
            </TabsContent>

            {/* Knowledge Tab */}
            <TabsContent value="knowledge">
              <AnimatePresence mode="wait">
                <motion.div
                  key="knowledge"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.4 }}
                  className="space-y-6"
                >
                  {/* Vector Store Statistics */}
                  <VectorStoreStats chatbotId={chatbotId} />

                  {/* Existing Files */}
                  {existingFiles.length > 0 && (
                    <Card className="shadow-xl border-0 bg-white/95 backdrop-blur-sm rounded-[2rem] overflow-hidden">
                      <CardHeader className="bg-gradient-to-r from-slate-800/10 to-lime-500/10 rounded-t-[2rem] px-6 py-6">
                        <CardTitle className="text-xl font-bold text-gray-900">
                          Current Files
                        </CardTitle>
                        <CardDescription className="text-sm text-gray-800 font-medium">
                          Files currently in your chatbot&apos;s knowledge base
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="px-6 py-6">
                        <div className="space-y-3">
                          {existingFiles.map((file) => (
                            <motion.div
                              key={file.id}
                              whileHover={{ scale: 1.02, y: -2 }}
                              className="flex items-center justify-between p-4 border-2 border-gray-200 rounded-[1.5rem] bg-gray-50/50 hover:border-slate-800/30 hover:bg-gray-50 transition-all duration-300"
                            >
                              <div>
                                <p className="text-sm font-semibold text-gray-900">
                                  {file.file_name}
                                </p>
                                <p className="text-xs text-gray-600 mt-1">
                                  {file.file_type} • {formatFileSize(file.file_size)} • Uploaded{" "}
                                  {new Date(file.uploaded_at).toLocaleDateString()}
                                </p>
                              </div>
                              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => setDeleteFileId(file.id)}
                                  className="rounded-[1rem] bg-slate-800/10 text-slate-800 hover:bg-red-50 hover:text-red-600 transition-all duration-300"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </motion.div>
                            </motion.div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Add New Files */}
                  <Card className="shadow-xl border-0 bg-white/95 backdrop-blur-sm rounded-[2rem] overflow-hidden">
                    <CardHeader className="bg-gradient-to-r from-lime-500/10 to-slate-800/10 rounded-t-[2rem] px-6 py-6">
                      <CardTitle className="flex items-center space-x-3">
                        <motion.div
                          whileHover={{ rotate: 10, scale: 1.1 }}
                          className="w-10 h-10 bg-gradient-to-r from-slate-800 to-slate-800 rounded-[1rem] flex items-center justify-center shadow-lg"
                        >
                          <BookOpen className="w-5 h-5 text-lime-500" />
                        </motion.div>
                        <span className="text-xl font-bold text-gray-900">Add New Files</span>
                      </CardTitle>
                      <CardDescription className="text-sm mt-2 ml-13 text-gray-800 font-medium">
                        Upload additional course materials
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="px-6 py-6">
                      <div className="space-y-4">
                        <Label className="text-sm font-medium text-gray-900">
                          Course Materials
                        </Label>
                        <FileUpload
                          onFilesChange={setNewFiles}
                          maxFiles={20 - existingFiles.length}
                          disabled={saving || uploading}
                          showProgress={uploading}
                          uploadProgress={uploadProgress}
                        />
                        <p className="text-sm text-gray-700">
                          Upload PDFs, documents, or slides that contain course content
                        </p>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Existing URLs */}
                  {existingUrls.length > 0 && (
                    <Card className="shadow-xl border-0 bg-white/95 backdrop-blur-sm rounded-[2rem] overflow-hidden">
                      <CardHeader className="bg-gradient-to-r from-lime-500/10 to-slate-800/10 rounded-t-[2rem] px-6 py-6">
                        <CardTitle className="text-xl font-bold text-gray-900">
                          Current Web Resources
                        </CardTitle>
                        <CardDescription className="text-sm text-gray-800 font-medium">
                          URLs currently in your chatbot&apos;s knowledge base
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="px-6 py-6">
                        <div className="space-y-3">
                          {existingUrls.map((url) => (
                            <motion.div
                              key={url.id}
                              whileHover={{ scale: 1.02, y: -2 }}
                              className="flex items-center justify-between p-4 border-2 border-gray-200 rounded-[1.5rem] bg-gray-50/50 hover:border-lime-500/30 hover:bg-gray-50 transition-all duration-300"
                            >
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-semibold text-gray-900 truncate">
                                    {url.url}
                                  </p>
                                  <motion.a
                                    whileHover={{ scale: 1.2 }}
                                    href={url.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Open URL in new tab"
                                    className="text-slate-800 hover:text-slate-800/80 transition-colors"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                  </motion.a>
                                </div>
                                <p className="text-xs text-gray-600 mt-1">
                                  Status: {url.status}
                                  {url.last_crawled && (
                                    <>
                                      {" "}
                                      • Last crawled:{" "}
                                      {new Date(url.last_crawled).toLocaleDateString()}
                                    </>
                                  )}
                                </p>
                              </div>
                              <motion.div whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => setDeleteUrlId(url.id)}
                                  className="rounded-[1rem] bg-slate-800/10 text-slate-800 hover:bg-red-50 hover:text-red-600 transition-all duration-300"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </motion.div>
                            </motion.div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Add New URLs */}
                  <Card className="shadow-xl border-0 bg-white/95 backdrop-blur-sm rounded-[2rem] overflow-hidden">
                    <CardHeader className="bg-gradient-to-r from-slate-800/10 to-lime-500/10 rounded-t-[2rem] px-6 py-6">
                      <CardTitle className="text-xl font-bold text-gray-900">
                        Add New Web Resources
                      </CardTitle>
                      <CardDescription className="text-sm text-gray-800 font-medium">
                        Add URLs to online resources, textbooks, or reference materials
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="px-6 py-6">
                      <div className="space-y-3">
                        {newUrls.map((url, index) => (
                          <div key={index} className="flex space-x-3">
                            <Input
                              placeholder="https://example.com/resource"
                              value={url}
                              onChange={(e) => updateUrl(index, e.target.value)}
                              className="flex-1 h-10 border-2 border-gray-200 focus:border-slate-800 focus:ring-slate-800/20 rounded-2xl transition-all duration-300 hover:border-slate-800/50 placeholder:text-gray-400"
                            />
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => removeUrl(index)}
                              disabled={newUrls.length === 1}
                              className="shrink-0 h-10 w-10 border-2 border-red-200 hover:border-red-400 hover:bg-red-50 text-red-500 hover:text-red-600 rounded-2xl transition-all duration-300"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                        <motion.div whileHover={{ scale: 1.02 }}>
                          <Button
                            variant="outline"
                            onClick={addUrl}
                            className="w-full h-10 border-2 border-slate-800/20 hover:border-slate-800/40 hover:bg-slate-800/5 transition-all duration-300 rounded-[1rem] text-slate-800"
                          >
                            <Plus className="h-4 w-4 mr-2 text-slate-800" />
                            Add Another URL
                          </Button>
                        </motion.div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              </AnimatePresence>
            </TabsContent>

            {/* Advanced Tab */}
            <TabsContent value="advanced">
              <AnimatePresence mode="wait">
                <motion.div
                  key="advanced"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.4 }}
                >
                  <Card className="shadow-xl border-0 bg-white/95 backdrop-blur-sm rounded-[2rem] overflow-hidden">
                    <CardHeader className="bg-gradient-to-r from-lime-500/10 to-slate-800/10 rounded-t-[2rem] px-6 py-6">
                      <CardTitle className="flex items-center space-x-3">
                        <motion.div
                          whileHover={{ rotate: 10, scale: 1.1 }}
                          className="w-10 h-10 bg-gradient-to-r from-lime-500 to-slate-800 rounded-[1rem] flex items-center justify-center shadow-lg"
                        >
                          <Zap className="w-5 h-5 text-white" />
                        </motion.div>
                        <span className="text-xl font-bold text-gray-900">Advanced Settings</span>
                      </CardTitle>
                      <CardDescription className="text-sm mt-2 ml-13 text-gray-800 font-medium">
                        Optional features to enhance your chatbot
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="px-6 py-6 space-y-6">
                      <motion.div
                        whileHover={{ scale: 1.02, y: -2 }}
                        className="flex items-center justify-between p-6 border-2 border-lime-500/20 rounded-[1.5rem] bg-gradient-to-r from-white to-lime-500/5 hover:border-lime-500/40 hover:from-lime-500/5 hover:to-lime-500/10 transition-all duration-300 shadow-lg hover:shadow-xl"
                      >
                        <div className="flex items-center space-x-4">
                          <motion.div
                            whileHover={{ rotate: 10, scale: 1.1 }}
                            className="w-12 h-12 bg-gradient-to-r from-lime-500 to-lime-600 rounded-[1rem] flex items-center justify-center shadow-lg"
                          >
                            <Code className="w-6 h-6 text-white" />
                          </motion.div>
                          <div className="space-y-2">
                            <Label className="text-lg font-semibold text-gray-900">
                              Code Interpreter
                            </Label>
                            <p className="text-sm text-gray-700 max-w-md">
                              Enable code execution and analysis for programming and data science
                              courses
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col items-center space-y-2">
                          <Switch
                            checked={enableCodeInterpreter}
                            onCheckedChange={setEnableCodeInterpreter}
                            className="scale-110"
                          />
                          <span className="text-xs text-gray-500 font-medium">
                            {enableCodeInterpreter ? "ON" : "OFF"}
                          </span>
                        </div>
                      </motion.div>
                    </CardContent>
                  </Card>
                </motion.div>
              </AnimatePresence>
            </TabsContent>
          </Tabs>
        </motion.div>

        {/* Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="mt-8"
        >
          <div className="flex justify-between items-center bg-white/95 backdrop-blur-sm px-6 py-4 rounded-[2rem] shadow-xl border-0">
            <div>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Link href="/dashboard">
                  <Button
                    variant="ghost"
                    className="h-10 px-5 rounded-[1rem] text-gray-800 hover:text-slate-800 hover:bg-slate-800/5 transition-all duration-300"
                  >
                    Cancel
                  </Button>
                </Link>
              </motion.div>
            </div>

            <div className="flex space-x-4">
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Button
                  onClick={handleUpdate}
                  disabled={saving || uploading}
                  className="bg-gradient-to-r from-slate-800 to-slate-800 hover:from-slate-800/90 hover:to-slate-800/90 text-white px-6 h-10 text-sm font-semibold shadow-lg hover:shadow-xl transition-all duration-300 rounded-[1rem]"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : uploading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Uploading files...
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </Button>
              </motion.div>
            </div>
          </div>
        </motion.div>

        {/* Delete File Confirmation */}
        <AlertDialog open={!!deleteFileId} onOpenChange={(open) => !open && setDeleteFileId(null)}>
          <AlertDialogContent className="bg-white/98 backdrop-blur-sm shadow-2xl border-2 border-gray-200/50 rounded-[2rem] max-w-md">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-xl font-bold text-gray-900">
                Delete File
              </AlertDialogTitle>
              <AlertDialogDescription className="text-gray-700 font-medium">
                Are you sure you want to delete this file? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-3 pt-2">
              <AlertDialogCancel className="rounded-xl font-medium">Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteFile}
                className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white rounded-xl font-medium shadow-lg"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Delete URL Confirmation */}
        <AlertDialog open={!!deleteUrlId} onOpenChange={(open) => !open && setDeleteUrlId(null)}>
          <AlertDialogContent className="bg-white/98 backdrop-blur-sm shadow-2xl border-2 border-gray-200/50 rounded-[2rem] max-w-md">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-xl font-bold text-gray-900">
                Remove URL
              </AlertDialogTitle>
              <AlertDialogDescription className="text-gray-700 font-medium">
                Are you sure you want to remove this URL? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-3 pt-2">
              <AlertDialogCancel className="rounded-xl font-medium">Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDeleteUrl}
                className="bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white rounded-xl font-medium shadow-lg"
              >
                Remove
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
