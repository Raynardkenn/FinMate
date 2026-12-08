'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [error, setError] = useState(''); const [info, setInfo] = useState(''); const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setInfo(''); setLoading(true);
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError('Email atau password salah.'); else router.push('/');
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { full_name: name } } });
      if (error) setError(error.message);
      else if (data.session) router.push('/');
      else setInfo('Akun dibuat. Cek email untuk verifikasi, lalu login.');
    }
    setLoading(false);
  }
  return (
    <div className="center"><form className="card" style={{ width: '100%', maxWidth: 400 }} onSubmit={submit}>
      <h1 style={{ color: 'var(--accent)', marginTop: 0 }}>FinMate</h1>
      <p className="muted">{mode === 'login' ? 'Masuk ke akun kamu' : 'Buat akun baru'}</p>
      {error && <div className="alert" role="alert">{error}</div>}
      {info && <div className="alert ok">{info}</div>}
      {mode === 'register' && <div className="field"><label htmlFor="n">Nama</label>
        <input id="n" className="input" value={name} onChange={e => setName(e.target.value)} required /></div>}
      <div className="field"><label htmlFor="e">Email</label>
        <input id="e" type="email" className="input" value={email} onChange={e => setEmail(e.target.value)} required /></div>
      <div className="field"><label htmlFor="p">Password</label>
        <input id="p" type="password" minLength={6} className="input" value={password} onChange={e => setPassword(e.target.value)} required /></div>
      <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
        {loading ? 'Memproses…' : mode === 'login' ? 'Masuk' : 'Daftar'}</button>
      <p style={{ textAlign: 'center' }}><button type="button" className="btn" style={{ border: 0, background: 'none', color: 'var(--accent)' }}
        onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
        {mode === 'login' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'}</button></p>
    </form></div>);
}
