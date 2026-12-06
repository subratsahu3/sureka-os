# Sureka OS

Lightweight Linux-inspired WebOS with Kali Linux Lab integration and **Senku AI** (ChatGPT-style streaming assistant).

## Routes
- `/` — **Sureka OS Desktop** (Window Manager, Terminal `/bin/lsh`, Kali Lab, Files, Code Editor, App Studio, System Monitor, Calculator, Settings, Senku AI)
- `/senku` & `/chat` — **Senku AI** standalone full-screen interface
- `/api/chat` — Streaming SSE chat API (built-in Senku Neural local engine, plus optional `OPENAI_API_KEY` / `GEMINI_API_KEY` in `.env.local`)
- `/api/kali` — Local WSL2 / Docker Kali Linux runtime bridge

## Run Locally
```bash
npm install
npm run dev
```
