import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../motion';

/**
 * "Coin jars": a budgie follows your cursor. Press (or drag) to drop coins; they fall, bounce and land in the Needs / Wants / Savings jars.
 * The HUD compares your split with 50/30/20 and scores the balance. Scrolling makes the jars wobble.
 */
const JARS = [{ name: 'NEEDS', target: 50, color: '#BDEFD5' }, { name: 'WANTS', target: 30, color: '#F7A8D8' }, { name: 'SAVINGS', target: 20, color: '#F9D65C' }];
interface Coin { x: number; y: number; vx: number; vy: number; r: number; spin: number }

export function HeroJars() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [hud, setHud] = useState({ counts: [5, 3, 2], score: 100 });
  useEffect(() => {
    const cv = ref.current!; const ctx = cv.getContext('2d')!;
    const reduce = prefersReducedMotion();
    let w = 0, h = 0, raf = 0, down = false, lastDrop = 0, lastScroll = window.scrollY, wobble = 0, flap = 0;
    const counts = [5, 3, 2];
    const bird = { x: -100, y: -100, tx: -100, ty: -100 };
    const coins: Coin[] = [];
    const resize = () => { const dpr = Math.min(2, window.devicePixelRatio || 1); const r = cv.getBoundingClientRect(); w = r.width; h = r.height; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    const jarBox = (i: number) => {
      const wide = w > 820; const areaX = wide ? w * 0.52 : w * 0.06; const areaW = wide ? w * 0.42 : w * 0.88;
      const jw = Math.min(150, areaW / 3.6); const gap = (areaW - jw * 3) / 2; const jh = jw * 1.35;
      const floor = wide ? h * 0.84 : h - 90;
      return { x: areaX + i * (jw + gap), y: floor - jh, w: jw, h: jh, floor };
    };
    const score = () => { const t = counts.reduce((a, b) => a + b, 0) || 1; const dev = JARS.reduce((a, j, i) => a + Math.abs((counts[i] / t) * 100 - j.target), 0); return Math.max(0, Math.round(100 - dev)); };
    const drop = (x: number, y: number) => { coins.push({ x, y, vx: (Math.random() - 0.5) * 2.2, vy: 0, r: 9 + Math.random() * 3, spin: Math.random() * 6 }); };
    const jarPath = (b: ReturnType<typeof jarBox>) => {
      const r = b.w * 0.22; ctx.beginPath();
      ctx.moveTo(b.x + b.w * 0.18, b.y); ctx.lineTo(b.x + b.w * 0.82, b.y); ctx.quadraticCurveTo(b.x + b.w * 0.82, b.y + b.h * 0.1, b.x + b.w, b.y + b.h * 0.2);
      ctx.lineTo(b.x + b.w, b.y + b.h - r); ctx.quadraticCurveTo(b.x + b.w, b.y + b.h, b.x + b.w - r, b.y + b.h); ctx.lineTo(b.x + r, b.y + b.h); ctx.quadraticCurveTo(b.x, b.y + b.h, b.x, b.y + b.h - r);
      ctx.lineTo(b.x, b.y + b.h * 0.2); ctx.quadraticCurveTo(b.x + b.w * 0.18, b.y + b.h * 0.1, b.x + b.w * 0.18, b.y); ctx.closePath();
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      const total = counts.reduce((a, b) => a + b, 0) || 1;
      JARS.forEach((j, i) => {
        const b = jarBox(i);
        ctx.save(); ctx.translate(b.x + b.w / 2, b.floor); ctx.rotate(Math.sin(t * 0.008 + i) * wobble * 0.05); ctx.translate(-(b.x + b.w / 2), -b.floor);
        ctx.fillStyle = 'rgba(30,27,58,.12)'; ctx.beginPath(); ctx.ellipse(b.x + b.w / 2, b.floor + 6, b.w * 0.55, 8, 0, 0, Math.PI * 2); ctx.fill();
        jarPath(b); ctx.fillStyle = '#FFFFFF'; ctx.fill();
        // fill level: share of coins, eased
        const lvl = Math.min(0.92, 0.12 + (counts[i] / total) * 1.1);
        ctx.save(); jarPath(b); ctx.clip(); ctx.fillStyle = j.color; const top = b.y + b.h * (1 - lvl);
        ctx.beginPath(); ctx.moveTo(b.x, top); for (let x = 0; x <= b.w; x += 6) ctx.lineTo(b.x + x, top + Math.sin(x * 0.12 + t * 0.004) * 3); ctx.lineTo(b.x + b.w, b.y + b.h); ctx.lineTo(b.x, b.y + b.h); ctx.closePath(); ctx.fill();
        // stacked coins
        ctx.fillStyle = '#F9D65C'; ctx.strokeStyle = '#1E1B3A'; ctx.lineWidth = 1.5;
        for (let k = 0; k < Math.min(counts[i], 40); k++) { const cx = b.x + 14 + ((k * 23) % Math.max(1, b.w - 28)); const cy = b.y + b.h - 12 - Math.floor((k * 23) / Math.max(1, b.w - 28)) * 9; ctx.beginPath(); ctx.ellipse(cx, cy, 10, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
        ctx.restore();
        jarPath(b); ctx.lineWidth = 3; ctx.strokeStyle = '#1E1B3A'; ctx.stroke();
        ctx.fillStyle = '#1E1B3A'; ctx.fillRect(b.x + b.w * 0.14, b.y - 12, b.w * 0.72, 14);
        // label pill
        ctx.font = '700 12px "Space Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const label = `${j.name} ${Math.round((counts[i] / total) * 100)}%`; const lw = ctx.measureText(label).width + 18;
        ctx.fillStyle = '#1E1B3A'; ctx.beginPath(); ctx.roundRect(b.x + b.w / 2 - lw / 2, b.y + b.h * 0.42, lw, 24, 12); ctx.fill();
        ctx.fillStyle = '#FFF8EE'; ctx.fillText(label, b.x + b.w / 2, b.y + b.h * 0.42 + 12.5);
        ctx.restore();
      });
      for (const c of coins) {
        ctx.save(); ctx.translate(c.x, c.y); ctx.scale(Math.abs(Math.cos(c.spin)) * 0.7 + 0.3, 1);
        ctx.beginPath(); ctx.arc(0, 0, c.r, 0, Math.PI * 2); ctx.fillStyle = '#F9D65C'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1E1B3A'; ctx.stroke();
        ctx.fillStyle = '#1E1B3A'; ctx.font = `700 ${Math.round(c.r)}px "Fredoka", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('$', 0, 1); ctx.restore();
      }
      if (bird.x > -50) {
        const { x, y } = bird; const f = Math.sin(flap) * 6;
        ctx.save(); ctx.translate(x, y);
        ctx.fillStyle = '#6FA8F5'; ctx.strokeStyle = '#1E1B3A'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(0, 0, 22, 19, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#BDEFD5'; ctx.beginPath(); ctx.ellipse(-6, 4 + f * 0.3, 13, 8, -0.5 + f * 0.04, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(7, -6, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#1E1B3A'; ctx.beginPath(); ctx.arc(8.5, -5.5, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#F9D65C'; ctx.beginPath(); ctx.moveTo(18, -2); ctx.lineTo(28, 2); ctx.lineTo(18, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    };
    const physics = () => {
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i]; c.vy += 0.42; c.x += c.vx; c.y += c.vy; c.spin += 0.18;
        for (let j = 0; j < 3; j++) {
          const b = jarBox(j);
          if (c.x > b.x + b.w * 0.18 && c.x < b.x + b.w * 0.82 && c.y > b.y && c.y < b.y + 30 && c.vy > 0) { counts[j]++; coins.splice(i, 1); setHud({ counts: [...counts], score: score() }); break; }
          if (c.x > b.x - c.r && c.x < b.x + b.w + c.r && c.y > b.y + c.r && c.y < b.floor) { c.vx = c.x < b.x + b.w / 2 ? -Math.abs(c.vx) - 1.5 : Math.abs(c.vx) + 1.5; }
        }
        const floor = jarBox(0).floor;
        if (coins[i] === c && c.y > floor - c.r) { c.y = floor - c.r; c.vy *= -0.45; c.vx *= 0.8; if (Math.abs(c.vy) < 1) coins.splice(i, 1); }
        if (coins[i] === c && (c.x < -40 || c.x > w + 40)) coins.splice(i, 1);
      }
    };
    const step = (t: number) => {
      bird.x += (bird.tx - bird.x) * 0.16; bird.y += (bird.ty - bird.y) * 0.16; flap += down ? 0.9 : 0.25;
      if (down && t - lastDrop > 90) { drop(bird.x, bird.y + 16); lastDrop = t; }
      if (bird.tx < -50 && t - lastDrop > 1400) { const b = jarBox(Math.floor(Math.random() * 3)); drop(b.x + b.w * (0.3 + Math.random() * 0.4), -10); lastDrop = t; }
      const sy = window.scrollY; wobble = Math.min(1.5, wobble * 0.92 + Math.abs(sy - lastScroll) * 0.02); lastScroll = sy;
      physics(); draw(t); raf = requestAnimationFrame(step);
    };
    const local = (e: PointerEvent) => { const r = cv.getBoundingClientRect(); bird.tx = e.clientX - r.left; bird.ty = e.clientY - r.top; if (bird.x < -50) { bird.x = bird.tx; bird.y = bird.ty; } };
    const move = (e: PointerEvent) => { local(e); if (reduce) { bird.x = bird.tx; bird.y = bird.ty; draw(0); } };
    const press = (e: PointerEvent) => {
      local(e); down = true;
      if (reduce) { // no physics: drop straight into the jar under the cursor
        for (let j = 0; j < 3; j++) { const b = jarBox(j); if (bird.tx > b.x && bird.tx < b.x + b.w) { counts[j]++; setHud({ counts: [...counts], score: score() }); } }
        draw(0);
      }
    };
    const up = () => { down = false; };
    const leave = () => { bird.tx = -100; bird.ty = -100; bird.x = -100; down = false; };
    resize(); window.addEventListener('resize', resize);
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', press); window.addEventListener('pointerup', up); cv.addEventListener('pointerleave', leave);
    if (reduce) draw(0); else raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('pointerup', up); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerdown', press); cv.removeEventListener('pointerleave', leave); };
  }, []);
  const total = hud.counts.reduce((a, b) => a + b, 0) || 1;
  return (
    <>
      <canvas ref={ref} className="hero__canvas" aria-hidden="true" />
      <div className="hero__hud hud" aria-hidden="true">
        <span>COINS {total} · SPLIT {hud.counts.map((c) => Math.round((c / total) * 100)).join('/')}</span>
        <span>TARGET 50/30/20</span>
        <span className="hero__hud-hi">BALANCE SCORE {hud.score}/100</span>
      </div>
    </>
  );
}
