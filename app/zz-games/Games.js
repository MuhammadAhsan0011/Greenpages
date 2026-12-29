"use client";
// TEMPORARY PREVIEW — not wired to the database. Scores live in memory only.
import { useCallback, useEffect, useRef, useState } from "react";

/* ---------- mock daily leaderboard data ---------- */
const MOCK = {
  stack: [["Hamza Ali", 41], ["Ayesha K.", 37], ["Bilal Raza", 33], ["Sana Malik", 29], ["Usman T.", 26], ["Fatima Z.", 22], ["Zain Ahmed", 19], ["Hira N.", 15], ["Talha S.", 12], ["Noor Ul Ain", 9]],
  flappy: [["Ayesha K.", 38], ["Hamza Ali", 31], ["Sara Khan", 27], ["Bilal Raza", 22], ["Imran H.", 18], ["Maryam A.", 15], ["Danish R.", 12], ["Kiran S.", 9], ["Faisal M.", 6], ["Laiba Q.", 3]],
  memory: [["Sana Malik", 940], ["Zain Ahmed", 880], ["Hira N.", 820], ["Hamza Ali", 760], ["Talha S.", 705], ["Ayesha K.", 640], ["Usman T.", 590], ["Fatima Z.", 520], ["Bilal Raza", 470], ["Noor Ul Ain", 400]],
};
const GAMES = [
  { id: "stack", name: "Stack", icon: "🏗️", unit: "floors", tip: "Tap / Space se block girao. Jitna seedha rakhoge utna uncha jaoge." },
        { id: "flappy", name: "Flappy", icon: "🐦", unit: "pipes", tip: "Tap / Space se parinda uchhalta hai. Sutoon (pipes) ke beech ke khali raste se guzro, takrao mat." },
  { id: "memory", name: "Memory Match", icon: "🃏", unit: "pts", tip: "Jodi milao. Kam moves aur kam time = zyada points." },
];

/* ---------- countdown to next midnight (daily reset) ---------- */
function useCountdown() {
  const [t, setT] = useState("--:--:--");
  useEffect(() => {
    const tick = () => {
      const n = new Date();
      const end = new Date(n); end.setHours(24, 0, 0, 0);
      const s = Math.max(0, Math.floor((end - n) / 1000));
      const p = (v) => String(v).padStart(2, "0");
      setT(`${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return t;
}

/* ---------- STACK ---------- */
const lerp = (a, b, t) => a + (b - a) * t;
function StackGame({ onOver }) {
  const ref = useRef(null);
  const st = useRef(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [over, setOver] = useState(false);
  const W = 320, H = 480, BH = 24, MAXW = 170;

  useEffect(() => { try { setBest(Number(localStorage.getItem("gp_best_stack")) || 0); } catch {} }, []);

  const reset = useCallback(() => {
    st.current = { blocks: [{ x: (W - MAXW) / 2, w: MAXW }], cur: { x: 0, w: MAXW, dir: 1 }, speed: 120, last: 0, off: 0, pieces: [], parts: [], msg: null, combo: 0, dead: false };
    setScore(0); setOver(false);
  }, []);

  const drop = useCallback(() => {
    const s = st.current; if (!s || s.dead) return;
    const n = s.blocks.length, prev = s.blocks[n - 1], cur = s.cur;
    const dx = cur.x - prev.x;
    const yOf = (i) => H - 70 - (i + 1) * BH;
    if (Math.abs(dx) >= prev.w) {
      s.pieces.push({ x: cur.x, y: yOf(n), w: cur.w, vy: 0, hue: n });
      s.dead = true; setOver(true);
      setBest((b) => { const nb = Math.max(b, n - 1); try { localStorage.setItem("gp_best_stack", String(nb)); } catch {} return nb; });
      onOver(n - 1); return;
    }
    let nb;
    if (Math.abs(dx) < 5) {
      nb = { x: prev.x, w: prev.w }; s.combo++;
      if (s.combo >= 3) { nb.w = Math.min(MAXW, nb.w + 8); nb.x = Math.max(0, Math.min(W - nb.w, nb.x - 4)); }
      s.msg = { t: 0.9, text: s.combo >= 3 ? `PERFECT x${s.combo}` : "PERFECT!" };
      for (let k = 0; k < 14; k++) s.parts.push({ x: nb.x + Math.random() * nb.w, y: yOf(n), vx: (Math.random() - 0.5) * 160, vy: -60 - Math.random() * 120, l: 0.7, c: "#fde047" });
    } else {
      s.combo = 0;
      const left = Math.max(cur.x, prev.x), right = Math.min(cur.x + cur.w, prev.x + prev.w);
      nb = { x: left, w: right - left };
      const cutX = dx > 0 ? right : cur.x, cutW = Math.abs(dx);
      s.pieces.push({ x: cutX, y: yOf(n), w: cutW, vy: 0, hue: n });
    }
    s.blocks.push(nb);
    s.cur = { x: cur.dir > 0 ? 0 : W - nb.w, w: nb.w, dir: -cur.dir };
    s.speed = Math.min(290, s.speed + 4);
    setScore(n);
  }, [onOver]);

  useEffect(() => {
    reset();
    const c = ref.current, g = c.getContext("2d");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = W * dpr; c.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const stars = Array.from({ length: 40 }, () => [Math.random() * W, Math.random() * H, Math.random() * 1.4 + 0.4]);
    let raf;
    const col = (i, l = 0) => `hsl(${(140 + i * 7) % 360} 58% ${44 + l + (i % 4) * 2}%)`;
    const loop = (ts) => {
      const s = st.current; const dt = s.last ? Math.min(0.05, (ts - s.last) / 1000) : 0; s.last = ts;
      const n = s.blocks.length;
      if (!s.dead) {
        s.cur.x += s.cur.dir * s.speed * dt;
        if (s.cur.x <= 0) { s.cur.x = 0; s.cur.dir = 1; }
        if (s.cur.x + s.cur.w >= W) { s.cur.x = W - s.cur.w; s.cur.dir = -1; }
      }
      s.off = lerp(s.off, Math.max(0, n - 7) * BH, Math.min(1, dt * 6));
      s.pieces.forEach((p) => { p.vy += 900 * dt; p.y += p.vy * dt; });
      s.pieces = s.pieces.filter((p) => p.y < H + s.off + 60);
      s.parts.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 400 * dt; p.l -= dt; });
      s.parts = s.parts.filter((p) => p.l > 0);
      if (s.msg) { s.msg.t -= dt; if (s.msg.t <= 0) s.msg = null; }

      // sky: day (mint) -> dusk -> night as the tower grows
      const k = Math.min(1, (n - 1) / 45);
      const top = `hsl(${lerp(140, 235, k)} ${lerp(60, 45, k)}% ${lerp(88, 14, k)}%)`;
      const bot = `hsl(${lerp(110, 200, k)} ${lerp(60, 55, k)}% ${lerp(96, 30, k)}%)`;
      const grad = g.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, top); grad.addColorStop(1, bot);
      g.fillStyle = grad; g.fillRect(0, 0, W, H);
      if (k > 0.25) { g.fillStyle = `rgba(255,255,255,${Math.min(0.9, (k - 0.25) * 1.4)})`; stars.forEach(([x, y, r]) => { g.beginPath(); g.arc(x, (y + s.off * 0.1) % H, r, 0, 6.3); g.fill(); }); }
      else { g.fillStyle = "rgba(255,255,255,.7)"; [[50, 90, 26], [230, 150, 32], [140, 260, 22]].forEach(([x, y, r]) => { const yy = (y + s.off * 0.25) % H; g.beginPath(); g.ellipse(x, yy, r * 1.6, r * 0.7, 0, 0, 6.3); g.ellipse(x + r * 0.7, yy - r * 0.35, r, r * 0.65, 0, 0, 6.3); g.fill(); }); }

      // ground
      const gy = H - 70 + s.off;
      if (gy < H) { g.fillStyle = "#0f5b2b"; g.fillRect(0, gy, W, H - gy); g.fillStyle = "#16a34a"; g.fillRect(0, gy, W, 6); }

      const drawBlock = (x, y, w, i, shadow) => {
        if (shadow) { g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(x + 3, y + 4, w, BH - 2); }
        g.fillStyle = col(i); g.fillRect(x, y, w, BH - 2);
        g.fillStyle = col(i, 12); g.fillRect(x, y, w, 5);
        g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(x, y + BH - 7, w, 5);
      };
      s.blocks.forEach((b, i) => drawBlock(b.x, H - 70 - (i + 1) * BH + s.off, b.w, i, i === n - 1));
      if (!s.dead) drawBlock(s.cur.x, H - 70 - (n + 1) * BH + s.off, s.cur.w, n, true);
      s.pieces.forEach((p) => { g.globalAlpha = 0.85; drawBlock(p.x, p.y + s.off, p.w, p.hue, false); g.globalAlpha = 1; });
      s.parts.forEach((p) => { g.globalAlpha = Math.max(0, p.l / 0.7); g.fillStyle = p.c; g.fillRect(p.x, p.y + s.off, 4, 4); g.globalAlpha = 1; });

      // score + messages
      g.textAlign = "center"; g.lineJoin = "round";
      g.font = "800 54px system-ui, sans-serif"; g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,.25)"; g.strokeText(String(n - 1), W / 2, 66);
      g.fillStyle = k > 0.5 ? "#fff" : "#01411c"; g.fillText(String(n - 1), W / 2, 66);
      if (s.msg) { g.globalAlpha = Math.min(1, s.msg.t * 2); g.font = "800 22px system-ui, sans-serif"; g.fillStyle = "#facc15"; g.strokeStyle = "rgba(0,0,0,.45)"; g.lineWidth = 4; g.strokeText(s.msg.text, W / 2, 110 - (0.9 - s.msg.t) * 24); g.fillText(s.msg.text, W / 2, 110 - (0.9 - s.msg.t) * 24); g.globalAlpha = 1; }
      if (n === 1 && !s.dead) { g.font = "600 14px system-ui, sans-serif"; g.fillStyle = "rgba(1,65,28,.8)"; g.fillText("Tap karo — block girao", W / 2, 110); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const key = (e) => { if (e.code === "Space") { e.preventDefault(); drop(); } };
    window.addEventListener("keydown", key);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", key); };
  }, [reset, drop]);

  return (
    <div className="g-stage">
      <div className="g-hud"><span>Floors: <b>{score}</b></span><span>Best: <b>{best}</b></span></div>
      <canvas ref={ref} className="g-canvas" style={{ aspectRatio: `${W}/${H}` }} onPointerDown={drop} aria-label="Stack game" />
      {over && <div className="g-over"><b>Game over — {score} floors</b><button className="g-btn" onClick={reset}>Dobara khelo</button></div>}
    </div>
  );
}

/* ---------- FLAPPY ---------- */
function FlappyGame({ onOver }) {
  const ref = useRef(null);
  const st = useRef(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [over, setOver] = useState(false);
  const W = 320, H = 480, GROUND = 56, PW = 54, BX = 90, R = 13;

  useEffect(() => { try { setBest(Number(localStorage.getItem("gp_best_flappy")) || 0); } catch {} }, []);

  const reset = useCallback(() => {
    st.current = { y: H / 2 - 30, vy: 0, run: false, dead: false, pipes: [], dist: 0, score: 0, last: 0, gx: 0, cx: 0, t: 0 };
    setScore(0); setOver(false);
  }, []);

  const flap = useCallback(() => {
    const s = st.current; if (!s || s.dead) return;
    if (!s.run) { s.run = true; s.pipes.push({ x: W + 40, gap: 150 + Math.random() * 100, passed: false }); }
    s.vy = -330;
  }, []);

  useEffect(() => {
    reset();
    const c = ref.current, g = c.getContext("2d");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = W * dpr; c.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    let raf;
    const gapSize = (sc) => Math.max(104, 138 - sc * 1.2);
    const loop = (ts) => {
      const s = st.current; const dt = s.last ? Math.min(0.04, (ts - s.last) / 1000) : 0; s.last = ts;
      s.t += dt;
      const speed = 110 + Math.min(70, s.score * 3);
      if (!s.dead) { s.gx = (s.gx + speed * dt) % 24; s.cx += speed * 0.25 * dt; }
      if (s.run && !s.dead) {
        s.vy += 1050 * dt; s.y += s.vy * dt;
        s.pipes.forEach((p) => { p.x -= speed * dt; });
        const last = s.pipes[s.pipes.length - 1];
        if (last && last.x < W - 175) s.pipes.push({ x: W + 10, gap: 130 + Math.random() * (H - GROUND - 260), passed: false });
        s.pipes = s.pipes.filter((p) => p.x > -PW - 10);
        let dead = s.y + R > H - GROUND || s.y - R < 0;
        s.pipes.forEach((p) => {
          const gs = gapSize(s.score), top = p.gapTop ?? (p.gapTop = Math.max(60, Math.min(H - GROUND - gs - 60, p.gap - gs / 2)));
          p.gs = gs;
          if (BX + R > p.x && BX - R < p.x + PW && (s.y - R < top || s.y + R > top + gs)) dead = true;
          if (!p.passed && p.x + PW < BX - R) { p.passed = true; s.score++; setScore(s.score); }
        });
        if (dead) {
          s.dead = true; setOver(true);
          setBest((b) => { const nb = Math.max(b, s.score); try { localStorage.setItem("gp_best_flappy", String(nb)); } catch {} return nb; });
          onOver(s.score);
        }
      } else if (!s.run) { s.y = H / 2 - 30 + Math.sin(s.t * 4) * 8; }
      if (s.dead && s.y + R < H - GROUND) { s.vy += 1050 * dt; s.y += s.vy * dt; if (s.y + R > H - GROUND) s.y = H - GROUND - R; }

      const grad = g.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, "#9be3ff"); grad.addColorStop(1, "#e6fbe9");
      g.fillStyle = grad; g.fillRect(0, 0, W, H);
      g.fillStyle = "rgba(255,255,255,.8)";
      [[60, 90, 22], [210, 140, 28], [320, 60, 20]].forEach(([x, y, r]) => { const xx = ((x - s.cx) % (W + 120) + (W + 120)) % (W + 120) - 60; g.beginPath(); g.ellipse(xx, y, r * 1.6, r * 0.7, 0, 0, 6.3); g.ellipse(xx + r * 0.7, y - r * 0.35, r, r * 0.65, 0, 0, 6.3); g.fill(); });

      s.pipes.forEach((p) => {
        const gs = p.gs || gapSize(s.score), top = p.gapTop ?? 150;
        const body = (x, y, w, h) => { g.fillStyle = "#16a34a"; g.fillRect(x, y, w, h); g.fillStyle = "#4ade80"; g.fillRect(x + 4, y, 7, h); g.fillStyle = "#0f5b2b"; g.fillRect(x + w - 7, y, 7, h); };
        body(p.x, 0, PW, top - 22); body(p.x - 4, top - 22, PW + 8, 22);
        body(p.x, top + gs + 22, PW, H - GROUND - top - gs - 22); body(p.x - 4, top + gs, PW + 8, 22);
        g.strokeStyle = "rgba(0,0,0,.25)"; g.lineWidth = 1.5; g.strokeRect(p.x - 4, top - 22, PW + 8, 22); g.strokeRect(p.x - 4, top + gs, PW + 8, 22);
      });

      g.fillStyle = "#e7d9a8"; g.fillRect(0, H - GROUND, W, GROUND);
      g.fillStyle = "#4ade80"; g.fillRect(0, H - GROUND, W, 10);
      g.fillStyle = "#16a34a"; for (let x = -24 + s.gx * -1; x < W + 24; x += 24) { g.beginPath(); g.moveTo(x, H - GROUND); g.lineTo(x + 12, H - GROUND); g.lineTo(x + 24, H - GROUND + 10); g.lineTo(x + 12, H - GROUND + 10); g.fill(); }

      g.save(); g.translate(BX, s.y); g.rotate(Math.max(-0.5, Math.min(1.2, s.vy / 500)));
      g.scale(-1, 1); g.font = "30px serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("🐦", 0, 2); g.restore();

      g.textAlign = "center"; g.lineJoin = "round"; g.font = "800 52px system-ui, sans-serif"; g.lineWidth = 6; g.strokeStyle = "rgba(0,0,0,.3)"; g.strokeText(String(s.score), W / 2, 70); g.fillStyle = "#fff"; g.fillText(String(s.score), W / 2, 70);
      if (!s.run) { g.font = "700 15px system-ui, sans-serif"; g.fillStyle = "#01411c"; g.fillText("Tap karo — parinda uchhalega", W / 2, 120); }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const key = (e) => { if (e.code === "Space" || e.code === "ArrowUp") { e.preventDefault(); flap(); } };
    window.addEventListener("keydown", key);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", key); };
  }, [reset, flap, onOver]);

  return (
    <div className="g-stage">
      <div className="g-hud"><span>Score: <b>{score}</b></span><span>Best: <b>{best}</b></span></div>
      <canvas ref={ref} className="g-canvas" style={{ aspectRatio: `${W}/${H}`, touchAction: "manipulation" }} onPointerDown={flap} aria-label="Flappy game" />
      {over && <div className="g-over"><b>Game over — {score} pipes</b><button className="g-btn" onClick={reset}>Dobara khelo</button></div>}
    </div>
  );
}

/* ---------- MEMORY ---------- */
const FACES = ["🏪", "🍽️", "🏥", "🏫", "🏨", "🚗", "💇", "🛒"];
const shuffled = () => [...FACES, ...FACES].map((f, i) => ({ f, id: i, r: Math.random() })).sort((a, b) => a.r - b.r);

function MemoryGame({ onOver }) {
  const [cards, setCards] = useState(shuffled);
  const [open, setOpen] = useState([]);
  const [done, setDone] = useState([]);
  const [moves, setMoves] = useState(0);
  const [secs, setSecs] = useState(0);
  const [started, setStarted] = useState(false);
  const [over, setOver] = useState(null);

  useEffect(() => {
    if (!started || over !== null) return;
    const id = setInterval(() => setSecs((s) => s + 1), 1000); return () => clearInterval(id);
  }, [started, over]);

  const flip = (c) => {
    if (over !== null || open.length === 2 || open.includes(c.id) || done.includes(c.f)) return;
    setStarted(true);
    const o = [...open, c.id]; setOpen(o);
    if (o.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = o.map((id) => cards.find((x) => x.id === id));
      if (a.f === b.f) {
        const d = [...done, a.f]; setDone(d); setOpen([]);
        if (d.length === FACES.length) { const sc = Math.max(100, 1000 - (moves + 1) * 15 - secs * 3); setOver(sc); onOver(sc); }
      } else setTimeout(() => setOpen([]), 700);
    }
  };
  const restart = () => { setCards(shuffled()); setOpen([]); setDone([]); setMoves(0); setSecs(0); setStarted(false); setOver(null); };

  return (
    <div className="g-stage">
      <div className="g-hud"><span>Moves: <b>{moves}</b></span><span>Time: <b>{secs}s</b></span><button className="g-btn g-btn-sm" onClick={restart}>Restart</button></div>
      <div className="m-grid">
        {cards.map((c) => {
          const show = open.includes(c.id) || done.includes(c.f);
          return <button key={c.id} className={`m-card${show ? " m-show" : ""}${done.includes(c.f) ? " m-done" : ""}`} onClick={() => flip(c)} aria-label="card">{show ? c.f : "?"}</button>;
        })}
      </div>
      {over !== null && <div className="g-over"><b>Shabash! {over} pts</b><button className="g-btn" onClick={restart}>Dobara khelo</button></div>}
    </div>
  );
}

/* ---------- LEADERBOARD ---------- */
const MEDAL = ["🥇", "🥈", "🥉"];
function Leaderboard({ game, rows, me }) {
  const sorted = rows.map(([name, score], i) => ({ name, score, you: me && name === me.name && score === me.score && i >= 0 })).sort((a, b) => b.score - a.score);
  const top = sorted.slice(0, 3), rest = sorted.slice(3, 10);
  const youIdx = sorted.findIndex((r) => r.you);
  return (
    <div className="lb">
      <div className="lb-podium">
        {[1, 0, 2].map((i) => top[i] && (
          <div key={i} className={`lb-pod lb-pod-${i + 1}${top[i].you ? " lb-you" : ""}`}>
            <div className="lb-medal">{MEDAL[i]}</div>
            <div className="lb-pname" title={top[i].name}>{top[i].name}</div>
            <div className="lb-pscore">{top[i].score.toLocaleString()} <small>{game.unit}</small></div>
            <div className="lb-step">{i + 1}</div>
          </div>
        ))}
      </div>
      <ol className="lb-list" start={4}>
        {rest.map((r, i) => (
          <li key={i} className={r.you ? "lb-row lb-you-row" : "lb-row"}>
            <span className="lb-rank">{i + 4}</span><span className="lb-name">{r.name}{r.you && " (aap)"}</span><span className="lb-score">{r.score.toLocaleString()}</span>
          </li>
        ))}
      </ol>
      {youIdx >= 10 && <div className="lb-row lb-you-row lb-pinned"><span className="lb-rank">{youIdx + 1}</span><span className="lb-name">{sorted[youIdx].name} (aap)</span><span className="lb-score">{sorted[youIdx].score.toLocaleString()}</span></div>}
    </div>
  );
}

export default function Games() {
  const [tab, setTab] = useState("stack");
  const [boards, setBoards] = useState(MOCK);
  const [last, setLast] = useState({});
  const [name, setName] = useState("");
  const [saved, setSaved] = useState(null);
  const cd = useCountdown();
  useEffect(() => { try { setName(localStorage.getItem("gp_name") || ""); } catch {} }, []);
  const game = GAMES.find((g) => g.id === tab);

  const onOver = useCallback((score) => { setLast((l) => ({ ...l, [tab]: score })); setSaved(null); }, [tab]);
  const submit = () => {
    const sc = last[tab]; if (!sc) return;
    const nm = name.trim().slice(0, 18); if (!nm) return;
    try { localStorage.setItem("gp_name", nm); } catch {}
    setBoards((b) => ({ ...b, [tab]: [...b[tab], [nm, sc]] }));
    setSaved({ game: tab, name: nm, score: sc }); setLast((l) => ({ ...l, [tab]: 0 }));
  };

  return (
    <section className="gp">
      <style>{CSS}</style>
      <div className="container" style={{ maxWidth: 980, padding: "28px 16px 56px" }}>
        <h1 className="gp-title">🎮 Green Pages Games</h1>
        <p className="gp-sub">Rozana naya leaderboard — top 3 ko pehchaan milti hai. Ye sirf preview hai (scores sirf is page par).</p>

        <div className="gp-tabs" role="tablist">
          {GAMES.map((g) => <button key={g.id} role="tab" aria-selected={tab === g.id} className={`gp-tab${tab === g.id ? " on" : ""}`} onClick={() => { setTab(g.id); setSaved(null); }}>{g.icon} {g.name}</button>)}
        </div>
        <p className="gp-tip">{game.tip}</p>

        <div className="gp-cols">
          <div className="gp-play">
            {tab === "stack" && <StackGame key="s" onOver={onOver} />}
            {tab === "flappy" && <FlappyGame key="p" onOver={onOver} />}
            {tab === "memory" && <MemoryGame key="m" onOver={onOver} />}
            {last[tab] > 0 && (
              <div className="gp-submit">
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={18} placeholder="Apna naam likho" aria-label="Aap ka naam" />
                <button className="g-btn" onClick={submit} disabled={!name.trim()}>Score save karo ({last[tab]})</button>
              </div>
            )}
            {saved && saved.game === tab && <div className="gp-saved">✅ {saved.name} ka score {saved.score} leaderboard par aa gaya.</div>}
          </div>

          <div className="gp-board">
            <div className="gp-boardhead">
              <h2>🏆 Aaj ka Leaderboard</h2>
              <span className="gp-reset">Reset mein <b>{cd}</b></span>
            </div>
            <Leaderboard game={game} rows={boards[tab]} me={saved && saved.game === tab ? saved : null} />
            <p className="gp-yday">👑 Kal ka champion: <b>{MOCK[tab][1][0]}</b></p>
          </div>
        </div>
      </div>
    </section>
  );
}

const CSS = `
.gp-title{margin:0 0 4px;font-size:1.8rem}
.gp-sub{margin:0 0 18px;color:var(--color-text-muted)}
.gp-tabs{display:flex;gap:8px;flex-wrap:wrap}
.gp-tab{padding:10px 16px;border:1px solid var(--color-border);background:#fff;border-radius:999px;font-weight:600;cursor:pointer;font-size:.95rem}
.gp-tab.on{background:var(--color-primary);border-color:var(--color-primary);color:#fff}
.gp-tip{margin:12px 0 16px;color:var(--color-text-muted);font-size:.92rem}
.gp-cols{display:grid;grid-template-columns:minmax(0,340px) minmax(0,1fr);gap:24px;align-items:start}
@media(max-width:820px){.gp-cols{grid-template-columns:1fr}}
.g-stage{position:relative;width:100%;max-width:340px;margin:0 auto;background:#fff;border:1px solid var(--color-border);border-radius:14px;padding:10px;box-shadow:0 4px 16px rgba(15,122,54,.08)}
.g-hud{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:2px 4px 8px;font-size:.95rem}
.g-canvas{display:block;width:100%;height:auto;border-radius:10px;touch-action:manipulation;cursor:pointer}
.g-btn{background:var(--color-primary);color:#fff;border:0;border-radius:8px;padding:9px 14px;font-weight:700;cursor:pointer}
.g-btn-sm{padding:5px 10px;font-size:.8rem}
.g-over{position:absolute;inset:0;background:rgba(255,255,255,.92);border-radius:14px;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;text-align:center;font-size:1.1rem}
.p-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;background:#cfe3d2;padding:8px;border-radius:10px;touch-action:none}
.p-tile{aspect-ratio:1;border-radius:8px;background:#e6f1e8;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.35rem;color:#0f172a}
.p-2{background:#f0fdf4}.p-4{background:#dcfce7}.p-8{background:#86efac}.p-16{background:#4ade80}.p-32{background:#22c55e;color:#fff}.p-64{background:#16a34a;color:#fff}.p-128{background:#15803d;color:#fff;font-size:1.15rem}.p-256{background:#166534;color:#fff;font-size:1.15rem}.p-512{background:#14532d;color:#fff;font-size:1.15rem}.p-1024,.p-2048{background:#01411c;color:#fde047;font-size:1rem}
.m-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.m-card{aspect-ratio:1;border:0;border-radius:10px;background:var(--color-primary);color:#fff;font-size:1.6rem;font-weight:800;cursor:pointer;transition:transform .15s}
.m-card.m-show{background:#f0fdf4;color:#000;border:2px solid var(--color-accent)}
.m-card.m-done{background:#dcfce7;opacity:.8}
.g-hint{position:absolute;left:0;right:0;top:46%;text-align:center;font-weight:700;color:#01411c;background:rgba(255,255,255,.8);padding:8px;pointer-events:none}.s-pad{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px}.s-pad button{padding:10px 0;border:1px solid var(--color-border);background:var(--color-primary-light);border-radius:8px;font-size:1rem;cursor:pointer}.g-btn:disabled{opacity:.5;cursor:not-allowed}
.gp-submit{display:flex;gap:8px;margin:12px auto 0;max-width:340px}
.gp-submit input{flex:1;min-width:0;padding:9px 10px;border:1px solid var(--color-border);border-radius:8px}
.gp-saved{max-width:340px;margin:10px auto 0;font-size:.9rem;color:var(--color-primary-dark)}
.gp-board{background:#fff;border:1px solid var(--color-border);border-radius:14px;padding:16px}
.gp-boardhead{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px}
.gp-boardhead h2{margin:0;font-size:1.25rem}
.gp-reset{background:var(--color-primary-light);border:1px solid var(--color-border);border-radius:999px;padding:4px 12px;font-size:.82rem}
.lb-podium{display:grid;grid-template-columns:1fr 1.12fr 1fr;gap:8px;align-items:end;margin-bottom:14px}
.lb-pod{position:relative;text-align:center;border-radius:12px 12px 6px 6px;padding:12px 6px 0;overflow:hidden;border:2px solid transparent}
.lb-pod-1{background:linear-gradient(180deg,#fff7cc,#fde68a);border-color:#f5b800;box-shadow:0 0 0 3px rgba(245,184,0,.25),0 6px 18px rgba(245,184,0,.45);padding-top:16px}
.lb-pod-2{background:linear-gradient(180deg,#f4f6f8,#d9dee4);border-color:#aeb6bf}
.lb-pod-3{background:linear-gradient(180deg,#ffe9d6,#f1c29a);border-color:#cd7f32}
.lb-medal{font-size:1.9rem;line-height:1}
.lb-pod-1 .lb-medal{font-size:2.4rem;animation:lbPulse 1.8s ease-in-out infinite}
@keyframes lbPulse{50%{transform:scale(1.12)}}
.lb-pname{font-weight:800;font-size:.9rem;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 2px}
.lb-pscore{font-weight:800;font-size:1.05rem;color:var(--color-primary-dark)}
.lb-pscore small{font-weight:600;font-size:.65rem;color:var(--color-text-muted)}
.lb-step{margin-top:8px;font-weight:900;font-size:1.3rem;padding:6px 0;background:rgba(0,0,0,.08)}
.lb-pod-1 .lb-step{padding:14px 0}.lb-pod-2 .lb-step{padding:9px 0}
.lb-you{outline:3px solid var(--color-primary)}
.lb-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.lb-row{display:grid;grid-template-columns:34px 1fr auto;gap:8px;align-items:center;padding:8px 12px;border-radius:8px;background:var(--color-bg-alt);border:1px solid var(--color-border)}
.lb-rank{font-weight:800;color:var(--color-text-muted);text-align:center}
.lb-name{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lb-score{font-weight:800;color:var(--color-primary-dark)}
.lb-you-row{background:#dcfce7;border-color:var(--color-primary);box-shadow:0 0 0 2px rgba(15,122,54,.2)}
.lb-pinned{margin-top:8px}
.gp-yday{margin:14px 0 0;font-size:.88rem;color:var(--color-text-muted)}
`;
