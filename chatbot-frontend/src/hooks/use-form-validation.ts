"use client";

import {
  DEFAULT_AI_PROVIDER,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
  advancedSchema,
  basicInfoSchema,
  knowledgeSchema,
  personalitySchema,
  type AdvancedData,
  type BasicInfoData,
  type KnowledgeData,
  type PersonalityData,
} from "@/lib/validation-schemas";
import { useCallback, useState } from "react";
import { ZodError, ZodSchema } from "zod";

export type FormStep = "basic" | "personality" | "knowledge" | "advanced";
export type FormData = {
  basic: BasicInfoData;
  personality: PersonalityData;
  knowledge: KnowledgeData;
  advanced: AdvancedData;
};

export type ValidationErrors = {
  [K in FormStep]: Record<string, string>;
};

export type StepCompletion = {
  [K in FormStep]: boolean;
};

const stepSchemas: Record<FormStep, ZodSchema> = {
  basic: basicInfoSchema,
  personality: personalitySchema,
  knowledge: knowledgeSchema,
  advanced: advancedSchema,
};

const stepOrder: FormStep[] = ["basic", "personality", "knowledge", "advanced"];

export function useFormValidation() {
  const initialAdvanced: AdvancedData = {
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
  };

  const initialFormData: FormData = {
    basic: {
      name: "",
      description: "",
      courseId: "",
      department: "",
    },
    personality: {
      tone: "professional",
      temperature: 0.7,
      maxTokens: 500,
      customInstructions: "",
      citationStyle: "APA",
    },
    knowledge: {
      files: [],
      urls: [],
    },
    advanced: initialAdvanced,
  };

  const [formData, setFormData] = useState<FormData>(initialFormData);

  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({
    basic: {},
    personality: {},
    knowledge: {},
    advanced: {},
  });

  const [stepCompletion, setStepCompletion] = useState<StepCompletion>({
    basic: false,
    personality: false,
    knowledge: false,
    advanced: advancedSchema.safeParse(initialAdvanced).success,
  });

  const [currentStep, setCurrentStep] = useState<FormStep>("basic");

  // Validate a specific step's data
  const validateStepData = useCallback((step: FormStep, data: unknown): Record<string, string> => {
    try {
      stepSchemas[step].parse(data);
      return {};
    } catch (error) {
      if (error instanceof ZodError) {
        const errors: Record<string, string> = {};
        error.issues.forEach((issue) => {
          const path = issue.path.join(".");
          errors[path] = issue.message;
        });
        return errors;
      }
      return {};
    }
  }, []);

  // Update form data for a specific step
  const updateFormData = useCallback(<T extends FormStep>(step: T, data: Partial<FormData[T]>) => {
    setFormData((prev) => ({
      ...prev,
      [step]: { ...prev[step], ...data },
    }));
  }, []);

  // Validate and update a specific step
  const validateAndUpdateStep = useCallback(
    (step: FormStep, data: unknown) => {
      const errors = validateStepData(step, data);
      const isValid = Object.keys(errors).length === 0;

      // Update validation errors
      setValidationErrors((prev) => ({
        ...prev,
        [step]: errors,
      }));

      // Update step completion
      setStepCompletion((prev) => ({
        ...prev,
        [step]: isValid,
      }));

      // Update form data
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      updateFormData(step, data as any);

      return isValid;
    },
    [validateStepData, updateFormData],
  );

  // Check if a step can be accessed (previous steps are complete)
  const canAccessStep = useCallback(
    (step: FormStep): boolean => {
      const stepIndex = stepOrder.indexOf(step);
      if (stepIndex === 0) return true;

      // Check if all previous steps are complete
      for (let i = 0; i < stepIndex; i++) {
        const prevStep = stepOrder[i];
        if (!stepCompletion[prevStep]) {
          return false;
        }
      }
      return true;
    },
    [stepCompletion],
  );

  // Navigate to a specific step
  const goToStep = useCallback(
    (step: FormStep) => {
      if (canAccessStep(step)) {
        setCurrentStep(step);
      }
    },
    [canAccessStep],
  );

  // Navigate to next step
  const nextStep = useCallback(() => {
    const currentIndex = stepOrder.indexOf(currentStep);
    if (currentIndex < stepOrder.length - 1) {
      const nextStepName = stepOrder[currentIndex + 1];
      if (stepCompletion[currentStep] && canAccessStep(nextStepName)) {
        setCurrentStep(nextStepName);
      }
    }
  }, [currentStep, stepCompletion, canAccessStep]);

  // Navigate to previous step
  const prevStep = useCallback(() => {
    const currentIndex = stepOrder.indexOf(currentStep);
    if (currentIndex > 0) {
      setCurrentStep(stepOrder[currentIndex - 1]);
    }
  }, [currentStep]);

  // Check if form is ready for submission
  const isFormComplete = useCallback((): boolean => {
    return stepOrder.every((step) => stepCompletion[step]);
  }, [stepCompletion]);

  // Get progress percentage
  const getProgress = useCallback((): number => {
    const completedSteps = stepOrder.filter((step) => stepCompletion[step]).length;
    return (completedSteps / stepOrder.length) * 100;
  }, [stepCompletion]);

  // Manual validation trigger for current step
  const validateCurrentStep = useCallback(() => {
    const data = formData[currentStep];
    return validateAndUpdateStep(currentStep, data);
  }, [currentStep, formData, validateAndUpdateStep]);

  return {
    // State
    formData,
    validationErrors,
    stepCompletion,
    currentStep,

    // Actions
    updateFormData,
    validateAndUpdateStep,
    validateCurrentStep,
    goToStep,
    nextStep,
    prevStep,

    // Helpers
    canAccessStep,
    isFormComplete,
    getProgress,
    validateStepData,

    // Constants
    stepOrder,
  };
}
