
import React, { useMemo, useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid } from 'recharts';
import { Transaction, TransactionType, Currency, UserPreferences, TransactionStatus, Account } from '../types.ts';
import { formatCurrency, formatDate, safeParseDate } from '../helpers.ts';

interface DashboardProps {
  transactions: Transaction[];
  accounts: Account[];
  preferences: UserPreferences;
  isAdmin?: boolean;
  onToggleStatus: (id: string) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ transactions, accounts, preferences, isAdmin, onToggleStatus }) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsReady(true), 150);
    return () => clearTimeout(timer);
  }, [transactions.length]);

  const calculateTotals = (currency: Currency) => {
    const income = transactions
      .filter(t => t.type === TransactionType.INCOME && t.currency === currency)
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const expense = transactions
      .filter(t => t.type === TransactionType.EXPENSE && t.currency === currency)
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    return { income, expense, balance: income - expense };
  };

  const calculatePendingPayments = (currency: Currency) => {
    return transactions
      .filter(t => t.type === TransactionType.EXPENSE && t.currency === currency && t.status === TransactionStatus.PENDING)
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  };

  const totalsARS = calculateTotals(Currency.ARS);
  const totalsUSD = calculateTotals(Currency.USD);
  const pendingARS = calculatePendingPayments(Currency.ARS);
  const pendingUSD = calculatePendingPayments(Currency.USD);

  const upcomingVencimientos = useMemo(() => {
    return transactions
      .filter(t => t.type === TransactionType.EXPENSE && t.status !== TransactionStatus.PAID && t.dueDate)
      .sort((a, b) => safeParseDate(a.dueDate!).getTime() - safeParseDate(b.dueDate!).getTime());
  }, [transactions]);

  const accountsWithBalances = useMemo(() => {
    return accounts.map(acc => {
      let currentBalance = Number(acc.initialBalance || 0);
      transactions.forEach(t => {
        const amt = Number(t.amount || 0);
        if (t.accountId === acc.id) {
          if (t.type === TransactionType.INCOME) currentBalance += amt;
          else if (t.type === TransactionType.EXPENSE) currentBalance -= amt;
          else if (t.type === TransactionType.TRANSFER) currentBalance -= amt;
        } else if (t.type === TransactionType.TRANSFER && t.toAccountId === acc.id) {
          currentBalance += amt;
        }
      });
      return { ...acc, currentBalance };
    });
  }, [accounts, transactions]);

  const yearlyFlowData = useMemo(() => {
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const targetYear = 2026;
    const data = months.map(m => ({ name: m, ingresos: 0, egresos: 0 }));

    transactions.forEach(t => {
      const d = safeParseDate(t.date);
      if (d.getFullYear() === targetYear) {
        const monthIdx = d.getMonth();
        const amt = Number(t.amount) || 0;
        if (t.type === TransactionType.INCOME) {
          data[monthIdx].ingresos += amt;
        } else if (t.type === TransactionType.EXPENSE) {
          data[monthIdx].egresos += amt;
        }
      }
    });
    return data;
  }, [transactions]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* LÍNEA 1: INDICADORES PRINCIPALES (BALANCES Y PENDIENTES) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-[35px] border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3">Balance Pesos ARS</p>
          <div className="flex items-end justify-between">
            <h2 className="text-2xl font-black text-blue-600 tracking-tighter leading-none">{formatCurrency(totalsARS.balance, Currency.ARS)}</h2>
            <div className="text-right">
              <p className="text-[8px] font-bold text-emerald-500">+{formatCurrency(totalsARS.income, Currency.ARS)}</p>
              <p className="text-[8px] font-bold text-rose-400">-{formatCurrency(totalsARS.expense, Currency.ARS)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-[35px] border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3">Balance Dólares USD</p>
          <div className="flex items-end justify-between">
            <h2 className="text-2xl font-black text-emerald-600 tracking-tighter leading-none">{formatCurrency(totalsUSD.balance, Currency.USD)}</h2>
            <div className="text-right">
              <p className="text-[8px] font-bold text-emerald-500">+{formatCurrency(totalsUSD.income, Currency.USD)}</p>
              <p className="text-[8px] font-bold text-rose-400">-{formatCurrency(totalsUSD.expense, Currency.USD)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-[35px] border border-amber-100 shadow-sm hover:shadow-md transition-shadow">
          <p className="text-[9px] font-black text-amber-500 uppercase tracking-[0.2em] mb-3">Pagos Pendientes ARS</p>
          <div className="flex items-end justify-between">
            <h2 className="text-2xl font-black text-amber-600 tracking-tighter leading-none">{formatCurrency(pendingARS, Currency.ARS)}</h2>
            <div className="w-8 h-8 rounded-full bg-amber-50 flex items-center justify-center text-amber-500 shadow-inner">
              <i className="fas fa-clock text-[10px]"></i>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-[35px] border border-amber-100 shadow-sm hover:shadow-md transition-shadow">
          <p className="text-[9px] font-black text-amber-500 uppercase tracking-[0.2em] mb-3">Pagos Pendientes USD</p>
          <div className="flex items-end justify-between">
            <h2 className="text-2xl font-black text-amber-600 tracking-tighter leading-none">{formatCurrency(pendingUSD, Currency.USD)}</h2>
            <div className="w-8 h-8 rounded-full bg-amber-50 flex items-center justify-center text-amber-500 shadow-inner">
              <i className="fas fa-clock text-[10px]"></i>
            </div>
          </div>
        </div>
      </div>

      {/* LÍNEA 2: VENCIMIENTOS Y CUENTAS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Próximos Vencimientos */}
        <div className="bg-white p-7 rounded-[35px] border border-slate-200 shadow-sm flex flex-col h-[400px]">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-[11px] font-black uppercase text-slate-400 tracking-[0.2em]">Próximos Vencimientos</h3>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-xs">
              <i className="fas fa-calendar-day"></i>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-3">
            {upcomingVencimientos.length > 0 ? upcomingVencimientos.map(v => (
              <div key={v.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 hover:border-blue-200 transition-all group">
                <div className="flex justify-between items-start mb-2">
                  <span className="text-xs font-bold text-slate-800 line-clamp-1">{v.description}</span>
                  <button onClick={() => onToggleStatus(v.id)} className="w-6 h-6 rounded-full bg-white border border-slate-100 text-emerald-500 flex items-center justify-center text-[10px] shadow-sm hover:bg-emerald-500 hover:text-white transition-all">
                    <i className="fas fa-check"></i>
                  </button>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black text-slate-400 uppercase">{formatDate(v.dueDate!)}</span>
                  <span className="text-xs font-black text-slate-900">{formatCurrency(v.amount, v.currency)}</span>
                </div>
              </div>
            )) : (
              <div className="h-full flex flex-col items-center justify-center opacity-30 text-center">
                <i className="fas fa-check-circle text-2xl mb-2"></i>
                <p className="text-[10px] font-black uppercase tracking-widest">Todo al día</p>
              </div>
            )}
          </div>
        </div>

        {/* Mis Cuentas */}
        <div className="bg-white p-7 rounded-[35px] border border-slate-200 shadow-sm flex flex-col h-[400px]">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-[11px] font-black uppercase text-slate-400 tracking-[0.2em]">Mis Cuentas</h3>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center text-xs">
              <i className="fas fa-wallet"></i>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-2">
            {accountsWithBalances.map(acc => (
              <div key={acc.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between hover:bg-slate-100 transition-all cursor-default">
                <div className="flex items-center space-x-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs ${acc.currency === Currency.ARS ? 'bg-blue-600 text-white shadow-md shadow-blue-50' : 'bg-emerald-50 text-white shadow-md shadow-emerald-50'}`}>
                    <i className={`fas ${acc.currency === Currency.ARS ? 'fa-landmark' : 'fa-dollar-sign'}`}></i>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800 leading-none">{acc.name}</p>
                    <p className="text-[9px] font-black text-slate-400 mt-1 uppercase tracking-widest">{acc.currency}</p>
                  </div>
                </div>
                <p className={`text-xs font-black ${acc.currentBalance >= 0 ? 'text-slate-900' : 'text-rose-600'}`}>
                  {formatCurrency(acc.currentBalance, acc.currency)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* LÍNEA 3: FLUJO ANUAL 2026 */}
      <div className="bg-white p-8 rounded-[40px] border border-slate-200 shadow-sm flex flex-col min-h-[500px]">
        <div className="flex items-center justify-between mb-10">
          <div>
            <h3 className="text-xl font-black text-slate-900 tracking-tight leading-none mb-1 uppercase">Flujo Anual 2026</h3>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Resumen comparativo mensual estático</p>
          </div>
          <div className="flex space-x-4">
            <div className="flex items-center space-x-2 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-100">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm"></span>
              <span className="text-[9px] font-black text-emerald-600 uppercase">Ingresos</span>
            </div>
            <div className="flex items-center space-x-2 bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-100">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-sm"></span>
              <span className="text-[9px] font-black text-rose-600 uppercase">Egresos</span>
            </div>
          </div>
        </div>
        
        <div className="w-full flex-1 min-h-[350px]">
          {isReady && yearlyFlowData.some(d => d.ingresos > 0 || d.egresos > 0) ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yearlyFlowData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fontSize: 10, fill: '#64748b', fontWeight: 900}} 
                  dy={10} 
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fontSize: 9, fill: '#cbd5e1', fontWeight: 700}} 
                  tickFormatter={(v) => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} 
                />
                <Tooltip 
                  cursor={{ fill: '#f8fafc', radius: 8 }} 
                  contentStyle={{ borderRadius: '15px', border: 'none', backgroundColor: '#1e293b', color: '#fff', fontSize: '11px', fontWeight: 'bold' }} 
                />
                <Bar dataKey="ingresos" fill="#10b981" radius={[6, 6, 0, 0]} barSize={20} />
                <Bar dataKey="egresos" fill="#f43f5e" radius={[6, 6, 0, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex flex-col items-center justify-center opacity-30">
              <i className="fas fa-chart-bar text-5xl mb-4"></i>
              <p className="text-[10px] font-black uppercase tracking-widest text-center">Registra movimientos en 2026 para visualizar los datos</p>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #e2e8f0; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #cbd5e1; }
      `}</style>
    </div>
  );
};

export default Dashboard;
