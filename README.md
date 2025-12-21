# Drone Coach - RAG-Enabled Voice Agent

A voice-enabled AI drone flight instructor that helps you learn drone flying techniques while navigating a satellite map of Silicon Valley.

## Demo Video

[Watch the demo](#) <!-- Replace with actual video link -->

## Overview

**Captain Sky** is your AI drone flight instructor with 15 years of flying experience. He can:

- **Fly the drone** to Silicon Valley tech company headquarters (Google, Apple, Meta, Tesla, NVIDIA, Stanford, NASA Ames)
- **Take aerial photos** using AI-generated imagery (Gemini 2.5 Flash)
- **Answer questions** from any uploaded PDF using RAG (Retrieval-Augmented Generation)
- Have natural voice conversations with real-time transcription

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                        FRONTEND (Next.js)                           │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────┐  ┌───────────┐ │
│  │ Satellite Map│  │ Voice Panel  │  │ Transcript │  │ PDF Upload│ │
│  │ + Drone Anim │  │ Connect/Stop │  │ Live Feed  │  │ + RAG Log │ │
│  └──────┬───────┘  └──────┬───────┘  └────────────┘  └─────┬─────┘ │
└─────────┼─────────────────┼────────────────────────────────┼───────┘
          │                 │ WebRTC                         │ HTTP
          │                 ▼                                ▼
          │      ┌─────────────────────┐          ┌─────────────────┐
          │      │   LiveKit Cloud     │          │  /api/upload    │
          │      │   (Room Server)     │          │  (saves to      │
          │      └──────────┬──────────┘          │   agent/data/)  │
          │                 │                     └─────────────────┘
          │                 ▼
          │      ┌─────────────────────────────────────────────────┐
          │      │            LiveKit Agent (Python)               │
          │      │  ┌───────────────────────────────────────────┐  │
          │      │  │ STT: OpenAI gpt-4o-transcribe             │  │
          │      │  │ LLM: OpenAI gpt-5.2-2025-12-11            │  │
          │      │  │ TTS: OpenAI (nova voice)                  │  │
          │      │  │ VAD: Silero                               │  │
          │      │  └───────────────────────────────────────────┘  │
          │      │                                                 │
          │      │  ┌─────────────┬─────────────┬───────────────┐  │
          │      │  │fly_to_      │ask_book_    │take_photo()   │  │
          │      │  │location()   │question()   │               │  │
          │      │  └──────┬──────┴──────┬──────┴───────┬───────┘  │
          │      └─────────┼─────────────┼──────────────┼──────────┘
          │                │             │              │
          │ drone_move     │             ▼              ▼
          ◀────────────────┘   ┌─────────────────┐  ┌─────────────┐
                               │ LlamaIndex RAG  │  │ Gemini 2.5  │
                               │ + ChromaDB      │  │ Flash Image │
                               └─────────────────┘  └─────────────┘
```

## Tech Stack

| Component | Technology |
|-----------|------------|
| Frontend | Next.js 14 + TypeScript + Tailwind |
| Map | Static satellite image + CSS animations |
| Voice Framework | LiveKit Agents v1.3.9 |
| STT | OpenAI gpt-4o-transcribe |
| LLM | OpenAI gpt-5.2-2025-12-11 |
| TTS | OpenAI TTS (nova voice) |
| VAD | Silero |
| RAG | LlamaIndex + ChromaDB |
| Embeddings | OpenAI text-embedding-3-small |
| Image Gen | Google Gemini 2.5 Flash |

## Setup Instructions

### Prerequisites

- Node.js 18+
- Python 3.11+
- [LiveKit Cloud account](https://livekit.io)
- OpenAI API key
- Google API key (for photo generation)

### 1. Clone and Install

```bash
git clone <repo-url>
cd drone-coach

# Frontend
cd frontend
npm install

# Agent
cd ../agent
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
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
OPENAI_API_KEY=your_openai_key
GOOGLE_API_KEY=your_google_key
```

### 3. Run the Application

**Terminal 1 - Agent:**
```bash
cd agent
source .venv/bin/activate
python agent.py dev
```

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```

Open http://localhost:3000

## Usage

1. Click the **microphone button** to connect
2. Say "Hello" to hear Captain Sky's greeting
3. Try these commands:
   - "Fly to Google headquarters"
   - "Take me to Apple Park"
   - "Take a photo"
   - "What apps can I use to check airspace?"
4. **Upload a PDF** using the Mission Briefing panel to add to the knowledge base
5. Click the button again to disconnect

## Tool Calls

### `fly_to_location(location: str)`
Flies the drone to a location on the Silicon Valley map.

**Locations:** Google, Apple, Meta, Tesla, NVIDIA, Stanford, NASA Ames

### `ask_book_question(question: str)`
Queries the uploaded PDF knowledge base using RAG.

### `take_photo()`
Generates an AI aerial photo of the current drone location using Gemini 2.5 Flash.

## RAG Integration

The RAG system uses:
- **LlamaIndex** for document parsing and query engine
- **ChromaDB** for vector storage (persistent, local)
- **OpenAI text-embedding-3-small** for embeddings
- **Chunk size:** 512 tokens with 50 token overlap

### How it works:
1. User uploads PDF via frontend
2. File is saved to `agent/data/`
3. Agent receives index request via LiveKit data channel
4. LlamaIndex parses PDF into chunks
5. Chunks are embedded and stored in ChromaDB
6. Queries use similarity search + LLM synthesis

### Configuration

All RAG settings are centralized in `agent/rag/config.py`:
```python
EMBEDDING_MODEL = "text-embedding-3-small"
LLM_MODEL = "gpt-5.2-2025-12-11"
CHUNK_SIZE = 512
CHUNK_OVERLAP = 50
```

## Project Structure

```
drone-coach/
├── agent/                    # Python LiveKit Agent
│   ├── agent.py              # Main agent with Captain Sky persona
│   ├── rag/
│   │   ├── config.py         # Centralized RAG settings
│   │   ├── indexer.py        # PDF → ChromaDB indexing
│   │   └── retriever.py      # RAG query logic
│   ├── data/                 # PDF storage
│   ├── chroma_db/            # Vector store
│   └── requirements.txt
│
├── frontend/                 # Next.js frontend
│   ├── app/
│   │   ├── page.tsx          # Main page
│   │   └── api/
│   │       ├── token/        # LiveKit token generation
│   │       └── upload/       # PDF upload endpoint
│   └── components/
│       ├── Map/              # Satellite map + drone
│       ├── Voice/            # Voice panel + transcript
│       └── MissionBriefing.tsx
│
└── README.md
```

## Design Decisions

| Decision | Rationale |
|----------|-----------|
| LiveKit Agents | Required by spec; provides STT/LLM/TTS pipeline |
| LlamaIndex over LangChain | Better RAG-specific features, cleaner API |
| ChromaDB over Pinecone | Zero-ops local storage, perfect for demo |
| OpenAI TTS over Gemini TTS | Gemini TTS has strict rate limits (10 RPM) |
| Static map over Mapbox | No API key needed, CSS animations for drone |
| Centralized config | Prevents bugs when changing models |

## Known Limitations

1. **PDF upload locality**: Frontend saves PDF to `../agent/data/`. Only works when frontend and agent share filesystem (local dev). Production needs S3 or direct agent upload.

2. **Large PDF processing time**: 3MB+ PDFs take time to embed (expected behavior, not a bug).

3. **Photo generation**: Requires Google API key with Gemini 2.5 Flash access.

## AI Tools Used

- **Claude Code** (Anthropic) - Development assistance
- **OpenAI API** - STT, LLM, TTS, Embeddings
- **Google Gemini** - Image generation
- **LlamaIndex** - RAG framework
- **ChromaDB** - Vector database

## License

MIT
