import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Files, Upload, Network, FileSearch, MessageSquare, ClipboardCheck, Radar, CalendarCheck, BarChart3, User, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const GROUPS = [
  { title: 'Material', items: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/documents', label: 'Document library', icon: Files },
    { to: '/documents/upload', label: 'Upload', icon: Upload },
    { to: '/topic-map', label: 'Topic map', icon: Network },
    { to: '/past-papers', label: 'Past papers', icon: FileSearch },
    { to: '/tutor', label: 'Study assistant', icon: MessageSquare },
  ] },
  { title: 'Practice', items: [
    { to: '/quiz', label: 'Quizzes', icon: ClipboardCheck },
    { to: '/gap-report', label: 'Gap report', icon: Radar },
    { to: '/revision', label: 'Revision planner', icon: CalendarCheck },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  ] },
];

function Nav({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const link = ({ isActive }) => `flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${isActive ? 'bg-white/10 font-medium text-white' : 'text-ink-300 hover:bg-white/5 hover:text-white'}`;
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 py-5">
        <span className="font-serif text-xl font-bold text-white">Intellina</span>
        <p className="text-xs text-ink-400">Find what to study next</p>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3" aria-label="Main">
        {GROUPS.map((g) => (
          <div key={g.title}>
            <p className="mb-1 px-3 text-xs text-ink-400">{g.title}</p>
            {g.items.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={link} onClick={onNavigate}><Icon size={17} aria-hidden />{label}</NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <NavLink to="/profile" className={link} onClick={onNavigate}><User size={17} aria-hidden /><span className="truncate">{user?.name}</span></NavLink>
        <button onClick={async () => { await logout(); navigate('/login'); }} className="mt-1 flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-ink-300 hover:bg-white/5 hover:text-white">
          <LogOut size={17} aria-hidden /> Log out
        </button>
      </div>
    </div>
  );
}

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-60 shrink-0 bg-ink-900 lg:block"><div className="sticky top-0 h-screen"><Nav /></div></aside>
      <div className="flex items-center justify-between bg-ink-900 px-4 py-3 lg:hidden">
        <span className="font-serif text-lg font-bold text-white">Intellina</span>
        <button onClick={() => setOpen(true)} className="text-white" aria-label="Open menu"><Menu /></button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-64 bg-ink-900">
            <button onClick={() => setOpen(false)} className="absolute right-3 top-4 text-white" aria-label="Close menu"><X size={20} /></button>
            <Nav onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:py-8"><div className="mx-auto max-w-6xl"><Outlet /></div></main>
    </div>
  );
}
