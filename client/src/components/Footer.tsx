import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <div>
          <Link to="/" className="nav__brand" aria-label="Budgie home"><Logo /> <span>Budgie</span></Link>
          <p className="footer__note">Inspired by <a href="http://shiftowl.site/" rel="noopener">ShiftOwl</a>, found on <a href="https://betalist.com/startups/shiftowl" rel="noopener">BetaList</a>. An educational clone with original code and copy. Not affiliated.</p>
        </div>
        <div className="footer__links">
          <Link to="/app">My budget</Link><Link to="/app/transactions">Spending</Link><Link to="/app/goals">Goals</Link>
          <a href="https://github.com/payaswini126/shiftowl-clone" rel="noopener">Source on GitHub</a>
          <a href="https://payaswini-portfolio-seven.vercel.app/" rel="noopener">Built by Payaswini N</a>
        </div>
      </div>
      <p className="hud footer__hud">BUDGIE · 2026 EDITION · CLONE NO.22 · TWEET LESS, SAVE MORE</p>
    </footer>
  );
}
