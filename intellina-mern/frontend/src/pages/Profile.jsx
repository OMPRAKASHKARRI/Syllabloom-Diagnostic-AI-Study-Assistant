import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { authApi } from '../api';
import { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fmtDate } from '../utils/format';

const PANEL = 'rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6';

function Feedback({ type, children }) {
  if (!children) return null;
  const success = type === 'success';
  return (
    <div className={`flex items-start gap-2.5 rounded-xl border p-3 text-sm leading-5 ${success ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`} role={success ? 'status' : 'alert'} aria-live={success ? 'polite' : 'assertive'}>
      {success ? <CheckCircle2 size={17} className="mt-0.5 shrink-0" aria-hidden="true" /> : <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />}
      <p className="min-w-0 break-words">{children}</p>
    </div>
  );
}

function PasswordField({ id, label, value, onChange, autoComplete, visible, onToggle, required = true, hint }) {
  const Icon = visible ? EyeOff : Eye;
  return (
    <label htmlFor={id} className="block text-sm">
      <span className="mb-1.5 block font-medium text-slate-700">{label}</span>
      <span className="relative block">
        <KeyRound size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          id={id}
          name={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          required={required}
          autoComplete={autoComplete}
          className="min-h-12 w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-teal-600 focus:ring-4 focus:ring-teal-500/10"
        />
        <button type="button" onClick={onToggle} aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} aria-pressed={visible} className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700">
          <Icon size={17} aria-hidden="true" />
        </button>
      </span>
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export default function Profile() {
  const { user, setUser, logout, acceptToken } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState(user.name || '');
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showPasswords, setShowPasswords] = useState({ current: false, new: false, confirm: false });
  const [busy, setBusy] = useState('');
  const [profileError, setProfileError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  const saveName = async (event) => {
    event.preventDefault();
    setBusy('name');
    setProfileError('');
    try {
      const response = await authApi.updateProfile({ name });
      setUser(response.user);
      toast.success('Profile updated');
    } catch (requestError) {
      setProfileError(errorMessage(requestError));
    } finally {
      setBusy('');
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');
    if (password.newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (password.newPassword !== password.confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setBusy('password');
    try {
      const response = await authApi.updateProfile({
        currentPassword: password.currentPassword,
        newPassword: password.newPassword,
      });
      if (response.token) acceptToken(response.token);
      setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordSuccess('Password changed successfully. Other devices were signed out.');
      toast.success('Password changed. Other devices were signed out.');
    } catch (requestError) {
      setPasswordError(errorMessage(requestError));
    } finally {
      setBusy('');
    }
  };

  const signOut = async () => {
    setBusy('logout');
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setBusy('');
    }
  };

  const toggleVisibility = (field) => setShowPasswords((current) => ({ ...current, [field]: !current[field] }));

  return (
    <div className="min-w-0 max-w-4xl space-y-6 font-landing">
      <header>
        <p className="mb-2 text-sm font-semibold text-teal-700">Your account</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[#0F172A] sm:text-4xl">Profile</h1>
        <p className="mt-2 text-sm leading-6 text-[#64748B]">Manage your personal information, account security, and sign-in session.</p>
      </header>

      <section className={PANEL}>
        <div className="mb-5 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-teal-50 text-teal-700"><UserRound size={20} aria-hidden="true" /></span>
          <div><h2 className="text-lg font-semibold text-[#0F172A]">Personal information</h2><p className="text-sm text-slate-500">Update the name associated with your account.</p></div>
        </div>
        <form onSubmit={saveName} className="space-y-4">
          <label htmlFor="profile-name" className="block text-sm">
            <span className="mb-1.5 block font-medium text-slate-700">Name</span>
            <input id="profile-name" name="name" required maxLength={80} value={name} onChange={(event) => { setName(event.target.value); setProfileError(''); }} autoComplete="name" className="min-h-12 w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition hover:border-slate-300 focus:border-teal-600 focus:ring-4 focus:ring-teal-500/10 sm:max-w-lg" />
          </label>
          <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2">
            <div className="flex min-w-0 items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-slate-500"><Mail size={16} aria-hidden="true" /></span><div className="min-w-0"><p className="text-xs font-medium text-slate-400">Email address</p><p className="mt-1 break-all text-sm font-medium text-slate-700">{user.email}</p></div></div>
            <div className="flex min-w-0 items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-slate-500"><ShieldCheck size={16} aria-hidden="true" /></span><div className="min-w-0"><p className="text-xs font-medium text-slate-400">Member since</p><p className="mt-1 text-sm font-medium text-slate-700">{fmtDate(user.createdAt)}</p></div></div>
          </div>
          <Feedback>{profileError}</Feedback>
          <button type="submit" disabled={!name.trim() || name === user.name || Boolean(busy)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white transition hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50">
            {busy === 'name' && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} Save personal information
          </button>
        </form>
      </section>

      <section className={PANEL}>
        <div className="mb-5 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-violet-50 text-violet-700"><ShieldCheck size={20} aria-hidden="true" /></span>
          <div><h2 className="text-lg font-semibold text-[#0F172A]">Account security</h2><p className="text-sm text-slate-500">Change your password to keep your account secure.</p></div>
        </div>
        <form onSubmit={savePassword} className="max-w-2xl space-y-4">
          <PasswordField
            id="current-password"
            label="Current password"
            value={password.currentPassword}
            autoComplete="current-password"
            visible={showPasswords.current}
            onToggle={() => toggleVisibility('current')}
            onChange={(event) => { setPassword((current) => ({ ...current, currentPassword: event.target.value })); setPasswordError(''); setPasswordSuccess(''); }}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <PasswordField
              id="new-password"
              label="New password"
              value={password.newPassword}
              autoComplete="new-password"
              visible={showPasswords.new}
              hint="At least 8 characters."
              onToggle={() => toggleVisibility('new')}
              onChange={(event) => { setPassword((current) => ({ ...current, newPassword: event.target.value })); setPasswordError(''); setPasswordSuccess(''); }}
            />
            <PasswordField
              id="confirm-password"
              label="Confirm new password"
              value={password.confirmPassword}
              autoComplete="new-password"
              visible={showPasswords.confirm}
              onToggle={() => toggleVisibility('confirm')}
              onChange={(event) => { setPassword((current) => ({ ...current, confirmPassword: event.target.value })); setPasswordError(''); setPasswordSuccess(''); }}
            />
          </div>
          {password.confirmPassword && password.newPassword !== password.confirmPassword && (
            <p className="text-xs font-medium text-rose-700" role="status">Passwords do not match.</p>
          )}
          <Feedback>{passwordError}</Feedback>
          <Feedback type="success">{passwordSuccess}</Feedback>
          <button type="submit" disabled={Boolean(busy) || password.newPassword.length < 8 || password.newPassword !== password.confirmPassword || !password.currentPassword} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0D9488] px-4 text-sm font-semibold text-white transition hover:bg-[#115E59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50">
            {busy === 'password' ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <KeyRound size={16} aria-hidden="true" />}
            {busy === 'password' ? 'Updating password…' : 'Change password'}
          </button>
          <p className="text-xs leading-5 text-slate-500">Confirmation is checked here and is not sent to the server.</p>
        </form>
      </section>

      <section className={`${PANEL} border-rose-100`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-rose-50 text-rose-700"><LogOut size={19} aria-hidden="true" /></span>
            <div><h2 className="text-lg font-semibold text-[#0F172A]">Sign out</h2><p className="mt-1 text-sm leading-5 text-slate-500">Log out of this account. This invalidates the current session.</p></div>
          </div>
          <button type="button" onClick={signOut} disabled={Boolean(busy)} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 disabled:opacity-50">
            {busy === 'logout' ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <LogOut size={16} aria-hidden="true" />} Log out
          </button>
        </div>
      </section>
    </div>
  );
}
