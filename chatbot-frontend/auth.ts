import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";

const authConfig = NextAuth({
  providers: [
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID ?? "",
      clientSecret: process.env.AUTH_GITHUB_SECRET ?? "",
    }),
    Google({
      clientId: process.env.AUTH_GOOGLE_ID ?? "",
      clientSecret: process.env.AUTH_GOOGLE_SECRET ?? "",
    }),
  ],
  callbacks: {
    async signIn({ user: _user, account: _account, profile: _profile }) {
      // For now, allow all OAuth sign-ins
      // Later we can add logic to check if user is allowed
      return true;
    },
    async jwt({ token, account, user }) {
      // Persist the OAuth access_token to the token right after signin
      if (account) {
        token.accessToken = account.access_token;
        token.provider = account.provider;

        // Exchange OAuth token for backend JWT
        try {
          const response = await fetch(
            `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1"}/auth/oauth-login`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                provider: account.provider,
                email: user?.email || "",
                name: user?.name || "",
                avatar_url: user?.image,
                provider_id: user?.id || account.providerAccountId,
              }),
            },
          );

          if (response.ok) {
            const data = await response.json();
            token.backendToken = data.access_token;
            token.tokenType = data.token_type;
            token.expiresIn = data.expires_in;
          } else {
            console.error("Failed to exchange OAuth token for backend JWT");
          }
        } catch (error) {
          console.error("Error calling backend oauth-login:", error);
        }
      }
      return token;
    },
    async session({ session, token }) {
      // Send properties to the client - safely cast unknown types
      session.accessToken = typeof token.accessToken === "string" ? token.accessToken : undefined;
      session.provider = typeof token.provider === "string" ? token.provider : undefined;
      session.backendToken =
        typeof token.backendToken === "string" ? token.backendToken : undefined;
      session.tokenType = typeof token.tokenType === "string" ? token.tokenType : undefined;
      return session;
    },
  },
  pages: {
    signIn: "/login", // Custom sign-in page
  },
  session: {
    strategy: "jwt", // Use JWT for session management
  },
  secret: process.env.NEXTAUTH_SECRET ?? "development-secret-key",
});

export const { handlers } = authConfig;

// Extend the built-in session types
declare module "next-auth" {
  interface Session {
    accessToken?: string;
    provider?: string;
    backendToken?: string;
    tokenType?: string;
  }

  interface JWT {
    accessToken?: string;
    provider?: string;
    backendToken?: string;
    tokenType?: string;
    expiresIn?: number;
  }
}
