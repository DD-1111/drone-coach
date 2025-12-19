"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Room,
  RoomEvent,
  ConnectionState,
  DataPacket_Kind,
  Participant,
  TranscriptionSegment,
} from "livekit-client";
import { TranscriptMessage } from "@/app/page";

interface VoicePanelProps {
  isConnected: boolean;
  onConnectionChange: (connected: boolean) => void;
  onTranscriptUpdate: (message: TranscriptMessage) => void;
  onDroneMove: (target: string, lat: number, lng: number) => void;
}

export default function VoicePanel({
  isConnected,
  onConnectionChange,
  onTranscriptUpdate,
  onDroneMove,
}: VoicePanelProps) {
  const [status, setStatus] = useState<string>("Ready");
  const [isLoading, setIsLoading] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const roomRef = useRef<Room | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (roomRef.current) {
        roomRef.current.disconnect();
      }
    };
  }, []);

  // Handle data messages from agent (drone control)
  const handleDataReceived = useCallback(
    (payload: Uint8Array, participant?: Participant, kind?: DataPacket_Kind, topic?: string) => {
      if (topic !== "drone_control") return;

      try {
        const decoder = new TextDecoder();
        const data = JSON.parse(decoder.decode(payload));

        if (data.type === "drone_move") {
          console.log("Received drone move command:", data);
          onDroneMove(data.target, data.lat, data.lng);
        }
      } catch (e) {
        console.error("Failed to parse data message:", e);
      }
    },
    [onDroneMove]
  );

  // Handle transcription
  const handleTranscription = useCallback(
    (segments: TranscriptionSegment[], participant?: Participant) => {
      segments.forEach((segment) => {
        const isAgent = participant?.isAgent || false;
        const role: "user" | "assistant" = isAgent ? "assistant" : "user";

        onTranscriptUpdate({
          id: segment.id,
          role,
          text: segment.text,
          timestamp: new Date(),
          isFinal: segment.final,
        });
      });
    },
    [onTranscriptUpdate]
  );

  // Connect to LiveKit room
  const connect = async () => {
    setIsLoading(true);
    setStatus("Connecting...");

    try {
      // Get token from our API
      const response = await fetch("/api/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomName: "drone-coach", participantName: "pilot" }),
      });

      if (!response.ok) {
        throw new Error("Failed to get token");
      }

      const { token, url } = await response.json();

      // Create room
      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
      });

      roomRef.current = room;

      // Set up event listeners
      room.on(RoomEvent.ConnectionStateChanged, (state: ConnectionState) => {
        console.log("Connection state:", state);
        if (state === ConnectionState.Connected) {
          setStatus("Connected");
          onConnectionChange(true);
        } else if (state === ConnectionState.Disconnected) {
          setStatus("Disconnected");
          onConnectionChange(false);
        }
      });

      room.on(RoomEvent.DataReceived, handleDataReceived);

      room.on(RoomEvent.TranscriptionReceived, handleTranscription);

      room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
        if (track.kind === "audio") {
          // Attach audio track to audio element
          if (!audioRef.current) {
            audioRef.current = document.createElement("audio");
            audioRef.current.autoplay = true;
            document.body.appendChild(audioRef.current);
          }
          track.attach(audioRef.current);
        }
      });

      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        if (track.kind === "audio" && audioRef.current) {
          track.detach(audioRef.current);
        }
      });

      // Connect to room
      await room.connect(url, token);
      console.log("Connected to room:", room.name);

      // Enable microphone
      await room.localParticipant.setMicrophoneEnabled(true);

      setStatus("Connected - Speak to Captain Sky");
      setIsLoading(false);
    } catch (error) {
      console.error("Connection error:", error);
      setStatus(`Error: ${error instanceof Error ? error.message : "Unknown error"}`);
      setIsLoading(false);
      onConnectionChange(false);
    }
  };

  // Disconnect from room
  const disconnect = async () => {
    setIsLoading(true);
    setStatus("Disconnecting...");

    if (roomRef.current) {
      await roomRef.current.disconnect();
      roomRef.current = null;
    }

    if (audioRef.current) {
      audioRef.current.remove();
      audioRef.current = null;
    }

    setIsLoading(false);
    setStatus("Disconnected");
    onConnectionChange(false);
  };

  // Toggle microphone
  const toggleMute = async () => {
    if (!roomRef.current) return;

    const newMuted = !isMuted;
    await roomRef.current.localParticipant.setMicrophoneEnabled(!newMuted);
    setIsMuted(newMuted);
  };

  return (
    <div className="voice-panel rounded-2xl p-4">
      <div className="flex items-center justify-between">
        {/* Status */}
        <div className="flex items-center gap-3">
          <div
            className={`w-3 h-3 rounded-full ${
              isConnected
                ? "bg-green-500 animate-pulse"
                : isLoading
                ? "bg-yellow-500 animate-pulse"
                : "bg-gray-500"
            }`}
          />
          <span className="text-sm text-gray-300">{status}</span>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3">
          {/* Mute Button */}
          {isConnected && (
            <button
              onClick={toggleMute}
              className={`p-3 rounded-full transition-colors ${
                isMuted
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-gray-700 hover:bg-gray-600"
              }`}
              title={isMuted ? "Unmute" : "Mute"}
            >
              {isMuted ? (
                <svg
                  className="w-5 h-5 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"
                  />
                </svg>
              ) : (
                <svg
                  className="w-5 h-5 text-white"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"
                  />
                </svg>
              )}
            </button>
          )}

          {/* Connect/Disconnect Button */}
          <button
            onClick={isConnected ? disconnect : connect}
            disabled={isLoading}
            className={`px-6 py-3 rounded-full font-medium transition-all ${
              isConnected
                ? "bg-red-600 hover:bg-red-700 text-white"
                : "bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white"
            } ${isLoading ? "opacity-50 cursor-not-allowed" : ""}`}
          >
            {isLoading
              ? "..."
              : isConnected
              ? "End Call"
              : "Start Call"}
          </button>
        </div>
      </div>

      {/* Audio visualization (when connected) */}
      {isConnected && (
        <div className="mt-4 flex items-center justify-center gap-1">
          {[...Array(20)].map((_, i) => (
            <div
              key={i}
              className={`audio-indicator ${!isMuted ? "active" : ""}`}
              style={{
                animationDelay: `${i * 0.05}s`,
                height: `${10 + Math.random() * 20}px`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
