import type { CSSProperties, ReactNode } from "react";

/**
 * Gedung kos isometrik yang digambar dari data kamar. Setiap kamar = satu jendela:
 * kuning menyala (terisi), kaca gelap (kosong), merah berdenyut (telat), arsir (perbaikan).
 * Murni SVG dan CSS, dirender di server, tanpa pustaka.
 */
export type WinState = "isi" | "kosong" | "telat" | "servis" | "off";
export type BRoom = { number: string; floor: number; state: WinState; label?: string; href?: string };
export type Overlay = { room: string; node: ReactNode; className?: string; side?: "left" | "right" };

const U = 30; // piksel per satuan
const C = Math.cos(Math.PI / 6);
const FH = 1.2; // tinggi lantai
const LOBBY = 1;

const WIN_FILL: Record<WinState, string> = { isi: "url(#jk-lit)", kosong: "url(#jk-glass)", telat: "#cf3f35", servis: "url(#jk-hatch)", off: "#cfc6b3" };
const STATE_LABEL: Record<WinState, string> = { isi: "terisi", kosong: "kosong", telat: "telat bayar", servis: "perbaikan", off: "tidak disewakan" };

export function KosBuilding({ rooms, overlays = [], demoRoom, className = "", maxFloors = 5 }: {
  rooms: BRoom[]; overlays?: Overlay[]; demoRoom?: string; className?: string; maxFloors?: number;
}) {
  const floorsAll = [...new Set(rooms.map((r) => r.floor))].sort((a, b) => a - b);
  const floors = floorsAll.slice(0, maxFloors);
  const byFloor = floors.map((f) => rooms.filter((r) => r.floor === f).sort((a, b) => a.number.localeCompare(b.number, "id", { numeric: true })));
  // bagi kamar per lantai ke sisi depan (panjang) dan samping (pendek)
  const split = byFloor.map((list) => {
    const front = Math.min(8, Math.max(1, Math.ceil(list.length * 0.62)));
    return { front: list.slice(0, front), side: list.slice(front, front + 5) };
  });
  const A = Math.max(3, ...split.map((s) => s.front.length));
  const B = Math.max(2, ...split.map((s) => s.side.length));
  const H = LOBBY + floors.length * FH + 0.15;
  const shown = split.reduce((n, s) => n + s.front.length + s.side.length, 0);
  const hidden = rooms.length - shown;

  const P = (x: number, y: number, z: number): [number, number] => [(x - y) * C * U, (x + y) * 0.5 * U - z * U];
  const pts = (...p: [number, number, number][]) => p.map((q) => P(...q).map((v) => v.toFixed(1)).join(",")).join(" ");

  const pad = 34;
  const minX = -B * C * U - pad - 24, maxX = A * C * U + pad + 24;
  const minY = -H * U - pad - 40, maxY = (A + B) * 0.5 * U + pad;
  const vw = maxX - minX, vh = maxY - minY;
  const pct = ([x, y]: [number, number]) => ({ left: `${((x - minX) / vw) * 100}%`, top: `${((y - minY) / vh) * 100}%` });

  type W = { r: BRoom; poly: string; mull: string; center: [number, number]; i: number };
  const wins: W[] = [];
  let k = 0;
  split.forEach((s, fi) => {
    const z0 = LOBBY + fi * FH + 0.28, z1 = z0 + 0.62;
    s.front.forEach((r, i) => {
      const x0 = i + 0.2 + (A - s.front.length) / 2, x1 = x0 + 0.6;
      wins.push({ r, i: k++, poly: pts([x0, B, z0], [x1, B, z0], [x1, B, z1], [x0, B, z1]), mull: pts([(x0 + x1) / 2, B, z0], [(x0 + x1) / 2, B, z1]), center: P((x0 + x1) / 2, B, (z0 + z1) / 2) });
    });
    s.side.forEach((r, j) => {
      const y1 = B - j - 0.2 - (B - s.side.length) / 2, y0 = y1 - 0.6;
      wins.push({ r, i: k++, poly: pts([A, y1, z0], [A, y0, z0], [A, y0, z1], [A, y1, z1]), mull: pts([A, (y0 + y1) / 2, z0], [A, (y0 + y1) / 2, z1]), center: P(A, (y0 + y1) / 2, (z0 + z1) / 2) });
    });
  });

  const doorX = Math.min(A - 0.9, Math.max(0.4, A / 2 - 0.35));
  const tank = P(Math.max(0.6, A - 1.1), 0.8, H);
  const treeL = P(-0.3, B + 0.9, 0), treeR = P(A + 0.9, B - 0.2, 0), sun = P(A * 0.9, -1.4, H + 1.6);

  return (
    <div className={`relative ${className}`}>
      <svg viewBox={`${minX.toFixed(0)} ${minY.toFixed(0)} ${vw.toFixed(0)} ${vh.toFixed(0)}`} className="block h-auto w-full overflow-visible" role="img"
        aria-label={`Gedung kos ${rooms.length} kamar: ${(["isi", "kosong", "telat", "servis"] as WinState[]).map((s) => `${rooms.filter((r) => r.state === s).length} ${STATE_LABEL[s]}`).join(", ")}`}>
        <defs>
          <radialGradient id="jk-lit" cx="50%" cy="65%" r="70%"><stop offset="0" stopColor="#fff4c8" /><stop offset=".55" stopColor="#f7c450" /><stop offset="1" stopColor="#e39c25" /></radialGradient>
          <linearGradient id="jk-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5a7286" /><stop offset=".6" stopColor="#2d4152" /><stop offset="1" stopColor="#1f2e3a" /></linearGradient>
          <pattern id="jk-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#f6d98a" /><rect width="2" height="5" fill="#e3b347" /></pattern>
          <linearGradient id="jk-front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff7e6" /><stop offset="1" stopColor="#f3e4c4" /></linearGradient>
          <linearGradient id="jk-side" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ead6ad" /><stop offset="1" stopColor="#dcc394" /></linearGradient>
          <radialGradient id="jk-sun"><stop offset="0" stopColor="#ffd97a" stopOpacity=".9" /><stop offset="1" stopColor="#ffd97a" stopOpacity="0" /></radialGradient>
        </defs>

        <circle cx={sun[0]} cy={sun[1]} r={U * 3.2} fill="url(#jk-sun)" />
        <g className="cloud" opacity=".85" fill="#fff">
          <ellipse cx={minX + vw * 0.2} cy={minY + 46} rx="34" ry="11" /><ellipse cx={minX + vw * 0.2 + 22} cy={minY + 38} rx="20" ry="12" />
        </g>
        <ellipse cx={P(A / 2, B / 2, 0)[0]} cy={P(A / 2, B / 2, 0)[1] + 8} rx={(A + B) * C * U * 0.62} ry={(A + B) * 0.27 * U} fill="#0e6b57" opacity=".1" />

        {/* dinding */}
        <polygon points={pts([0, B, 0], [A, B, 0], [A, B, H], [0, B, H])} fill="url(#jk-front)" />
        <polygon points={pts([A, B, 0], [A, 0, 0], [A, 0, H], [A, B, H])} fill="url(#jk-side)" />
        <polygon points={pts([0, 0, H], [A, 0, H], [A, B, H], [0, B, H])} fill="#fffaf0" />
        {/* lis atap hijau */}
        <polygon points={pts([0, B, H - 0.18], [A, B, H - 0.18], [A, B, H], [0, B, H])} fill="#0e6b57" />
        <polygon points={pts([A, B, H - 0.18], [A, 0, H - 0.18], [A, 0, H], [A, B, H])} fill="#0a5546" />
        {/* garis lantai */}
        {floors.map((_, fi) => { const z = LOBBY + fi * FH; return <polyline key={fi} points={pts([0, B, z], [A, B, z], [A, 0, z])} fill="none" stroke="#d9c49a" strokeWidth="1.2" />; })}
        {/* pintu dan kanopi lobi */}
        <polygon points={pts([doorX, B, 0], [doorX + 0.7, B, 0], [doorX + 0.7, B, 0.8], [doorX, B, 0.8])} fill="#0a5546" />
        <polygon points={pts([doorX - 0.2, B, 0.86], [doorX + 0.9, B, 0.86], [doorX + 0.9, B + 0.35, 0.78], [doorX - 0.2, B + 0.35, 0.78])} fill="#13806a" />
        <circle cx={P(doorX + 0.55, B, 0.42)[0]} cy={P(doorX + 0.55, B, 0.42)[1]} r="1.8" fill="#f5b941" />
        {/* toren air di atap */}
        <g transform={`translate(${tank[0].toFixed(1)} ${tank[1].toFixed(1)})`}>
          <rect x="-11" y="-30" width="22" height="22" rx="3" fill="#e8823a" /><ellipse cx="0" cy="-30" rx="11" ry="4" fill="#f39a52" /><ellipse cx="0" cy="-8" rx="11" ry="4" fill="#c9692a" />
          <rect x="-7" y="-8" width="2" height="8" fill="#8a7a5c" /><rect x="5" y="-8" width="2" height="8" fill="#8a7a5c" />
        </g>

        {/* jendela = kamar */}
        {wins.map((w) => {
          const demo = demoRoom === w.r.number;
          const fill = demo ? "#cf3f35" : WIN_FILL[w.r.state];
          const cls = demo ? "demo-window" : w.r.state === "telat" ? "win win-late" : "win";
          const shape = (
            <g>
              <title>{`Kamar ${w.r.number}, ${w.r.label || STATE_LABEL[w.r.state]}`}</title>
              <polygon points={w.poly} fill={fill} className={cls} style={{ "--d": `${0.15 + w.i * 0.035}s`, filter: w.r.state === "isi" || demo ? "drop-shadow(0 0 5px rgb(245 185 65 / .75))" : w.r.state === "telat" ? "drop-shadow(0 0 5px rgb(207 63 53 / .6))" : undefined } as CSSProperties} stroke="#fffaf0" strokeWidth="1.6" strokeLinejoin="round" />
              <polyline points={w.mull} stroke="#fffaf0" strokeWidth="1.2" opacity=".85" />
            </g>
          );
          return w.r.href ? <a key={w.r.number} href={w.r.href} className="outline-none [&:focus-visible_polygon]:stroke-brand [&:focus-visible_polygon]:stroke-[3] [&:hover_polygon]:brightness-110">{shape}</a> : <g key={w.r.number}>{shape}</g>;
        })}

        {/* pohon */}
        {[treeL, treeR].map(([x, y], i) => (
          <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
            <rect x="-2" y="-16" width="4" height="16" rx="1" fill="#7a5a3a" />
            <circle cx="0" cy="-26" r="14" fill={i ? "#1d8a6a" : "#17785d"} /><circle cx="-6" cy="-30" r="7" fill="#2aa37f" opacity=".7" />
          </g>
        ))}
      </svg>

      {overlays.map((o) => {
        const w = wins.find((x) => x.r.number === o.room);
        if (!w) return null;
        const pos = pct(w.center);
        return (
          <div key={o.room + String(o.className)} className={`pointer-events-none absolute z-10 ${o.className || ""}`} style={{ ...pos }}>
            <div className={o.side === "left" ? "-translate-x-[calc(100%+14px)] -translate-y-1/2" : "translate-x-[14px] -translate-y-1/2"}>{o.node}</div>
          </div>
        );
      })}
      {hidden > 0 ? <p className="absolute right-2 bottom-1 text-[12px] font-semibold text-muted">+{hidden} kamar lainnya</p> : null}
    </div>
  );
}

export const WIN_LABEL = STATE_LABEL;
