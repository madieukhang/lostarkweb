import { Plus } from 'lucide-react';
import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import AddToListModal from './AddToListModal';
import BrandLogo from './BrandLogo';

export default function Navbar() {
  const [addOpen, setAddOpen] = useState(false);

  const linkClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm transition ${isActive ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-white'}`;

  return (
    <>
      <nav className="fixed inset-x-0 top-0 z-20 border-b border-zinc-800/80 bg-zinc-950/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <NavLink
            to="/"
            aria-label="LA General Home"
            className="inline-flex items-center rounded-lg transition hover:opacity-90"
          >
            <BrandLogo />
          </NavLink>
          <div className="flex items-center gap-2">
            <NavLink to="/" className={linkClass}>
              Home
            </NavLink>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-medium text-white shadow transition hover:bg-violet-500 sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Add to List</span>
            </button>
          </div>
        </div>
      </nav>
      <AddToListModal open={addOpen} onClose={() => setAddOpen(false)} />
    </>
  );
}
