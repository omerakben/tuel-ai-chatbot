const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const BRAND = {
  name: "Tuel AI",
  appUrl: APP_URL,
  meta: {
    title: "Tuel AI Chatbot Builder",
    description:
      "Build, publish, and share AI-powered chatbots grounded in your own course materials.",
    keywords: [
      "Tuel AI",
      "AI chatbot",
      "education",
      "course assistant",
      "RAG",
      "LLM",
    ] as string[],
    authors: [{ name: "Tuel AI" }] as { name: string }[],
  },
  assets: {
    ogImage: "/og-image.png",
  },
};
