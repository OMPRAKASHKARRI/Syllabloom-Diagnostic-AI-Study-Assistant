import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { errorMessage } from '../api/client';
import { Button, Field } from '../components/ui';

export default function AuthForm({ mode }) {
  const isLogin = mode === 'login';
  const { user, login, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const loc = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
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
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-ink-900 p-12 text-white lg:flex">
        <span className="font-serif text-2xl font-bold">Intellina</span>
        <div>
          <h2 className="max-w-md font-serif text-4xl font-semibold leading-tight">Know which topics will cost you marks before the exam does.</h2>
          <p className="mt-4 max-w-md text-ink-300">Upload your syllabus, notes and past papers. Intellina maps the topics, tests you, and plans your revision around what you actually got wrong.</p>
        </div>
        <p className="text-sm text-ink-400">Syllabus · study material · past papers</p>
      </div>
      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <h1 className="text-2xl font-semibold">{isLogin ? 'Log in' : 'Create your account'}</h1>
          {error && <p className="rounded-md bg-weak-50 p-3 text-sm text-weak-700" role="alert">{error}</p>}
          {!isLogin && <Field label="Name"><input className="field" required value={form.name} onChange={set('name')} autoComplete="name" /></Field>}
          <Field label="Email"><input className="field" type="email" required value={form.email} onChange={set('email')} autoComplete="email" /></Field>
          <Field label="Password" hint={isLogin ? undefined : 'At least 8 characters'}>
            <input className="field" type="password" required minLength={isLogin ? 1 : 8} value={form.password} onChange={set('password')} autoComplete={isLogin ? 'current-password' : 'new-password'} />
          </Field>
          <Button type="submit" loading={busy} className="w-full">{isLogin ? 'Log in' : 'Create account'}</Button>
          <p className="text-center text-sm text-ink-500">
            {isLogin ? 'New here? ' : 'Already registered? '}
            <Link className="font-medium text-brand underline" to={isLogin ? '/register' : '/login'}>{isLogin ? 'Create an account' : 'Log in'}</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
