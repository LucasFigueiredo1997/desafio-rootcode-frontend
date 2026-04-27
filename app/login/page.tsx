'use client';

import { API_URL } from '@/lib/api';
import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<'login' | 'register'>('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState<'colaborador' | 'gestor'>('colaborador');
  const [regSuccess, setRegSuccess] = useState('');

  const [currentUser, setCurrentUser] = useState<{ id: number; name: string; role: string } | null>(null);
  const [currentToken, setCurrentToken] = useState<string | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (token) setCurrentToken(token);
    if (userData) setCurrentUser(JSON.parse(userData));
    if (searchParams.get('tab') === 'register') setMode('register');
  }, [searchParams]);

  const inputClass = "w-full border border-gray-300 rounded-lg px-4 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500";
  const labelClass = "block text-sm font-medium text-gray-700 mb-1";
  const isGestor = currentUser?.role === 'gestor';

  async function handleLogin(e: React.FormEvent) {
  e.preventDefault();
  setLoading(true);
  setError('');
  console.log('Tentando login com:', email); // debug
  try {
    const response = await fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    console.log('Status:', response.status); // debug
    const data = await response.json();
    console.log('Resposta:', data); // debug
    if (!response.ok) { setError(data.message || 'Erro ao fazer login.'); return; }
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    window.location.href = '/dashboard';
  } catch (err) {
    console.error('Erro:', err); // debug
    setError('Erro de conexão com a API.');
  } finally {
    setLoading(false);
  }
}

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setRegSuccess('');
    try {
      const response = await fetch(`${API_URL}/usuarios`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${currentToken}`,
        },
        body: JSON.stringify({
          name: regName,
          email: regEmail,
          password: regPassword,
          role: regRole,
        }),
      });
      const data = await response.json();
      if (!response.ok) { setError(data.message || 'Erro ao criar usuário.'); return; }
      setRegSuccess(`Usuário "${regName}" criado com sucesso!`);
      setRegName(''); setRegEmail(''); setRegPassword('');
    } catch {
      setError('Erro de conexão com a API.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white p-8 rounded-2xl shadow-md w-full max-w-md">

        <h1 className="text-2xl font-bold text-gray-800 mb-2 text-center">✈️ Gerenciador de Tarefas</h1>
        <p className="text-sm text-gray-500 text-center mb-6">Agência de Viagens</p>

        {error && <div className="bg-red-100 text-red-700 px-4 py-3 rounded-lg mb-4 text-sm">{error}</div>}
        {regSuccess && <div className="bg-green-100 text-green-700 px-4 py-3 rounded-lg mb-4 text-sm">✅ {regSuccess}</div>}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <div>
              <label className={labelClass}>E-mail</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                className={inputClass} placeholder="seu@email.com" required />
            </div>
            <div>
              <label className={labelClass}>Senha</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)}
                className={inputClass} placeholder="••••••••" required />
            </div>
            <button type="submit" disabled={loading}
              className="bg-blue-600 text-white py-2 rounded-lg font-semibold hover:bg-blue-700 transition disabled:opacity-50">
              {loading ? 'Entrando...' : 'Entrar'}
            </button>
          </form>
        ) : (
          <>
            {!isGestor ? (
              <div className="flex flex-col items-center gap-4 py-4">
                <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center text-3xl">🔒</div>
                <div className="text-center">
                  <p className="font-semibold text-gray-800 mb-1">Acesso restrito</p>
                  <p className="text-sm text-gray-500">
                    Apenas gestores logados podem cadastrar novos usuários.
                    {currentUser && currentUser.role !== 'gestor' && (
                      <span className="block mt-1 text-red-500">Você está logado como colaborador.</span>
                    )}
                  </p>
                </div>
                <button onClick={() => setMode('login')}
                  className="bg-blue-600 text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition">
                  {currentUser ? 'Fazer login como gestor' : 'Ir para o login'}
                </button>
                {currentUser && (
                  <button onClick={() => router.push('/dashboard')}
                    className="text-sm text-gray-500 hover:text-gray-700 underline">
                    Voltar ao dashboard
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 flex items-center gap-2">
                  <span className="text-blue-500">👤</span>
                  <p className="text-xs text-blue-700">
                    Criando por: <strong>{currentUser.name}</strong> (Gestor)
                  </p>
                </div>
                <form onSubmit={handleRegister} className="flex flex-col gap-4">
                  <div>
                    <label className={labelClass}>Nome completo</label>
                    <input type="text" value={regName} onChange={e => setRegName(e.target.value)}
                      className={inputClass} placeholder="Nome do novo usuário" required />
                  </div>
                  <div>
                    <label className={labelClass}>E-mail</label>
                    <input type="email" value={regEmail} onChange={e => setRegEmail(e.target.value)}
                    className={inputClass} placeholder="email@exemplo.com" 
                    autoComplete="off"
                    required />
                  </div>
                  <div>
                    <label className={labelClass}>Senha</label>
                    <input type="password" value={regPassword} onChange={e => setRegPassword(e.target.value)}
                    className={inputClass} placeholder="Mínimo 6 caracteres" 
                    autoComplete="new-password"
                    required minLength={6} />
                  </div>
                  <div>
                    <label className={labelClass}>Perfil</label>
                    <select value={regRole} onChange={e => setRegRole(e.target.value as 'colaborador' | 'gestor')} className={inputClass}>
                      <option value="colaborador">Colaborador</option>
                      <option value="gestor">Gestor</option>
                    </select>
                  </div>
                  <button type="submit" disabled={loading}
                    className="bg-blue-600 text-white py-2 rounded-lg font-semibold hover:bg-blue-700 transition disabled:opacity-50">
                    {loading ? 'Criando...' : 'Criar Usuário'}
                  </button>
                  <button type="button" onClick={() => router.push('/dashboard')}
                    className="text-sm text-gray-500 hover:text-gray-700 text-center underline">
                    Voltar ao dashboard
                  </button>
                </form>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-gray-100"><p className="text-gray-500">Carregando...</p></div>}>
      <LoginContent />
    </Suspense>
  );
}