"use client";

import { useState, useCallback } from "react";
import VoicePanel from "@/components/Voice/VoicePanel";
import Transcript from "@/components/Voice/Transcript";
import SatelliteMap from "@/components/Map/SatelliteMap";

export interface TranscriptMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: Date;
  isFinal: boolean;
}

export interface DronePosition {
  lat: number;
  lng: number;
  target?: string;
}

export default function Home() {
  const [isConnected, setIsConnected] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [dronePosition, setDronePosition] = useState<DronePosition>({
    lat: 37.4,
    lng: -122.1,
  });

  // Handle drone movement from agent
  const handleDroneMove = useCallback((target: string, lat: number, lng: number) => {
    console.log(`Flying drone to ${target}: ${lat}, ${lng}`);
    setDronePosition({ lat, lng, target });
  }, []);

  // Handle transcript updates
  const handleTranscriptUpdate = useCallback((message: TranscriptMessage) => {
    setTranscript((prev) => {
      // Find existing message by id
      const existingIndex = prev.findIndex((m) => m.id === message.id);
      if (existingIndex >= 0) {
        // Update existing message
        const updated = [...prev];
        updated[existingIndex] = message;
        return updated;
      }
      // Add new message
      return [...prev, message];
    });
  }, []);

  return (
    <main className="h-screen w-screen relative overflow-hidden">
      {/* Map Background */}
      <div className="absolute inset-0">
        <SatelliteMap
          dronePosition={dronePosition}
          onDroneMove={handleDroneMove}
        />
      </div>

      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-10 p-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
              <span className="text-xl">🚁</span>
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Drone Coach</h1>
              <p className="text-xs text-gray-400">Silicon Valley Flight Training</p>
            </div>
          </div>

          {/* Connection Status */}
          <div className="flex items-center gap-2">
            <div
              className={`w-2 h-2 rounded-full ${
                isConnected ? "bg-green-500 animate-pulse" : "bg-gray-500"
              }`}
            />
            <span className="text-sm text-gray-300">
              {isConnected ? "Connected to Captain Sky" : "Offline"}
            </span>
          </div>
        </div>
      </div>

      {/* Voice Control Panel */}
      <div className="absolute bottom-0 left-0 right-0 z-10 p-4">
        <div className="max-w-4xl mx-auto">
          <VoicePanel
            isConnected={isConnected}
            onConnectionChange={setIsConnected}
            onTranscriptUpdate={handleTranscriptUpdate}
            onDroneMove={handleDroneMove}
          />
        </div>
      </div>

      {/* Transcript Panel */}
      <div className="absolute top-20 right-4 z-10 w-80">
        <Transcript messages={transcript} />
      </div>

      {/* Instructions (when not connected) */}
      {!isConnected && (
        <div className="absolute bottom-32 left-1/2 transform -translate-x-1/2 z-10">
          <div className="bg-black/60 backdrop-blur-sm rounded-lg px-6 py-4 text-center">
            <p className="text-white mb-2">Click <strong>Start Call</strong> to connect with Captain Sky</p>
            <p className="text-gray-400 text-sm">
              Ask to fly to different locations or questions about drone flying
            </p>
          </div>
        </div>
      )}
    </main>
  );
}
