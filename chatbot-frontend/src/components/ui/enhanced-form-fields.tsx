"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { AlertCircle, Check } from "lucide-react";
import React from "react";

interface FormFieldProps {
  label: string;
  id: string;
  required?: boolean;
  description?: string;
  errors?: string[];
  isValid?: boolean;
  children: React.ReactNode;
}

export function FormField({
  label,
  id,
  required,
  description,
  errors = [],
  isValid = false,
  children,
}: FormFieldProps) {
  const hasErrors = errors.length > 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center space-x-2">
        <Label
          htmlFor={id}
          className={cn("text-sm font-medium", hasErrors ? "text-red-600" : "text-slate-800")}
        >
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </Label>
        {isValid && !hasErrors && <Check className="h-4 w-4 text-lime-500" />}
      </div>

      {description && <p className="text-xs text-gray-500">{description}</p>}

      <div className="relative">
        {children}
        {hasErrors && (
          <AlertCircle className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-red-500" />
        )}
      </div>

      {hasErrors && (
        <div className="space-y-1">
          {errors.map((error, index) => (
            <p key={index} className="text-xs text-red-600 flex items-center space-x-1">
              <AlertCircle className="h-3 w-3" />
              <span>{error}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

interface EnhancedInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  required?: boolean;
  description?: string;
  errors?: string[];
  isValid?: boolean;
}

export function EnhancedInput({
  label,
  required,
  description,
  errors = [],
  isValid,
  className,
  ...props
}: EnhancedInputProps) {
  const hasErrors = errors.length > 0;

  return (
    <FormField
      label={label}
      id={props.id || ""}
      required={required}
      description={description}
      errors={errors}
      isValid={isValid}
    >
      <Input
        {...props}
        className={cn(
          hasErrors && "border-red-500 focus:ring-red-500",
          isValid && !hasErrors && "border-lime-500 focus:ring-lime-500",
          className,
        )}
      />
    </FormField>
  );
}

interface EnhancedTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  required?: boolean;
  description?: string;
  errors?: string[];
  isValid?: boolean;
}

export function EnhancedTextarea({
  label,
  required,
  description,
  errors = [],
  isValid,
  className,
  ...props
}: EnhancedTextareaProps) {
  const hasErrors = errors.length > 0;

  return (
    <FormField
      label={label}
      id={props.id || ""}
      required={required}
      description={description}
      errors={errors}
      isValid={isValid}
    >
      <Textarea
        {...props}
        className={cn(
          hasErrors && "border-red-500 focus:ring-red-500",
          isValid && !hasErrors && "border-lime-500 focus:ring-lime-500",
          className,
        )}
      />
    </FormField>
  );
}
