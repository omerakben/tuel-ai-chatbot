import { StudentHeader } from "@/components/layout/student-header";

export default function SharedChatLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col min-h-screen">
      <StudentHeader />
      <main className="flex-1 relative">{children}</main>
    </div>
  );
}
