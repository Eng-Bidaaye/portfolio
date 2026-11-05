import { useEffect, useRef } from "react";
import { useReducedMotion } from "../lib/site";

/**
 * Signature hero motif — taken from the BIDAAYE logo, where orange "data pixels" break away
 * from the B. Square nodes fly in and assemble into a network; then orange signal pixels
 * travel along a few connections. One orchestrated moment, then quiet.
 * - Static final frame when prefers-reduced-motion is set.
 * - Pauses when off-screen or when the tab is hidden.
 */
type Node = { x: number; y: number; sx: number; sy: number; s: number; orange: boolean; delay: number };
type Edge = [number, number];

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function HeroVisual({ variant = "neural", className = "" }: { variant?: "neural" | "nodes" | "grid"; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let nodes: Node[] = [];
    let edges: Edge[] = [];
    let raf = 0;
    let start = performance.now();
    let visible = true;
    const signals: { e: number; t: number; speed: number }[] = [];

    const css = getComputedStyle(document.documentElement);
    const colors = () => ({
      blue: css.getPropertyValue("--brand").trim() || "#0072b0",
      ink: css.getPropertyValue("--brand-ink").trim() || "#0072b0",
      orange: css.getPropertyValue("--accent").trim() || "#f4811f",
      line: css.getPropertyValue("--line").trim() || "#dde5ee",
    });

    function layout() {
      const r = canvas!.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width;
      h = r.height;
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      const rand = rng(variant === "grid" ? 7 : variant === "nodes" ? 21 : 2026);
      nodes = [];
      if (variant === "neural") {
        // Layered network: 5 columns, like a small neural net, spread around the portrait.
        const layers = [4, 6, 7, 6, 4];
        layers.forEach((count, li) => {
          const x = w * (0.06 + (li / (layers.length - 1)) * 0.88);
          for (let i = 0; i < count; i++) {
            const y = h * (0.1 + ((i + 0.5) / count) * 0.8) + (rand() - 0.5) * 18;
            nodes.push({
              x,
              y,
              sx: rand() * w * 0.35,
              sy: rand() * h * 0.3,
              s: 5 + rand() * 6,
              orange: rand() < 0.16,
              delay: li * 90 + rand() * 260,
            });
          }
        });
        let offset = 0;
        edges = [];
        for (let li = 0; li < layers.length - 1; li++) {
          const a = layers[li];
          const b = layers[li + 1];
          for (let i = 0; i < a; i++)
            for (let j = 0; j < b; j++) {
              if (rand() < 0.42) edges.push([offset + i, offset + a + j]);
            }
          offset += a;
        }
      } else {
        const n = variant === "grid" ? 42 : 30;
        for (let i = 0; i < n; i++) {
          const gx = variant === "grid" ? Math.round(rand() * 10) / 10 : rand();
          const gy = variant === "grid" ? Math.round(rand() * 8) / 8 : rand();
          nodes.push({
            x: w * (0.05 + gx * 0.9),
            y: h * (0.06 + gy * 0.88),
            sx: rand() * w * 0.3,
            sy: rand() * h * 0.3,
            s: 4 + rand() * 7,
            orange: rand() < 0.15,
            delay: rand() * 600,
          });
        }
        edges = [];
        nodes.forEach((a, i) => {
          nodes
            .map((b, j) => ({ j, d: Math.hypot(a.x - b.x, a.y - b.y) }))
            .filter((o) => o.j !== i)
            .sort((p, q) => p.d - q.d)
            .slice(0, 2)
            .forEach((o) => i < o.j && edges.push([i, o.j]));
        });
      }
    }

    const ease = (t: number) => 1 - Math.pow(1 - t, 3);

    function draw(now: number) {
      const c = colors();
      const t = reduced ? 1e9 : now - start;
      ctx!.clearRect(0, 0, w, h);

      const pos = nodes.map((n) => {
        const p = ease(Math.min(1, Math.max(0, (t - n.delay) / 900)));
        return { x: n.sx + (n.x - n.sx) * p, y: n.sy + (n.y - n.sy) * p, p };
      });

      // connections fade in after nodes settle
      const linkAlpha = Math.min(1, Math.max(0, (t - 900) / 700));
      if (linkAlpha > 0) {
        ctx!.lineWidth = 1;
        ctx!.strokeStyle = c.ink;
        ctx!.globalAlpha = 0.22 * linkAlpha;
        ctx!.beginPath();
        for (const [a, b] of edges) {
          ctx!.moveTo(pos[a].x, pos[a].y);
          ctx!.lineTo(pos[b].x, pos[b].y);
        }
        ctx!.stroke();
        ctx!.globalAlpha = 1;
      }

      nodes.forEach((n, i) => {
        const { x, y, p } = pos[i];
        ctx!.globalAlpha = 0.25 + 0.75 * p;
        ctx!.fillStyle = n.orange ? c.orange : c.blue;
        const s = n.s;
        ctx!.beginPath();
        ctx!.roundRect(x - s / 2, y - s / 2, s, s, 1.5);
        ctx!.fill();
      });
      ctx!.globalAlpha = 1;

      // travelling signal pixels
      if (!reduced && linkAlpha >= 1 && edges.length) {
        if (signals.length < 4 && Math.random() < 0.02)
          signals.push({ e: Math.floor(Math.random() * edges.length), t: 0, speed: 0.004 + Math.random() * 0.004 });
        for (let k = signals.length - 1; k >= 0; k--) {
          const sg = signals[k];
          sg.t += sg.speed * 16;
          if (sg.t >= 1) {
            signals.splice(k, 1);
            continue;
          }
          const [a, b] = edges[sg.e];
          const x = pos[a].x + (pos[b].x - pos[a].x) * sg.t;
          const y = pos[a].y + (pos[b].y - pos[a].y) * sg.t;
          ctx!.fillStyle = c.orange;
          ctx!.fillRect(x - 2.5, y - 2.5, 5, 5);
        }
      }
    }

    function loop(now: number) {
      draw(now);
      if (!reduced && visible && !document.hidden) raf = requestAnimationFrame(loop);
    }

    layout();
    start = performance.now();
    if (reduced) draw(performance.now());
    else raf = requestAnimationFrame(loop);

    const ro = new ResizeObserver(() => {
      layout();
      draw(reduced ? 0 : performance.now());
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !reduced) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(loop);
      }
    });
    io.observe(canvas);
    const onVis = () => {
      if (!document.hidden && visible && !reduced) {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(loop);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    const mo = new MutationObserver(() => draw(reduced ? 0 : performance.now())); // theme switch
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [reduced, variant]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

/** Deterministic pixel pattern used as a project cover when no image is uploaded. */
export function PixelCover({ seed, label }: { seed: string; label?: string }) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const rand = rng(h >>> 0);
  const cells: { x: number; y: number; o: number; orange: boolean }[] = [];
  const cols = 16;
  const rows = 9;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      // density rises toward one corner, echoing the logo's scattering pixels
      const d = (x / cols) * 0.6 + (1 - y / rows) * 0.4;
      if (rand() < d * 0.55) cells.push({ x, y, o: 0.25 + rand() * 0.75, orange: rand() < 0.12 });
    }
  return (
    <svg
      viewBox={`0 0 ${cols} ${rows}`}
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full bg-navy"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true, focusable: false })}
    >
      {cells.map((c, i) => (
        <rect
          key={i}
          x={c.x + 0.12}
          y={c.y + 0.12}
          width={0.76}
          height={0.76}
          rx={0.12}
          fill={c.orange ? "#F4811F" : "#0072B0"}
          opacity={c.o}
        />
      ))}
    </svg>
  );
}
