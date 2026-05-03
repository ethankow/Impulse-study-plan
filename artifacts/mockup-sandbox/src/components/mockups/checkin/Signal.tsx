import React, { useState, useEffect } from "react";
import "./_group.css";
import { ArrowRight, Activity } from "lucide-react";

type Mood = {
  id: string;
  emoji: string;
  label: string;
  subLabel: string;
  color: string;
  energy: number;
};

const moods: Mood[] = [
  { id: "tired", emoji: "😴", label: "Tired", subLabel: "Running on empty", color: "#a855f7", energy: 20 }, // Purple
  { id: "stressed", emoji: "😰", label: "Stressed", subLabel: "High tension", color: "#f59e0b", energy: 40 }, // Amber
  { id: "neutral", emoji: "😐", label: "Neutral", subLabel: "Just okay", color: "#94a3b8", energy: 60 }, // Slate
  { id: "okay", emoji: "🙂", label: "Good", subLabel: "Feeling steady", color: "#22c55e", energy: 80 }, // Green
  { id: "motivated", emoji: "🔥", label: "Motivated", subLabel: "Ready to go", color: "#00c9a7", energy: 100 }, // Teal
];

export default function Signal() {
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [hoveredMood, setHoveredMood] = useState<string | null>(null);
  const [animatedEnergy, setAnimatedEnergy] = useState(0);

  const activeMoodId = hoveredMood || selectedMood || "neutral";
  const activeMood = moods.find(m => m.id === activeMoodId) || moods[2];

  useEffect(() => {
    setAnimatedEnergy(activeMood.energy);
  }, [activeMood.energy]);

  // SVG Gauge calculations
  const radius = 120;
  const circumference = 2 * Math.PI * radius;
  // We want a semi-circle (arc) - let's make it about 75% of a circle (270 degrees)
  const arcLength = circumference * 0.75;
  const dashOffset = arcLength - (animatedEnergy / 100) * arcLength;
  
  // To rotate the gauge so the gap is at the bottom:
  // 360 * 0.75 = 270 degrees of stroke. Gap is 90 degrees.
  // We want the gap split at the bottom, so rotate by 135 degrees.
  const rotation = 135;

  return (
    <div className="min-h-screen signal-bg-app text-white flex flex-col font-sans selection:bg-[#00c9a7]/30">
      {/* Header */}
      <header className="p-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="text-[#00c9a7] w-6 h-6" />
          <span className="font-bold text-lg tracking-tight">Pulse</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-sm font-medium text-slate-400">Step 1 of 3</div>
          <div className="bg-amber-500/10 text-amber-500 border border-amber-500/20 px-3 py-1 rounded-full text-sm font-bold flex items-center gap-1.5">
            🔥 14 day streak
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center p-6 max-w-4xl mx-auto w-full">
        
        <div className="text-center mb-12">
          <h1 className="text-3xl md:text-4xl font-bold mb-3">Signal Check</h1>
          <p className="text-slate-400 text-lg">Your energy today determines your plan intensity.</p>
        </div>

        {/* Energy Gauge */}
        <div className="relative w-72 h-72 mb-16 flex items-center justify-center">
          <svg className="absolute inset-0 w-full h-full transform" style={{ transform: `rotate(${rotation}deg)` }} viewBox="0 0 300 300">
            {/* Background Arc */}
            <circle
              cx="150"
              cy="150"
              r={radius}
              className="signal-gauge-bg"
              strokeDasharray={`${arcLength} ${circumference}`}
            />
            {/* Foreground Arc */}
            <circle
              cx="150"
              cy="150"
              r={radius}
              className="signal-gauge-fg"
              strokeDasharray={`${arcLength} ${circumference}`}
              strokeDashoffset={dashOffset}
              stroke={activeMood.color}
            />
          </svg>
          
          {/* Inner Content */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center mt-4">
            <div className="text-6xl mb-2 filter drop-shadow-lg" style={{ color: activeMood.color, textShadow: `0 0 20px ${activeMood.color}40` }}>
              {activeMood.emoji}
            </div>
            <div className="text-4xl font-black tracking-tighter" style={{ color: activeMood.color }}>
              {Math.round(animatedEnergy)}%
            </div>
            <div className="text-slate-300 font-medium tracking-wide uppercase text-sm mt-1">
              {activeMood.label}
            </div>
          </div>
        </div>

        {/* Mood Selector Strip */}
        <div className="flex flex-wrap md:flex-nowrap justify-center gap-3 w-full max-w-2xl">
          {moods.map((mood) => {
            const isSelected = selectedMood === mood.id;
            const isHovered = hoveredMood === mood.id;
            const style = (isSelected || isHovered) ? {
              '--glow-color': `${mood.color}30`,
              '--border-color': mood.color,
              borderColor: mood.color,
              backgroundColor: `${mood.color}10`,
            } as React.CSSProperties : {};

            return (
              <button
                key={mood.id}
                onMouseEnter={() => setHoveredMood(mood.id)}
                onMouseLeave={() => setHoveredMood(null)}
                onClick={() => setSelectedMood(mood.id)}
                style={style}
                className={`signal-card flex-1 min-w-[100px] p-4 rounded-2xl border-2 flex flex-col items-center justify-center gap-2 bg-slate-800/30 border-slate-700 text-left md:text-center ${isSelected ? 'signal-card-active' : ''} ${!isSelected && selectedMood ? 'opacity-50' : 'opacity-100'}`}
              >
                <span className="text-2xl">{mood.emoji}</span>
                <div className="flex flex-col items-center">
                  <span className="font-bold text-sm text-slate-200">{mood.label}</span>
                  <span className="text-xs text-slate-500 font-medium text-center hidden md:block">{mood.subLabel}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Next Button */}
        <div className="mt-16 h-14">
          <button
            className={`flex items-center gap-2 px-8 py-4 rounded-xl font-bold text-lg transition-all duration-300 ${selectedMood ? 'bg-[#00c9a7] text-slate-900 hover:bg-[#00e3bc] hover:shadow-[0_0_20px_rgba(0,201,167,0.4)] translate-y-0 opacity-100' : 'bg-slate-800 text-slate-500 cursor-not-allowed translate-y-4 opacity-0 pointer-events-none'}`}
          >
            Continue
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </main>
    </div>
  );
}