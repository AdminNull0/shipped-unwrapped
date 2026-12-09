import { useEffect } from 'react';
import { Shell } from './components/Shell';
import { usePath } from './router';
import { Landing } from './pages/Landing';
import { Story } from './pages/Story';
import { Board } from './pages/Board';
import { CrewNew, CrewView } from './pages/Crew';
import { How } from './pages/How';

function route(path: string) {
  const story = path.match(/^\/s\/([A-Za-z0-9-]{1,39})\/?$/);
  if (story) return { title: `${story[1]} · Shipped`, el: <Story handle={story[1]} /> };
  const crew = path.match(/^\/crew\/([a-z0-9-]{3,48})\/?$/);
  if (crew) return { title: 'Crew manifest · Shipped', el: <CrewView slug={crew[1]} /> };
  if (path === '/crew' || path === '/crew/') return { title: 'Assemble a crew · Shipped', el: <CrewNew /> };
  if (path === '/board' || path === '/board/') return { title: 'Board · Shipped', el: <Board /> };
  if (path === '/how' || path === '/how/') return { title: 'How it works · Shipped', el: <How /> };
  if (path === '/') return { title: 'Shipped: your year in code, ranked against everyone who shipped', el: <Landing /> };
  return {
    title: 'Not found · Shipped',
    el: (
      <div className="page mt-l">
        <div className="notice"><h2>Lost at sea</h2><p className="muted">That page is not on the manifest.</p></div>
      </div>
    ),
  };
}

export function App() {
  const path = usePath();
  const r = route(path);
  useEffect(() => { document.title = r.title; }, [r.title]);
  return <Shell path={path}>{r.el}</Shell>;
}
