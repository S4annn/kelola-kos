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

const WIN_FILL: Record<WinState, string> = { isi: "url(#jk-lit)", kosong: "url(#jk-glass)", telat: "#d9534a", servis: "url(#jk-hatch)", off: "#bdb6a8" };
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

  type W = { r: BRoom; poly: string; reveal: string; shine: string; mull: string; center: [number, number]; i: number };
  const wins: W[] = [];
  let k = 0;
  split.forEach((s, fi) => {
    const z0 = LOBBY + fi * FH + 0.28, z1 = z0 + 0.62;
    s.front.forEach((r, i) => {
      const x0 = i + 0.2 + (A - s.front.length) / 2, x1 = x0 + 0.6, e = 0.06;
      wins.push({ r, i: k++,
        reveal: pts([x0 - e, B, z0 - e], [x1 + e, B, z0 - e], [x1 + e, B, z1 + e], [x0 - e, B, z1 + e]),
        poly: pts([x0, B, z0], [x1, B, z0], [x1, B, z1 - 0.05], [x0, B, z1 - 0.05]),
        shine: pts([x0, B, z1 - 0.05], [x0 + 0.26, B, z1 - 0.05], [x0, B, z0 + 0.25]),
        mull: pts([(x0 + x1) / 2, B, z0], [(x0 + x1) / 2, B, z1]), center: P((x0 + x1) / 2, B, (z0 + z1) / 2) });
    });
    s.side.forEach((r, j) => {
      const y1 = B - j - 0.2 - (B - s.side.length) / 2, y0 = y1 - 0.6, e = 0.06;
      wins.push({ r, i: k++,
        reveal: pts([A, y1 + e, z0 - e], [A, y0 - e, z0 - e], [A, y0 - e, z1 + e], [A, y1 + e, z1 + e]),
        poly: pts([A, y1, z0], [A, y0, z0], [A, y0, z1 - 0.05], [A, y1, z1 - 0.05]),
        shine: pts([A, y1, z1 - 0.05], [A, y1 - 0.26, z1 - 0.05], [A, y1, z0 + 0.25]),
        mull: pts([A, (y0 + y1) / 2, z0], [A, (y0 + y1) / 2, z1]), center: P(A, (y0 + y1) / 2, (z0 + z1) / 2) });
    });
  });

  const doorX = Math.min(A - 0.9, Math.max(0.4, A / 2 - 0.35));
  const sun = P(A * 0.75, -0.6, H + 0.8);

  return (
    <div className={`relative ${className}`}>
      <svg viewBox={`${minX.toFixed(0)} ${minY.toFixed(0)} ${vw.toFixed(0)} ${vh.toFixed(0)}`} className="block h-auto w-full overflow-visible" role="img"
        aria-label={`Gedung kos ${rooms.length} kamar: ${(["isi", "kosong", "telat", "servis"] as WinState[]).map((s) => `${rooms.filter((r) => r.state === s).length} ${STATE_LABEL[s]}`).join(", ")}`}>
        <defs>
          <linearGradient id="jk-lit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff1c9" /><stop offset=".55" stopColor="#f8cf73" /><stop offset="1" stopColor="#eaa63f" /></linearGradient>
          <linearGradient id="jk-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style={{ stopColor: "var(--b-glass-1)" }} /><stop offset="1" style={{ stopColor: "var(--b-glass-2)" }} /></linearGradient>
          <pattern id="jk-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="4" fill="#e9d6a6" /><rect width="1.4" height="4" fill="#c9a659" /></pattern>
          <linearGradient id="jk-front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: "var(--b-front-1)" }} /><stop offset="1" style={{ stopColor: "var(--b-front-2)" }} /></linearGradient>
          <linearGradient id="jk-side" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: "var(--b-side-1)" }} /><stop offset="1" style={{ stopColor: "var(--b-side-2)" }} /></linearGradient>
          <radialGradient id="jk-amb"><stop offset="0" style={{ stopColor: "var(--b-sky)", stopOpacity: 0.55 }} /><stop offset="1" style={{ stopColor: "var(--b-sky)", stopOpacity: 0 }} /></radialGradient>
          <radialGradient id="jk-ground"><stop offset="0" style={{ stopColor: "var(--b-ground)", stopOpacity: 1 }} /><stop offset="1" style={{ stopColor: "var(--b-ground)", stopOpacity: 0 }} /></radialGradient>
          <filter id="jk-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7" /></filter>
        </defs>

        {/* cahaya sekitar dan lantai berupa cincin pemindai */}
        <circle cx={sun[0]} cy={sun[1]} r={U * 4} fill="url(#jk-amb)" />
        {(() => {
          const [gx, gy] = P(A / 2, B / 2, 0);
          const rx = (A + B) * C * U * 0.78, ry = rx * 0.5;
          return (
            <g>
              <ellipse cx={gx} cy={gy} rx={rx * 1.25} ry={ry * 1.25} fill="url(#jk-ground)" />
              {[0.7, 0.95, 1.2].map((k, i) => <ellipse key={k} cx={gx} cy={gy} rx={rx * k} ry={ry * k} fill="none" stroke="var(--color-brand)" strokeOpacity={0.22 - i * 0.05} strokeWidth="1" strokeDasharray={i === 2 ? "3 5" : undefined} />)}
              <ellipse cx={gx} cy={gy} rx={rx * 0.7} ry={ry * 0.7} fill="none" stroke="var(--color-brand)" strokeWidth="1.5" className="scan" />
              <polygon points={pts([0.2, B + 0.25, 0], [A + 0.25, B + 0.25, 0], [A + 0.25, 0.2, 0], [A, 0, 0], [0, B, 0])} fill="#0b1f19" opacity=".28" filter="url(#jk-soft)" />
            </g>
          );
        })()}

        {/* dinding seperti maket */}
        <polygon points={pts([0, B, 0], [A, B, 0], [A, B, H], [0, B, H])} fill="url(#jk-front)" />
        <polygon points={pts([A, B, 0], [A, 0, 0], [A, 0, H], [A, B, H])} fill="url(#jk-side)" />
        <polygon points={pts([0, 0, H], [A, 0, H], [A, B, H], [0, B, H])} style={{ fill: "var(--b-top)" }} />
        {/* parapet atap dan garis aksen tipis */}
        <polygon points={pts([0.12, 0.12, H], [A - 0.12, 0.12, H], [A - 0.12, B - 0.12, H], [0.12, B - 0.12, H])} style={{ fill: "var(--b-roof)" }} />
        <polyline points={pts([0, B, H - 0.08], [A, B, H - 0.08], [A, 0, H - 0.08])} fill="none" stroke="var(--color-brand)" strokeWidth="2" strokeOpacity=".85" />
        <polygon points={pts([0.6, 0.5, H], [1.5, 0.5, H], [1.5, 0.5, H + 0.45], [0.6, 0.5, H + 0.45])} style={{ fill: "var(--b-front-1)" }} />
        <polygon points={pts([1.5, 0.5, H], [1.5, 0.05, H], [1.5, 0.05, H + 0.45], [1.5, 0.5, H + 0.45])} style={{ fill: "var(--b-side-1)" }} />
        <polygon points={pts([0.6, 0.05, H + 0.45], [1.5, 0.05, H + 0.45], [1.5, 0.5, H + 0.45], [0.6, 0.5, H + 0.45])} style={{ fill: "var(--b-top)" }} />
        {/* garis lantai dan sorot tepi */}
        {floors.map((_, fi) => { const z = LOBBY + fi * FH; return <polyline key={fi} points={pts([0, B, z], [A, B, z], [A, 0, z])} fill="none" style={{ stroke: "var(--b-line)" }} strokeWidth="1" />; })}
        <polyline points={pts([0, B, H], [A, B, H], [A, 0, H])} fill="none" style={{ stroke: "var(--b-edge)" }} strokeWidth="1" />
        <polyline points={pts([A, B, 0], [A, B, H])} fill="none" style={{ stroke: "var(--b-edge)" }} strokeWidth="1" />
        {/* pintu kaca lobi */}
        <polygon points={pts([doorX - 0.25, B, 0], [doorX + 0.95, B, 0], [doorX + 0.95, B, 0.82], [doorX - 0.25, B, 0.82])} style={{ fill: "var(--b-reveal)" }} />
        <polygon points={pts([doorX - 0.15, B, 0], [doorX + 0.85, B, 0], [doorX + 0.85, B, 0.74], [doorX - 0.15, B, 0.74])} fill="url(#jk-lit)" opacity=".85" />
        <polyline points={pts([doorX + 0.35, B, 0], [doorX + 0.35, B, 0.74])} style={{ stroke: "var(--b-reveal)" }} strokeWidth="1.5" />
        <polygon points={pts([doorX - 0.35, B, 0.86], [doorX + 1.05, B, 0.86], [doorX + 1.05, B + 0.3, 0.86], [doorX - 0.35, B + 0.3, 0.86])} style={{ fill: "var(--b-top)" }} />

        {/* jendela = kamar: ceruk dinding, kaca, pantulan */}
        {wins.map((w) => {
          const demo = demoRoom === w.r.number;
          const fill = demo ? "#d9534a" : WIN_FILL[w.r.state];
          const cls = demo ? "demo-window" : w.r.state === "telat" ? "win win-late" : "win";
          const shape = (
            <g>
              <title>{`Kamar ${w.r.number}, ${w.r.label || STATE_LABEL[w.r.state]}`}</title>
              <polygon points={w.reveal} style={{ fill: "var(--b-reveal)" }} />
              <polygon points={w.poly} fill={fill} className={`${cls} ${w.r.state === "isi" || demo ? "win-lit" : w.r.state === "telat" ? "win-red" : ""}`} style={{ "--d": `${0.15 + w.i * 0.035}s` } as CSSProperties} />
              <polygon points={w.shine} fill="#fff" opacity={w.r.state === "kosong" ? 0.16 : 0.22} />
              <polyline points={w.mull} style={{ stroke: "var(--b-reveal)" }} strokeWidth="1" />
            </g>
          );
          return w.r.href ? <a key={w.r.number} href={w.r.href} className="outline-none [&:focus-visible_polygon]:stroke-brand [&:focus-visible_polygon]:stroke-[3] [&:hover_polygon]:brightness-110">{shape}</a> : <g key={w.r.number}>{shape}</g>;
        })}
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
