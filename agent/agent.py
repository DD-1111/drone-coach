"""
Drone Coach Voice Agent - LiveKit Agent with RAG capabilities
"""
import json
import asyncio
from dotenv import load_dotenv

from livekit import agents, rtc
from livekit.agents import AgentServer, AgentSession, Agent, AutoSubscribe, function_tool, RunContext
from livekit.plugins import openai, silero, google

# Load RAG components
from rag.retriever import query_book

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
2. You can ANSWER QUESTIONS from the drone flying handbook using your knowledge base

When the user asks to fly somewhere:
- Use the fly_to_location tool
- Describe what you see during the flight
- Share interesting facts about the destination

When the user asks about drone techniques or the handbook:
- Use the ask_book_question tool to look up accurate information
- Explain concepts in a way that's easy to understand

Keep responses conversational and concise - remember this is voice, not text."""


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

    # Connect to the room first
    await ctx.connect()

    # Initialize the agent session with STT, LLM, TTS, VAD
    session = AgentSession(
        stt=openai.STT(model="gpt-4o-transcribe"),
        llm=openai.LLM(model="gpt-4o-mini"),
        tts=google.beta.GeminiTTS(
            model="gemini-2.5-flash-preview-tts",
            voice_name="Kore",  # Friendly voice
            instructions="Speak in an enthusiastic, encouraging tone like a supportive flight instructor.",
        ),
        vad=silero.VAD.load(),
    )

    # Start the session
    await session.start(
        room=ctx.room,
        agent=DroneCoach(),
    )

    # Generate initial greeting
    await session.generate_reply(
        instructions="Greet the user as Captain Sky. Welcome them to drone flight training over Silicon Valley. Mention they can ask you to fly to different tech company headquarters or ask questions about drone flying techniques from the handbook. Keep it brief and enthusiastic."
    )


if __name__ == "__main__":
    agents.cli.run_app(server)
