"use client";

import { useEffect, useRef } from "react";
import { TranscriptMessage } from "@/app/page";

interface TranscriptProps {
  messages: TranscriptMessage[];
}

export default function Transcript({ messages }: TranscriptProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages]);

  if (messages.length === 0) {
    return null;
  }

  return (
    <div className="voice-panel rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <svg
            className="w-4 h-4 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
            />
          </svg>
          <span className="text-sm font-medium text-gray-300">Transcript</span>
        </div>
      </div>

      {/* Messages */}
      <div
        ref={containerRef}
        className="transcript-container max-h-96 overflow-y-auto p-4 space-y-3"
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${
              msg.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`max-w-[85%] rounded-lg px-3 py-2 ${
                msg.role === "user"
                  ? "bg-blue-600 text-white"
                  : "bg-gray-700 text-gray-100"
              } ${!msg.isFinal ? "opacity-70" : ""}`}
            >
              {/* Role indicator */}
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-medium opacity-70">
                  {msg.role === "user" ? "You" : "Captain Sky"}
                </span>
                {!msg.isFinal && (
                  <span className="text-xs opacity-50 animate-pulse">
                    ...
                  </span>
                )}
              </div>

              {/* Message text */}
              <p className="text-sm leading-relaxed">{msg.text}</p>

              {/* Timestamp */}
              <div className="text-xs opacity-50 mt-1">
                {msg.timestamp.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
