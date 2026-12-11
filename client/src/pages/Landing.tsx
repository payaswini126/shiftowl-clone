import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HeroJars } from '../components/HeroJars';
import { Footer } from '../components/Footer';
import { CountUp, Marquee, Reveal, TextEffect, Tilt, useMagnetic } from '../motion';
import { money } from '../api';

function SplitCalc() {
  const [pay, setPay] = useState(4200);
  const parts = [{ n: 'Needs', p: 50, c: 'mint', e: '🏠', d: 'rent, groceries, bills, getting to work' }, { n: 'Wants', p: 30, c: 'pink', e: '🍜', d: 'eating out, shopping, fun, trips' }, { n: 'Savings', p: 20, c: 'yellow', e: '🪺', d: 'emergency fund, goals, investing' }];
  return (
    <div className="split-calc">
      <label className="split-calc__in">Monthly take-home pay <output>{money(pay * 100)}</output>
        <input type="range" min={1000} max={12000} step={100} value={pay} onChange={(e) => setPay(+e.target.value)} />
      </label>
      <div className="split-calc__jars">
        {parts.map((x) => (
          <div key={x.n} className={`jar-card tile--${x.c}`} style={{ flexGrow: x.p }}>
            <span className="jar-card__e" aria-hidden="true">{x.e}</span>
            <span className="hud">{x.n} · {x.p}%</span>
            <strong className="jar-card__n">{money(pay * x.p)}</strong>
            <span className="jar-card__d">{x.d}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const EXAMPLES = [['12.50 coffee at blue bottle', '☕ Eating out · $12.50'], ['uber 18 yesterday', '🚌 Transport · $18.00 · yesterday'], ['+2100 paycheck', '💰 Income · $2,100.00'], ['whole foods 64.20', '🥦 Groceries · $64.20']];
function TypingPhone() {
  const [i, setI] = useState(0); const [n, setN] = useState(0);
  useEffect(() => {
    const full = EXAMPLES[i][0];
    const t = setTimeout(() => { if (n < full.length) setN(n + 1); else { setN(0); setI((i + 1) % EXAMPLES.length); } }, n < full.length ? 70 : 1800);
    return () => clearTimeout(t);
  }, [i, n]);
  const typed = EXAMPLES[i][0].slice(0, n); const done = n === EXAMPLES[i][0].length;
  return (
    <div className="phone" aria-hidden="true">
      <div className="phone__notch" />
      <p className="hud">TODAY · SAFE TO SPEND</p>
      <p className="phone__big">$58<span>/day</span></p>
      <div className="phone__input">{typed}<span className="caret" /></div>
      <div className={`phone__chip ${done ? 'is-on' : ''}`}>{EXAMPLES[i][1]}</div>
      <ul className="phone__list"><li><span>🥦 Trader Joe's</span><b>−$46.10</b></li><li><span>☕ Coffee</span><b>−$5.40</b></li><li><span>💰 Paycheck</span><b className="pos">+$2,100</b></li></ul>
    </div>
  );
}

export function Landing() {
  const cta = useMagnetic<HTMLAnchorElement>(0.25);
  useEffect(() => { document.title = 'Budgie: Simple 50/30/20 Budget Tracker (ShiftOwl Clone)'; }, []);
  return (
    <main id="main">
      <section className="hero">
        <HeroJars />
        <div className="hero__copy">
          <p className="hud hero__tag">2026 EDITION · PROJECT NO.022 · POCKET MONEY LAB</p>
          <h1 className="hero__h1"><TextEffect text="Budgeting," /> <TextEffect text="minus the" delay={0.15} /> <span className="serif">homework.</span></h1>
          <p className="hero__lede">Budgie splits your take-home pay 50/30/20 into needs, wants and savings, logs a purchase from one line of text and tells you what's safe to spend today. No settings maze, no chart soup.</p>
          <div className="hero__ctas">
            <Link ref={cta} to="/app" className="btn btn--ink">Open the demo budget <span aria-hidden="true">↗</span></Link>
            <a href="#jars" className="btn btn--ghost">How it works</a>
          </div>
          <ol className="hud hero__directions" aria-label="How to play with the jars">
            <li>1. Move: the budgie follows you</li><li>2. Press or drag to drop coins</li><li>3. Fill the jars 50/30/20</li>
          </ol>
        </div>
        <span className="sticker sticker--pink" aria-hidden="true">🪺 20% saved, on autopilot</span>
        <span className="sticker sticker--sky" aria-hidden="true">🔥 12-day streak</span>
        <a href="#jars" className="hud hero__scroll">SCROLL TO CONTINUE <span aria-hidden="true">↓</span></a>
      </section>

      <Marquee className="marquee--pink" items={['50/30/20 by default', 'Your own split when you want it', 'One-line quick add', 'Safe to spend today', 'Savings goals', 'Export to Excel', 'Streaks and badges', 'No sign-up demo']} />

      <section id="jars" className="section">
        <Reveal><p className="hud">01 · THREE JARS</p></Reveal>
        <Reveal delay={80}><h2 className="h2">Half for <span className="serif">needs.</span> A third for wants. The rest is yours to keep.</h2></Reveal>
        <Reveal delay={140}><p className="lede">The 50/30/20 rule, popularised by Elizabeth Warren and Amelia Warren Tyagi in <cite>All Your Worth</cite>, is the starting point. Slide your pay and see the jars. Want 55/25/20, or a fourth jar for giving? Make your own split in a minute.</p></Reveal>
        <Reveal variant="pop" delay={100}><SplitCalc /></Reveal>
      </section>

      <section id="log" className="section logit">
        <div className="logit__copy">
          <Reveal><p className="hud">02 · LOG IT IN ONE LINE</p></Reveal>
          <Reveal delay={80}><h2 className="h2">Type it like a <span className="serif">text</span> to yourself.</h2></Reveal>
          <Reveal delay={140}><p className="lede">"12.50 coffee", "uber 18 yesterday", "+2100 paycheck". Budgie reads the amount, the date and the category, and files it in the right jar. The home screen then shows what's safe to spend per day for the rest of the month.</p></Reveal>
        </div>
        <Reveal variant="rise" className="logit__phone"><TypingPhone /></Reveal>
      </section>

      <section id="goals" className="section">
        <Reveal><p className="hud">03 · EVERYTHING ELSE, KEPT SIMPLE</p></Reveal>
        <Reveal delay={80}><h2 className="h2">Small app. <span className="serif">Real</span> features.</h2></Reveal>
        <div className="bento">
          <Reveal variant="rise" className="tile tile--yellow tile--wide"><Tilt className="tile__in"><span className="tile__e" aria-hidden="true">🎯</span><h3>Savings goals</h3><p>Set a target and a date. Budgie shows how much to put away each month to get there, and every deposit counts toward your savings jar.</p></Tilt></Reveal>
          <Reveal variant="rise" delay={80} className="tile tile--sky"><Tilt className="tile__in"><span className="tile__e" aria-hidden="true">📊</span><h3>Export to Excel</h3><p>A real .xlsx with your transactions and the month's budget, or a CSV.</p></Tilt></Reveal>
          <Reveal variant="rise" delay={40} className="tile tile--mint"><Tilt className="tile__in"><span className="tile__e" aria-hidden="true">🧾</span><h3>History by date</h3><p>Every transaction grouped by day, filter by jar, search by note.</p></Tilt></Reveal>
          <Reveal variant="rise" delay={120} className="tile tile--pink"><Tilt className="tile__in"><span className="tile__e" aria-hidden="true">🔥</span><h3>Rewarding</h3><p>Logging streaks and badges for staying in budget and saving 20%.</p></Tilt></Reveal>
          <Reveal variant="rise" delay={160} className="tile tile--lilac"><Tilt className="tile__in"><span className="tile__e" aria-hidden="true">🧩</span><h3>Your own split</h3><p>Up to six jars, any names, any percentages that add to 100.</p></Tilt></Reveal>
        </div>
      </section>

      <section className="section stats">
        {[{ n: 50, s: '%', l: 'needs', c: 'mint' }, { n: 30, s: '%', l: 'wants', c: 'pink' }, { n: 20, s: '%', l: 'savings', c: 'yellow' }, { n: 1, s: ' line', l: 'to log a purchase', c: 'sky' }].map((k, i) => (
          <Reveal key={k.l} delay={i * 90} variant="pop" className={`kpi tile--${k.c}`}><span className="kpi__n"><CountUp to={k.n} suffix={k.s} /></span><span className="kpi__l">{k.l}</span></Reveal>
        ))}
      </section>

      <section className="cta">
        <Reveal variant="wipe" className="cta__band">
          <h2 className="h2">Give every dollar a <span className="serif">nest.</span></h2>
          <p>Three months of sample spending, three goals and a 50/30/20 plan are already loaded. No sign-up, no bank login.</p>
          <Link to="/app" className="btn btn--ink">Open the demo budget <span aria-hidden="true">↗</span></Link>
        </Reveal>
      </section>
      <Footer />
    </main>
  );
}
