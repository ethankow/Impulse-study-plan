import React, { useState } from 'react';
import './_group.css';

const MOODS = [
  {
    id: 'motivated',
    emoji: '🔥',
    label: 'Motivated',
    subLabel: "Ready to tackle the hardest tasks",
    color: 'hsl(14, 85%, 60%)', // warm orange
  },
  {
    id: 'okay',
    emoji: '🙂',
    label: 'Okay',
    subLabel: "Feeling balanced and ready",
    color: 'hsl(170, 70%, 45%)', // teal green
  },
  {
    id: 'neutral',
    emoji: '😐',
    label: 'Neutral',
    subLabel: "Just taking it one step at a time",
    color: 'hsl(40, 40%, 60%)', // muted gold
  },
  {
    id: 'stressed',
    emoji: '😰',
    label: 'Stressed',
    subLabel: "A bit overwhelmed right now",
    color: 'hsl(340, 70%, 55%)', // soft red
  },
  {
    id: 'tired',
    emoji: '😴',
    label: 'Tired',
    subLabel: "Need to take it easy today",
    color: 'hsl(230, 50%, 60%)', // soft blue
  }
];

export default function JournalCheckIn() {
  const [selectedMood, setSelectedMood] = useState<string | null>(null);

  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });

  return (
    <div className="bg-journal-dark font-journal-sans text-stone-300 min-h-[100dvh] w-full flex flex-col md:flex-row overflow-hidden relative">
      {/* Ambient glow top left */}
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-[hsl(25,30%,20%)] opacity-20 blur-[120px] rounded-full pointer-events-none -translate-x-1/2 -translate-y-1/2" />
      
      {/* Left Column - Editorial */}
      <div className="flex-1 p-8 md:p-16 lg:p-24 flex flex-col justify-center relative z-10">
        <div className="max-w-md">
          <div className="text-stone-500 uppercase tracking-widest text-xs font-semibold mb-8 flex items-center gap-4">
            <span>{today}</span>
            <div className="h-px bg-stone-700 flex-1" />
          </div>
          
          <h1 className="font-journal-serif text-5xl md:text-6xl lg:text-7xl text-stone-100 leading-tight mb-8">
            Good morning, Alex. <br/>
            <span className="text-stone-400 italic">How does today feel?</span>
          </h1>
          
          <p className="text-stone-400 text-lg leading-relaxed max-w-sm">
            Take a moment. Your study plan shapes around how you feel right now.
          </p>
        </div>
      </div>

      {/* Right Column - Mood Entries */}
      <div className="w-full md:w-[450px] lg:w-[550px] p-8 md:p-16 h-full flex flex-col justify-center z-10 relative">
        <div className="flex flex-col gap-4 max-h-[80vh] overflow-y-auto pr-4 pb-20 scrollbar-hide" style={{ scrollbarWidth: 'none' }}>
          {MOODS.map((mood) => {
            const isSelected = selectedMood === mood.id;
            return (
              <button
                key={mood.id}
                onClick={() => setSelectedMood(mood.id)}
                className={`group relative text-left w-full rounded-xl p-6 flex items-center gap-6 journal-card-hover border border-stone-800/50 bg-stone-900/40 backdrop-blur-sm overflow-hidden ${
                  isSelected ? 'bg-stone-800/80 border-stone-700' : ''
                }`}
              >
                {/* Left accent line */}
                <div 
                  className="absolute left-0 top-0 bottom-0 w-1.5 transition-all duration-300"
                  style={{ 
                    backgroundColor: mood.color,
                    opacity: isSelected ? 1 : 0.4,
                  }}
                />
                
                {/* Background glow on hover/select */}
                <div 
                  className={`absolute inset-0 opacity-0 group-hover:opacity-5 transition-opacity duration-500 pointer-events-none ${isSelected ? '!opacity-10' : ''}`}
                  style={{ backgroundColor: mood.color }}
                />

                <div className="text-4xl md:text-5xl filter drop-shadow-lg shrink-0">
                  {mood.emoji}
                </div>
                
                <div className="flex flex-col justify-center">
                  <h3 className="font-journal-serif text-2xl md:text-3xl text-stone-200 mb-1">
                    {mood.label}
                  </h3>
                  <p className="text-stone-500 italic text-sm md:text-base">
                    {mood.subLabel}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
        
        {/* Step Indicator at bottom absolute */}
        <div className="absolute bottom-8 left-0 right-0 flex justify-center gap-3">
          <div className="w-2 h-2 rounded-full bg-stone-400" />
          <div className="w-2 h-2 rounded-full bg-stone-800" />
          <div className="w-2 h-2 rounded-full bg-stone-800" />
        </div>
      </div>
    </div>
  );
}
