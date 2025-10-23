"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { chatbotAPI } from "@/lib/api";
import { AlertCircle, CheckCircle2, Clock, Database, FileText } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";

interface VectorStoreStats {
  id: string;
  name: string;
  created_at: number;
  status: string;
  file_counts: {
    total: number;
    completed: number;
    in_progress: number;
    failed: number;
    cancelled: number;
  };
  usage: {
    bytes: number;
    gb: number;
    estimated_daily_cost: number;
  };
  metadata: Record<string, unknown>;
  database_file_count: number;
}

interface VectorStoreStatsProps {
  chatbotId: string;
  className?: string;
}

export function VectorStoreStats({ chatbotId, className }: VectorStoreStatsProps) {
  const [stats, setStats] = useState<VectorStoreStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStats = async () => {
    try {
      setError(null);
      const response = await chatbotAPI.getVectorStoreStats(chatbotId);
      setStats(response.data as VectorStoreStats);
    } catch (err) {
      setError("Failed to load vector store statistics");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatbotId]);

  useEffect(() => {
    // Refresh stats every 30 seconds if files are processing
    if (!stats || !stats.file_counts) return;

    const interval = setInterval(() => {
      if ((stats.file_counts?.in_progress || 0) > 0) {
        loadStats();
      }
    }, 30000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge variant="default">Ready</Badge>;
      case "in_progress":
        return <Badge variant="secondary">Processing</Badge>;
      case "failed":
        return <Badge variant="destructive">Failed</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp * 1000).toLocaleString();
  };

  const calculateProcessingProgress = () => {
    if (!stats || !stats.file_counts) return 0;
    const total = stats.file_counts.total || 0;
    const completed = stats.file_counts.completed || 0;
    if (total === 0) return 0;
    return (completed / total) * 100;
  };

  if (loading) {
    return (
      <Card
        className={`shadow-xl border-0 bg-white/95 backdrop-blur-sm rounded-[2rem] overflow-hidden ${className}`}
      >
        <CardHeader className="bg-gradient-to-r from-slate-800/10 to-lime-500/10 rounded-t-[2rem] px-6 py-6">
          <CardTitle className="flex items-center space-x-3">
            <motion.div
              whileHover={{ rotate: 10, scale: 1.1 }}
              className="w-10 h-10 bg-gradient-to-r from-slate-800 to-lime-500 rounded-[1rem] flex items-center justify-center shadow-lg"
            >
              <Database className="w-5 h-5 text-white" />
            </motion.div>
            <span className="text-xl font-bold text-gray-900">Vector Store Statistics</span>
          </CardTitle>
          <CardDescription className="text-sm mt-2 ml-13 text-gray-800 font-medium">
            Loading...
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 py-6">
          <div className="space-y-4">
            <Skeleton className="h-20 w-full rounded-[1rem]" />
            <Skeleton className="h-20 w-full rounded-[1rem]" />
            <Skeleton className="h-20 w-full rounded-[1rem]" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !stats) {
    return (
      <Card
        className={`shadow-xl border-0 bg-white/95 backdrop-blur-sm rounded-[2rem] overflow-hidden ${className}`}
      >
        <CardHeader className="bg-gradient-to-r from-slate-800/10 to-lime-500/10 rounded-t-[2rem] px-6 py-6">
          <CardTitle className="flex items-center space-x-3">
            <motion.div className="w-10 h-10 bg-gradient-to-r from-slate-800 to-lime-500 rounded-[1rem] flex items-center justify-center shadow-lg">
              <Database className="w-5 h-5 text-white" />
            </motion.div>
            <span className="text-xl font-bold text-gray-900">Vector Store Statistics</span>
          </CardTitle>
          <CardDescription className="text-sm mt-2 ml-13 text-gray-800 font-medium">
            Unable to load statistics
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 py-6">
          <div className="flex items-center gap-2 text-red-600">
            <AlertCircle className="h-4 w-4" />
            <p className="text-sm font-medium">{error || "No data available"}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card
      className={`shadow-xl border-0 bg-white/95 backdrop-blur-sm rounded-[2rem] overflow-hidden ${className}`}
    >
      <CardHeader className="bg-gradient-to-r from-slate-800/10 to-lime-500/10 rounded-t-[2rem] px-6 py-6">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center space-x-3">
            <motion.div
              whileHover={{ rotate: 10, scale: 1.1 }}
              className="w-10 h-10 bg-gradient-to-r from-slate-800 to-lime-500 rounded-[1rem] flex items-center justify-center shadow-lg"
            >
              <Database className="w-5 h-5 text-white" />
            </motion.div>
            <span className="text-xl font-bold text-gray-900">Vector Store Statistics</span>
          </CardTitle>
          {getStatusBadge(stats.status)}
        </div>
        <CardDescription className="text-sm mt-2 ml-13 text-gray-800 font-medium">
          Knowledge base information and usage
        </CardDescription>
      </CardHeader>
      <CardContent className="px-6 py-6 space-y-6">
        {/* File Statistics */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <FileText className="h-4 w-4 text-muted-foreground" />
            <h3 className="font-medium">File Statistics</h3>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Total Files</p>
              <p className="text-2xl font-bold">{stats.file_counts?.total || 0}</p>
              <p className="text-xs text-muted-foreground">
                {stats.database_file_count || 0} in database
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Processed</p>
              <p className="text-2xl font-bold text-green-600">
                {stats.file_counts?.completed || 0}
              </p>
              <Progress value={calculateProcessingProgress()} className="h-2 mt-2" />
            </div>
          </div>

          {/* File Status Breakdown */}
          {stats.file_counts &&
            ((stats.file_counts?.in_progress || 0) > 0 || (stats.file_counts?.failed || 0) > 0) && (
              <div className="grid grid-cols-3 gap-2 mt-4">
                {(stats.file_counts?.in_progress || 0) > 0 && (
                  <div className="flex items-center gap-2 text-sm">
                    <div className="h-2 w-2 bg-blue-500 rounded-full animate-pulse" />
                    <span>{stats.file_counts?.in_progress || 0} processing</span>
                  </div>
                )}
                {(stats.file_counts?.failed || 0) > 0 && (
                  <div className="flex items-center gap-2 text-sm text-destructive">
                    <AlertCircle className="h-3 w-3" />
                    <span>{stats.file_counts?.failed || 0} failed</span>
                  </div>
                )}
                {(stats.file_counts?.cancelled || 0) > 0 && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span>{stats.file_counts?.cancelled || 0} cancelled</span>
                  </div>
                )}
              </div>
            )}
        </div>

        {/* Storage Usage */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Database className="h-4 w-4 text-muted-foreground" />
            <h3 className="font-medium">Storage Usage</h3>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Total Size</p>
              <p className="text-2xl font-bold">{stats.usage?.gb?.toFixed(3) || "0.000"} GB</p>
              <p className="text-xs text-muted-foreground">
                {((stats.usage?.bytes || 0) / (1024 * 1024)).toFixed(1)} MB
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Est. Daily Cost</p>
              <p className="text-2xl font-bold">
                ${stats.usage?.estimated_daily_cost?.toFixed(2) || "0.00"}
              </p>
              <p className="text-xs text-muted-foreground">$0.10 per GB/day</p>
            </div>
          </div>
        </div>

        {/* Vector Store Info */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <h3 className="font-medium">Vector Store Info</h3>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Created</span>
              <span>{stats.created_at ? formatDate(stats.created_at) : "N/A"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Store ID</span>
              <span className="font-mono text-xs">{stats.id?.slice(-8) || "N/A"}</span>
            </div>
            {stats.metadata?.instructor !== undefined && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Instructor</span>
                <span>{stats.metadata.instructor as string}</span>
              </div>
            )}
          </div>
        </div>

        {/* Status Messages */}
        {stats.file_counts && (stats.file_counts?.in_progress || 0) > 0 && (
          <div className="flex items-center gap-2 p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg">
            <div className="h-2 w-2 bg-blue-500 rounded-full animate-pulse" />
            <p className="text-sm">
              Processing {stats.file_counts?.in_progress || 0} file
              {(stats.file_counts?.in_progress || 0) > 1 ? "s" : ""}...
            </p>
          </div>
        )}

        {stats.file_counts &&
          (stats.file_counts?.completed || 0) === (stats.file_counts?.total || 0) &&
          (stats.file_counts?.total || 0) > 0 && (
            <div className="flex items-center gap-2 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <p className="text-sm text-green-600">All files processed successfully</p>
            </div>
          )}
      </CardContent>
    </Card>
  );
}
