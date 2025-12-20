"use client";

import { useState, useEffect, useRef, useCallback, useImperativeHandle, forwardRef } from "react";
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
  onDronePhoto: (image: string, mimeType: string, location: string) => void;
  onLogMessage?: (message: string) => void;
}

export interface VoicePanelHandle {
  sendIndexRequest: (filename: string) => void;
}

const VoicePanel = forwardRef<VoicePanelHandle, VoicePanelProps>(({
  isConnected,
  onConnectionChange,
  onTranscriptUpdate,
  onDroneMove,
  onDronePhoto,
  onLogMessage,
}, ref) => {
  const [status, setStatus] = useState<string>("SYSTEM READY");
  const [isLoading, setIsLoading] = useState(false);
  const [volume, setVolume] = useState<number[]>(new Array(10).fill(1));
  const roomRef = useRef<Room | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const connectingRef = useRef(false);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);
  const rafRef = useRef<number | null>(null);

  useImperativeHandle(ref, () => ({
    sendIndexRequest: (filename: string) => {
      if (roomRef.current && roomRef.current.state === ConnectionState.Connected) {
        const payload = JSON.stringify({ type: "index_request", filename });
        const encoder = new TextEncoder();
        roomRef.current.localParticipant.publishData(encoder.encode(payload), { topic: "indexing" });
        if (onLogMessage) onLogMessage(`Sent index request for ${filename}`);
      } else {
        console.warn("Cannot send index request: Room not connected");
      }
    }
  }));

  useEffect(() => {
    return () => {
      if (roomRef.current) roomRef.current.disconnect();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (audioContextRef.current) audioContextRef.current.close();
    };
  }, []);

  const startAudioVisualizer = (stream: MediaStream) => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioContextRef.current;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);

      analyserRef.current = analyser;
      dataArrayRef.current = new Uint8Array(analyser.frequencyBinCount);

      const updateVolume = () => {
        if (!analyserRef.current || !dataArrayRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArrayRef.current);

        const newVol: number[] = [];
        const sliceWidth = Math.floor(dataArrayRef.current.length / 10);
        for (let i = 0; i < 10; i++) {
          let sum = 0;
          for (let j = 0; j < sliceWidth; j++) {
            sum += dataArrayRef.current[i * sliceWidth + j];
          }
          let average = sum / sliceWidth;
          newVol.push(Math.min(average / 2.55, 100));
        }
        setVolume(newVol);
        rafRef.current = requestAnimationFrame(updateVolume);
      };

      updateVolume();
    } catch (e) {
      console.error("Audio visualizer error", e);
    }
  };

  const handleDataReceived = useCallback(
    (payload: Uint8Array, participant?: Participant, kind?: DataPacket_Kind, topic?: string) => {
      if (topic === "indexing_status") {
        try {
          const decoder = new TextDecoder();
          const data = JSON.parse(decoder.decode(payload));
          if (data.type === "log" && onLogMessage) {
              onLogMessage(data.message);
          } else if (data.type === "error" && onLogMessage) {
              onLogMessage(`ERROR: ${data.message}`);
          }
        } catch(e) { console.error(e) }
        return;
      }

      if (topic !== "drone_control") return;
      try {
        const decoder = new TextDecoder();
        const data = JSON.parse(decoder.decode(payload));
        if (data.type === "drone_move") {
          onDroneMove(data.target, data.lat, data.lng);
        } else if (data.type === "drone_photo") {
          onDronePhoto(data.image, data.mimeType, data.location);
        }
      } catch (e) {
        console.error("Failed to parse data message:", e);
      }
    },
    [onDroneMove, onDronePhoto, onLogMessage]
  );

  const handleTranscription = useCallback(
    (segments: TranscriptionSegment[], participant?: Participant) => {
      segments.forEach((segment) => {
        onTranscriptUpdate({
          id: segment.id,
          role: participant?.isAgent ? "assistant" : "user",
          text: segment.text,
          timestamp: new Date(),
          isFinal: segment.final,
        });
      });
    },
    [onTranscriptUpdate]
  );

  const connect = async () => {
    // Guard against multiple connections
    if (roomRef.current || connectingRef.current) {
      console.log("Connection already in progress or exists");
      return;
    }

    connectingRef.current = true;
    setIsLoading(true);
    setStatus("INITIALIZING UPLINK...");

    try {
      const response = await fetch("/api/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomName: "drone-coach", participantName: "pilot" }),
      });

      if (!response.ok) throw new Error("Token generation failed");
      const { token, url } = await response.json();

      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;

      room.on(RoomEvent.ConnectionStateChanged, (state: ConnectionState) => {
        if (state === ConnectionState.Connected) {
          setStatus("CONNECTED");
          onConnectionChange(true);
        } else if (state === ConnectionState.Disconnected) {
          setStatus("DISCONNECTED");
          onConnectionChange(false);
        }
      });

      room.on(RoomEvent.DataReceived, handleDataReceived);
      room.on(RoomEvent.TranscriptionReceived, handleTranscription);
      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === "audio") {
           if (!audioRef.current) {
            audioRef.current = document.createElement("audio");
            audioRef.current.autoplay = true;
            document.body.appendChild(audioRef.current);
          }
          track.attach(audioRef.current);
        }
      });

      await room.connect(url, token);
      await room.localParticipant.setMicrophoneEnabled(true);

      const tracks = room.localParticipant.getTrackPublications();
      tracks.forEach(t => {
        if (t.kind === 'audio' && t.track?.mediaStreamTrack) {
           const stream = new MediaStream([t.track.mediaStreamTrack]);
           startAudioVisualizer(stream);
        }
      });

      setStatus("CONNECTED - LISTENING");
      setIsLoading(false);
      connectingRef.current = false;
    } catch (error) {
      console.error("Connection error:", error);
      setStatus("CONNECTION FAILED");
      setIsLoading(false);
      connectingRef.current = false;
      onConnectionChange(false);
    }
  };

  const disconnect = async () => {
    setIsLoading(true);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (roomRef.current) await roomRef.current.disconnect();
    if (audioRef.current) {
      audioRef.current.remove();
      audioRef.current = null;
    }
    roomRef.current = null;
    setIsLoading(false);
    onConnectionChange(false);
    setStatus("SYSTEM READY");
  };

  const handleMainButton = () => {
    if (isLoading) return;
    if (!isConnected) connect();
    else disconnect();
  };

  return (
    <div
      className="relative min-w-[320px] min-h-[600px] bg-no-repeat bg-center bg-contain flex flex-col items-center justify-end pb-10 font-mono"
      style={{ backgroundImage: `url('/drone-pic.png')` }}
    >
      {/* Status Display */}
      <div className="absolute top-20 text-cyan-400 text-xs tracking-widest animate-pulse font-bold">
        {status}
      </div>

      {/* Main Button */}
      <div className="relative flex flex-col items-center -mt-10">
        <button
          onClick={handleMainButton}
          disabled={isLoading}
          className={`relative w-40 h-40 rounded-full flex items-center justify-center transition-all duration-300
            ${isLoading ? "opacity-80 cursor-wait" : "hover:scale-105 active:scale-95"}
            ${isConnected
              ? "bg-cyan-800/60 border-4 border-[#00f3ff] shadow-[0_0_30px_rgba(0,243,255,0.4)] animate-neon-glow-pulse"
              : "bg-gray-800/60 border-4 border-gray-600 hover:border-white/50"
            }
          `}
        >
          {/* Waveform Visualizer - only when connected */}
          {isConnected && (
            <div className="absolute inset-0 flex items-center justify-center z-0">
              <div className="absolute left-1/2 -translate-x-1/2 flex gap-[2px]">
                {volume.slice(0, 5).map((v, i) => (
                  <div
                    key={`left-wave-${i}`}
                    className="bg-gradient-to-t from-cyan-400 to-purple-400 rounded-full"
                    style={{
                      width: '4px',
                      height: `${Math.max(4, v * 0.8)}px`,
                      transition: 'height 0.1s',
                      transformOrigin: 'bottom',
                      transform: `scaleY(${v / 100})`,
                    }}
                  ></div>
                ))}
              </div>
              <div className="absolute right-1/2 translate-x-1/2 flex gap-[2px]">
                {volume.slice(5, 10).reverse().map((v, i) => (
                  <div
                    key={`right-wave-${i}`}
                    className="bg-gradient-to-t from-purple-400 to-cyan-400 rounded-full"
                    style={{
                      width: '4px',
                      height: `${Math.max(4, v * 0.8)}px`,
                      transition: 'height 0.1s',
                      transformOrigin: 'bottom',
                      transform: `scaleY(${v / 100})`,
                    }}
                  ></div>
                ))}
              </div>
            </div>
          )}

          {/* Center Text */}
          <div className="flex flex-col items-center gap-1 z-10 text-white">
            {isLoading ? (
              <span className="animate-pulse font-bold text-cyan-400">...</span>
            ) : !isConnected ? (
              <>
                <svg className="w-8 h-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
                <span className="text-[10px] font-bold tracking-widest">CONNECT</span>
                <span className="text-[8px] opacity-70">Tap to start</span>
              </>
            ) : (
              <>
                <svg className="w-8 h-8 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
                <span className="text-[10px] font-bold tracking-widest text-cyan-400">LISTENING</span>
                <span className="text-[8px] opacity-70">Tap to disconnect</span>
              </>
            )}
          </div>
        </button>
      </div>
    </div>
  );
});

VoicePanel.displayName = "VoicePanel";

export default VoicePanel;
