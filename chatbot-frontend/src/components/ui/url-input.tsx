import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AlertCircle, CheckCircle, X } from "lucide-react";
import React, { useCallback, useState } from "react";
import { z } from "zod";

interface UrlInputProps {
  value: string;
  index: number;
  placeholder?: string;
  onUpdate: (index: number, value: string) => void;
  onRemove: (index: number) => void;
  canRemove?: boolean;
  className?: string;
}

const urlSchema = z.string().url("Please enter a valid URL");

export function UrlInput({
  value,
  index,
  placeholder = "https://example.com/resource",
  onUpdate,
  onRemove,
  canRemove = true,
  className = "",
}: UrlInputProps) {
  const [error, setError] = useState<string | null>(null);
  const [isValid, setIsValid] = useState<boolean | null>(null);
  const [isTouched, setIsTouched] = useState(false);

  const validateUrl = useCallback((url: string) => {
    // Don't validate empty URLs
    if (!url.trim()) {
      setError(null);
      setIsValid(null);
      return;
    }

    try {
      urlSchema.parse(url);
      setError(null);
      setIsValid(true);
    } catch (err) {
      if (err instanceof z.ZodError) {
        setError(err.issues[0]?.message || "Invalid URL format");
        setIsValid(false);
      }
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    onUpdate(index, newValue);

    // Only validate if the field has been touched
    if (isTouched) {
      validateUrl(newValue);
    }
  };

  const handleBlur = () => {
    setIsTouched(true);
    validateUrl(value);
  };

  const getInputBorderClass = () => {
    if (!isTouched || !value.trim()) {
      return "border-gray-200 focus:border-slate-800";
    }

    if (isValid === true) {
      return "border-lime-500 focus:border-lime-600";
    } else if (isValid === false) {
      return "border-red-400 focus:border-red-500";
    }

    return "border-gray-200 focus:border-slate-800";
  };

  const getValidationIcon = () => {
    if (!isTouched || !value.trim()) return null;

    if (isValid === true) {
      return <CheckCircle className="h-4 w-4 text-lime-500" />;
    } else if (isValid === false) {
      return <AlertCircle className="h-4 w-4 text-red-500" />;
    }

    return null;
  };

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="flex space-x-3">
        <div className="flex-1 relative">
          <Input
            placeholder={placeholder}
            value={value}
            onChange={handleChange}
            onBlur={handleBlur}
            className={`
              h-10 border-2 focus:ring-slate-800/20 rounded-2xl transition-all duration-300
              hover:border-slate-800/50 placeholder:text-gray-400 pr-10
              ${getInputBorderClass()}
            `}
          />
          {/* Validation icon */}
          {getValidationIcon() && (
            <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
              {getValidationIcon()}
            </div>
          )}
        </div>

        <Button
          variant="outline"
          size="icon"
          onClick={() => onRemove(index)}
          disabled={!canRemove}
          className="shrink-0 h-10 w-10 border-2 border-red-200 hover:border-red-400 hover:bg-red-50 text-red-500 hover:text-red-600 rounded-2xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Error message */}
      {error && isTouched && (
        <div className="flex items-center space-x-2 text-red-600 text-sm">
          <AlertCircle className="h-4 w-4" />
          <span>{error}</span>
        </div>
      )}

      {/* Success message */}
      {isValid === true && isTouched && (
        <div className="flex items-center space-x-2 text-lime-600 text-sm">
          <CheckCircle className="h-4 w-4" />
          <span>Valid URL format</span>
        </div>
      )}
    </div>
  );
}
