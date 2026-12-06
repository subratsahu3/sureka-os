import { ChatGPTApp } from "@/components/chat/ChatGPTApp";

export default function SenkuPage() {
  return (
    <main className="h-screen w-screen overflow-hidden">
      <ChatGPTApp embedded={false} />
    </main>
  );
}
