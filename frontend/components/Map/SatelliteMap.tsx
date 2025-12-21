"use client";

import { useEffect, useState, useRef } from "react";
import Image from "next/image";

// Company locations as percentage positions on the map image
const LOCATIONS: Record<string, { name: string; x: number; y: number }> = {
  google: { name: "Google", x: 40, y: 40 },
  apple: { name: "Apple", x: 50, y: 18 },
  meta: { name: "Meta", x: 64, y: 45 },
  tesla: { name: "Tesla", x: 58, y: 62 },
  nvidia: { name: "NVIDIA", x:42, y: 80 },
  stanford: { name: "Stanford", x: 16, y: 42 },
  nasa: { name: "NASA Ames", x: 82, y: 38 },
};

interface DronePosition {
  lat: number;
  lng: number;
  target?: string;
}

interface DronePhoto {
  image: string;
  mimeType: string;
  location: string;
  timestamp: Date;
}

interface SatelliteMapProps {
  dronePosition: DronePosition;
  onDroneMove: (target: string, lat: number, lng: number) => void;
  dronePhoto: DronePhoto | null;
  onClosePhoto: () => void;
}

export default function SatelliteMap({ dronePosition, onDroneMove, dronePhoto, onClosePhoto }: SatelliteMapProps) {
  const [dronePos, setDronePos] = useState({ x: 50, y: 50 }); // Center initially
  const [isFlying, setIsFlying] = useState(false);
  const [flyingTo, setFlyingTo] = useState<string | null>(null);
  const animationRef = useRef<number | null>(null);

  // Convert lat/lng to x/y position (find matching location)
  useEffect(() => {
    if (!dronePosition.target) return;

    const targetKey = Object.keys(LOCATIONS).find(
      (key) =>
        LOCATIONS[key].name.toLowerCase() === dronePosition.target?.toLowerCase() ||
        key === dronePosition.target?.toLowerCase()
    );

    if (!targetKey) return;

    const target = LOCATIONS[targetKey];
    const startX = dronePos.x;
    const startY = dronePos.y;
    const endX = target.x;
    const endY = target.y;

    setIsFlying(true);
    setFlyingTo(target.name);

    // 3 second delay before starting movement
    const delayMs = 3000;
    // Slowed animation (was 2000ms, now 4000ms = 50% slower)
    const duration = 4000;

    const startMovement = () => {
      const startTime = Date.now();

      const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Ease out cubic
        const eased = 1 - Math.pow(1 - progress, 3);

        const x = startX + (endX - startX) * eased;
        const y = startY + (endY - startY) * eased;

        setDronePos({ x, y });

        if (progress < 1) {
          animationRef.current = requestAnimationFrame(animate);
        } else {
          setIsFlying(false);
          setFlyingTo(null);
        }
      };

      animationRef.current = requestAnimationFrame(animate);
    };

    // Start movement after delay
    const delayTimeout = setTimeout(startMovement, delayMs);

    return () => {
      clearTimeout(delayTimeout);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [dronePosition.target]);

  // Handle click on location
  const handleLocationClick = (key: string) => {
    const loc = LOCATIONS[key];
    onDroneMove(loc.name, loc.x, loc.y);
  };

  return (
    <div className="relative w-full h-full bg-[#050a14] overflow-hidden flex items-center justify-center">
      {/* Map Image container with fixed aspect ratio */}
      <div className="relative aspect-[2752/1536] w-full max-w-full max-h-full shadow-2xl border border-[#00f3ff]/10 -mt-10">
        {/* Grayscale layer for map only */}
        <div className="relative w-full h-full opacity-80 mix-blend-luminosity">
          <Image
            src="/map.png"
            alt="Silicon Valley Map"
            fill
            className="object-fill filter sepia-[0.5] hue-rotate-180 contrast-125"
            priority
          />

          {/* Radar Grid Overlay */}
          <div className="absolute inset-0 bg-[linear-gradient(rgba(0,243,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(0,243,255,0.05)_1px,transparent_1px)] bg-[size:10%_10%] pointer-events-none"></div>

          {/* Clickable hotspots for each location */}
          {Object.entries(LOCATIONS).map(([key, loc]) => {
             const isTarget = flyingTo === loc.name;
             return (
              <button
                key={key}
                onClick={() => handleLocationClick(key)}
                className={`absolute -translate-x-1/2 -translate-y-1/2 group z-20 focus:outline-none`}
                style={{ left: `${loc.x}%`, top: `${loc.y}%` }}
              >
                {/* Location Marker */}
                <div className={`relative flex items-center justify-center w-8 h-8 transition-all duration-300 ${isTarget ? "scale-125" : "hover:scale-110"}`}>
                  <div className="absolute inset-0 border border-[#00f3ff] rotate-45 group-hover:bg-[#00f3ff]/20 transition-colors"></div>
                  <div className={`w-1 h-1 bg-[#00f3ff] rounded-full ${isTarget ? "animate-ping" : ""}`}></div>
                </div>

                {/* Floating Label */}
                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 whitespace-nowrap pointer-events-none">
                  <div className="flex flex-col items-center">
                    <div className="h-4 w-[1px] bg-[#00f3ff]/50 mb-1"></div>
                    <div className="px-2 py-0.5 bg-black/80 border border-[#00f3ff]/50 text-[#00f3ff] text-[10px] font-mono uppercase tracking-widest shadow-[0_0_10px_rgba(0,243,255,0.2)]">
                      {loc.name}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Drone - OUTSIDE the grayscale layer, INSIDE the aspect ratio container */}
        <div
          className={`absolute z-30 transition-all duration-100 ${isFlying ? "animate-drone-fly" : ""}`}
          style={{
            left: `${dronePos.x}%`,
            top: `${dronePos.y}%`,
            transform: "translate(-50%, -50%)",
          }}
        >
          {/* Target Reticle around Drone - Cyan */}
          <div className="relative w-36 h-36 flex items-center justify-center">
             <div className="absolute inset-0 border-2 border-cyan-400/60 rounded-full animate-spin-slow border-dashed"></div>
             <div className="absolute inset-4 border border-cyan-400/40 rounded-full"></div>

             {/* Drone Image - Full color with glow */}
             <div className="relative w-24 h-24 z-10 drop-shadow-[0_0_25px_rgba(0,243,255,0.8)]">
               <Image
                 src="/drone-pic.png"
                 alt="Drone"
                 fill
                 className="object-contain"
               />
             </div>

             {/* Pulsing glow */}
             <div className="absolute inset-4 bg-cyan-400/20 rounded-full animate-pulse"></div>
          </div>

          {/* Drone coordinates label */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1 whitespace-nowrap">
            <div className="text-[10px] font-mono text-cyan-400 bg-black/80 px-2 py-0.5 border border-cyan-500/50 backdrop-blur-sm">
               [{Math.round(dronePos.x)}, {Math.round(dronePos.y)}]
            </div>
          </div>
        </div>
      </div>

      {/* Flying Status Overlay */}
      {isFlying && flyingTo && (
        <div className="absolute top-8 left-1/2 transform -translate-x-1/2 z-30 pointer-events-none">
          <div className="flex items-center gap-4 bg-black/80 backdrop-blur border border-[#00f3ff] px-6 py-2 rounded-sm shadow-[0_0_20px_rgba(0,243,255,0.2)]">
            <span className="w-2 h-2 bg-[#00f3ff] rounded-full animate-ping"></span>
            <div className="flex flex-col">
               <span className="text-[#00f3ff] text-xs font-bold tracking-[0.2em] font-mono">STATUS: IN FLIGHT</span>
               <span className="text-white text-sm font-bold tracking-wider">DESTINATION: {flyingTo.toUpperCase()}</span>
            </div>
          </div>
        </div>
      )}

      {/* Legend / Instructions */}
      <div className="absolute bottom-6 left-6 z-20 pointer-events-none">
         <div className="text-[#00f3ff]/70 text-[10px] font-mono ">TACTICAL OVERRIDE ENABLED</div>
         <div className="text-white/50 text-xs font-mono border-l-2 border-[#00f3ff]/30 pl-2">
            <div>Click targets to initiate autopilot sequence</div>
            <div>or use voice command channel.</div>
         </div>
      </div>

      {/* Photo Modal */}
      {dronePhoto && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="relative max-w-[90%] max-h-[90%] bg-[#0a0f18] border-2 border-[#00f3ff] rounded-lg overflow-hidden shadow-[0_0_50px_rgba(0,243,255,0.3)]">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-2 bg-[#00f3ff]/10 border-b border-[#00f3ff]/30">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                <span className="text-[#00f3ff] text-xs font-mono font-bold tracking-widest">
                  AERIAL CAPTURE: {dronePhoto.location.toUpperCase()}
                </span>
              </div>
              <button
                onClick={onClosePhoto}
                className="text-[#00f3ff] hover:text-white transition-colors p-1"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Image */}
            <div className="relative">
              <img
                src={`data:${dronePhoto.mimeType};base64,${dronePhoto.image}`}
                alt={`Aerial photo of ${dronePhoto.location}`}
                className="max-w-full max-h-[70vh] object-contain"
              />

              {/* Scanlines overlay */}
              <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(transparent_50%,rgba(0,0,0,0.1)_50%)] bg-[size:100%_4px]"></div>
            </div>

            {/* Footer */}
            <div className="px-4 py-2 bg-[#00f3ff]/5 border-t border-[#00f3ff]/30 flex justify-between items-center">
              <span className="text-[#00f3ff]/70 text-[10px] font-mono">
                TIMESTAMP: {dronePhoto.timestamp.toLocaleTimeString()}
              </span>
              <span className="text-[#00f3ff]/70 text-[10px] font-mono">
                AI GENERATED • GEMINI FLASH
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
