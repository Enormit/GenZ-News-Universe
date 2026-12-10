"use client";

import { PLANETS, PlanetItem } from "@/shared/mock-data";
import { useLocale } from "@/fe/components/providers/locale-provider";
import { Orbit } from "lucide-react";

interface SolarOrbitMapProps {
  selectedPlanet: string;
  onSelectPlanet: (slug: string) => void;
}

const ORBIT_POSITIONS: { radius: number; angleDeg: number }[] = [
  { radius: 66, angleDeg: -85 },
  { radius: 66, angleDeg: 95 },
  { radius: 112, angleDeg: -38 },
  { radius: 112, angleDeg: 38 },
  { radius: 112, angleDeg: 142 },
  { radius: 112, angleDeg: -142 },
  { radius: 156, angleDeg: 0 },
  { radius: 156, angleDeg: 180 },
  { radius: 156, angleDeg: -115 },
  { radius: 156, angleDeg: 65 },
];

export function SolarOrbitMap({ selectedPlanet, onSelectPlanet }: SolarOrbitMapProps) {
  const { locale } = useLocale();

  return (
    <div
      className="relative mx-auto flex h-[360px] w-[360px] items-center justify-center select-none sm:h-[380px] sm:w-[390px]"
      aria-label="Interactive Solar Planet Selector"
    >
      {/* Ambient Cosmic Glow */}
      <div className="pointer-events-none absolute h-56 w-56 rounded-full bg-amber-500/10 blur-3xl dark:bg-amber-400/15" />
      <div className="pointer-events-none absolute h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl" />

      {/* Concentric Orbit Rings */}
      {[132, 224, 312].map((size, idx) => (
        <div
          key={size}
          className="pointer-events-none absolute rounded-full border border-dashed border-slate-300/80 dark:border-slate-700/70"
          style={{
            width: size,
            height: size,
            opacity: 0.9 - idx * 0.16,
          }}
        />
      ))}

      {/* Central Sun / All Topics Button */}
      <button
        type="button"
        onClick={() => onSelectPlanet("all")}
        aria-pressed={selectedPlanet === "all"}
        className={`group relative z-20 flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 transition-all duration-200 cursor-pointer ${
          selectedPlanet === "all"
            ? "border-amber-300 bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600 text-white shadow-[0_0_40px_rgba(245,158,11,0.55)] scale-105"
            : "border-amber-500/40 bg-slate-900/90 text-amber-300 hover:scale-105 hover:border-amber-400"
        }`}
      >
        <Orbit className="h-6 w-6" aria-hidden="true" />
        <span className="mt-0.5 font-mono text-[10px] font-bold uppercase tracking-wider">
          {locale === "VI" ? "Tất cả" : "All"}
        </span>
      </button>

      {/* Orbiting 10 Topic Nodes */}
      {PLANETS.map((planet: PlanetItem, idx: number) => {
        const pos = ORBIT_POSITIONS[idx % ORBIT_POSITIONS.length];
        const rad = (pos.angleDeg * Math.PI) / 180;
        const x = Math.cos(rad) * pos.radius;
        const y = Math.sin(rad) * pos.radius;
        const active = selectedPlanet === planet.slug;

        return (
          <button
            key={planet.slug}
            type="button"
            onClick={() => onSelectPlanet(planet.slug)}
            aria-pressed={active}
            style={{
              transform: `translate(${x}px, ${y}px)`,
            }}
            className={`group absolute z-20 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md transition-all duration-200 cursor-pointer ${
              active
                ? "z-30 scale-110 border-white bg-slate-950 text-white shadow-[0_0_24px_rgba(34,211,238,0.45)]"
                : "border-slate-300/90 bg-white/90 text-slate-800 hover:z-30 hover:scale-105 hover:border-cyan-400 dark:border-slate-700/80 dark:bg-[#0A0F1E]/90 dark:text-slate-200"
            }`}
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full shadow-sm"
              style={{
                backgroundColor: planet.colorHex,
                boxShadow: active ? `0 0 10px ${planet.colorHex}` : undefined,
              }}
            />
            <span className="whitespace-nowrap">
              {locale === "VI" ? planet.nameVi : planet.nameEn}
            </span>
          </button>
        );
      })}
    </div>
  );
}
