"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Github, Loader2, LogIn } from "lucide-react";
import { motion } from "motion/react";
import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const providers = [
  {
    id: "github" as const,
    label: "Continue with GitHub",
    icon: <Github className="h-5 w-5" />,
  },
  {
    id: "google" as const,
    label: "Continue with Google",
    icon: (
      <svg className="h-5 w-5" viewBox="0 0 24 24">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        />
      </svg>
    ),
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { status } = useSession();
  const [socialLoading, setSocialLoading] = useState<string | null>(null);

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/dashboard");
    }
  }, [status, router]);

  const handleSocialSignIn = async (provider: "github" | "google") => {
    setSocialLoading(provider);
    try {
      const result = await signIn(provider, {
        callbackUrl: "/dashboard",
        redirect: false,
      });

      if (result?.error) {
        toast.error(`Failed to sign in with ${provider}: ${result.error}`);
        setSocialLoading(null);
        return;
      }

      if (result?.url) {
        router.push(result.url);
      } else {
        router.push("/dashboard");
      }
    } catch (error) {
      console.error("OAuth sign-in error", error);
      toast.error(`Failed to sign in with ${provider}`);
      setSocialLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-800/20 via-lime-500/15 to-slate-800/20 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-md"
      >
        <Card className="border-0 shadow-2xl bg-white/95 backdrop-blur-sm rounded-3xl">
          <CardHeader className="space-y-1 pb-6">
            <motion.div
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", bounce: 0.5 }}
              className="mx-auto mb-4"
            >
              <div className="w-20 h-20 bg-gradient-to-r from-slate-800 to-lime-500 rounded-2xl flex items-center justify-center shadow-lg">
                <LogIn className="h-10 w-10 text-white" />
              </div>
            </motion.div>
            <CardTitle className="text-3xl font-bold text-center bg-gradient-to-r from-slate-800 to-lime-500 bg-clip-text text-transparent">
              Instructor Login
            </CardTitle>
            <CardDescription className="text-center text-gray-600 text-base">
              Sign in with your Tuel AI credentials using GitHub or Google
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {providers.map((provider) => (
                <Button
                  key={provider.id}
                  type="button"
                  variant="outline"
                  onClick={() => handleSocialSignIn(provider.id)}
                  disabled={socialLoading === provider.id || status === "loading"}
                  className="w-full h-12 rounded-xl border-gray-200 hover:border-slate-800 hover:bg-slate-50 font-medium text-slate-700 flex items-center justify-center space-x-2"
                >
                  {socialLoading === provider.id ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <>
                      {provider.icon}
                      <span>{provider.label}</span>
                    </>
                  )}
                </Button>
              ))}
            </div>
            <div className="mt-6">
              <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
                <p className="text-sm text-amber-800 text-center font-medium">
                  Access is limited to verified @tuel.ai instructors. Use the corporate GitHub or
                  Google account associated with your organization.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
