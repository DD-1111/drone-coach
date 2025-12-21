# Drone Coach - RAG-Enabled Voice Agent

A voice-enabled AI drone flight instructor that helps you learn drone flying techniques while navigating a satellite map of Silicon Valley.

## Demo Video

[[Watch the demo](#) <!-- Replace with actual video link -->](https://drive.google.com/file/d/17kx3j2AoSIJrS22AAnTK8KyKMSKI6gV1/view?usp=sharing)

## Overview

**Captain Sky** is your AI drone flight instructor with 15 years of flying experience. He can:

- **Fly the drone** to Silicon Valley tech company headquarters (Google, Apple, Meta, Tesla, NVIDIA, Stanford, NASA Ames)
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
          │      │  ┌─────────────────┬─────────────────────────┐  │
          │      │  │ fly_to_location │ ask_book_question       │  │
          │      │  │ ()              │ ()                      │  │
          │      │  └────────┬────────┴────────────┬────────────┘  │
          │      └───────────┼─────────────────────┼───────────────┘
          │                  │                     │
          │ drone_move       │                     ▼
          ◀──────────────────┘           ┌─────────────────┐
                                         │ LlamaIndex RAG  │
                                         │ + ChromaDB      │
                                         └─────────────────┘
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

## Setup Instructions

### Prerequisites

- Node.js 18+
- Python 3.11+
- [LiveKit Cloud account](https://livekit.io)
- OpenAI API key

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
   - "What apps can I use to check airspace?"
4. **Upload a PDF** using the Mission Briefing panel to add to the knowledge base
5. Click the button again to disconnect

## Tool Calls

### `fly_to_location(location: str)`
Flies the drone to a location on the Silicon Valley map.

**Locations:** Google, Apple, Meta, Tesla, NVIDIA, Stanford, NASA Ames

### `ask_book_question(question: str)`
Queries the uploaded PDF knowledge base using RAG.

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

## Design Decisions & Assumptions

### Technology Choices

| Decision | Rationale |
|----------|-----------|
| LiveKit Agents | Required by spec; provides modular STT/LLM/TTS pipeline with WebRTC transport |
| LlamaIndex over LangChain | Better RAG-specific features, cleaner query engine API, native ChromaDB support |
| ChromaDB over Pinecone | Zero-ops local storage, persistent by default, perfect for demo without cloud dependencies |
| OpenAI TTS over Gemini TTS | Gemini TTS has strict rate limits (10 RPM free tier); OpenAI more reliable for demos |
| Static map over Mapbox | No API key needed, CSS animations for drone movement, simpler deployment |
| Centralized RAG config | Single source of truth prevents silent bugs when changing embedding/LLM models |
| SVG drone icon | Ensures visibility on grayscale map; immune to CSS filter inheritance |

### Hosting Assumptions

- **Local development**: Frontend and agent share filesystem via `../agent/data/`
- **Production split** (if deployed): Would require S3 or direct agent upload endpoint
- **LiveKit Cloud**: Used for room signaling and media routing; agent connects as participant

### RAG Assumptions

- **Chunk size (512)**: Balanced for paragraph-level retrieval; smaller chunks = more precise but more API calls
- **Overlap (50)**: Prevents context loss at chunk boundaries
- **Top-k (3)**: Returns 3 most relevant chunks for synthesis; adjustable per query complexity
- **Embedding model**: `text-embedding-3-small` for cost efficiency; upgrade to `large` for better accuracy

---

## Important!!! Architectural Insight: Sideband Voice Architecture 

### The Latency Problem with STT + LLM + TTS

The current implementation uses a **sequential pipeline**:
```
User speaks → STT → LLM → TTS → User hears response
```

This introduces **cumulative latency** at each stage. While the LLM (gpt-5.2) produces smarter responses than realtime models, the overall round-trip time suffers.

### Observation: Response Latency ≠ Intent Latency

In natural human conversation, two things happen at different speeds:
1. **Conversational response** - Quick acknowledgment ("Got it", "Let me check...")
2. **Intent execution** - The actual action (tool call, topic shift, complex reasoning)

Humans naturally "fill" the gap with conversational backchannel while processing intent. Current voice agents don't exploit this.

### Proposed: Sideband Architecture

```
                    ┌─────────────────────────────┐
                    │   Realtime Conversation     │  ← Fast, low-latency
                    │   Model (GPT-4o Realtime)   │     "Uh-huh", "Let me see..."
                    └─────────────┬───────────────┘
                                  │
    User ──────────────────────────────────────────→ Response (fast)
                                  │
                    ┌─────────────▼───────────────┐
                    │   Sideband Intent Model     │  ← Smart, higher latency OK
                    │   (GPT-5 mini + Tools)      │     Tool calls, topic guidance
                    └─────────────────────────────┘
```

**Key insight**: The sideband model can take 1-2 turns to "catch up" with intent, while the realtime model keeps the conversation flowing naturally. The user perceives low latency because they're receiving immediate conversational feedback, even if the substantive action happens slightly later.

### Trade-offs

| Approach | Latency | Intelligence | Cost |
|----------|---------|--------------|------|
| Pure STT+LLM+TTS | High (~2s) | High | $$ |
| Pure Realtime | Low (~200ms) | Medium | $$$ |
| **Sideband** | Low perceived | High | $$$$ |

For production voice agents where user experience matters, the sideband architecture provides the best of both worlds—at the cost of running two models concurrently.

---

## Known Limitations

1. **PDF upload locality**: Frontend saves PDF to `../agent/data/`. Only works when frontend and agent share filesystem (local dev). Production needs S3 or direct agent upload.

2. **Large PDF processing time**: 3MB+ PDFs take time to embed due to chunking and API calls. This is expected behavior, not a bug.

3. **Sequential pipeline latency**: Current implementation uses STT→LLM→TTS sequentially. See "Sideband Architecture" above for a production-grade alternative.

## AI Tools Used

- **Claude Code** (Anthropic) - Development assistance
- **OpenAI API** - STT, LLM, TTS, Embeddings
- **LlamaIndex** - RAG framework
- **ChromaDB** - Vector database

## License

MIT
