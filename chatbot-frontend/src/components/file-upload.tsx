"use client";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { File, FileCode, FileText, Upload, X } from "lucide-react";
import { useCallback, useState } from "react";
import { toast } from "sonner";

interface FileUploadProps {
  onFilesChange: (files: File[]) => void;
  maxFiles?: number;
  maxSize?: number; // in bytes
  acceptedTypes?: string[];
  className?: string;
  disabled?: boolean;
  showProgress?: boolean;
  uploadProgress?: { [key: string]: number };
}

interface UploadedFile {
  file: File;
  progress?: number;
  error?: string;
}

export function FileUpload({
  onFilesChange,
  maxFiles = 100,
  maxSize = 512 * 1024 * 1024, // 512MB (OpenAI limit)
  acceptedTypes = [
    // Documents
    ".pdf",
    ".docx",
    ".doc",
    ".txt",
    ".md",
    ".rtf",
    // Code files
    ".py",
    ".js",
    ".java",
    ".cpp",
    ".c",
    ".html",
    ".css",
    ".json",
    ".xml",
    ".yaml",
    ".yml",
    // Data files
    ".csv",
    ".tsv",
  ],
  className,
  disabled = false,
  showProgress = false,
  uploadProgress = {},
}: FileUploadProps) {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isDragActive, setIsDragActive] = useState(false);

  const validateFile = useCallback(
    (file: File): string | null => {
      const extension = "." + file.name.split(".").pop()?.toLowerCase();

      if (!acceptedTypes.includes(extension)) {
        return `File type ${extension} not allowed`;
      }

      if (file.size > maxSize) {
        return `File size exceeds ${formatFileSize(maxSize)} limit`;
      }

      if (files.length >= maxFiles) {
        return `Maximum ${maxFiles} files allowed`;
      }

      if (files.some((f) => f.file.name === file.name)) {
        return "File already added";
      }

      return null;
    },
    [acceptedTypes, maxSize, maxFiles, files],
  );

  const handleFiles = useCallback(
    (newFiles: FileList | File[]) => {
      const fileArray = Array.from(newFiles);
      const validFiles: UploadedFile[] = [];

      fileArray.forEach((file) => {
        const error = validateFile(file);
        if (error) {
          toast.error(`${file.name}: ${error}`);
        } else {
          validFiles.push({ file });
        }
      });

      if (validFiles.length > 0) {
        const updatedFiles = [...files, ...validFiles];
        setFiles(updatedFiles);
        onFilesChange(updatedFiles.map((f) => f.file));
      }
    },
    [files, onFilesChange, validateFile],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragActive(false);

      if (!disabled) {
        handleFiles(e.dataTransfer.files);
      }
    },
    [handleFiles, disabled],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      if (!disabled) {
        setIsDragActive(true);
      }
    },
    [disabled],
  );

  const handleDragLeave = useCallback(() => {
    setIsDragActive(false);
  }, []);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && !disabled) {
      handleFiles(e.target.files);
    }
  };

  const removeFile = (index: number) => {
    const updatedFiles = files.filter((_, i) => i !== index);
    setFiles(updatedFiles);
    onFilesChange(updatedFiles.map((f) => f.file));
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  const getFileIcon = (fileName: string) => {
    const extension = fileName.split(".").pop()?.toLowerCase();
    switch (extension) {
      // Documents
      case "pdf":
        return <FileText className="h-4 w-4 text-red-500" />;
      case "docx":
      case "doc":
      case "rtf":
        return <FileText className="h-4 w-4 text-blue-500" />;
      case "txt":
        return <File className="h-4 w-4 text-gray-500" />;
      case "md":
        return <FileCode className="h-4 w-4 text-green-500" />;
      // Code files
      case "py":
      case "js":
      case "java":
      case "cpp":
      case "c":
      case "html":
      case "css":
      case "json":
      case "xml":
      case "yaml":
      case "yml":
        return <FileCode className="h-4 w-4 text-purple-500" />;
      // Data files
      case "csv":
      case "tsv":
        return <FileText className="h-4 w-4 text-orange-500" />;
      default:
        return <File className="h-4 w-4" />;
    }
  };

  return (
    <div className={cn("space-y-4", className)}>
      <div
        className={cn(
          "border-2 border-dashed rounded-lg p-6 transition-colors",
          isDragActive ? "border-primary bg-primary/5" : "border-border",
          disabled && "opacity-50 cursor-not-allowed",
        )}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        <input
          type="file"
          multiple
          accept={acceptedTypes.join(",")}
          onChange={handleFileInput}
          className="hidden"
          id="file-upload"
          disabled={disabled}
        />
        <label
          htmlFor="file-upload"
          className={cn(
            "flex flex-col items-center cursor-pointer",
            disabled && "cursor-not-allowed",
          )}
        >
          <Upload className="h-10 w-10 text-muted-foreground mb-3" />
          <span className="text-base font-medium text-foreground">
            {isDragActive ? "Drop files here" : "Click to upload or drag and drop"}
          </span>
          <span className="text-sm text-muted-foreground mt-1">
            Documents, PDFs, and text files (Max {formatFileSize(maxSize)} each)
          </span>
          {maxFiles > 1 && (
            <span className="text-xs text-muted-foreground mt-1">Up to {maxFiles} files</span>
          )}
        </label>
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">
            {files.length} file{files.length > 1 ? "s" : ""} selected
          </p>
          {files.map((uploadedFile, index) => (
            <div key={index} className="flex items-center space-x-3 p-3 border rounded-lg bg-card">
              {getFileIcon(uploadedFile.file.name)}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{uploadedFile.file.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(uploadedFile.file.size)}
                </p>
                {showProgress && uploadProgress[uploadedFile.file.name] !== undefined && (
                  <Progress value={uploadProgress[uploadedFile.file.name]} className="h-1 mt-1" />
                )}
                {uploadedFile.progress !== undefined && uploadedFile.progress < 100 && (
                  <Progress value={uploadedFile.progress} className="h-1 mt-1" />
                )}
                {uploadedFile.error && (
                  <p className="text-xs text-destructive mt-1">{uploadedFile.error}</p>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => removeFile(index)}
                disabled={disabled}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
