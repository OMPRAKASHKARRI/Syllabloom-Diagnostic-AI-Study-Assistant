import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../api';
import { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Button, Card, Field, PageHeader } from '../components/ui';
import { fmtDate } from '../utils/format';

export default function Profile() {
  const { user, setUser, logout, acceptToken } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState(user.name);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [busy, setBusy] = useState('');

  const saveName = async (e) => {
    e.preventDefault(); setBusy('name');
    try { const r = await authApi.updateProfile({ name }); setUser(r.user); toast.success('Profile updated'); } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(''); }
  };
  const savePw = async (e) => {
    e.preventDefault(); setBusy('pw');
    try { const r = await authApi.updateProfile(pw); if (r.token) acceptToken(r.token); setPw({ currentPassword: '', newPassword: '' }); toast.success('Password changed. Other devices were signed out.'); } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(''); }
  };
  return (
    <>
      <PageHeader title="Profile" description={`${user.email} · member since ${fmtDate(user.createdAt)}`} />
      <div className="grid max-w-3xl gap-6">
        <Card><form onSubmit={saveName} className="space-y-3"><h2 className="font-serif text-lg font-semibold">Your details</h2><Field label="Name"><input className="field" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field><Button type="submit" loading={busy === 'name'} disabled={!name.trim() || name === user.name}>Save changes</Button></form></Card>
        <Card><form onSubmit={savePw} className="space-y-3"><h2 className="font-serif text-lg font-semibold">Change password</h2>
          <Field label="Current password"><input className="field" type="password" required autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
          <Field label="New password" hint="At least 8 characters"><input className="field" type="password" required minLength={8} autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
          <Button type="submit" loading={busy === 'pw'}>Change password</Button></form></Card>
        <Card><h2 className="mb-2 font-serif text-lg font-semibold">Session</h2><p className="mb-3 text-sm text-ink-500">Logging out signs you out on every device.</p><Button variant="danger" onClick={async () => { await logout(); navigate('/login'); }}>Log out</Button></Card>
      </div>
    </>
  );
}
