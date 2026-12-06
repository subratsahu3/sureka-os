export type ModelId = "gpt-4o" | "gpt-4o-mini" | "o3-mini" | "senku-local";

export interface ChatModelOption {
  id: ModelId;
  name: string;
  badge: string;
  description: string;
}

export const CHAT_MODELS: ChatModelOption[] = [
  {
    id: "gpt-4o",
    name: "GPT-4o",
    badge: "Flagship",
    description: "Best for complex reasoning, coding, and detailed explanations",
  },
  {
    id: "gpt-4o-mini",
    name: "GPT-4o mini",
    badge: "Fast",
    description: "Lightweight and snappy for everyday tasks and quick answers",
  },
  {
    id: "o3-mini",
    name: "o3-mini",
    badge: "Reasoning",
    description: "Step-by-step analytical thinking for math, logic, and architecture",
  },
  {
    id: "senku-local",
    name: "Senku Neural",
    badge: "Local",
    description: "Built-in offline-ready Senku AI responder with Sureka OS awareness",
  },
];

export interface AttachmentItem {
  id: string;
  name: string;
  size: number;
  type: string;
  previewText?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  model?: ModelId;
  attachments?: AttachmentItem[];
  feedback?: "up" | "down" | null;
  engineMode?: "openai" | "gemini" | "local";
}

export interface ChatThread {
  id: string;
  title: string;
  messages: ChatMessage[];
  model: ModelId;
  createdAt: number;
  updatedAt: number;
}
