
import React, { useState } from 'react';
import { Account, Currency } from '../types';

interface AccountManagerProps {
  accounts: Account[];
  onAdd: (acc: Omit<Account, 'id' | 'userId'>) => void;
  onUpdate: (id: string, acc: Omit<Account, 'id' | 'userId'>) => void;
  onDelete: (id: string) => void;
}

const AccountManager: React.FC<AccountManagerProps> = ({ accounts, onAdd, onUpdate, onDelete }) => {
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<Currency>(Currency.ARS);
  const [initialBalance, setInitialBalance] = useState<string>('0');
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    
    const accData = { 
      name, 
      currency, 
      initialBalance: parseFloat(initialBalance) || 0 
    };

    if (editingId) {
      onUpdate(editingId, accData);
    } else {
      onAdd(accData);
    }
    
    cancelEdit();
  };

  const startEdit = (acc: Account) => {
    setEditingId(acc.id);
    setName(acc.name);
    setCurrency(acc.currency);
    setInitialBalance(acc.initialBalance.toString());
  };

  const cancelEdit = () => {
    setEditingId(null);
    setName('');
    setCurrency(Currency.ARS);
    setInitialBalance('0');
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
      <h3 className="text-lg font-black mb-6 text-slate-900 flex items-center">
        <i className="fas fa-wallet mr-2 text-blue-500"></i> {editingId ? 'Editar Cuenta' : 'Tus Cuentas'}
      </h3>
      
      <form onSubmit={handleSubmit} className="mb-6 p-5 bg-slate-50/50 rounded-2xl border border-slate-100 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-1.5 ml-1 tracking-widest">Nombre Cuenta</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none transition"
              placeholder="Ej. Mercado Pago..."
            />
          </div>
          <div>
            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-1.5 ml-1 tracking-widest">Moneda</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as Currency)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs font-bold focus:ring-2 focus:ring-blue-500 outline-none transition cursor-pointer"
            >
              <option value={Currency.ARS}>Pesos (ARS)</option>
              <option value={Currency.USD}>Dólares (USD)</option>
            </select>
          </div>
          <div>
            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-1.5 ml-1 tracking-widest">Saldo Inicial</label>
            <input
              type="number"
              step="0.01"
              required
              value={initialBalance}
              onChange={(e) => setInitialBalance(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs font-bold focus:ring-2 focus:ring-blue-500 outline-none transition"
              placeholder="0.00"
            />
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 bg-blue-600 text-white text-[11px] font-black py-3 rounded-xl hover:bg-blue-700 transition shadow-lg shadow-blue-50 flex items-center justify-center transform active:scale-[0.98]"
          >
            <i className={`fas ${editingId ? 'fa-save' : 'fa-plus-circle'} mr-2`}></i> {editingId ? 'Guardar Cambios' : 'Crear Nueva Cuenta'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="px-4 py-3 rounded-xl border border-slate-200 bg-white text-[11px] font-black uppercase text-slate-500 hover:bg-slate-50 transition"
            >
              <i className="fas fa-times"></i>
            </button>
          )}
        </div>
      </form>

      <div className="space-y-1.5 pr-1">
        {accounts.map(acc => (
          <div key={acc.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-white hover:border-blue-100 transition group shadow-sm">
            <div className="flex items-center">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center mr-3 ${acc.currency === Currency.ARS ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'}`}>
                <i className={`fas ${acc.currency === Currency.ARS ? 'fa-building-columns' : 'fa-dollar-sign'} text-[10px]`}></i>
              </div>
              <div>
                <p className="text-xs font-bold text-slate-800">{acc.name}</p>
                <div className="flex items-center space-x-2">
                  <p className="text-[8px] text-slate-400 font-black uppercase">{acc.currency}</p>
                  <span className="text-slate-300 text-[8px]">•</span>
                  <p className="text-[8px] text-slate-500 font-bold">Saldo: {acc.initialBalance.toFixed(2)}</p>
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-1">
              <button 
                onClick={() => startEdit(acc)}
                className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 transition-all flex items-center justify-center hover:bg-blue-600 hover:text-white"
              >
                <i className="fas fa-pencil-alt text-[10px]"></i>
              </button>
              <button 
                onClick={() => onDelete(acc.id)}
                disabled={accounts.length <= 1}
                className="w-8 h-8 rounded-lg bg-rose-50 text-rose-400 transition-all flex items-center justify-center hover:bg-rose-500 hover:text-white disabled:pointer-events-none"
              >
                <i className="fas fa-trash-alt text-[10px]"></i>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AccountManager;
