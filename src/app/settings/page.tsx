'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function Settings() {
  const [email, setEmail] = useState('');
  useEffect(() => { supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? '')); }, []);
  return (<div className="card" style={{ maxWidth: 480 }}>
    <h2 style={{ marginTop: 0 }}>Akun</h2>
    <p className="muted">Login sebagai</p><p><strong>{email}</strong></p>
    <button className="btn" onClick={() => supabase.auth.signOut()}>Logout</button></div>);
}
