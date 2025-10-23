import { signOut } from "next-auth/react";

import { byokService } from "./byok.service";

export type AuthSessionPayload = {
  backendToken?: string | null;
  user?: {
    email?: string | null;
    name?: string | null;
  } | null;
};

class AuthService {
  private baseURL: string;
  private tokenKey = "instructorToken";
  private shareTokenKey = "shareAccessToken";
  private chatbotIdKey = "shareChatbotId";
  private userTypeKey = "userType";
  private emailKey = "userEmail";

  constructor() {
    this.baseURL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
  }

  /** Store instructor session details (backend JWT + metadata). */
  private storeInstructorSession(token: string, email?: string | null) {
    if (typeof window === "undefined") return;
    localStorage.setItem(this.tokenKey, token);
    localStorage.setItem(this.userTypeKey, "instructor");
    if (email) {
      localStorage.setItem(this.emailKey, email);
    }
  }

  /** Clear instructor session details from browser storage. */
  private clearInstructorSession() {
    if (typeof window === "undefined") return;
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userTypeKey);
    localStorage.removeItem(this.emailKey);
  }

  /** Sync persisted state with the current NextAuth session payload. */
  syncFromSession(session: AuthSessionPayload | null) {
    if (typeof window === "undefined") return;
    if (session?.backendToken) {
      this.storeInstructorSession(session.backendToken, session.user?.email);
    } else {
      this.clearInstructorSession();
    }
  }

  // Share Token Exchange
  async getShareAccess(shareToken: string) {
    try {
      const response = await fetch(`${this.baseURL}/auth/share/access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ share_token: shareToken }),
      });

      const data = await response.json();

      if (response.ok) {
        if (typeof window !== "undefined") {
          sessionStorage.setItem(this.shareTokenKey, data.access_token);
          sessionStorage.setItem(this.chatbotIdKey, data.chatbot_id);
          sessionStorage.setItem("chatbotName", data.chatbot_name);
          sessionStorage.setItem(this.userTypeKey, "student");
        }
        return { success: true, data };
      } else {
        return { success: false, error: data.detail || "Invalid share link" };
      }
    } catch (error) {
      console.error("Share access error:", error);
      return { success: false, error: "Network error" };
    }
  }

  // Get current user type
  getUserType(): "instructor" | "student" | null {
    if (typeof window === "undefined") return null;
    const stored =
      localStorage.getItem(this.userTypeKey) || sessionStorage.getItem(this.userTypeKey);
    return stored as "instructor" | "student" | null;
  }

  // Check if user is admin
  isAdmin(): boolean {
    if (typeof window === "undefined") return false;
    const instructorToken = localStorage.getItem(this.tokenKey);
    if (!instructorToken) return false;

    try {
      // Decode JWT to check admin flag
      const payload = JSON.parse(atob(instructorToken.split(".")[1]));
      return payload.is_admin === true;
    } catch {
      return false;
    }
  }

  // Check if user is authenticated
  isAuthenticated(): boolean {
    if (typeof window === "undefined") return false;
    const instructorToken = localStorage.getItem(this.tokenKey);
    const shareToken = sessionStorage.getItem(this.shareTokenKey);
    return !!(instructorToken || shareToken);
  }

  // Get authentication headers
  getAuthHeaders(includeContentType: boolean = true): HeadersInit {
    const headers: HeadersInit = {};

    if (typeof window === "undefined") {
      if (includeContentType) {
        headers["Content-Type"] = "application/json";
      }
      return headers;
    }

    const instructorToken = localStorage.getItem(this.tokenKey);

    if (instructorToken) {
      headers["Authorization"] = `Bearer ${instructorToken}`;
    }

    if (includeContentType) {
      headers["Content-Type"] = "application/json";
    }

    return headers;
  }

  // Get query params for share access
  getShareQueryParams(): string {
    if (typeof window === "undefined") return "";
    const shareToken = sessionStorage.getItem(this.shareTokenKey);
    return shareToken ? `?accessToken=${shareToken}` : "";
  }

  // Logout
  logout() {
    if (typeof window !== "undefined") {
      this.clearInstructorSession();
      sessionStorage.clear();
      byokService.clearAll();
    }
    signOut({ callbackUrl: "/login" });
  }

  // Get share URL for a chatbot
  getShareURL(shareToken: string): string {
    const baseURL = typeof window !== "undefined" ? window.location.origin : "";
    return `${baseURL}/chat/shared/${shareToken}`;
  }

  // Get stored chatbot ID for share access
  getShareChatbotId(): string | null {
    if (typeof window === "undefined") return null;
    return sessionStorage.getItem(this.chatbotIdKey);
  }
}

export const authService = new AuthService();
