export function OptionC() {
  const tasks = [
    { subject: "Mathematics", topic: "Integration by parts", duration: "45 min", priority: "high", done: true },
    { subject: "Physics", topic: "Wave equations — chapter review", duration: "30 min", priority: "medium", done: false },
    { subject: "Chemistry", topic: "Organic reactions flashcards", duration: "25 min", priority: "medium", done: false },
    { subject: "History", topic: "Write essay outline", duration: "50 min", priority: "low", done: false },
  ];

  const navItems = [
    { label: "Study Plan", active: true },
    { label: "Calendar", active: false },
    { label: "Subjects", active: false },
    { label: "Quiz", active: false },
    { label: "Rank", active: false },
    { label: "Progress", active: false },
  ];

  const bg = "#050c0a";
  const sidebar = "#080e0c";
  const accent = "#00c9a7";
  const border = "rgba(0,201,167,0.10)";
  const textPrimary = "#deecea";
  const textMuted = "#4d6e66";

  return (
    <div style={{ width: "100%", height: "100vh", display: "flex", background: bg, fontFamily: "system-ui, sans-serif", overflow: "hidden", position: "relative" }}>

      {/* ── Aurora wave bands background ── */}
      <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} aria-hidden="true" preserveAspectRatio="none">
        <defs>
          <filter id="aurora-blur">
            <feGaussianBlur stdDeviation="22"/>
          </filter>
          <filter id="aurora-blur-soft">
            <feGaussianBlur stdDeviation="38"/>
          </filter>
        </defs>

        {/* Wide soft glow at bottom */}
        <ellipse cx="750" cy="900" rx="700" ry="200"
          fill="rgba(0,201,167,0.07)" filter="url(#aurora-blur-soft)" />

        {/* Band 1 — upper-right sweeping wave */}
        <path
          d="M 500,-60 C 620,80 760,40 900,120 C 1040,200 1100,160 1280,180 L 1280,-60 Z"
          fill="rgba(0,201,167,0.045)" filter="url(#aurora-blur)" />

        {/* Band 2 — mid diagonal */}
        <path
          d="M 300,200 C 460,140 580,260 780,220 C 980,180 1060,300 1280,260 L 1280,340 C 1060,380 980,260 780,300 C 580,340 460,220 300,280 Z"
          fill="rgba(0,201,167,0.038)" filter="url(#aurora-blur)" />

        {/* Band 3 — lower flowing band */}
        <path
          d="M 200,480 C 380,420 520,560 700,500 C 880,440 1000,540 1280,480 L 1280,560 C 1000,620 880,520 700,580 C 520,640 380,500 200,560 Z"
          fill="rgba(0,201,167,0.032)" filter="url(#aurora-blur)" />

        {/* Band 4 — very wide, bottom edge warmth */}
        <path
          d="M 0,650 C 200,600 400,700 700,640 C 1000,580 1150,670 1280,620 L 1280,800 L 0,800 Z"
          fill="rgba(0,201,167,0.04)" filter="url(#aurora-blur-soft)" />

        {/* Fine flowing lines overlay (not blurred — add crispness) */}
        <path
          d="M 300,140 C 480,100 620,180 820,150 C 1020,120 1100,200 1280,170"
          fill="none" stroke="rgba(0,201,167,0.12)" strokeWidth="0.8"/>
        <path
          d="M 200,320 C 420,280 580,360 780,330 C 980,300 1060,380 1280,350"
          fill="none" stroke="rgba(0,201,167,0.09)" strokeWidth="0.8"/>
        <path
          d="M 250,500 C 450,460 610,540 810,510 C 1010,480 1100,560 1280,520"
          fill="none" stroke="rgba(0,201,167,0.08)" strokeWidth="0.8"/>
        <path
          d="M 0,660 C 200,630 400,680 700,650 C 1000,620 1150,670 1280,640"
          fill="none" stroke="rgba(0,201,167,0.07)" strokeWidth="0.8"/>
      </svg>

      {/* ── Sidebar ── */}
      <aside style={{ width: 208, background: sidebar, borderRight: `1px solid ${border}`, display: "flex", flexDirection: "column", zIndex: 10, flexShrink: 0 }}>
        <div style={{ padding: "28px 20px 16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 22, height: 22, background: "rgba(0,201,167,0.15)", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ color: accent, fontSize: 11, fontWeight: 700 }}>⚡</span>
            </div>
            <span style={{ color: accent, fontFamily: "Georgia,serif", fontWeight: 900, fontSize: 15, letterSpacing: "0.18em", textTransform: "uppercase" }}>Impulse</span>
          </div>
        </div>
        <nav style={{ flex: 1, padding: "4px 8px" }}>
          {navItems.map(item => (
            <div key={item.label} style={{
              padding: "9px 12px", borderRadius: 6, marginBottom: 1, fontSize: 13,
              color: item.active ? accent : textMuted,
              background: item.active ? "rgba(0,201,167,0.07)" : "transparent",
              borderLeft: item.active ? `2px solid ${accent}` : "2px solid transparent",
              fontWeight: item.active ? 500 : 400,
            }}>
              {item.label}
            </div>
          ))}
        </nav>
      </aside>

      {/* ── Main content ── */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", position: "relative" }}>
        <div style={{ padding: "28px 32px 20px", borderBottom: `1px solid ${border}`, background: "rgba(5,12,10,0.70)", backdropFilter: "blur(12px)" }}>
          <div style={{ fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase", color: textMuted, marginBottom: 4 }}>TODAY · MAY 3</div>
          <div style={{ fontSize: 26, fontFamily: "Georgia,serif", fontWeight: 700, color: textPrimary }}>Study Plan</div>
        </div>

        <div style={{ padding: "16px 32px 0" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 11, color: textMuted, textTransform: "uppercase", letterSpacing: "0.12em" }}>1 of 4 complete</span>
            <span style={{ fontSize: 11, color: accent, fontWeight: 600 }}>25%</span>
          </div>
          <div style={{ height: 3, background: "rgba(0,201,167,0.12)", borderRadius: 2 }}>
            <div style={{ width: "25%", height: "100%", background: `linear-gradient(90deg, ${accent}, rgba(0,201,167,0.6))`, borderRadius: 2 }} />
          </div>
        </div>

        <div style={{ flex: 1, padding: "20px 32px", overflowY: "auto" }}>
          {tasks.map((task, i) => (
            <div key={i} style={{
              display: "flex", alignItems: "center", gap: 12,
              padding: "14px 16px", borderRadius: 10, marginBottom: 8,
              background: task.done ? "rgba(0,201,167,0.04)" : "rgba(255,255,255,0.025)",
              border: `1px solid ${task.done ? "rgba(0,201,167,0.12)" : "rgba(255,255,255,0.06)"}`,
              backdropFilter: "blur(6px)",
              opacity: task.done ? 0.55 : 1,
            }}>
              <div style={{
                width: 18, height: 18, borderRadius: "50%", flexShrink: 0,
                background: task.done ? accent : "transparent",
                border: task.done ? "none" : `1.5px solid rgba(0,201,167,0.30)`,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                {task.done && <span style={{ color: "#050c0a", fontSize: 9, fontWeight: 700 }}>✓</span>}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, color: task.done ? textMuted : textPrimary, fontWeight: 500, textDecoration: task.done ? "line-through" : "none" }}>{task.topic}</div>
                <div style={{ fontSize: 11, color: textMuted, marginTop: 2 }}>{task.subject} · {task.duration}</div>
              </div>
              <div style={{
                fontSize: 10, padding: "2px 8px", borderRadius: 4,
                background: task.priority === "high" ? "rgba(244,63,94,0.12)" : task.priority === "medium" ? "rgba(251,130,22,0.10)" : "rgba(100,116,139,0.10)",
                color: task.priority === "high" ? "#f43f5e" : task.priority === "medium" ? "#fb8216" : textMuted,
                fontWeight: 500,
              }}>{task.priority}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
