
import React, { useState, useMemo } from 'react';
import { Account, Transaction, TransactionType, Currency, TransactionStatus } from '../types.ts';
import { formatCurrency, formatDate, formatStatus, getStatusColor } from '../helpers.ts';

interface AccountExplorerProps {
  accounts: Account[];
  transactions: Transaction[];
  onEditTransaction: (t: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
}

const AccountExplorer: React.FC<AccountExplorerProps> = ({ accounts, transactions, onEditTransaction, onDeleteTransaction }) => {
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

  const accountsWithBalances = useMemo(() => {
    return accounts.map(acc => {
      let currentBalance = acc.initialBalance;
      transactions.forEach(t => {
        if (t.type === TransactionType.INCOME && t.accountId === acc.id) {
          currentBalance += t.amount;
        } else if (t.type === TransactionType.EXPENSE && t.accountId === acc.id) {
          currentBalance -= t.amount;
        } else if (t.type === TransactionType.TRANSFER) {
          if (t.accountId === acc.id) currentBalance -= t.amount;
          else if (t.toAccountId === acc.id) currentBalance += t.amount;
        }
      });
      return { ...acc, currentBalance };
    });
  }, [accounts, transactions]);

  const selectedAccount = useMemo(() => 
    accountsWithBalances.find(a => a.id === selectedAccountId), 
    [accountsWithBalances, selectedAccountId]
  );

  const accountTransactions = useMemo(() => {
    if (!selectedAccountId) return [];
    return transactions.filter(t => t.accountId === selectedAccountId || t.toAccountId === selectedAccountId);
  }, [transactions, selectedAccountId]);

  const getAccountName = (id: string) => accounts.find(a => a.id === id)?.name || 'Desconocida';

  return (
    <div className="space-y-8 animate-fade-in">
      {!selectedAccountId ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {accountsWithBalances.map(acc => (
            <button 
              key={acc.id} 
              onClick={() => setSelectedAccountId(acc.id)}
              className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:border-blue-500 hover:shadow-lg transition-all text-left group transform active:scale-[0.98]"
            >
              <div className="flex justify-between items-start mb-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm ${acc.currency === Currency.ARS ? 'bg-blue-100 text-blue-600' : 'bg-emerald-100 text-emerald-600'}`}>
                  <i className={`fas ${acc.currency === Currency.ARS ? 'fa-building-columns' : 'fa-dollar-sign'} text-lg`}></i>
                </div>
                <div className="px-3 py-1 bg-slate-50 rounded-lg border border-slate-100 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  {acc.currency}
                </div>
              </div>
              <h4 className="text-lg font-black text-slate-800 mb-1 group-hover:text-blue-600 transition-colors">{acc.name}</h4>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-4">Saldo Actual</p>
              <div className={`text-2xl font-black ${acc.currentBalance >= 0 ? 'text-slate-900' : 'text-rose-600'}`}>
                {formatCurrency(acc.currentBalance, acc.currency)}
              </div>
              <div className="mt-6 flex items-center text-blue-600 text-[10px] font-black uppercase tracking-widest group-hover:translate-x-2 transition-transform">
                Ver Movimientos <i className="fas fa-arrow-right ml-2"></i>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center space-x-4">
              <button 
                onClick={() => setSelectedAccountId(null)}
                className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 hover:bg-slate-200 transition flex items-center justify-center"
              >
                <i className="fas fa-arrow-left"></i>
              </button>
              <div>
                <h3 className="text-xl font-black text-slate-900 leading-none">{selectedAccount?.name}</h3>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Extracto de cuenta ({selectedAccount?.currency})</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Saldo Disponible</p>
              <p className={`text-2xl font-black ${selectedAccount!.currentBalance >= 0 ? 'text-blue-600' : 'text-rose-600'}`}>
                {formatCurrency(selectedAccount!.currentBalance, selectedAccount!.currency)}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-[10px] font-black uppercase text-slate-400 tracking-widest border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-5">Fecha</th>
                    <th className="px-6 py-5">Descripción</th>
                    <th className="px-6 py-5 text-right">Monto</th>
                    <th className="px-6 py-5 text-center">Estado</th>
                    <th className="px-6 py-5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {accountTransactions.map(t => {
                    const isSource = t.accountId === selectedAccountId;
                    const isTransfer = t.type === TransactionType.TRANSFER;
                    
                    let rowTypeClass = 'text-slate-800';
                    let prefix = '';
                    
                    if (isTransfer) {
                       rowTypeClass = isSource ? 'text-amber-600' : 'text-blue-600';
                       prefix = isSource ? '-' : '+';
                    } else {
                       rowTypeClass = t.type === TransactionType.INCOME ? 'text-emerald-500' : 'text-slate-800';
                       prefix = t.type === TransactionType.INCOME ? '+' : '-';
                    }

                    return (
                      <tr key={t.id} className="hover:bg-slate-50/50 transition-all">
                        <td className="px-6 py-6 text-xs font-bold text-slate-500">{formatDate(t.date)}</td>
                        <td className="px-6 py-6">
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-slate-800">{t.description}</span>
                            <div className="flex items-center mt-0.5 space-x-1.5">
                              <span className="text-[9px] font-bold text-blue-500 uppercase tracking-widest">{t.category}</span>
                              {isTransfer && (
                                <span className="text-[9px] text-slate-400 font-medium italic">
                                  ({getAccountName(t.accountId)} <i className="fas fa-exchange-alt mx-1 text-[7px]"></i> {getAccountName(t.toAccountId!)})
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className={`px-6 py-6 text-sm font-black text-right ${rowTypeClass}`}>
                          {prefix} {formatCurrency(t.amount, t.currency)}
                        </td>
                        <td className="px-6 py-6 text-center">
                          <span className={`px-3 py-1 rounded-lg text-[8px] font-black uppercase border transition-all ${getStatusColor(t.status)}`}>
                            {formatStatus(t.status)}
                          </span>
                        </td>
                        <td className="px-6 py-6 text-right">
                          <div className="flex justify-end space-x-2">
                            <button onClick={() => onEditTransaction(t)} className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white transition flex items-center justify-center">
                              <i className="fas fa-pencil-alt text-[9px]"></i>
                            </button>
                            <button onClick={() => onDeleteTransaction(t.id)} className="w-7 h-7 rounded-lg bg-rose-50 text-rose-500 hover:bg-rose-500 hover:text-white transition flex items-center justify-center">
                              <i className="fas fa-trash-alt text-[9px]"></i>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {accountTransactions.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-16 text-center">
                        <i className="fas fa-ghost text-3xl text-slate-200 mb-3 block"></i>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Sin movimientos registrados aún</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      <style>{`
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fadeIn 0.4s ease-out forwards; }
      `}</style>
    </div>
  );
};

export default AccountExplorer;
