import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CalendarCheck,
  ChevronRight,
  ClipboardCheck,
  FileSearch,
  Files,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Sprout,
  Upload,
  UserRound,
  X,
  Radar,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const GROUPS = [
  {
    title: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/documents', label: 'Document Library', icon: Files, end: true },
      { to: '/documents/upload', label: 'Upload Documents', icon: Upload },
      { to: '/topic-map', label: 'Topic Map', icon: Network },
      { to: '/past-papers', label: 'Past Paper Analysis', icon: FileSearch },
    ],
  },
  {
    title: 'Learning Tools',
    items: [
      { to: '/tutor', label: 'AI Tutor', icon: MessageSquare },
      { to: '/quiz', label: 'Diagnostic Quiz', icon: ClipboardCheck },
      { to: '/gap-report', label: 'Learning Gap Report', icon: Radar },
      { to: '/revision', label: 'Revision Planner', icon: CalendarCheck },
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
];

const ROUTES = [
  { path: /^\/dashboard$/, section: 'Workspace', label: 'Dashboard' },
  { path: /^\/documents\/upload$/, section: 'Workspace', label: 'Upload Documents' },
  { path: /^\/documents$/, section: 'Workspace', label: 'Document Library' },
  { path: /^\/topic-map$/, section: 'Workspace', label: 'Topic Map' },
  { path: /^\/past-papers$/, section: 'Workspace', label: 'Past Paper Analysis' },
  { path: /^\/tutor$/, section: 'Learning Tools', label: 'AI Tutor' },
  { path: /^\/quiz\/results\/[^/]+$/, section: 'Learning Tools', label: 'Quiz Results' },
  { path: /^\/quiz\/[^/]+$/, section: 'Learning Tools', label: 'Quiz Session' },
  { path: /^\/quiz$/, section: 'Learning Tools', label: 'Diagnostic Quiz' },
  { path: /^\/gap-report(?:\/[^/]+)?$/, section: 'Learning Tools', label: 'Learning Gap Report' },
  { path: /^\/revision$/, section: 'Learning Tools', label: 'Revision Planner' },
  { path: /^\/analytics$/, section: 'Learning Tools', label: 'Analytics' },
  { path: /^\/profile$/, section: 'Account', label: 'Profile' },
];

function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function tooltipId(label) {
  return `navigation-tooltip-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}

function useAccessibleTooltip(label) {
  const [position, setPosition] = useState(null);
  const id = label ? tooltipId(label) : undefined;

  const show = (event) => {
    if (!label) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const sidebarRight = event.currentTarget.closest('#app-sidebar')?.getBoundingClientRect().right || rect.right;
    setPosition({
      left: Math.max(8, Math.min(sidebarRight + 10, window.innerWidth - 228)),
      top: Math.max(24, Math.min(rect.top + rect.height / 2, window.innerHeight - 24)),
    });
  };
  const hide = (event) => {
    if (document.activeElement !== event.currentTarget) setPosition(null);
  };
  const blur = () => setPosition(null);

  useEffect(() => {
    if (!position) return undefined;
    const clear = () => setPosition(null);
    window.addEventListener('scroll', clear, true);
    window.addEventListener('resize', clear);
    return () => {
      window.removeEventListener('scroll', clear, true);
      window.removeEventListener('resize', clear);
    };
  }, [position]);

  const tooltip = label && position
    ? createPortal(
      <span
        id={id}
        role="tooltip"
        className="pointer-events-none fixed z-[100] max-w-[220px] -translate-y-1/2 break-words rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg"
        style={{ left: position.left, top: position.top }}
      >
        {label}
      </span>,
      document.body,
    )
    : null;

  return {
    id,
    tooltip,
    handlers: label
      ? { onMouseEnter: show, onMouseLeave: hide, onFocus: show, onBlur: blur }
      : {},
  };
}

function Brand({ collapsed = false }) {
  const tooltip = useAccessibleTooltip(collapsed ? 'Syllabloom dashboard' : null);
  return (
    <>
      <Link
        to="/dashboard"
        aria-label="Syllabloom dashboard"
        title={collapsed ? 'Syllabloom dashboard' : undefined}
        aria-describedby={tooltip.id}
        className={`relative inline-flex min-w-0 items-center rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
          collapsed ? 'justify-center' : 'gap-3'
        }`}
        {...tooltip.handlers}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-teal-50 text-[#0D9488] ring-1 ring-teal-100">
          <Sprout size={22} strokeWidth={2.2} aria-hidden="true" />
        </span>
        {!collapsed && (
          <span className="font-landing text-lg font-bold tracking-tight text-[#0F172A]">
            Syllabloom
          </span>
        )}
      </Link>
      {tooltip.tooltip}
    </>
  );
}

function Avatar({ name, small = false }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full border border-teal-100 bg-teal-50 font-semibold text-[#0D9488] ${
        small ? 'size-9 text-xs' : 'size-10 text-sm'
      }`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}

function NavigationLink({ to, label, icon: Icon, end, collapsed, onNavigate }) {
  const tooltip = useAccessibleTooltip(collapsed ? label : null);
  return (
    <>
      <NavLink
        to={to}
        end={end}
        onClick={onNavigate}
        title={collapsed ? label : undefined}
        aria-label={collapsed ? label : undefined}
        aria-describedby={tooltip.id}
        className={({ isActive }) => `relative flex min-h-11 items-center rounded-xl text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
          collapsed ? 'justify-center px-2' : 'gap-3 px-3'
        } ${
          isActive
            ? 'bg-teal-50 font-semibold text-[#0F766E]'
            : 'text-[#64748B] hover:bg-slate-50 hover:text-[#0F172A]'
        }`}
        {...tooltip.handlers}
      >
        <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
        {!collapsed && <span className="truncate">{label}</span>}
      </NavLink>
      {tooltip.tooltip}
    </>
  );
}

function SidebarNavigation({ collapsed, onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const name = user?.name?.trim() || 'Account';
  const profileTooltip = useAccessibleTooltip(collapsed ? `Profile: ${name}` : null);
  const logoutTooltip = useAccessibleTooltip(collapsed ? 'Log out' : null);

  const handleLogout = async () => {
    await logout();
    onNavigate?.();
    navigate('/login');
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-4" aria-label="Primary">
        <div className="space-y-5">
          {GROUPS.map((group) => (
            <section key={group.title} aria-label={group.title}>
              <h2 className={`mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400 ${
                collapsed ? 'sr-only' : ''
              }`}>
                {group.title}
              </h2>
              <div className="space-y-1">
                {group.items.map(({ to, label, icon, end }) => (
                  <NavigationLink
                    key={to}
                    to={to}
                    label={label}
                    icon={icon}
                    end={end}
                    collapsed={collapsed}
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </nav>

      <div className="border-t border-slate-100 p-3">
        <NavLink
          to="/profile"
          onClick={onNavigate}
          title={collapsed ? `Profile: ${name}` : undefined}
          aria-label={collapsed ? `Profile: ${name}` : undefined}
          aria-describedby={profileTooltip.id}
          className={({ isActive }) => `relative flex min-h-12 items-center rounded-xl transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
            collapsed ? 'justify-center px-2' : 'gap-3 px-2'
          } ${
            isActive
              ? 'bg-teal-50 text-[#0F766E]'
              : 'text-[#334155] hover:bg-slate-50'
          }`}
          {...profileTooltip.handlers}
        >
          <Avatar name={name} small />
          {!collapsed && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-[#0F172A]">{name}</span>
              <span className="block text-xs text-[#64748B]">Profile</span>
            </span>
          )}
        </NavLink>
        {profileTooltip.tooltip}

        <button
          type="button"
          onClick={handleLogout}
          title={collapsed ? 'Log out' : undefined}
          aria-label={collapsed ? 'Log out' : undefined}
          aria-describedby={logoutTooltip.id}
          className={`relative mt-1 flex min-h-11 w-full items-center rounded-xl text-sm text-[#64748B] transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 ${
            collapsed ? 'justify-center px-2' : 'gap-3 px-3'
          }`}
          {...logoutTooltip.handlers}
        >
          <LogOut size={18} strokeWidth={1.9} aria-hidden="true" />
          {!collapsed && <span>Log out</span>}
        </button>
        {logoutTooltip.tooltip}
      </div>
    </div>
  );
}

function Breadcrumbs({ pathname }) {
  const route = ROUTES.find(({ path }) => path.test(pathname)) || {
    section: 'Workspace',
    label: 'Dashboard',
  };

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-2 text-sm">
      <span className="shrink-0 text-slate-400">{route.section}</span>
      <ChevronRight size={15} className="shrink-0 text-slate-300" aria-hidden="true" />
      <span className="truncate font-semibold text-[#0F172A]" aria-current="page">
        {route.label}
      </span>
    </nav>
  );
}

function ProfileControl({ user }) {
  const name = user?.name?.trim() || 'Account';
  return (
    <Link
      to="/profile"
      aria-label={`View profile for ${name}`}
      className="inline-flex shrink-0 items-center gap-2.5 rounded-xl p-1.5 transition-colors hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
    >
      <Avatar name={name} small />
      <span className="hidden max-w-36 truncate text-sm font-medium text-[#334155] sm:block">
        {name}
      </span>
    </Link>
  );
}

function Sidebar({ collapsed, mobile = false, onNavigate, closeButtonRef }) {
  return (
    <div className="flex h-full flex-col bg-white">
      <div className={`flex h-[68px] shrink-0 items-center border-b border-slate-100 ${
        collapsed ? 'justify-center px-3' : 'justify-between px-5'
      }`}>
        <Brand collapsed={collapsed} />
        {mobile && (
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onNavigate}
            aria-label="Close navigation menu"
            className="grid size-9 place-items-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
          >
            <X size={19} aria-hidden="true" />
          </button>
        )}
      </div>
      <SidebarNavigation collapsed={collapsed} onNavigate={onNavigate} />
    </div>
  );
}

export default function AppLayout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const closeButtonRef = useRef(null);
  const drawerRef = useRef(null);

  useEffect(() => {
    if (!mobileOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !drawerRef.current) return;

      const focusable = [...drawerRef.current.querySelectorAll('a[href], button:not([disabled])')];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      menuButtonRef.current?.focus();
    };
  }, [mobileOpen]);

  return (
    <div className={`min-h-screen min-w-0 bg-[#F8FAFC] font-landing text-[#64748B] transition-[grid-template-columns] duration-200 ease-out lg:grid ${
      collapsed
        ? 'lg:grid-cols-[72px_minmax(0,1fr)]'
        : 'lg:grid-cols-[260px_minmax(0,1fr)]'
    }`}>
      <aside
        id="app-sidebar"
        className="sticky top-0 hidden h-screen min-w-0 self-start border-r border-slate-200 bg-white lg:flex lg:flex-col"
      >
        <Sidebar collapsed={collapsed} />
      </aside>

      <div className="min-h-screen min-w-0">
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
          <div className="mx-auto flex min-h-16 max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2 sm:px-6 lg:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setCollapsed((value) => !value)}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-expanded={!collapsed}
                aria-controls="app-sidebar"
                className="hidden size-9 shrink-0 place-items-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 lg:grid"
              >
                {collapsed
                  ? <PanelLeftOpen size={19} aria-hidden="true" />
                  : <PanelLeftClose size={19} aria-hidden="true" />}
              </button>
              <button
                ref={menuButtonRef}
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={mobileOpen}
                aria-controls="mobile-sidebar-dialog"
                className="grid size-9 shrink-0 place-items-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 lg:hidden"
              >
                <Menu size={20} aria-hidden="true" />
              </button>

              <div className="lg:hidden">
                <Brand />
              </div>
              <div className="hidden min-w-0 sm:block">
                <Breadcrumbs pathname={pathname} />
              </div>
            </div>

            <ProfileControl user={user} />

            <div className="basis-full pl-1 sm:hidden">
              <Breadcrumbs pathname={pathname} />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-[1440px] px-4 py-6 font-landing text-[#64748B] sm:px-6 lg:px-8 lg:py-8 [&_h1]:font-landing [&_h1]:text-[#0F172A] [&_h2]:font-landing [&_h2]:text-[#0F172A] [&_h3]:font-landing [&_h3]:text-[#0F172A]">
          <Outlet />
        </main>
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 cursor-default bg-slate-900/35 backdrop-blur-[2px]"
          />
          <aside
            ref={drawerRef}
            id="mobile-sidebar-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Main navigation"
            className="absolute inset-y-0 left-0 w-[min(20rem,85vw)] shadow-2xl"
          >
            <Sidebar
              collapsed={false}
              mobile
              onNavigate={() => setMobileOpen(false)}
              closeButtonRef={closeButtonRef}
            />
          </aside>
        </div>
      )}
    </div>
  );
}
