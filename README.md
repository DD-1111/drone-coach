# Drone Coach - RAG-Enabled Voice Agent

A voice-enabled AI drone flight instructor that helps you learn drone flying techniques while navigating a satellite map of Silicon Valley.

## Overview

**Captain Sky** is your AI drone flight instructor who can:
- **Fly the drone** to different Silicon Valley tech company headquarters (Google, Apple, Meta, Tesla, NVIDIA, Stanford, NASA Ames)
- **Answer questions** from a drone flying handbook using RAG (Retrieval-Augmented Generation)
- Have natural voice conversations using LiveKit's real-time voice pipeline

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     FRONTEND (Next.js)                       │
│  ┌─────────────────┐  ┌─────────────────┐  ┌──────────────┐ │
│  │  Satellite Map  │  │  Voice Control  │  │  Transcript  │ │
│  │  (Mapbox GL)    │  │  Start/End Call │  │  Live Feed   │ │
│  │  Drone Animation│  │  LiveKit Client │  │              │ │
│  └────────┬────────┘  └────────┬────────┘  └──────────────┘ │
└───────────┼────────────────────┼────────────────────────────┘
            │                    │ WebRTC
            │                    ▼
            │         ┌─────────────────────┐
            │         │   LiveKit Cloud     │
            │         │   (Room Server)     │
            │         └──────────┬──────────┘
            │                    │
            │                    ▼
            │         ┌─────────────────────────────────────┐
            │         │     LiveKit Agent (Python)          │
            │         │  ┌─────────────────────────────────┐│
            │         │  │ STT: gpt-4o-transcribe          ││
            │         │  │ LLM: GPT-4o-mini                ││
            │         │  │ TTS: Gemini 2.5 Flash           ││
            │         │  │ VAD: Silero                     ││
            │         │  └─────────────────────────────────┘│
            │         │              Tool Calls             │
            │         │    ┌──────────────┬──────────────┐  │
            │         │    ▼              ▼              │  │
            │         │ fly_to_      ask_book_           │  │
            │         │ location()   question()          │  │
            │         └────┼──────────────┼──────────────┘  │
            │              │              │
            │ Data Event   │              ▼
            ◀──────────────┘    ┌─────────────────┐
      (drone_move)              │  LlamaIndex RAG │
                                │  + Chroma DB    │
                                └─────────────────┘
```

## Tech Stack

| Component | Technology |
|-----------|------------|
| Frontend | Next.js 14 + TypeScript |
| Map | Custom cartoon map (static image + CSS animation) |
| Voice | LiveKit Agents (Python) |
| STT | OpenAI gpt-4o-transcribe |
| LLM | GPT-4o-mini |
| TTS | Google Gemini 2.5 Flash |
| RAG | LlamaIndex + Chroma |

## Setup Instructions

### Prerequisites

- Node.js 18+
- Python 3.11+
- LiveKit Cloud account (https://livekit.io)
- OpenAI API key
- Google API key (for Gemini TTS)

### 1. Clone and Install

```bash
cd drone-coach

# Install frontend dependencies
cd frontend
npm install

# Install agent dependencies
cd ../agent
python -m venv venv
source venv/bin/activate  # or `venv\Scripts\activate` on Windows
pip install -r requirements.txt
```

### 2. Configure Environment Variables

**Frontend** (`frontend/.env.local`):
```bash
NEXT_PUBLIC_LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=your_api_key
LIVEKIT_API_SECRET=your_api_secret
```

**Agent** (`agent/.env`):
```bash
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=your_api_key
LIVEKIT_API_SECRET=your_api_secret
OPENAI_API_KEY=your_openai_api_key
GOOGLE_API_KEY=your_google_api_key
```

### 3. Add PDF Book for RAG

Place your drone flying PDF book in `agent/data/`:
```bash
cp your-drone-book.pdf agent/data/
```

Then index it:
```bash
cd agent
python -m rag.indexer
```

### 4. Run the Application

**Terminal 1 - Agent:**
```bash
cd agent
source venv/bin/activate
python agent.py dev
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

Open http://localhost:3000

## Usage

1. Click **"Start Call"** to connect with Captain Sky
2. Say "Hello" to hear the greeting
3. Try these commands:
   - "Fly to Google headquarters"
   - "Take me to Tesla"
   - "What does chapter 3 say about landing techniques?"
   - "How do I perform a safe emergency landing?"
4. Click **"End Call"** when done

## Tool Calls

### `fly_to_location(location: str)`
Flies the drone to a location on the map.

**Available locations:**
- Google, Apple, Meta, Tesla, NVIDIA, Stanford, NASA Ames

### `ask_book_question(question: str)`
Queries the drone handbook using RAG for accurate answers.

## Deployment

### AWS EC2 (Agent)

```bash
# On EC2 instance (t2.micro free tier)
sudo apt update && sudo apt install -y docker.io
cd agent
docker build -t drone-agent .
docker run -d --env-file .env drone-agent
```

### Vercel (Frontend)

```bash
cd frontend
vercel deploy
```

## Design Decisions

1. **LiveKit over OpenAI Realtime**: Required by interview spec, provides better control
2. **LlamaIndex over LangChain**: Better RAG-specific features and PDF parsing
3. **Chroma over Pinecone**: Zero-ops local storage, perfect for demo
4. **Gemini TTS over Cartesia**: User preference, 200ms latency acceptable
5. **Custom cartoon map over Mapbox**: No API key needed, more fun visual style, CSS animations for drone movement

## Known Limitations

- PDF RAG accuracy depends on document structure
- Gemini TTS has ~200ms latency (vs ~100ms for Cartesia)

## License

MIT
