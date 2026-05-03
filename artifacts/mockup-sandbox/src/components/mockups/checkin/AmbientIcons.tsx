import React, { useState } from 'react';
import './ambient.css';

const MOODS = [
  {
    id: 'motivated',
    label: 'Motivated',
    subLabel: 'Ready to crush it',
    color: '#00c9a7',
    gradient: 'radial-gradient(circle at center, rgba(0,201,167,0.4) 0%, rgba(0,201,167,0) 70%)',
    icon: (
      <svg viewBox="0 0 48 48" className="w-12 h-12 transition-all duration-500 group-hover:scale-110 drop-shadow-md">
        <path
          d="M24 40 L24 12 M16 20 L24 12 L32 20 M24 6 L24 8 M19 9 L21 11 M29 9 L27 11"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  },
  {
    id: 'okay',
    label: 'Okay',
    subLabel: 'Doing fine',
    color: '#84cc16', // warm green
    gradient: 'radial-gradient(circle at center, rgba(132,204,22,0.4) 0%, rgba(132,204,22,0) 70%)',
    icon: (
      <svg viewBox="0 0 48 48" className="w-12 h-12 transition-all duration-500 group-hover:scale-110 drop-shadow-md">
        <path
          d="M8 24 C14 16, 20 32, 28 24 C32 20, 36 28, 40 24"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  },
  {
    id: 'neutral',
    label: 'Neutral',
    subLabel: 'Just existing',
    color: '#64748b', // slate blue
    gradient: 'radial-gradient(circle at center, rgba(100,116,139,0.4) 0%, rgba(100,116,139,0) 70%)',
    icon: (
      <svg viewBox="0 0 48 48" className="w-12 h-12 transition-all duration-500 group-hover:scale-110 drop-shadow-md">
        <path
          d="M12 20 L36 20 M12 28 L36 28"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  },
  {
    id: 'stressed',
    label: 'Stressed',
    subLabel: 'A bit overwhelmed',
    color: '#f59e0b', // amber
    gradient: 'radial-gradient(circle at center, rgba(245,158,11,0.4) 0%, rgba(245,158,11,0) 70%)',
    icon: (
      <svg viewBox="0 0 48 48" className="w-12 h-12 transition-all duration-500 group-hover:scale-110 drop-shadow-md">
        <path
          d="M6 24 L16 12 L24 36 L34 16 L42 24"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  },
  {
    id: 'tired',
    label: 'Tired',
    subLabel: 'Running low',
    color: '#a855f7', // soft purple
    gradient: 'radial-gradient(circle at center, rgba(168,85,247,0.4) 0%, rgba(168,85,247,0) 70%)',
    icon: (
      <svg viewBox="0 0 48 48" className="w-12 h-12 transition-all duration-500 group-hover:scale-110 drop-shadow-md">
        <path
          d="M26 10 A16 16 0 1 0 38 28 A12 12 0 0 1 26 10 Z M38 14 A2 2 0 1 1 38 14.1 Z"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    )
  },
];

export default function AmbientCheckInIcons() {
  const [hoveredMood, setHoveredMood] = useState<string | null>(null);
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const activeMood = MOODS.find(m => m.id === (hoveredMood || selectedMood)) || null;

  const handleMoodClick = (id: string) => {
    setSelectedMood(id);
    setIsTransitioning(true);
    console.log(`Mood selected: ${id}, advancing to step 2...`);
    // Simulate navigation
    setTimeout(() => {
      setIsTransitioning(false);
      setSelectedMood(null);
    }, 1500);
  };

  return (
    <div 
      className="relative w-full h-[100dvh] overflow-hidden flex flex-col items-center justify-between font-sans transition-colors duration-1000"
      style={{ backgroundColor: 'hsl(240, 14%, 11%)' }}
    >
      {/* Background Ambient Shift */}
      <div 
        className="absolute inset-0 transition-opacity duration-1000 ease-in-out pointer-events-none"
        style={{
          background: activeMood ? activeMood.gradient : 'radial-gradient(circle at center, rgba(255,255,255,0.05) 0%, rgba(0,0,0,0) 70%)',
          opacity: activeMood ? 1 : 0.5,
        }}
      />

      {/* Central Pulsing Orb */}
      <div 
        className="ambient-orb absolute top-1/2 left-1/2 w-[60vh] h-[60vh] rounded-full pointer-events-none transition-colors duration-1000 mix-blend-screen"
        style={{
          backgroundColor: activeMood ? activeMood.color : 'rgba(255,255,255,0.05)',
        }}
      />

      {/* Header Space */}
      <div className="relative z-10 w-full max-w-4xl px-8 pt-12 flex flex-col items-center text-center">
        {/* Progress dots */}
        <div className="flex gap-2 mb-16">
          <div className="w-12 h-1 rounded-full bg-white/30" />
          <div className="w-2 h-1 rounded-full bg-white/10" />
          <div className="w-2 h-1 rounded-full bg-white/10" />
        </div>

        <div className="ambient-float">
          <h2 className="text-white/60 text-lg font-medium tracking-wide mb-4">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            <span className="mx-2">•</span>
            Good morning, Alex
          </h2>
          <h1
            className="text-5xl md:text-6xl font-serif tracking-tight leading-tight"
            style={{
              color: '#00c9a7',
              textShadow: '0 0 25px rgba(0,201,167,0.55), 0 0 60px rgba(0,201,167,0.25)',
            }}
          >
            How are you<br />feeling today?
          </h1>
        </div>
      </div>

      {/* Mood Options Row */}
      <div className="relative z-10 w-full px-4 pb-20 overflow-x-auto hide-scrollbar">
        <div className="flex justify-center items-end gap-4 min-w-max mx-auto px-4">
          {MOODS.map((mood) => {
            const isHovered = hoveredMood === mood.id;
            const isSelected = selectedMood === mood.id;
            const isDimmed = (hoveredMood && !isHovered) || (selectedMood && !isSelected);

            return (
              <button
                key={mood.id}
                onMouseEnter={() => !selectedMood && setHoveredMood(mood.id)}
                onMouseLeave={() => !selectedMood && setHoveredMood(null)}
                onClick={() => handleMoodClick(mood.id)}
                className={`
                  relative group flex flex-col items-center p-6 rounded-[2rem]
                  transition-all duration-500 ease-out
                  ${isDimmed ? 'opacity-30 scale-95 blur-[2px]' : 'opacity-100 scale-100 blur-0'}
                  ${isSelected ? 'scale-110' : ''}
                `}
                style={{
                  background: isHovered || isSelected
                    ? `${mood.color}22`
                    : `${mood.color}12`,
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)',
                  border: `1.5px solid ${isHovered || isSelected ? mood.color + '70' : mood.color + '35'}`,
                  boxShadow: isHovered || isSelected ? `0 20px 40px -10px ${mood.color}30, 0 0 0 1px ${mood.color}20` : 'none',
                  minWidth: '160px',
                  transform: isHovered ? 'translateY(-10px)' : (isSelected ? 'translateY(-20px)' : 'translateY(0)'),
                  color: mood.color,
                }}
              >
                <div className="mb-4">
                  {mood.icon}
                </div>
                <span className="font-semibold text-base mb-1 tracking-wide" style={{ color: isHovered || isSelected ? mood.color : 'white' }}>{mood.label}</span>
                <span className="text-white/45 text-xs font-medium uppercase tracking-widest">{mood.subLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Fade overlay on selection */}
      <div 
        className={`absolute inset-0 bg-black transition-opacity duration-1000 pointer-events-none z-50 ${isTransitioning ? 'opacity-100' : 'opacity-0'}`} 
      />

      <style dangerouslySetInnerHTML={{__html: `
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}} />
    </div>
  );
}
