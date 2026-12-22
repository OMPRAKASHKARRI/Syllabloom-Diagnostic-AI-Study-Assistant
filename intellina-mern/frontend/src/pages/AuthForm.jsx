import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Sprout,
  Target,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { errorMessage } from '../api/client';
import { Field } from '../components/ui';

const benefits = [
  {
    icon: BookOpen,
    title: 'Know your syllabus',
    description: 'Turn course outlines into a clear topic map.',
  },
  {
    icon: Target,
    title: 'Find your focus',
    description: 'Discover where a little more practice matters.',
  },
  {
    icon: Check,
    title: 'Build momentum',
    description: 'Make a revision plan that fits your progress.',
  },
];

function Brand() {
  return (
    <Link
      to="/"
      aria-label="Syllabloom home"
      className="inline-flex w-fit items-center gap-3 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
    >
      <span className="grid size-11 place-items-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-sm">
        <Sprout size={24} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span className="font-landing text-xl font-bold tracking-tight text-white">Syllabloom</span>
    </Link>
  );
}

function InputIcon({ icon: Icon }) {
  return (
    <Icon
      className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
      size={18}
      aria-hidden="true"
    />
  );
}

export default function AuthForm({ mode }) {
  const isLogin = mode === 'login';
  const { user, login, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const loc = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  if (user) return <Navigate to={loc.state?.from || '/'} replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      if (isLogin) await login({ email: form.email, password: form.password });
      else await register(form);
      toast.success(isLogin ? 'Welcome back.' : 'Account created.');
      navigate(loc.state?.from || '/', { replace: true });
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };

  return (
    <main className="min-h-screen bg-[#F8FAFC] font-landing text-[#0F172A]">
      <div className="grid min-h-screen lg:grid-cols-2">
        <section className="relative isolate overflow-hidden bg-gradient-to-br from-[#0F766E] via-[#0D9488] to-[#115E59] px-6 py-7 text-white sm:px-10 lg:flex lg:min-h-screen lg:flex-col lg:justify-between lg:px-12 lg:py-10 xl:px-16">
          <div className="pointer-events-none absolute -right-20 top-20 -z-10 size-72 rounded-full bg-teal-200/20 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-28 -left-20 -z-10 size-80 rounded-full bg-cyan-100/15 blur-3xl" aria-hidden="true" />
          <Brand />

          <div className="relative mx-auto w-full max-w-2xl py-10 lg:py-12">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-teal-50 backdrop-blur-sm">
              <Sprout size={15} aria-hidden="true" />
              A clearer way to prepare
            </p>
            <h2 className="font-landing max-w-xl text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl xl:text-5xl">
              {isLogin ? 'Your next step starts here.' : 'Make every study session count.'}
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-teal-50/90 sm:text-base sm:leading-7">
              Bring your syllabus and study materials together. Syllabloom helps you understand what to learn, where to focus, and how to keep moving forward.
            </p>

            <div className="mt-8 grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              {benefits.map(({ icon: Icon, title, description }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm transition-colors hover:bg-white/15"
                >
                  <span className="mb-3 grid size-9 place-items-center rounded-xl bg-white/15 text-white">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <h3 className="font-landing text-sm font-semibold text-white">{title}</h3>
                  <p className="mt-1 text-xs leading-5 text-teal-50/80">{description}</p>
                </div>
              ))}
            </div>
          </div>

          <p className="hidden text-xs text-teal-50/70 lg:block">
            Syllabus · study material · past papers
          </p>
        </section>

        <section className="flex items-center justify-center px-5 py-10 sm:px-8 lg:px-10 lg:py-12">
          <div className="w-full max-w-[460px]">
            <Link
              to="/"
              className="mb-5 inline-flex items-center gap-2 rounded-lg text-sm font-medium text-slate-500 transition-colors hover:text-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-600"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Back to home
            </Link>

            <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-900/[0.06] sm:p-9">
              <div className="mb-7">
                <p className="mb-2 text-sm font-semibold text-teal-700">
                  {isLogin ? 'Welcome to Syllabloom' : 'Get started for free'}
                </p>
                <h1 className="font-landing text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">
                  {isLogin ? 'Welcome back' : 'Start your learning journey'}
                </h1>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {isLogin
                    ? 'Log in to pick up where you left off.'
                    : 'Create your account and start learning with more direction.'}
                </p>
              </div>

              {error && (
                <div
                  className="mb-5 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
                  role="alert"
                  aria-live="assertive"
                >
                  <AlertCircle className="mt-0.5 shrink-0 text-rose-600" size={18} aria-hidden="true" />
                  <p className="leading-5">{error}</p>
                </div>
              )}

              <form onSubmit={submit} className="space-y-5" aria-busy={busy}>
                {!isLogin && (
                  <Field label="Name">
                    <span className="relative mt-1 block">
                      <InputIcon icon={UserRound} />
                      <input
                        id="auth-name"
                        name="name"
                        className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#0D9488] focus:ring-4 focus:ring-teal-500/10"
                        placeholder="Your name"
                        required
                        value={form.name}
                        onChange={set('name')}
                        autoComplete="name"
                      />
                    </span>
                  </Field>
                )}

                <Field label="Email">
                  <span className="relative mt-1 block">
                    <InputIcon icon={Mail} />
                    <input
                      id="auth-email"
                      name="email"
                      className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#0D9488] focus:ring-4 focus:ring-teal-500/10"
                      type="email"
                      placeholder="you@example.com"
                      required
                      value={form.email}
                      onChange={set('email')}
                      autoComplete="email"
                    />
                  </span>
                </Field>

                <div>
                  <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700">
                    Password
                  </label>
                  <span className="relative mt-1 block">
                    <InputIcon icon={LockKeyhole} />
                    <input
                      id="auth-password"
                      name="password"
                      className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[#0D9488] focus:ring-4 focus:ring-teal-500/10"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      required
                      minLength={isLogin ? 1 : 8}
                      value={form.password}
                      onChange={set('password')}
                      autoComplete={isLogin ? 'current-password' : 'new-password'}
                      aria-describedby={!isLogin ? 'auth-password-hint' : undefined}
                    />
                    <button
                      type="button"
                      className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-600"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                    >
                      {showPassword
                        ? <EyeOff size={17} aria-hidden="true" />
                        : <Eye size={17} aria-hidden="true" />}
                    </button>
                  </span>
                  {!isLogin && (
                    <p id="auth-password-hint" className="mt-1 text-xs text-slate-500">
                      Use at least 8 characters.
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0D9488] px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-teal-900/10 transition-all hover:-translate-y-0.5 hover:bg-[#0F766E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {busy ? (
                    <>
                      <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
                      {isLogin ? 'Signing in…' : 'Creating account…'}
                    </>
                  ) : (
                    <>
                      {isLogin ? 'Log in' : 'Create account'}
                      <ArrowRight size={17} aria-hidden="true" />
                    </>
                  )}
                </button>
                {busy && (
                  <span className="sr-only" role="status">
                    {isLogin ? 'Signing in' : 'Creating your account'}
                  </span>
                )}
              </form>

              <p className="mt-6 text-center text-sm text-slate-500">
                {isLogin ? 'New to Syllabloom? ' : 'Already have an account? '}
                <Link
                  className="rounded-sm font-semibold text-teal-700 transition-colors hover:text-teal-900 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                  to={isLogin ? '/register' : '/login'}
                >
                  {isLogin ? 'Create an account' : 'Log in'}
                </Link>
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
