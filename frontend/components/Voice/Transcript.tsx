"use client";

import { useEffect, useRef } from "react";
import { TranscriptMessage } from "@/app/page";

interface TranscriptProps {
  messages: TranscriptMessage[];
}

export default function Transcript({ messages }: TranscriptProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="w-full h-full flex flex-col pointer-events-auto tech-panel-border font-mono relative z-10 p-0 overflow-hidden">
      {/* Top Bar with "COMMUNICATION LOG" */}
      <div className="flex-shrink-0 h-8 bg-gradient-to-r from-purple-600/60 to-cyan-600/60 flex items-center px-4">
        <h3 className="text-white text-xs font-bold tracking-widest">[COMMUNICATION LOG]</h3>
      </div>

      {/* Log Container */}
      <div
        ref={containerRef}
        className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 font-mono text-sm leading-relaxed"
      >
        {messages.length === 0 && (
          <div className="text-gray-500 italic text-xs text-center mt-10">
            [SYSTEM] No communication history. Waiting for transmission...
          </div>
        )}

        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex flex-col animate-fadeIn transition-opacity duration-300 ${
                isUser ? "items-end" : "items-start"
              }`}
            >
              <div className={`flex items-start gap-2 max-w-[90%] ${isUser ? "flex-row-reverse" : "flex-row"}`}>
                {/* Role Label */}
                <div className={`text-[10px] whitespace-nowrap pt-1 uppercase tracking-wider ${
                  isUser ? "text-cyan-400" : "text-purple-400"
                }`}>
                  {isUser ? "PILOT VOICE" : "AI INSTRUCTOR"}
                </div>

                {/* Message Bubble */}
                <div className={`relative p-2 rounded-lg ${
                  isUser
                    ? "bg-cyan-900/20 border border-cyan-700 text-cyan-100"
                    : "bg-purple-900/20 border border-purple-700 text-purple-100"
                }`}>
                  {msg.text}
                  {!msg.isFinal && <span className="animate-pulse">_</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
