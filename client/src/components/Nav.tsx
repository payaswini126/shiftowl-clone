import { Link, NavLink, useLocation } from 'react-router-dom';
import { Logo } from './Logo';
import { useMagnetic, useScrolled } from '../motion';

export function Nav() {
  const small = useScrolled();
  const inApp = useLocation().pathname.startsWith('/app');
  const cta = useMagnetic<HTMLAnchorElement>(0.2);
  return (
    <header className={`nav ${small || inApp ? 'nav--small' : ''} ${inApp ? 'nav--app' : ''}`}>
      <nav className="nav__inner" aria-label="Main">
        <Link to="/" className="nav__brand" aria-label="Budgie home"><Logo /> <span>Budgie</span></Link>
        {!inApp ? (
          <ul className="nav__links"><li><a href="#jars">50/30/20</a></li><li><a href="#log">Log it</a></li><li><a href="#goals">Goals</a></li></ul>
        ) : (
          <ul className="nav__links">
            <li><NavLink to="/app" end>Home</NavLink></li><li><NavLink to="/app/transactions">Spending</NavLink></li><li><NavLink to="/app/budget">Budget</NavLink></li><li><NavLink to="/app/goals">Goals</NavLink></li>
          </ul>
        )}
        {!inApp && <Link ref={cta} to="/app" className="btn btn--ink nav__cta">Open my budget <span aria-hidden="true">↗</span></Link>}
      </nav>
    </header>
  );
}
