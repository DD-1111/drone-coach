"use client";

import { useState, useCallback, useRef } from "react";
import VoicePanel, { VoicePanelHandle } from "@/components/Voice/VoicePanel";
import Transcript from "@/components/Voice/Transcript";
import SatelliteMap from "@/components/Map/SatelliteMap";
import MissionBriefing from "@/components/MissionBriefing";

export interface TranscriptMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: Date;
  isFinal: boolean;
  audio?: boolean;
}

export interface DronePosition {
  lat: number;
  lng: number;
  target?: string;
}

export interface DronePhoto {
  image: string;
  mimeType: string;
  location: string;
  timestamp: Date;
}

export default function Home() {
  const [isConnected, setIsConnected] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [dronePosition, setDronePosition] = useState<DronePosition>({
    lat: 37.4,
    lng: -122.1,
  });
  const [dronePhoto, setDronePhoto] = useState<DronePhoto | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isIndexing, setIsIndexing] = useState(false);
  const [indexingProgress, setIndexingProgress] = useState(0);
  const [logMessages, setLogMessages] = useState<string[]>([]);

  const voicePanelRef = useRef<VoicePanelHandle>(null);

  // Handle drone movement from agent
  const handleDroneMove = useCallback((target: string, lat: number, lng: number) => {
    console.log(`Flying drone to ${target}: ${lat}, ${lng}`);
    setDronePosition({ lat, lng, target });
  }, []);

  // Handle drone photo from agent
  const handleDronePhoto = useCallback((image: string, mimeType: string, location: string) => {
    console.log(`Photo captured at ${location}`);
    setDronePhoto({ image, mimeType, location, timestamp: new Date() });
  }, []);

  // Handle transcript updates
  const handleTranscriptUpdate = useCallback((message: TranscriptMessage) => {
    setTranscript((prev) => {
      const existingIndex = prev.findIndex((m) => m.id === message.id);
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = message;
        return updated;
      }
      return [...prev, message];
    });
  }, []);
  
  const handleLogMessage = useCallback((message: string) => {
    console.log("[RAG Log]", message);
    setLogMessages(prev => [...prev.slice(-9), message]);

    // When indexing complete, stop the progress
    if (message.includes("complete") || message.includes("updated")) {
      setIsIndexing(false);
      setIndexingProgress(100);
    }
  }, []);

  const handleUpload = async (file: File) => {
    setIsUploading(true);
    setUploadProgress(0);
    setLogMessages([]);

    try {
      // Create form data
      const formData = new FormData();
      formData.append("file", file);

      // Upload file to API
      setUploadProgress(30);
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      setUploadProgress(70);

      if (!response.ok) {
        throw new Error("Upload failed");
      }

      const result = await response.json();
      setUploadProgress(100);
      setIsUploading(false);

      // Trigger indexing via LiveKit data channel
      setIsIndexing(true);
      setIndexingProgress(30);
      handleLogMessage(`File uploaded: ${result.filename}`);

      // Send index request to agent
      if (voicePanelRef.current && isConnected) {
        voicePanelRef.current.sendIndexRequest(result.filename);
      } else {
        handleLogMessage("Warning: Not connected to agent. Start call first to index.");
        setIsIndexing(false);
      }
    } catch (error) {
      console.error("Upload error:", error);
      handleLogMessage(`Upload error: ${error}`);
      setIsUploading(false);
      setIsIndexing(false);
    }
  };

  return (
    <main className="h-screen w-screen relative overflow-hidden bg-[#0a0f18] text-white font-mono selection:bg-[#00f3ff] selection:text-black">
      {/* Background Effects */}
      <div className="absolute inset-0 pointer-events-none opacity-50">
        <div className="absolute inset-0 bg-[url('/circuit-bg.svg')] bg-repeat bg-[length:400px_400px]"></div>
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0f18] via-[#0a0f18] to-transparent"></div>
        <div className="absolute inset-0 bg-gradient-to-l from-[#0a0f18] via-transparent to-transparent"></div>
      </div>
      
      <div className="relative z-10 w-full h-full p-4 grid grid-cols-[320px_1fr_300px] grid-rows-[1fr_200px] gap-4">
        
        {/* LEFT COLUMN: Voice Controller */}
        <div className="row-span-2 flex items-center justify-center">
           <VoicePanel
             ref={voicePanelRef}
             isConnected={isConnected}
             onConnectionChange={setIsConnected}
             onTranscriptUpdate={handleTranscriptUpdate}
             onDroneMove={handleDroneMove}
             onDronePhoto={handleDronePhoto}
             onLogMessage={handleLogMessage}
           />
        </div>

        {/* CENTER-TOP: Map */}
        <div className="relative tech-panel-border rounded-lg overflow-hidden">
           <SatelliteMap
             dronePosition={dronePosition}
             onDroneMove={handleDroneMove}
             dronePhoto={dronePhoto}
             onClosePhoto={() => setDronePhoto(null)}
           />
           <div className="absolute inset-0 pointer-events-none opacity-20 bg-[linear-gradient(rgba(0,243,255,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(0,243,255,0.1)_1px,transparent_1px)] bg-[size:30px_30px]"></div>
           <div className="absolute top-3 left-4 text-cyan-300 text-xs font-bold tracking-widest">[SECTOR: SILICON VALLEY]</div>
        </div>

        {/* RIGHT COLUMN: Mission & RAG */}
        <div className="row-span-2 flex flex-col gap-4">
           <MissionBriefing 
             isUploading={isUploading}
             uploadProgress={uploadProgress}
             onUpload={handleUpload}
           />
           <div className="flex-grow flex flex-col justify-end min-h-0">
              <div className="tech-panel-border p-4 rounded-lg bg-black/30 backdrop-blur-sm max-h-[200px] flex flex-col">
                <h3 className="text-cyan-300 text-sm font-bold tracking-widest mb-2 flex-shrink-0">[RAG INDEXING]</h3>
                <div className="w-full bg-cyan-900/50 rounded-full h-2.5 flex-shrink-0">
                   <div className="bg-cyan-400 h-2.5 rounded-full transition-all duration-500" style={{width: `${indexingProgress}%`}}></div>
                </div>
                {isIndexing && <div className="text-xs text-cyan-300/70 mt-1 animate-pulse flex-shrink-0">Processing manual...</div>}

                {/* Log messages with scroll */}
                {logMessages.length > 0 && (
                  <div className="mt-3 flex-1 min-h-0 overflow-y-auto scrollbar-thin scrollbar-thumb-cyan-500/50 scrollbar-track-transparent">
                    {logMessages.map((msg, i) => (
                      <div key={i} className={`text-[10px] font-mono ${msg.includes("ERROR") ? "text-red-400" : "text-cyan-300/60"}`}>
                        &gt; {msg}
                      </div>
                    ))}
                  </div>
                )}
              </div>
           </div>
        </div>

        {/* BOTTOM: Transcript */}
        <div className="col-start-2 overflow-hidden">
            <Transcript messages={transcript} />
        </div>
      </div>
    </main>
  );
}
