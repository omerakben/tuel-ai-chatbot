import { Navigation } from "@/components/layout/navigation";

export default function AuthenticatedChatLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col min-h-screen">
      <Navigation />
      <main className="flex-1 relative">{children}</main>
    </div>
  );
}
