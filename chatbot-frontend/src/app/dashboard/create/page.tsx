"use client";

import { FileUpload } from "@/components/file-upload";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EnhancedInput, EnhancedTextarea } from "@/components/ui/enhanced-form-fields";
import { Label } from "@/components/ui/label";
import { ProgressStepper, createSteps } from "@/components/ui/progress-stepper";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { UrlInput } from "@/components/ui/url-input";
import {
  useAdvancedSettings,
  type AIProvider,
  type WebSearchProvider,
} from "@/hooks/use-advanced-settings";
import { useFormValidation, type FormStep } from "@/hooks/use-form-validation";
import { chatbotAPI } from "@/lib/api";
import {
  GEMINI_MODEL_OPTIONS,
  OPENAI_MODEL_OPTIONS,
  OPENROUTER_PRESETS,
  PROVIDER_LABELS,
} from "@/lib/constants";
import { AI_PROVIDER_OPTIONS } from "@/lib/validation-schemas";
import type { ChatbotCreate } from "@/types/chatbot";
import type { AxiosError } from "axios";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle,
  Code,
  Globe,
  Loader2,
  Plus,
  Settings,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

export default function CreateChatbotPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const {
    formData,
    validationErrors,
    stepCompletion,
    currentStep,
    validateAndUpdateStep,
    validateCurrentStep,
    goToStep,
    nextStep,
    prevStep,
    canAccessStep,
    isFormComplete,
    stepOrder,
  } = useFormValidation();

  // Advanced settings with useReducer pattern
  const { settings: advancedSettings, actions } = useAdvancedSettings({
    aiProvider: formData.advanced.aiProvider,
    model: formData.advanced.model,
    enableWebSearch: formData.advanced.enableWebSearch,
    webSearchProvider: formData.advanced.webSearchProvider,
    enableCodeInterpreter: formData.advanced.enableCodeInterpreter,
  });

  // Sync advanced settings with form validation
  useEffect(() => {
    validateAndUpdateStep("advanced", {
      aiProvider: advancedSettings.aiProvider,
      model: advancedSettings.model,
      enableWebSearch: advancedSettings.enableWebSearch,
      webSearchProvider: advancedSettings.webSearchProvider,
      enableCodeInterpreter: advancedSettings.enableCodeInterpreter,
    });
  }, [advancedSettings, validateAndUpdateStep]);

  // Manual validation - we'll validate on form submission and step navigation

  const handleStepClick = (stepId: string) => {
    const step = stepId as FormStep;
    if (canAccessStep(step)) {
      goToStep(step);
    }
  };

  const handleNext = () => {
    const isValid = validateCurrentStep();
    if (isValid) {
      nextStep();
    } else {
      toast.error("Please complete all required fields before proceeding");
    }
  };

  const handlePrevious = () => {
    prevStep();
  };

  const updateBasicData = useCallback(
    (field: string, value: string) => {
      const newData = { ...formData.basic, [field]: value };
      validateAndUpdateStep("basic", newData);
    },
    [formData.basic, validateAndUpdateStep],
  );

  const updatePersonalityData = useCallback(
    (field: string, value: string | number | number[] | boolean) => {
      const newData = { ...formData.personality, [field]: value };
      validateAndUpdateStep("personality", newData);
    },
    [formData.personality, validateAndUpdateStep],
  );

  const updateKnowledgeData = useCallback(
    (field: string, value: string | File[] | string[]) => {
      const newData = { ...formData.knowledge, [field]: value };
      validateAndUpdateStep("knowledge", newData);
    },
    [formData.knowledge, validateAndUpdateStep],
  );

  const updateAdvancedData = useCallback(
    (field: string, value: string | boolean) => {
      // Dispatch to useReducer based on field
      switch (field) {
        case "aiProvider":
          actions.setProvider(value as AIProvider);
          break;
        case "model":
          actions.setModel(value as string);
          break;
        case "enableWebSearch":
          actions.setWebSearch(value as boolean);
          break;
        case "webSearchProvider":
          actions.setWebSearchProvider(value as WebSearchProvider);
          break;
        case "enableCodeInterpreter":
          actions.setCodeInterpreter(value as boolean);
          break;
        default:
          console.warn(`Unknown advanced field: ${field}`);
      }
    },
    [actions],
  );

  // Helper functions for error handling
  const getFieldErrors = (step: FormStep, fieldName: string): string[] => {
    const error = validationErrors[step][fieldName];
    return error ? [error] : [];
  };

  const hasFieldError = (step: FormStep, fieldName: string): boolean => {
    return !!validationErrors[step][fieldName];
  };

  const canProceedToNextStep = (step: FormStep): boolean => {
    return stepCompletion[step];
  };

  const getPreviousStep = (step: FormStep): FormStep | null => {
    const currentIndex = stepOrder.indexOf(step);
    return currentIndex > 0 ? stepOrder[currentIndex - 1] : null;
  };

  const addUrl = () => {
    const urls = formData.knowledge.urls || [""];
    updateKnowledgeData("urls", [...urls, ""]);
  };

  const updateUrl = (index: number, value: string) => {
    const urls = formData.knowledge.urls || [""];
    const newUrls = [...urls];
    newUrls[index] = value;
    updateKnowledgeData("urls", newUrls);
  };

  const removeUrl = (index: number) => {
    const urls = formData.knowledge.urls || [""];
    const newUrls = urls.filter((_, i) => i !== index);
    updateKnowledgeData("urls", newUrls.length === 0 ? [""] : newUrls);
  };

  const selectedProvider = advancedSettings.aiProvider;
  const providerModelOptions =
    selectedProvider === "openai"
      ? OPENAI_MODEL_OPTIONS
      : selectedProvider === "gemini"
        ? GEMINI_MODEL_OPTIONS
        : [];
  const isOpenAIProvider = selectedProvider === "openai";
  const isOpenRouterProvider = selectedProvider === "openrouter";
  const modelErrors = getFieldErrors("advanced", "model");

  const handleCreate = async () => {
    if (!isFormComplete()) {
      toast.error("Please complete all required steps");
      return;
    }

    setLoading(true);
    try {
      // Get instructor email from localStorage (set during login)
      const instructorEmail = localStorage.getItem("userEmail");
      if (!instructorEmail) {
        toast.error("Session expired. Please login again.");
        router.push("/login");
        return;
      }

      const provider = advancedSettings.aiProvider;
      const isOpenAI = provider === "openai";

      // Create chatbot with proper field mapping
      const chatbotData: ChatbotCreate = {
        name: formData.basic.name || "",
        instructor_email: instructorEmail, // Backend still requires this field
        course_id: formData.basic.courseId || "",
        department: formData.basic.department || "",
        description: formData.basic.description || undefined,
        tone: formData.personality.tone || "professional",
        temperature: formData.personality.temperature || 0.7,
        max_tokens: formData.personality.maxTokens || 500,
        citation_style: formData.personality.citationStyle || "APA",
        custom_instructions: formData.personality.customInstructions || undefined,
        ai_provider: provider,
        model: advancedSettings.model?.trim() || undefined,
        enable_web_search: isOpenAI && (advancedSettings.enableWebSearch || false),
        web_search_provider: (isOpenAI && advancedSettings.enableWebSearch
          ? advancedSettings.webSearchProvider || "firecrawl"
          : "openai") as "openai" | "firecrawl" | "all",
        enable_code_interpreter: isOpenAI && (advancedSettings.enableCodeInterpreter || false),
      };

      // Creating chatbot with provided data
      const response = await chatbotAPI.create(chatbotData);
      const chatbotId = response.data.id;

      // Upload files if any
      const files = formData.knowledge.files || [];
      for (const file of files) {
        try {
          await chatbotAPI.uploadFile(chatbotId, file);
        } catch (error) {
          toast.error(`Failed to upload ${file.name}`);
          throw error;
        }
      }

      // Add URLs if any
      const urls = formData.knowledge.urls?.filter((u: string) => u.trim()) || [];
      for (const url of urls) {
        await chatbotAPI.addUrl(chatbotId, url);
      }

      toast.success("Chatbot created successfully!");
      router.push("/dashboard");
    } catch (error) {
      const isAxiosError = error && typeof error === "object" && "response" in error;
      const axiosError = error as AxiosError<{
        detail?: string | { msg?: string; message?: string }[];
      }>;

      if (isAxiosError) {
        console.error("Create chatbot error:", error);
        console.error("Error response:", axiosError.response?.data);
        console.error("Error status:", axiosError.response?.status);
      }

      // Show more specific error message
      if (isAxiosError && axiosError.response?.status === 422) {
        const errorDetail = axiosError.response.data?.detail;
        if (typeof errorDetail === "string") {
          toast.error(`Validation error: ${errorDetail}`);
        } else if (Array.isArray(errorDetail)) {
          const messages = errorDetail
            .map((e: { msg?: string; message?: string }) => e.msg || e.message)
            .join(", ");
          toast.error(`Validation errors: ${messages}`);
        } else {
          toast.error("Validation error: Please check your input");
        }
      } else if (isAxiosError && axiosError.response?.status === 401) {
        toast.error("Authentication failed. Please login again.");
        router.push("/login");
      } else {
        toast.error("Failed to create chatbot");
      }
    } finally {
      setLoading(false);
    }
  };

  const steps = createSteps(
    currentStep,
    stepOrder.filter((step) => stepCompletion[step]),
    stepOrder.filter((step) => canAccessStep(step)),
  );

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
          className="flex items-center mb-8"
        >
          <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
            <Link href="/dashboard">
              <Button
                variant="ghost"
                size="icon"
                className="mr-6 bg-white/90 hover:bg-white hover:shadow-lg transition-all duration-300 rounded-[1rem] border border-white/20"
              >
                <ArrowLeft className="h-5 w-5 text-slate-800" />
              </Button>
            </Link>
          </motion.div>
          <div className="flex-1">
            <motion.h1
              initial={{ opacity: 0, x: -20 }}
              animate={{
                opacity: 1,
                x: 0,
                y: [0, -2, 0],
              }}
              transition={{
                duration: 0.6,
                delay: 0.1,
                y: {
                  duration: 4,
                  repeat: Infinity,
                  ease: "easeInOut",
                },
              }}
              className="text-3xl font-bold text-white mb-1 drop-shadow-lg"
            >
              Create New Chatbot
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="text-base text-white font-medium drop-shadow-md"
            >
              Configure your AI course assistant with professional standards
            </motion.p>
          </div>
        </motion.div>

        {/* Progress Stepper */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.3 }}
          className="mb-8 flex justify-center"
        >
          <div className="w-full max-w-3xl">
            <ProgressStepper steps={steps} onStepClick={handleStepClick} />
          </div>
        </motion.div>

        {/* Step Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.4 }}
            className="mb-8 flex justify-center"
          >
            <div className="w-full max-w-12xl">
              {currentStep === "basic" && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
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
                        Set up the essential details of your chatbot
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
                            placeholder="e.g., Course Companion"
                            value={formData.basic.name}
                            onChange={(event) => updateBasicData("name", event.target.value)}
                            errors={getFieldErrors("basic", "name")}
                          />
                          <EnhancedInput
                            id="course-id"
                            label="Course ID"
                            required
                            placeholder="e.g., CS101"
                            value={formData.basic.courseId}
                            onChange={(event) => updateBasicData("courseId", event.target.value)}
                            errors={getFieldErrors("basic", "courseId")}
                          />
                          <EnhancedInput
                            id="department"
                            label="Department"
                            required
                            placeholder="e.g., Computer Science"
                            value={formData.basic.department}
                            onChange={(event) => updateBasicData("department", event.target.value)}
                            errors={getFieldErrors("basic", "department")}
                          />
                          <EnhancedTextarea
                            id="description"
                            label="Course Description"
                            placeholder="Optional summary to help tailor responses"
                            value={formData.basic.description || ""}
                            onChange={(event) => updateBasicData("description", event.target.value)}
                            errors={getFieldErrors("basic", "description")}
                            rows={4}
                          />
                        </div>
                      </motion.div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {currentStep === "personality" && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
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
                      <div className="space-y-3">
                        <Label htmlFor="tone" className="text-sm font-medium text-gray-900">
                          Response Tone *
                        </Label>
                        <Select
                          value={formData.personality.tone}
                          onValueChange={(value) => updatePersonalityData("tone", value)}
                        >
                          <SelectTrigger id="tone" className="bg-white h-12">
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
                        <p className="text-sm text-gray-700 mt-2">
                          Choose the communication style for your chatbot
                        </p>
                      </div>

                      <div className="space-y-4">
                        <Label className="text-sm font-medium text-gray-900">
                          Creativity Level: {formData.personality.temperature?.toFixed(1)}
                        </Label>
                        <Slider
                          value={[formData.personality.temperature || 0.7]}
                          onValueChange={(value) => updatePersonalityData("temperature", value[0])}
                          min={0}
                          max={1}
                          step={0.1}
                          className="w-full py-2"
                        />
                        <p className="text-sm text-gray-700">
                          Lower values make responses more focused and deterministic, higher values
                          more creative
                        </p>
                      </div>

                      <div className="space-y-4">
                        <Label className="text-sm font-medium text-gray-900">
                          Response Length: {formData.personality.maxTokens} tokens
                        </Label>
                        <Slider
                          value={[formData.personality.maxTokens || 500]}
                          onValueChange={(value) => updatePersonalityData("maxTokens", value[0])}
                          min={50}
                          max={1000}
                          step={50}
                          className="w-full py-2"
                        />
                        <p className="text-sm text-gray-700">
                          Approximate length of chatbot responses (1 token ≈ 0.75 words)
                        </p>
                      </div>

                      <div className="space-y-3">
                        <Label htmlFor="citation" className="text-sm font-medium text-gray-900">
                          Citation Style *
                        </Label>
                        <Select
                          value={formData.personality.citationStyle}
                          onValueChange={(value) => updatePersonalityData("citationStyle", value)}
                        >
                          <SelectTrigger id="citation" className="bg-white h-12">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="APA">APA Style</SelectItem>
                            <SelectItem value="MLA">MLA Style</SelectItem>
                            <SelectItem value="Chicago">Chicago Style</SelectItem>
                            <SelectItem value="Harvard">Harvard Style</SelectItem>
                          </SelectContent>
                        </Select>
                        <p className="text-sm text-gray-700 mt-2">
                          Academic citation format for references
                        </p>
                      </div>

                      <EnhancedTextarea
                        id="instructions"
                        label="Custom Instructions"
                        placeholder="Additional specific instructions for the chatbot behavior..."
                        value={formData.personality.customInstructions || ""}
                        onChange={(e) =>
                          updatePersonalityData("customInstructions", e.target.value)
                        }
                        errors={getFieldErrors("personality", "customInstructions")}
                        rows={4}
                        description="Optional: Provide specific guidance for how the chatbot should behave in your course context"
                      />
                    </CardContent>
                  </Card>
                </motion.div>
              )}

              {currentStep === "knowledge" && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
                >
                  <Card className="shadow-xl border-0 bg-white/95 backdrop-blur-sm rounded-[2rem] overflow-hidden">
                    <CardHeader className="bg-gradient-to-r from-slate-800/10 to-lime-500/10 rounded-t-[2rem] px-6 py-6">
                      <CardTitle className="flex items-center space-x-3">
                        <motion.div
                          whileHover={{ rotate: 10, scale: 1.1 }}
                          className="w-10 h-10 bg-gradient-to-r from-slate-800 to-slate-800 rounded-[1rem] flex items-center justify-center shadow-lg"
                        >
                          <BookOpen className="w-5 h-5 text-lime-500" />
                        </motion.div>
                        <span className="text-xl font-bold text-gray-900">Knowledge Sources</span>
                      </CardTitle>
                      <CardDescription className="text-sm mt-2 ml-13 text-gray-800 font-medium">
                        Upload course materials and add web resources for your chatbot
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="px-6 py-6 space-y-6">
                      <div className="space-y-4">
                        <Label className="text-sm font-medium text-gray-900">
                          Course Materials *
                        </Label>
                        <FileUpload
                          onFilesChange={(files) => updateKnowledgeData("files", files)}
                          maxFiles={20}
                          disabled={loading}
                        />
                        <p className="text-sm text-gray-700">
                          Upload PDFs, documents, or slides that contain course content
                        </p>
                        {hasFieldError("knowledge", "files") && (
                          <div className="text-red-600 text-sm space-y-1">
                            {getFieldErrors("knowledge", "files").map((error, index) => (
                              <p key={index}>{error}</p>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="space-y-4">
                        <Label className="text-sm font-medium text-gray-900">Web Resources</Label>
                        <p className="text-sm text-gray-700">
                          Add URLs to online resources, textbooks, or reference materials
                        </p>
                        <div className="space-y-3">
                          {(formData.knowledge.urls || [""]).map((url, index) => (
                            <UrlInput
                              key={index}
                              value={url}
                              index={index}
                              onUpdate={updateUrl}
                              onRemove={removeUrl}
                              canRemove={formData.knowledge.urls?.length !== 1}
                            />
                          ))}
                        </div>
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
              )}

              {currentStep === "advanced" && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5 }}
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
                        whileHover={{ scale: 1.01, y: -2 }}
                        className="space-y-6 p-6 border-2 border-slate-800/20 rounded-[1.5rem] bg-gradient-to-r from-white to-slate-100 shadow-lg hover:shadow-xl transition-all duration-300"
                      >
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                          <div className="flex items-center space-x-4">
                            <motion.div
                              whileHover={{ rotate: 8, scale: 1.1 }}
                              className="w-12 h-12 bg-gradient-to-br from-slate-800 to-lime-500 rounded-[1rem] flex items-center justify-center shadow-lg"
                            >
                              <Bot className="w-6 h-6 text-white" />
                            </motion.div>
                            <div>
                              <Label className="text-lg font-semibold text-gray-900">
                                Model Provider
                              </Label>
                              <p className="text-sm text-gray-700 max-w-md">
                                Choose the primary LLM vendor for this chatbot. Keys can be managed
                                securely in Settings → API Keys.
                              </p>
                            </div>
                          </div>
                          <div className="w-full max-w-xs">
                            <Label className="text-sm font-medium text-gray-900">Provider</Label>
                            <Select
                              value={selectedProvider}
                              onValueChange={(value) => updateAdvancedData("aiProvider", value)}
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
                              id="openrouter-model"
                              label="Router Model ID"
                              value={advancedSettings.model || ""}
                              placeholder="e.g., openrouter/auto"
                              description="Specify the route identifier provided by OpenRouter."
                              onChange={(event) => updateAdvancedData("model", event.target.value)}
                              errors={modelErrors}
                            />
                          ) : (
                            <div className="space-y-2">
                              <Label className="text-sm font-medium text-gray-900">Model</Label>
                              <Select
                                value={
                                  advancedSettings.model || providerModelOptions[0]?.value || ""
                                }
                                onValueChange={(value) => updateAdvancedData("model", value)}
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
                              {modelErrors.length > 0 && (
                                <p className="text-xs text-red-600">{modelErrors[0]}</p>
                              )}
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
                              {selectedProvider === "gemini" && (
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
                                    onClick={() => updateAdvancedData("model", preset)}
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
                              Allow the assistant to fetch current information when crafting
                              responses.
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col items-center space-y-2">
                          <Switch
                            checked={advancedSettings.enableWebSearch || false}
                            onCheckedChange={(checked) =>
                              updateAdvancedData("enableWebSearch", checked)
                            }
                            className="scale-110"
                          />
                          <span className="text-xs text-gray-500 font-medium">
                            {advancedSettings.enableWebSearch ? "ON" : "OFF"}
                          </span>
                        </div>
                      </motion.div>

                      {advancedSettings.enableWebSearch && (
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="ml-2"
                        >
                          <Label className="text-sm font-medium text-gray-900">
                            Preferred Provider
                          </Label>
                          <Select
                            value={advancedSettings.webSearchProvider || "firecrawl"}
                            onValueChange={(value) =>
                              updateAdvancedData("webSearchProvider", value)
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
                      )}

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
                          </div>
                        </div>
                        <div className="flex flex-col items-center space-y-2">
                          <Switch
                            disabled={!isOpenAIProvider}
                            checked={
                              isOpenAIProvider && (advancedSettings.enableCodeInterpreter || false)
                            }
                            onCheckedChange={(checked) => {
                              if (!isOpenAIProvider) return;
                              updateAdvancedData("enableCodeInterpreter", checked);
                            }}
                            className="scale-110"
                          />
                          <span className="text-xs text-gray-500 font-medium">
                            {isOpenAIProvider && advancedSettings.enableCodeInterpreter
                              ? "ON"
                              : "OFF"}
                          </span>
                        </div>
                      </motion.div>

                      {isFormComplete() && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.4 }}
                          className="mt-6 p-4 bg-gradient-to-r from-lime-500/10 to-slate-800/10 border-2 border-lime-500/30 rounded-[1.5rem] shadow-lg backdrop-blur-sm"
                        >
                          <div className="flex items-center space-x-3">
                            <motion.div
                              animate={{ rotate: [0, 5, -5, 0] }}
                              transition={{ duration: 0.6, delay: 0.2 }}
                              className="w-6 h-6 bg-gradient-to-r from-slate-800 to-lime-500 rounded-full flex items-center justify-center shadow-md"
                            >
                              <CheckCircle className="h-4 w-4 text-white" />
                            </motion.div>
                            <span className="text-sm font-bold text-slate-800">
                              All required steps completed! Your chatbot is ready to be created.
                            </span>
                          </div>
                        </motion.div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Navigation */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="mt-8"
        >
          <div className="flex justify-between items-center bg-white/95 backdrop-blur-sm px-6 py-4 rounded-[2rem] shadow-xl border-0">
            <div>
              {getPreviousStep(currentStep) && (
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <Button
                    variant="outline"
                    onClick={handlePrevious}
                    className="flex items-center space-x-2 h-10 px-5 border-2 border-slate-800/30 hover:border-slate-800 hover:bg-slate-800/5 text-slate-800 rounded-[1rem] transition-all duration-300 shadow-lg hover:shadow-xl"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Previous</span>
                  </Button>
                </motion.div>
              )}
            </div>

            <div className="flex space-x-4">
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

              {currentStep === "advanced" ? (
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <Button
                    onClick={handleCreate}
                    disabled={loading || !isFormComplete()}
                    className="bg-gradient-to-r from-slate-800 to-slate-800 hover:from-slate-800/90 hover:to-slate-800/90 text-white px-6 h-10 text-sm font-semibold shadow-lg hover:shadow-xl transition-all duration-300 rounded-[1rem]"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      "Create Chatbot"
                    )}
                  </Button>
                </motion.div>
              ) : (
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                  <Button
                    onClick={handleNext}
                    disabled={!canProceedToNextStep(currentStep)}
                    className="bg-gradient-to-r from-lime-500 to-lime-500 hover:from-lime-500/90 hover:to-lime-500/90 text-black flex items-center space-x-2 h-10 px-5 text-sm font-semibold shadow-lg hover:shadow-xl transition-all duration-300 rounded-[1rem]"
                  >
                    <span>Next Step</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </motion.div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
