"use client";

import { useRef } from "react";

interface MissionBriefingProps {
  isUploading: boolean;
  uploadProgress: number;
  onUpload: (file: File) => void;
}

export default function MissionBriefing({
  isUploading,
  uploadProgress,
  onUpload,
}: MissionBriefingProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onUpload(event.target.files[0]);
      event.target.value = "";
    }
  };

  return (
    <div className="w-full h-full p-4 flex flex-col justify-between tech-panel-border font-mono relative z-10">
      {/* Top Bar with "MISSION BRIEFING" */}
      <div className="absolute top-0 left-0 right-0 h-8 bg-gradient-to-r from-purple-600/60 to-cyan-600/60 flex items-center px-4">
        <h3 className="text-white text-xs font-bold tracking-widest">[MISSION BRIEFING]</h3>
      </div>

      {/* Main Content */}
      <div className="flex flex-col items-center justify-center flex-grow mt-8">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-24 w-24 text-cyan-300 animate-neon-glow-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <p className="text-cyan-300/70 text-sm mt-4 text-center">Upload drone flight manual for RAG indexing.</p>
      </div>

      {/* PDF Upload Button */}
      <div className="flex flex-col items-center pb-4">
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          className="hidden"
          accept=".pdf"
        />
        <button
          onClick={handleButtonClick}
          disabled={isUploading}
          className="relative px-6 py-3 bg-gradient-to-r from-purple-700 to-cyan-700 text-white font-bold tracking-widest text-sm rounded-lg shadow-lg hover:shadow-cyan-500/50 transition-all duration-300 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed overflow-hidden group"
        >
          <span className="absolute inset-0 bg-gradient-to-r from-purple-500 to-cyan-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></span>
          <span className="relative z-10 flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            {isUploading ? "UPLOADING..." : "UPLOAD PDF MANUAL"}
          </span>
        </button>

        {/* Progress Bar */}
        <div className="w-full bg-cyan-900/50 rounded-full h-2.5 mt-4">
          <div
            className="bg-gradient-to-r from-purple-400 to-cyan-400 h-2.5 rounded-full transition-all duration-500"
            style={{ width: `${uploadProgress}%` }}
          ></div>
        </div>
        {isUploading && <p className="text-xs text-cyan-300/70 mt-1 animate-pulse">Processing upload...</p>}
      </div>
    </div>
  );
}
