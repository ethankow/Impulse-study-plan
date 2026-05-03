import React, { useState } from 'react';
import './ambient.css';

const MOODS = [
  {
    id: 'motivated',
    label: 'Motivated',
    color: '#00c9a7',
    rgb: '0, 201, 167',
    gradient: 'radial-gradient(circle at center, rgba(0,201,167,0.4) 0%, rgba(0,201,167,0) 70%)',
  },
  {
    id: 'okay',
    label: 'Okay',
    color: '#84cc16',
    rgb: '132, 204, 22',
    gradient: 'radial-gradient(circle at center, rgba(132,204,22,0.4) 0%, rgba(132,204,22,0) 70%)',
  },
  {
    id: 'neutral',
    label: 'Neutral',
    color: '#64748b',
    rgb: '100, 116, 139',
    gradient: 'radial-gradient(circle at center, rgba(100,116,139,0.4) 0%, rgba(100,116,139,0) 70%)',
  },
  {
    id: 'stressed',
    label: 'Stressed',
    color: '#f59e0b',
    rgb: '245, 158, 11',
    gradient: 'radial-gradient(circle at center, rgba(245,158,11,0.4) 0%, rgba(245,158,11,0) 70%)',
  },
  {
    id: 'tired',
    label: 'Tired',
    color: '#a855f7',
    rgb: '168, 85, 247',
    gradient: 'radial-gradient(circle at center, rgba(168,85,247,0.4) 0%, rgba(168,85,247,0) 70%)',
  },
];

export default function AmbientPillsCheckIn() {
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
      style={{ backgroundColor: 'hsl(240, 18%, 7%)' }}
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
          <h1 className="text-5xl md:text-6xl text-white font-serif tracking-tight leading-tight">
            How are you<br />feeling today?
          </h1>
        </div>
      </div>

      {/* Mood Options Row - PILLS */}
      <div className="relative z-10 w-full px-4 pb-24 overflow-x-auto hide-scrollbar">
        <div className="flex justify-center items-center gap-6 min-w-max mx-auto px-8 py-4">
          {MOODS.map((mood) => {
            const isHovered = hoveredMood === mood.id;
            const isSelected = selectedMood === mood.id;
            const isDimmed = (hoveredMood && !isHovered) || (selectedMood && !isSelected);

            // Base state
            let bgOpacity = 0.15;
            let borderOpacity = 0.5;
            let textCol = mood.color;
            let transform = 'translateY(0)';
            let boxShadow = 'none';

            // Hover state
            if (isHovered) {
              bgOpacity = 0.25;
              borderOpacity = 1;
              textCol = '#ffffff';
              transform = 'translateY(-4px)';
            }
            
            // Selected state
            if (isSelected) {
              bgOpacity = 0.3;
              borderOpacity = 1;
              textCol = '#ffffff';
              transform = 'translateY(-4px)';
              boxShadow = `0 0 20px 2px rgba(${mood.rgb}, 0.4)`;
            }

            return (
              <button
                key={mood.id}
                onMouseEnter={() => !selectedMood && setHoveredMood(mood.id)}
                onMouseLeave={() => !selectedMood && setHoveredMood(null)}
                onClick={() => handleMoodClick(mood.id)}
                className={`
                  relative group flex items-center justify-center rounded-full
                  transition-all duration-300 ease-out font-medium tracking-wide
                  ${isDimmed ? 'opacity-30 blur-[1px] scale-[0.98]' : 'opacity-100 blur-0 scale-100'}
                `}
                style={{
                  width: '220px',
                  height: '60px',
                  backgroundColor: `rgba(${mood.rgb}, ${bgOpacity})`,
                  border: `1.5px solid rgba(${mood.rgb}, ${borderOpacity})`,
                  color: textCol,
                  fontSize: '18px',
                  transform,
                  boxShadow,
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                }}
              >
                {mood.label}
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