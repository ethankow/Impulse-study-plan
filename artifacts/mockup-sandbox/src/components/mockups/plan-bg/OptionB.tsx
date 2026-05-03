export function OptionB() {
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

  // Constellation nodes placed in content area (offset from sidebar ~208px)
  const nodes = [
    { x: 340, y: 140, r: 2.5, o: 0.55 },
    { x: 580, y: 95,  r: 1.8, o: 0.40 },
    { x: 780, y: 200, r: 3,   o: 0.60 },
    { x: 900, y: 130, r: 1.5, o: 0.35 },
    { x: 1040,y: 250, r: 2,   o: 0.45 },
    { x: 460, y: 310, r: 1.8, o: 0.38 },
    { x: 660, y: 360, r: 2.5, o: 0.50 },
    { x: 820, y: 400, r: 1.5, o: 0.32 },
    { x: 1000,y: 360, r: 2,   o: 0.42 },
    { x: 1100,y: 460, r: 1.8, o: 0.38 },
    { x: 360, y: 500, r: 2.2, o: 0.48 },
    { x: 520, y: 560, r: 1.5, o: 0.30 },
    { x: 700, y: 540, r: 3,   o: 0.55 },
    { x: 880, y: 580, r: 1.8, o: 0.38 },
    { x: 1060,y: 590, r: 2,   o: 0.40 },
    { x: 280, y: 650, r: 1.5, o: 0.28 },
    { x: 450, y: 710, r: 2.5, o: 0.50 },
    { x: 640, y: 680, r: 1.8, o: 0.35 },
    { x: 820, y: 730, r: 1.5, o: 0.30 },
    { x: 1020,y: 700, r: 2,   o: 0.38 },
  ];

  // Edges (pairs of node indices)
  const edges = [
    [0,1],[1,2],[2,3],[3,4],
    [0,5],[5,6],[6,7],[7,8],[8,4],
    [5,10],[10,11],[11,12],[12,13],[13,14],
    [10,15],[15,16],[16,17],[17,18],[18,19],
    [6,12],[8,9],[2,6],[12,17],[13,19],
    [1,5],[3,8],[7,12],[11,16],[4,9],
  ];

  const bg = "#050c0a";
  const sidebar = "#080e0c";
  const accent = "#00c9a7";
  const border = "rgba(0,201,167,0.10)";
  const textPrimary = "#deecea";
  const textMuted = "#4d6e66";

  return (
    <div style={{ width: "100%", height: "100vh", display: "flex", background: bg, fontFamily: "system-ui, sans-serif", overflow: "hidden", position: "relative" }}>

      {/* ── Constellation background ── */}
      <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} aria-hidden="true">
        {/* Edges */}
        {edges.map(([a, b], i) => (
          <line
            key={i}
            x1={nodes[a].x} y1={nodes[a].y}
            x2={nodes[b].x} y2={nodes[b].y}
            stroke={`rgba(0,201,167,${Math.min(nodes[a].o, nodes[b].o) * 0.35})`}
            strokeWidth="0.7"
          />
        ))}
        {/* Glow halos */}
        {nodes.filter(n => n.r >= 2.5).map((n, i) => (
          <circle key={`halo-${i}`} cx={n.x} cy={n.y} r={n.r * 5} fill={`rgba(0,201,167,${n.o * 0.08})`} />
        ))}
        {/* Nodes */}
        {nodes.map((n, i) => (
          <circle key={i} cx={n.x} cy={n.y} r={n.r} fill={`rgba(0,201,167,${n.o})`} />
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
        <div style={{ padding: "28px 32px 20px", borderBottom: `1px solid ${border}`, background: "rgba(5,12,10,0.80)", backdropFilter: "blur(8px)" }}>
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
              backdropFilter: "blur(4px)",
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
