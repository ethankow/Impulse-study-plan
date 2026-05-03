export function OptionA() {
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

      {/* ── Blueprint grid background ── */}
      <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} aria-hidden="true">
        <defs>
          <pattern id="smallGrid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(0,201,167,0.055)" strokeWidth="0.5"/>
          </pattern>
          <pattern id="bigGrid" width="120" height="120" patternUnits="userSpaceOnUse">
            <rect width="120" height="120" fill="url(#smallGrid)"/>
            <path d="M 120 0 L 0 0 0 120" fill="none" stroke="rgba(0,201,167,0.10)" strokeWidth="0.8"/>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#bigGrid)" />

        {/* Corner accent: top-right diamond cluster */}
        <g transform="translate(960,0)">
          <polygon points="0,-48 28,0 0,48 -28,0" fill="none" stroke="rgba(0,201,167,0.18)" strokeWidth="1" transform="translate(260,60)"/>
          <polygon points="0,-28 16,0 0,28 -16,0" fill="none" stroke="rgba(0,201,167,0.12)" strokeWidth="1" transform="translate(260,60)"/>
          <circle cx="260" cy="60" r="2.5" fill="rgba(0,201,167,0.4)" />

          <polygon points="0,-32 18,0 0,32 -18,0" fill="none" stroke="rgba(0,201,167,0.13)" strokeWidth="1" transform="translate(320,130)"/>
          <circle cx="320" cy="130" r="1.5" fill="rgba(0,201,167,0.25)" />

          <line x1="260" y1="60" x2="320" y2="130" stroke="rgba(0,201,167,0.08)" strokeWidth="0.8"/>
        </g>

        {/* Corner accent: bottom-left hexagon */}
        <g transform="translate(210,620)">
          <polygon points="0,-44 38,-22 38,22 0,44 -38,22 -38,-22" fill="none" stroke="rgba(0,201,167,0.14)" strokeWidth="1"/>
          <polygon points="0,-26 22,-13 22,13 0,26 -22,13 -22,-13" fill="none" stroke="rgba(0,201,167,0.09)" strokeWidth="1"/>
          <circle cx="0" cy="0" r="3" fill="rgba(0,201,167,0.35)" />
        </g>

        {/* Crosshair marks at grid intersections */}
        {[{x:840,y:180},{x:600,y:360},{x:720,y:480},{x:480,y:600}].map((p,i) => (
          <g key={i} transform={`translate(${p.x},${p.y})`}>
            <line x1="-6" y1="0" x2="6" y2="0" stroke="rgba(0,201,167,0.22)" strokeWidth="0.8"/>
            <line x1="0" y1="-6" x2="0" y2="6" stroke="rgba(0,201,167,0.22)" strokeWidth="0.8"/>
            <circle cx="0" cy="0" r="1.2" fill="rgba(0,201,167,0.30)"/>
          </g>
        ))}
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
        {/* Header */}
        <div style={{ padding: "28px 32px 20px", borderBottom: `1px solid ${border}`, background: "rgba(5,12,10,0.85)", backdropFilter: "blur(8px)" }}>
          <div style={{ fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase", color: textMuted, marginBottom: 4 }}>TODAY · MAY 3</div>
          <div style={{ fontSize: 26, fontFamily: "Georgia,serif", fontWeight: 700, color: textPrimary }}>Study Plan</div>
        </div>

        {/* Progress bar */}
        <div style={{ padding: "16px 32px 0" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 11, color: textMuted, textTransform: "uppercase", letterSpacing: "0.12em" }}>1 of 4 complete</span>
            <span style={{ fontSize: 11, color: accent, fontWeight: 600 }}>25%</span>
          </div>
          <div style={{ height: 3, background: "rgba(0,201,167,0.12)", borderRadius: 2 }}>
            <div style={{ width: "25%", height: "100%", background: `linear-gradient(90deg, ${accent}, rgba(0,201,167,0.6))`, borderRadius: 2 }} />
          </div>
        </div>

        {/* Tasks */}
        <div style={{ flex: 1, padding: "20px 32px", overflowY: "auto" }}>
          {tasks.map((task, i) => (
            <div key={i} style={{
              display: "flex", alignItems: "center", gap: 12,
              padding: "14px 16px", borderRadius: 10, marginBottom: 8,
              background: task.done ? "rgba(0,201,167,0.04)" : "rgba(255,255,255,0.02)",
              border: `1px solid ${task.done ? "rgba(0,201,167,0.12)" : "rgba(255,255,255,0.05)"}`,
              opacity: task.done ? 0.6 : 1,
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
