
import React, { useState, useEffect } from 'react';
import { User } from '../types.ts';
import { api } from '../services/apiService.ts';

interface AuthProps {
  onLogin: (user: User) => void;
}

const Auth: React.FC<AuthProps> = ({ onLogin }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  
  const [anyAdminActive, setAnyAdminActive] = useState<boolean>(false);
  const [defaultAdminActive, setDefaultAdminActive] = useState<boolean>(false);

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const status = await api.getSystemAdminStatus();
        setAnyAdminActive(status.anyAdminActive);
        setDefaultAdminActive(status.defaultAdminActive);
        
        if (!status.anyAdminActive) {
          setIsRegister(true);
        } else {
          setIsRegister(false);
        }
      } catch (e) {
        setAnyAdminActive(false);
        setDefaultAdminActive(false);
      }
    };
    checkStatus();
  }, []);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setLocalError(null);
    try {
      if (isRegister) {
        const newUser = await api.register(username, email, password, !anyAdminActive);
        onLogin(newUser);
      } else {
        const user = await api.login(email, password);
        if (user) onLogin(user);
        else setLocalError('Credenciales inválidas o cuenta inactiva.');
      }
    } catch (error: any) {
      setLocalError(error.message || 'Error en el sistema.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-slate-50 px-4">
      <div className="max-w-[360px] w-full bg-white p-8 rounded-[40px] shadow-2xl border border-slate-100 animate-fade-in transition-all">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-[24px] text-white shadow-xl shadow-blue-100 mb-6 transform transition-transform hover:scale-105">
            {isLoading ? (
              <i className="fas fa-circle-notch fa-spin text-2xl"></i>
            ) : (
              <i className="fas fa-shield-alt text-2xl"></i>
            )}
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-none mb-2">
            {isRegister ? 'Activar Sistema' : 'FinanzaSmart AI'}
          </h2>
          <p className="text-slate-400 font-bold text-[9px] uppercase tracking-[0.15em]">
            {isRegister ? 'Crea la cuenta maestra' : 'Ingresa a tu panel'}
          </p>
        </div>

        <form onSubmit={handleAuth} className="space-y-4">
          {localError && (
            <div className="p-3 bg-rose-50 border border-rose-100 rounded-2xl flex items-center space-x-2 animate-shake">
              <i className="fas fa-exclamation-circle text-rose-500 text-[10px]"></i>
              <p className="text-[9px] font-black text-rose-600 uppercase tracking-tight">{localError}</p>
            </div>
          )}

          {isRegister && (
            <div className="space-y-1.5">
              <label className="block text-[9px] font-black uppercase text-slate-400 ml-1.5 tracking-widest">Nombre</label>
              <input
                type="text" required
                className="w-full px-5 py-3 rounded-[18px] border border-slate-100 bg-slate-50 text-slate-900 text-xs font-semibold focus:ring-4 focus:ring-blue-500/10 focus:border-blue-600 outline-none transition-all placeholder:text-slate-300"
                value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Tu nombre"
              />
            </div>
          )}
          
          <div className="space-y-1.5">
            <label className="block text-[9px] font-black uppercase text-slate-400 ml-1.5 tracking-widest">Usuario</label>
            <input
              type="text" required
              className="w-full px-5 py-3 rounded-[18px] border border-slate-100 bg-slate-50 text-slate-900 text-xs font-semibold focus:ring-4 focus:ring-blue-500/10 focus:border-blue-600 outline-none transition-all placeholder:text-slate-300"
              value={email} onChange={(e) => setEmail(e.target.value)} placeholder={!anyAdminActive ? "ADMIN" : "Usuario o Email"}
            />
          </div>
          
          <div className="space-y-1.5">
            <label className="block text-[9px] font-black uppercase text-slate-400 ml-1.5 tracking-widest">Contraseña</label>
            <input
              type="password" required
              className="w-full px-5 py-3 rounded-[18px] border border-slate-100 bg-slate-50 text-slate-900 text-xs font-semibold focus:ring-4 focus:ring-blue-500/10 focus:border-blue-600 outline-none transition-all placeholder:text-slate-300"
              value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••"
            />
          </div>

          <button
            type="submit" disabled={isLoading}
            className={`w-full bg-blue-600 text-white font-black py-4 rounded-[20px] shadow-lg shadow-blue-50 transition-all transform active:scale-[0.98] text-[10px] uppercase tracking-[0.2em] mt-3 ${isLoading ? 'opacity-70 cursor-not-allowed' : 'hover:bg-blue-700'}`}
          >
            {isLoading ? 'Conectando...' : (isRegister ? 'Activar' : 'Ingresar')}
          </button>
        </form>

        <div className="mt-8 text-center space-y-4">
           {anyAdminActive && (
              <button
                onClick={() => { setIsRegister(!isRegister); setLocalError(null); }}
                className="text-[9px] text-slate-400 font-black uppercase tracking-widest hover:text-blue-600 transition-colors"
              >
                {isRegister ? '¿Ya tienes cuenta? Login' : '¿Nueva cuenta? Registro'}
              </button>
           )}
           
           {!isRegister && defaultAdminActive && (
              <div className="p-3 bg-blue-50/30 rounded-[24px] border border-blue-100/20 w-full animate-fade-in-up">
                 <p className="text-[8px] font-black text-blue-500 uppercase tracking-[0.2em] mb-1">Acceso Rápido</p>
                 <div className="flex items-center justify-center space-x-1.5 text-blue-400/80">
                    <i className="fas fa-key text-[9px]"></i>
                    <p className="text-[10px] font-black tracking-widest">ADMIN / ADMIN</p>
                 </div>
              </div>
           )}
        </div>
      </div>
      <style>{`
        @keyframes fadeInUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }
        .animate-fade-in-up { animation: fadeInUp 0.4s ease-out forwards; }
        .animate-shake { animation: shake 0.3s ease-in-out; }
      `}</style>
    </div>
  );
};

export default Auth;
