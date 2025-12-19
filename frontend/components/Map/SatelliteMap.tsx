"use client";

import { useEffect, useState, useRef } from "react";
import Image from "next/image";

// Company locations as percentage positions on the map image
const LOCATIONS: Record<string, { name: string; x: number; y: number }> = {
  google: { name: "Google", x: 32, y: 32 },
  apple: { name: "Apple", x: 58, y: 12 },
  meta: { name: "Meta", x: 62, y: 38 },
  tesla: { name: "Tesla", x: 52, y: 52 },
  nvidia: { name: "NVIDIA", x: 28, y: 58 },
  stanford: { name: "Stanford", x: 14, y: 42 },
  nasa: { name: "NASA Ames", x: 82, y: 38 },
};

interface DronePosition {
  lat: number;
  lng: number;
  target?: string;
}

interface SatelliteMapProps {
  dronePosition: DronePosition;
  onDroneMove: (target: string, lat: number, lng: number) => void;
}

export default function SatelliteMap({ dronePosition, onDroneMove }: SatelliteMapProps) {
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

    const startTime = Date.now();
    const duration = 2000;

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

    return () => {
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
    <div className="relative w-full h-full bg-[#f5f5f5] overflow-hidden">
      {/* Map Image */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="relative w-full h-full max-w-[1400px] max-h-[900px]">
          <Image
            src="/map.png"
            alt="Silicon Valley Map"
            fill
            className="object-contain"
            priority
          />

          {/* Clickable hotspots for each location */}
          {Object.entries(LOCATIONS).map(([key, loc]) => (
            <button
              key={key}
              onClick={() => handleLocationClick(key)}
              className="absolute w-16 h-16 -translate-x-1/2 -translate-y-1/2 rounded-full
                         hover:bg-white/20 hover:ring-2 hover:ring-white/50
                         transition-all cursor-pointer group z-10"
              style={{ left: `${loc.x}%`, top: `${loc.y}%` }}
              title={`Fly to ${loc.name}`}
            >
              {/* Tooltip */}
              <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2
                              px-2 py-1 bg-black/80 text-white text-xs rounded
                              opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                Fly to {loc.name}
              </span>
            </button>
          ))}

          {/* Drone */}
          <div
            className={`absolute z-20 transition-all duration-100 ${isFlying ? "animate-drone-fly" : ""}`}
            style={{
              left: `${dronePos.x}%`,
              top: `${dronePos.y}%`,
              transform: "translate(-50%, -50%)",
            }}
          >
            {/* Drone shadow */}
            <div
              className="absolute w-8 h-2 bg-black/20 rounded-full blur-sm"
              style={{ top: "40px", left: "50%", transform: "translateX(-50%)" }}
            />
            {/* Drone emoji */}
            <span className="text-4xl drop-shadow-lg select-none">🚁</span>
          </div>
        </div>
      </div>

      {/* Flying indicator */}
      {isFlying && flyingTo && (
        <div className="absolute top-24 left-1/2 transform -translate-x-1/2 z-30">
          <div className="bg-blue-600 text-white px-4 py-2 rounded-full flex items-center gap-2 shadow-lg">
            <span className="animate-bounce">🚁</span>
            <span>Flying to {flyingTo}...</span>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="absolute bottom-4 left-4 z-20 bg-black/60 backdrop-blur-sm rounded-lg p-3">
        <p className="text-xs text-gray-300 mb-2">Click a location or say:</p>
        <p className="text-sm text-white font-medium">"Fly to Google"</p>
      </div>
    </div>
  );
}
