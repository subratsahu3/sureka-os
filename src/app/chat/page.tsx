import { ChatGPTApp } from "@/components/chat/ChatGPTApp";

export default function ChatPage() {
  return (
    <main className="h-screen w-screen overflow-hidden">
      <ChatGPTApp embedded={false} />
    </main>
  );
}
