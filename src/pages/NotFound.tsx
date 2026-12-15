import { Link } from 'react-router-dom';
import { Button } from '../components/ui';

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center bg-paper px-4 text-center">
      <div>
        <p className="jp font-mincho text-7xl font-extrabold text-shu">迷子</p>
        <h1 className="mt-4 text-2xl font-extrabold">This page got lost</h1>
        <p className="mt-1 text-ink-2">We couldn't find what you were looking for.</p>
        <Link to="/" className="mt-6 inline-block">
          <Button>Back to LeJa</Button>
        </Link>
      </div>
    </div>
  );
}
