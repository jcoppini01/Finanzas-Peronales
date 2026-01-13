
import React, { useState, useEffect, useMemo } from 'react';
import { TransactionType, TransactionStatus, Transaction, Category, Account, Currency } from '../types.ts';

interface TransactionFormProps {
  categories: Category[];
  accounts: Account[];
  onSave: (transaction: Omit<Transaction, 'id' | 'userId'>) => void;
  onCancel: () => void;
  initialData?: Transaction;
  autoCalendarPreference?: boolean;
}

const TransactionForm: React.FC<TransactionFormProps> = ({ 
  categories, 
  accounts, 
  onSave, 
  onCancel, 
  initialData,
  autoCalendarPreference = false
}) => {
  const formatToInputDate = (dateSource?: string) => {
    if (!dateSource) return '';
    const d = new Date(dateSource);
    if (isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [type, setType] = useState<TransactionType>(initialData?.type || TransactionType.EXPENSE);
  const [description, setDescription] = useState(initialData?.description || '');
  const [amount, setAmount] = useState<string>(initialData?.amount?.toString() || '');
  const [accountId, setAccountId] = useState(initialData?.accountId || accounts[0]?.id || '');
  const [toAccountId, setToAccountId] = useState(initialData?.toAccountId || '');
  
  const [syncToCalendar, setSyncToCalendar] = useState(initialData ? initialData.isSyncedToCalendar : autoCalendarPreference);
  
  const selectedAccount = useMemo(() => accounts.find(a => a.id === accountId), [accounts, accountId]);
  
  // Cuentas de destino válidas (misma moneda, distinta a la de origen)
  const validDestinationAccounts = useMemo(() => {
    if (!selectedAccount) return [];
    return accounts.filter(a => a.currency === selectedAccount.currency && a.id !== selectedAccount.id);
  }, [accounts, selectedAccount]);

  const filteredCats = categories.filter(c => c.type === type);
  const [category, setCategory] = useState(initialData?.category || filteredCats[0]?.name || '');

  const [date, setDate] = useState(formatToInputDate(initialData?.date) || new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(formatToInputDate(initialData?.dueDate));
  const [status, setStatus] = useState<TransactionStatus>(initialData?.status || TransactionStatus.PENDING);

  useEffect(() => {
    if (!initialData) {
      const firstCat = categories.find(c => c.type === type);
      if (firstCat) setCategory(firstCat.name);
    }
    // Si cambiamos a transferencia y no hay cuenta de destino seleccionada o no es válida
    if (type === TransactionType.TRANSFER && (!toAccountId || !validDestinationAccounts.find(a => a.id === toAccountId))) {
      setToAccountId(validDestinationAccounts[0]?.id || '');
    }
  }, [type, categories, initialData, validDestinationAccounts, toAccountId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description || !amount || !accountId) return;
    if (type === TransactionType.TRANSFER && !toAccountId) {
      alert("Debes seleccionar una cuenta de destino válida (misma moneda).");
      return;
    }

    const txData: Omit<Transaction, 'id' | 'userId'> = {
      description,
      amount: parseFloat(amount),
      type,
      accountId,
      toAccountId: type === TransactionType.TRANSFER ? toAccountId : undefined,
      currency: selectedAccount?.currency || Currency.ARS,
      category: type === TransactionType.TRANSFER ? 'Transferencia' : (category || (type === TransactionType.INCOME ? 'Otros Ingresos' : 'Otros Gastos')),
      date,
      dueDate: dueDate || undefined,
      status,
      isSyncedToCalendar: status !== TransactionStatus.PAID ? syncToCalendar : false
    };

    onSave(txData);
  };

  return (
    <div className="bg-white p-6 rounded-3xl shadow-2xl border border-slate-200 max-h-[95vh] overflow-y-auto">
      <div className="flex justify-between items-center mb-6">
        <h3 className="text-xl font-bold text-slate-900 flex items-center">
          <i className={`fas ${type === TransactionType.INCOME ? 'fa-plus-circle text-emerald-500' : type === TransactionType.EXPENSE ? 'fa-minus-circle text-rose-500' : 'fa-exchange-alt text-blue-500'} mr-2`}></i>
          {initialData ? 'Editar Registro' : 'Nuevo Registro'}
        </h3>
        <button onClick={onCancel} className="text-slate-300 hover:text-rose-500 transition-colors p-2">
          <i className="fas fa-times text-lg"></i>
        </button>
      </div>
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className={`flex bg-slate-100 p-1 rounded-xl ${initialData ? 'opacity-50 pointer-events-none' : ''}`}>
          <button
            type="button"
            className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${type === TransactionType.INCOME ? 'bg-white shadow-sm text-emerald-600' : 'text-slate-500 hover:text-slate-700'}`}
            onClick={() => setType(TransactionType.INCOME)}
          >
            Ingreso
          </button>
          <button
            type="button"
            className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${type === TransactionType.EXPENSE ? 'bg-white shadow-sm text-rose-600' : 'text-slate-500 hover:text-slate-700'}`}
            onClick={() => setType(TransactionType.EXPENSE)}
          >
            Egreso
          </button>
          <button
            type="button"
            className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${type === TransactionType.TRANSFER ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
            onClick={() => setType(TransactionType.TRANSFER)}
          >
            Transferencia
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className={`${type === TransactionType.TRANSFER ? 'col-span-1' : 'col-span-2 md:col-span-1'}`}>
            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-1.5 tracking-widest ml-1">{type === TransactionType.TRANSFER ? 'Origen' : 'Cuenta'}</label>
            <select
              required
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs font-bold focus:ring-2 focus:ring-blue-500 outline-none transition cursor-pointer"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            >
              {accounts.map(acc => (
                <option key={acc.id} value={acc.id}>{acc.name} ({acc.currency})</option>
              ))}
            </select>
          </div>

          {type === TransactionType.TRANSFER ? (
            <div className="col-span-1">
              <label className="block text-[9px] font-bold uppercase text-slate-400 mb-1.5 tracking-widest ml-1">Destino ({selectedAccount?.currency})</label>
              <select
                required
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs font-bold focus:ring-2 focus:ring-blue-500 outline-none transition cursor-pointer"
                value={toAccountId}
                onChange={(e) => setToAccountId(e.target.value)}
              >
                {validDestinationAccounts.length > 0 ? (
                  validDestinationAccounts.map(acc => (
                    <option key={acc.id} value={acc.id}>{acc.name}</option>
                  ))
                ) : (
                  <option value="" disabled>No hay cuentas compatibles</option>
                )}
              </select>
            </div>
          ) : (
            <div className="col-span-2 md:col-span-1">
              <label className="block text-[9px] font-bold uppercase text-slate-400 mb-1.5 tracking-widest ml-1">Categoría</label>
              <select
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 outline-none transition cursor-pointer"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {filteredCats.map(cat => <option key={cat.id} value={cat.name}>{cat.name}</option>)}
                <option value="Otros">Otros</option>
              </select>
            </div>
          )}
        </div>

        <div>
          <label className="block text-[9px] font-bold uppercase text-slate-400 mb-1.5 tracking-widest ml-1">Descripción</label>
          <input
            type="text"
            required
            className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 outline-none transition"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={type === TransactionType.TRANSFER ? "Ej. Paso de ahorros a billetera..." : "Ej. Cobro Freelance, Alquiler..."}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-1.5 tracking-widest ml-1">Monto ({selectedAccount?.currency})</label>
            <input
              type="number"
              step="0.01"
              required
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs font-bold focus:ring-2 focus:ring-blue-500 outline-none transition"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
            />
          </div>
          <div>
            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-1.5 tracking-widest ml-1">Estado</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TransactionStatus)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs font-bold focus:ring-2 focus:ring-blue-500 outline-none transition cursor-pointer"
            >
              <option value={TransactionStatus.PENDING}>Pendiente</option>
              <option value={TransactionStatus.PAID}>Pagado</option>
              <option value={TransactionStatus.OVERDUE}>Vencido</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-1.5 tracking-widest ml-1">Fecha Registro</label>
            <input
              type="date"
              required
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 outline-none transition"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[9px] font-bold uppercase text-slate-400 mb-1.5 tracking-widest ml-1">Vencimiento</label>
            <input
              type="date"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-900 text-xs font-medium focus:ring-2 focus:ring-blue-500 outline-none transition"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
        </div>

        {status !== TransactionStatus.PAID && (
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center text-blue-600">
                <i className="fas fa-calendar-alt text-xs"></i>
              </div>
              <span className="text-[10px] font-bold text-slate-600 uppercase tracking-tighter">Sincronizar Calendario</span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={syncToCalendar} onChange={(e) => setSyncToCalendar(e.target.checked)} />
              <div className="w-9 h-5 bg-slate-300 rounded-full peer peer-checked:bg-blue-600 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-full shadow-inner"></div>
            </label>
          </div>
        )}

        <div className="flex gap-3 pt-4">
          <button type="button" onClick={onCancel} className="flex-1 py-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 transition">
            Cancelar
          </button>
          <button type="submit" className="flex-[2] py-3 rounded-xl bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 shadow-lg shadow-blue-50 transition transform active:scale-[0.98]">
            {initialData ? 'Guardar Cambios' : 'Confirmar Registro'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default TransactionForm;
