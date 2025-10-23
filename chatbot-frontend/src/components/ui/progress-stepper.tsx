"use client";

import { cn } from "@/lib/utils";
import { Bot, Check, FileText, Globe, Settings } from "lucide-react";
import React from "react";

export interface Step {
  id: string;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  isCompleted: boolean;
  isActive: boolean;
  isAccessible: boolean;
}

interface ProgressStepperProps {
  steps: Step[];
  onStepClick?: (stepId: string) => void;
}

export function ProgressStepper({ steps, onStepClick }: ProgressStepperProps) {
  return (
    <div className="w-full py-6">
      <nav aria-label="Progress">
        <ol className="flex items-start justify-center">
          {steps.map((step, stepIdx) => (
            <li key={step.id} className="relative flex flex-col items-center">
              {/* Connector line */}
              {stepIdx < steps.length - 1 && (
                <div className="absolute top-8 left-8 w-28 h-0.5 bg-lime-500/20 z-0">
                  <div
                    className={cn(
                      "h-full transition-all duration-500 ease-in-out",
                      step.isCompleted ? "bg-slate-800" : "bg-lime-500/20",
                    )}
                  />
                </div>
              )}

              {/* Step */}
              <button
                onClick={() => step.isAccessible && onStepClick?.(step.id)}
                disabled={!step.isAccessible}
                className={cn(
                  "relative flex flex-col items-center group transition-all duration-200 z-10 px-6 py-2",
                  step.isAccessible ? "cursor-pointer hover:scale-105" : "cursor-not-allowed",
                )}
              >
                {/* Step circle */}
                <div
                  className={cn(
                    "flex items-center justify-center w-14 h-14 rounded-full border-3 transition-all duration-300 shadow-lg",
                    step.isCompleted
                      ? "bg-slate-800 border-slate-800 text-white shadow-slate-800/30"
                      : step.isActive
                        ? "bg-lime-500 border-lime-500 text-black shadow-xl shadow-lime-500/40 scale-110"
                        : step.isAccessible
                          ? "bg-white border-slate-800/40 text-slate-800 hover:border-lime-500 hover:shadow-lime-500/20"
                          : "bg-gray-100 border-gray-200 text-gray-400",
                  )}
                >
                  {step.isCompleted ? (
                    <Check className="w-6 h-6" />
                  ) : (
                    <step.icon className="w-6 h-6" />
                  )}
                </div>

                {/* Step labels */}
                <div className="mt-4 text-center">
                  <div
                    className={cn(
                      "text-base font-semibold transition-colors duration-200",
                      step.isActive
                        ? "text-lime-500 font-bold"
                        : step.isCompleted
                          ? "text-slate-800"
                          : step.isAccessible
                            ? "text-gray-700 group-hover:text-lime-500"
                            : "text-gray-400",
                    )}
                  >
                    {step.name}
                  </div>
                  <div
                    className={cn(
                      "text-sm mt-1 transition-colors duration-200",
                      step.isActive
                        ? "text-lime-500/80 font-medium"
                        : step.isCompleted
                          ? "text-slate-800/80"
                          : step.isAccessible
                            ? "text-gray-600 group-hover:text-lime-500/80"
                            : "text-gray-400",
                    )}
                  >
                    {step.description}
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ol>
      </nav>
    </div>
  );
}

// Helper function to create step configurations
export function createSteps(
  currentStep: string,
  completedSteps: string[],
  accessibleSteps: string[],
): Step[] {
  const stepConfigs = [
    {
      id: "basic",
      name: "Basic Info",
      description: "Essential details",
      icon: Bot,
    },
    {
      id: "personality",
      name: "Personality",
      description: "Behavior settings",
      icon: Settings,
    },
    {
      id: "knowledge",
      name: "Knowledge",
      description: "Upload content",
      icon: FileText,
    },
    {
      id: "advanced",
      name: "Advanced",
      description: "Optional features",
      icon: Globe,
    },
  ];

  return stepConfigs.map((config) => ({
    ...config,
    isCompleted: completedSteps.includes(config.id),
    isActive: currentStep === config.id,
    isAccessible: accessibleSteps.includes(config.id),
  }));
}
