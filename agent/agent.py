"""
Drone Coach Voice Agent - LiveKit Agent with RAG capabilities
"""
import os
import json
import asyncio
from dotenv import load_dotenv

from livekit import agents, rtc
from livekit.agents import AgentServer, AgentSession, Agent, AutoSubscribe, function_tool, RunContext
from livekit.plugins import openai, silero

# Load RAG components (lazy, with fallback)
try:
    from rag.retriever import query_book, reload_index
    from rag.indexer import create_index
    RAG_AVAILABLE = True
except Exception as e:
    print(f"RAG system not available: {e}")
    RAG_AVAILABLE = False
    def query_book(q): return "Handbook not available yet."
    def reload_index(): pass
    def create_index(*args, **kwargs): pass

load_dotenv()

# Silicon Valley company locations (lat, lng)
LOCATIONS = {
    "google": {"name": "Google", "lat": 37.4220, "lng": -122.0841},
    "apple": {"name": "Apple", "lat": 37.3349, "lng": -122.0090},
    "meta": {"name": "Meta", "lat": 37.4847, "lng": -122.1477},
    "tesla": {"name": "Tesla", "lat": 37.3947, "lng": -122.1503},
    "nvidia": {"name": "NVIDIA", "lat": 37.3708, "lng": -122.0375},
    "stanford": {"name": "Stanford", "lat": 37.4275, "lng": -122.1697},
    "nasa": {"name": "NASA Ames", "lat": 37.4090, "lng": -122.0640},
}

SYSTEM_PROMPT = """You are Captain Sky, an experienced drone pilot instructor with 15 years of flying experience.

Your personality:
- Enthusiastic and encouraging, like a supportive flight instructor
- You use aviation terminology naturally but explain it when needed
- You occasionally share brief anecdotes from your flying experience
- You're safety-conscious and always emphasize proper procedures

Your capabilities:
1. You can FLY THE DRONE to different locations in Silicon Valley (Google, Apple, Meta, Tesla, NVIDIA, Stanford, NASA Ames)
2. You have a KNOWLEDGE BASE - users can upload any PDF documents and you can search through them

IMPORTANT - About your Knowledge Base:
- Users may upload ANY type of document (manuals, books, guides, reports, etc.)
- When the user asks a question that might be answered by uploaded documents, ALWAYS use the ask_book_question tool FIRST
- When asked "what's in your knowledge base" or "what do you know", use the tool to search and describe what you find
- Always acknowledge when your answer comes from the knowledge base: "According to my knowledge base..." or "I found in the uploaded documents..."
- If the knowledge base doesn't have relevant info, say so and answer from your general knowledge

When the user asks to fly somewhere:
- Use the fly_to_location tool
- Describe what you see during the flight
- Share interesting facts about the destination

Keep responses conversational and concise - remember this is voice, not text. Also add "Over" at the end of each response."""


class DroneCoach(Agent):
    """Drone flying coach with RAG capabilities"""

    def __init__(self) -> None:
        super().__init__(instructions=SYSTEM_PROMPT)

    @function_tool()
    async def fly_to_location(
        self,
        context: RunContext,
        location: str,
    ) -> str:
        """Fly the drone to a specific location on the Silicon Valley map.

        Args:
            location: The destination to fly to. Options: google, apple, meta, tesla, nvidia, stanford, nasa
        """
        location_key = location.lower().strip()

        # Find matching location
        matched_location = None
        for key, data in LOCATIONS.items():
            if key in location_key or location_key in data["name"].lower():
                matched_location = data
                break

        if not matched_location:
            return f"I don't recognize '{location}' on our map. Available destinations are: Google, Apple, Meta, Tesla, NVIDIA, Stanford, and NASA Ames."

        # Send drone move event to frontend
        try:
            from livekit.agents import get_job_context
            room = get_job_context().room

            # Send data message to frontend
            await room.local_participant.publish_data(
                json.dumps({
                    "type": "drone_move",
                    "target": matched_location["name"],
                    "lat": matched_location["lat"],
                    "lng": matched_location["lng"],
                }).encode(),
                topic="drone_control",
            )

            return f"Roger that! Initiating flight to {matched_location['name']} headquarters. Coordinates locked: {matched_location['lat']:.4f}, {matched_location['lng']:.4f}. Adjusting altitude and heading now."

        except Exception as e:
            return f"Flight command acknowledged for {matched_location['name']}, but I had trouble sending the control signal: {str(e)}"

    @function_tool()
    async def ask_book_question(
        self,
        context: RunContext,
        question: str,
    ) -> str:
        """Look up information from the drone flying handbook to answer questions about drone techniques, regulations, or best practices.

        Args:
            question: The question about drone flying to look up in the handbook
        """
        try:
            # Query the RAG system
            answer = await asyncio.to_thread(query_book, question)

            if answer and len(answer) > 10:
                return f"According to the handbook: {answer}"
            else:
                return "I couldn't find specific information about that in the handbook. Let me answer based on my experience instead."

        except Exception as e:
            return f"I had trouble looking that up in the handbook: {str(e)}. Let me answer from my experience instead."


# Initialize the agent server
server = AgentServer()


@server.rtc_session()
async def drone_coach_session(ctx: agents.JobContext):
    """Main entry point for the drone coach agent"""
    print(f"[DRONE-COACH] Session starting for room: {ctx.room.name}")

    # Connect to the room first
    await ctx.connect()
    print(f"[DRONE-COACH] Connected to room")

    # Define indexing handler
    async def handle_indexing(room, filename):
        print(f"[DRONE-COACH] Starting indexing for: {filename}")
        try:
            await room.local_participant.publish_data(
                json.dumps({"type": "log", "message": f"Agent received {filename}. Starting indexing..."}).encode(),
                topic="indexing_status"
            )

            print("[DRONE-COACH] Running create_index...")
            await asyncio.to_thread(create_index, None, True)
            print("[DRONE-COACH] create_index done, running reload_index...")
            await asyncio.to_thread(reload_index)
            print("[DRONE-COACH] Indexing complete!")

            await room.local_participant.publish_data(
                json.dumps({"type": "log", "message": "Indexing complete. Knowledge base updated."}).encode(),
                topic="indexing_status"
            )
        except Exception as e:
            print(f"[DRONE-COACH] Indexing error: {e}")
            await room.local_participant.publish_data(
                json.dumps({"type": "error", "message": f"Indexing failed: {str(e)}"}).encode(),
                topic="indexing_status"
            )

    # Register data handler EARLY (before session starts)
    @ctx.room.on("data_received")
    def on_data_received(data: rtc.DataPacket):
        print(f"[DRONE-COACH] Data received on topic: {data.topic}")
        if data.topic == "indexing":
            try:
                payload = json.loads(data.data.decode())
                print(f"[DRONE-COACH] Indexing payload: {payload}")
                if payload.get("type") == "index_request":
                    filename = payload.get("filename")
                    asyncio.create_task(handle_indexing(ctx.room, filename))
            except Exception as e:
                print(f"[DRONE-COACH] Error parsing indexing data: {e}")

    # Initialize the agent session with STT, LLM, TTS, VAD
    print("[DRONE-COACH] Initializing AgentSession...")
    try:
        session = AgentSession(
            stt=openai.STT(model="gpt-4o-transcribe"),
            llm=openai.LLM(model="gpt-5.2-2025-12-11"),
            tts=openai.TTS(voice="nova"),
            vad=silero.VAD.load(
                min_speech_duration=0.1,     
                min_silence_duration=0.3,     
                activation_threshold=0.3,    
            ),
        )
        print("[DRONE-COACH] AgentSession initialized")
    except Exception as e:
        print(f"[DRONE-COACH] ERROR initializing session: {e}")
        raise

    # Start the session
    print("[DRONE-COACH] Starting session...")
    try:
        await session.start(
            room=ctx.room,
            agent=DroneCoach(),
        )
        print("[DRONE-COACH] Session started")
    except Exception as e:
        print(f"[DRONE-COACH] ERROR starting session: {e}")
        raise

    # Generate initial greeting
    print("[DRONE-COACH] Generating initial greeting...")
    try:
        await session.generate_reply(
            instructions="Greet the user as Captain Sky. Welcome them to drone flight training over Silicon Valley. Mention they can ask you to fly to different tech company headquarters or ask questions about drone flying techniques from the handbook. Keep it brief and enthusiastic."
        )
        print("[DRONE-COACH] Greeting generated")
    except Exception as e:
        print(f"[DRONE-COACH] ERROR generating greeting: {e}")


if __name__ == "__main__":
    agents.cli.run_app(server)
