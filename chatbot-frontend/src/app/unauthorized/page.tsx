"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authService } from "@/services/auth.service";
import { ShieldX } from "lucide-react";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";

export default function UnauthorizedPage() {
  const router = useRouter();

  const handleLogout = () => {
    authService.logout();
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
              <div className="w-20 h-20 bg-gradient-to-r from-red-500 to-red-600 rounded-2xl flex items-center justify-center shadow-lg">
                <ShieldX className="h-10 w-10 text-white" />
              </div>
            </motion.div>
            <CardTitle className="text-3xl font-bold text-center text-gray-900">
              Unauthorized Access
            </CardTitle>
            <CardDescription className="text-center text-gray-600 text-base">
              You don&apos;t have permission to access this page
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-center text-gray-700">
              This area is restricted to authorized instructors only. If you believe you should have
              access, please contact your administrator.
            </p>
            <div className="space-y-2">
              <Button
                onClick={() => router.push("/")}
                className="w-full h-12 bg-gradient-to-r from-slate-800 to-lime-500 hover:from-slate-800/90 hover:to-lime-500/90 text-white rounded-xl font-semibold text-base shadow-lg hover:shadow-xl transition-all duration-300"
              >
                Go to Home
              </Button>
              <Button
                onClick={handleLogout}
                variant="outline"
                className="w-full h-12 border-gray-300 text-gray-700 rounded-xl font-semibold text-base hover:bg-gray-50 transition-colors"
              >
                Logout
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
