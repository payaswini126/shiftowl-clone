import { useEffect } from 'react';
import { Link } from 'react-router-dom';

export function NotFound() {
  useEffect(() => {
    document.title = 'Page not found · Budgie';
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m);
    return () => { m.remove(); };
  }, []);
  return (
    <main id="main" className="notfound">
      <p className="hud">404 · THIS JAR IS EMPTY</p>
      <h1 className="h2">Nothing in this <span className="serif">nest.</span></h1>
      <p>The page you were looking for doesn't exist. Your money is safe, though.</p>
      <Link to="/" className="btn btn--ink">Back to Budgie</Link>
    </main>
  );
}
