
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Transaction, TransactionType, TransactionStatus, BudgetInsight, User, Category, Account, Currency, UserPreferences } from './types.ts';
import Auth from './components/Auth.tsx';
import TransactionForm from './components/TransactionForm.tsx';
import Dashboard from './components/Dashboard.tsx';
import Reports from './components/Reports.tsx';
import CategoryManager from './components/CategoryManager.tsx';
import AccountManager from './components/AccountManager.tsx';
import UserManager from './components/UserManager.tsx';
import AccountExplorer from './components/AccountExplorer.tsx';
import { formatCurrency, getStatusColor, formatDate, formatStatus } from './helpers.ts';
import { DEFAULT_CATEGORIES } from './constants.tsx';
import { api } from './services/apiService.ts';

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<'RESUMEN' | 'CUENTAS' | 'MOVIMIENTOS' | 'REPORTES' | 'CONFIGURACION'>('RESUMEN');
  const [settingsTab, setSettingsTab] = useState<'CATEGORIAS' | 'CUENTAS' | 'USUARIOS' | 'PREFERENCIAS'>('CATEGORIAS');
  
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>({ 
    currency: 'ARS', enableNotifications: true, autoCalendar: true, notificationEmail: '',
    smtpHost: '', smtpPort: 587, smtpUser: '', smtpPass: '', smtpSecure: false,
    telegramEnabled: false, telegramBotToken: '', telegramChatId: '', publicUrl: ''
  });
  
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<TransactionType | 'ALL'>('ALL');
  const [filterStatus, setFilterStatus] = useState<TransactionStatus | 'ALL'>('ALL');
  const [filterCurrency, setFilterCurrency] = useState<Currency | 'ALL'>('ALL');

  const notificationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedUser = sessionStorage.getItem('finanza_active_user');
    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        if (parsed && parsed.id) {
          setCurrentUser(parsed);
        }
      } catch (e) {
        sessionStorage.removeItem('finanza_active_user');
      }
    }
  }, []);

  useEffect(() => {
    if (currentUser) {
      fetchData();
    }
  }, [currentUser]);

  const fetchData = async () => {
    if (!currentUser) return;
    try {
      const [dbTxs, dbCats, dbAccs, dbPrefs] = await Promise.all([
        api.getTransactions(currentUser.id),
        api.getCategories(currentUser.id),
        api.getAccounts(currentUser.id),
        api.getPreferences(currentUser.id)
      ]);
      setTransactions(dbTxs);
      setCategories(dbCats.length > 0 ? dbCats : DEFAULT_CATEGORIES);
      setAccounts(dbAccs);
      if (dbPrefs) setPreferences(dbPrefs);
    } catch (error) {
      console.error("Error de sincronización:", error);
    }
  };

  const handleLogin = (user: User) => {
    setCurrentUser(user);
    sessionStorage.setItem('finanza_active_user', JSON.stringify(user));
  };

  const handleLogout = () => {
    if(confirm("¿Deseas cerrar sesión?")) {
      setCurrentUser(null);
      sessionStorage.removeItem('finanza_active_user');
    }
  };

  const handleSaveTransaction = async (txData: Omit<Transaction, 'id' | 'userId'>) => {
    if (!currentUser) return;
    try {
      if (editingTransaction) {
        await api.updateTransaction(currentUser.id, editingTransaction.id, txData);
      } else {
        await api.saveTransaction(currentUser.id, txData);
      }
      setIsFormOpen(false);
      setEditingTransaction(null);
      fetchData();
    } catch (error) {
      alert('Error al guardar registro');
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    if (!currentUser) return;
    if (confirm("¿Eliminar este movimiento?")) {
      try {
        await api.deleteTransaction(currentUser.id, id);
        fetchData();
      } catch (e) {
        alert('No se pudo eliminar el movimiento');
      }
    }
  };

  const handleToggleStatus = async (id: string) => {
    if (!currentUser) return;
    const tx = transactions.find(t => t.id === id);
    if (!tx) return;
    const next = tx.status === TransactionStatus.PAID ? TransactionStatus.PENDING : TransactionStatus.PAID;
    try {
      await api.updateTransactionStatus(currentUser.id, id, next);
      fetchData();
    } catch (e) {
      alert('Error al cambiar el estado');
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setIsSavingPrefs(true);
    try {
      await api.savePreferences(currentUser.id, preferences);
      alert('Configuración actualizada correctamente');
    } catch (error) {
      alert('Error al actualizar preferencias');
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const upcomingAlerts = useMemo(() => {
    const now = new Date();
    const next24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    return transactions.filter(t => t.status !== TransactionStatus.PAID && t.dueDate && new Date(t.dueDate) <= next24h);
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      const matchSearch = t.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchType = filterType === 'ALL' || t.type === filterType;
      const matchStatus = filterStatus === 'ALL' || t.status === filterStatus;
      const matchCurrency = filterCurrency === 'ALL' || t.currency === filterCurrency;
      return matchSearch && matchType && matchStatus && matchCurrency;
    });
  }, [transactions, searchQuery, filterType, filterStatus, filterCurrency]);

  const copyWebcalUrl = () => {
    if (!currentUser) return;
    const url = `${preferences.publicUrl || 'http://dominio.me'}/api/calendar/${currentUser.id}`;
    navigator.clipboard.writeText(url);
    alert('URL de calendario copiada');
  };

  const handleTestSmtp = async () => {
    if (!currentUser) return;
    try {
      await api.testSmtp(currentUser.id, {
        host: preferences.smtpHost,
        port: preferences.smtpPort,
        user: preferences.smtpUser,
        pass: preferences.smtpPass,
        secure: preferences.smtpSecure,
        targetEmail: preferences.notificationEmail
      });
      alert('Correo de prueba enviado con éxito');
    } catch (e: any) {
      alert('Error al probar SMTP: ' + e.message);
    }
  };

  const handleTestTelegram = async () => {
    if (!currentUser) return;
    try {
      await api.testTelegram(currentUser.id, preferences.telegramBotToken || '', preferences.telegramChatId || '');
      alert('Mensaje de prueba enviado a Telegram');
    } catch (e: any) {
      alert('Error al probar Telegram: ' + e.message);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!currentUser) {
    return <Auth onLogin={handleLogin} />;
  }

  const isUserAdmin = !!currentUser.isAdmin || currentUser.id === 'admin-id';

  const getAccountName = (id: string) => accounts.find(a => a.id === id)?.name || 'Cuenta Desconocida';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row font-sans text-slate-900 overflow-x-hidden relative">
      <aside className="w-full md:w-72 bg-white border-b md:border-r border-slate-200 flex flex-col z-40">
        <div className="p-6 border-b border-slate-100">
          <div className="flex items-center space-x-4">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-100">
              <i className="fas fa-chart-pie text-lg"></i>
            </div>
            <div>
              <span className="text-lg font-black text-slate-800 tracking-tighter block leading-none">FinanzaSmart</span>
              <span className="text-[9px] font-bold text-blue-600 uppercase tracking-widest mt-1">Gestión AI</span>
            </div>
          </div>
          <div className="mt-3 flex">
            <span className="bg-slate-100 text-[8px] font-black text-slate-400 px-2 py-0.5 rounded border border-slate-200 uppercase tracking-widest">v 1.1.0 Estable</span>
          </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-1">
          {[
            { id: 'RESUMEN', label: 'Resumen', icon: 'fa-home' },
            { id: 'CUENTAS', label: 'Mis Cuentas', icon: 'fa-wallet' },
            { id: 'MOVIMIENTOS', label: 'Movimientos', icon: 'fa-exchange-alt' },
            { id: 'REPORTES', label: 'Reportes IA', icon: 'fa-chart-bar' },
            { id: 'CONFIGURACION', label: 'Configuración', icon: 'fa-cog' }
          ].map((tab) => (
            <button 
              key={tab.id} 
              onClick={() => setActiveTab(tab.id as any)} 
              className={`w-full flex items-center space-x-4 px-4 py-3 rounded-xl transition-all duration-200 ${activeTab === tab.id ? 'bg-blue-600 text-white font-bold shadow-lg shadow-blue-100' : 'text-slate-500 hover:bg-blue-50 hover:text-blue-600'}`}
            >
              <i className={`fas ${tab.icon} w-5`}></i>
              <span className="text-sm font-semibold">{tab.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-100 bg-slate-50/50">
          <div className="flex items-center space-x-3 mb-4 px-2">
            <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center font-black text-blue-600 border border-blue-200 uppercase text-xs">
              {currentUser.username[0]}
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="text-xs font-bold text-slate-800 truncate">{currentUser.username}</span>
              <span className="text-[9px] text-slate-400 font-medium truncate uppercase tracking-tighter">{isUserAdmin ? 'Administrador' : 'Usuario'}</span>
            </div>
          </div>
          <button onClick={handleLogout} className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-lg text-rose-500 hover:bg-rose-50 font-bold text-[10px] uppercase transition-all">
            <i className="fas fa-sign-out-alt"></i> <span>Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6 md:p-10">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-6">
          <div>
            <h2 className="text-3xl font-black text-slate-900 tracking-tight mb-1 uppercase">
              {activeTab === 'CONFIGURACION' ? 'Configuración' : activeTab === 'RESUMEN' ? `Hola, ${currentUser.username}` : activeTab === 'MOVIMIENTOS' ? 'Movimientos' : activeTab === 'CUENTAS' ? 'Explorador de Cuentas' : 'Reportes'}
            </h2>
            <p className="text-slate-400 font-medium text-xs">Control financiero inteligente e integrado.</p>
          </div>
          
          <div className="flex items-center space-x-3">
            <div className="relative" ref={notificationRef}>
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all bg-white border border-slate-200 text-slate-400 hover:bg-slate-50 hover:border-slate-300 shadow-sm`}
              >
                <i className="fas fa-bell text-lg"></i>
                {upcomingAlerts.length > 0 && <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-rose-500 rounded-full border-2 border-white"></span>}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-3 w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 z-50 overflow-hidden">
                  <div className="p-4 border-b border-slate-50">
                    <h4 className="text-[11px] font-black uppercase text-slate-400 tracking-widest">Vencimientos Próximos</h4>
                  </div>
                  <div className="p-6 flex flex-col items-center justify-center text-center">
                    {upcomingAlerts.length === 0 ? (
                      <>
                        <div className="w-12 h-12 bg-emerald-400 rounded-full flex items-center justify-center text-white text-xl mb-3 shadow-lg shadow-emerald-50">
                          <i className="fas fa-check"></i>
                        </div>
                        <p className="text-xs font-bold text-slate-500">No tienes vencimientos para hoy</p>
                      </>
                    ) : (
                      <div className="w-full space-y-2">
                         {upcomingAlerts.map(a => (
                           <div key={a.id} className="text-left p-3 bg-slate-50 rounded-xl border border-slate-100 hover:bg-blue-50 transition-all cursor-pointer" onClick={() => { setActiveTab('MOVIMIENTOS'); setFilterStatus(TransactionStatus.PENDING); setShowNotifications(false); }}>
                             <p className="text-xs font-bold text-slate-800 truncate">{a.description}</p>
                             <div className="flex justify-between items-center mt-1">
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{formatDate(a.dueDate!)}</p>
                                <p className="text-[10px] font-black text-rose-500">{formatCurrency(a.amount, a.currency)}</p>
                             </div>
                           </div>
                         ))}
                      </div>
                    )}
                  </div>
                  <div className="p-4 bg-slate-50 border-t border-slate-100 text-center">
                    <button onClick={() => { setActiveTab('MOVIMIENTOS'); setFilterStatus(TransactionStatus.PENDING); setShowNotifications(false); }} className="text-[10px] font-black uppercase text-blue-600 tracking-widest hover:text-blue-700 transition-all">
                      Ver todos los movimientos
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button onClick={() => { setEditingTransaction(null); setIsFormOpen(true); }} className="bg-blue-600 text-white px-6 py-3.5 rounded-xl font-bold text-xs shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all flex items-center transform active:scale-95">
              <i className="fas fa-plus mr-2"></i> NUEVO REGISTRO
            </button>
          </div>
        </header>

        {activeTab === 'RESUMEN' && <Dashboard transactions={transactions} accounts={accounts} preferences={preferences} isAdmin={isUserAdmin} onToggleStatus={handleToggleStatus} />}
        
        {activeTab === 'CUENTAS' && <AccountExplorer accounts={accounts} transactions={transactions} onEditTransaction={(t) => { setEditingTransaction(t); setIsFormOpen(true); }} onDeleteTransaction={handleDeleteTransaction} />}

        {activeTab === 'MOVIMIENTOS' && (
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-6 border-b border-slate-100 flex flex-wrap gap-4 items-center bg-white">
              <div className="relative flex-1 min-w-[250px]">
                <i className="fas fa-search absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 text-xs"></i>
                <input 
                  type="text" 
                  placeholder="Buscar descripción..." 
                  value={searchQuery} 
                  onChange={e => setSearchQuery(e.target.value)} 
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl pl-12 pr-4 py-3 text-xs font-medium outline-none focus:ring-2 focus:ring-blue-500 transition-all" 
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <select value={filterType} onChange={e => setFilterType(e.target.value as any)} className="bg-white border border-slate-200 px-4 py-3 rounded-xl text-[11px] font-bold text-slate-600 outline-none hover:bg-slate-50 transition-all cursor-pointer">
                  <option value="ALL">Todos los Tipos</option>
                  <option value={TransactionType.INCOME}>Ingresos</option>
                  <option value={TransactionType.EXPENSE}>Egresos</option>
                  <option value={TransactionType.TRANSFER}>Transferencias</option>
                </select>
                <select value={filterCurrency} onChange={e => setFilterCurrency(e.target.value as any)} className="bg-white border border-slate-200 px-4 py-3 rounded-xl text-[11px] font-bold text-slate-600 outline-none hover:bg-slate-50 transition-all cursor-pointer">
                  <option value="ALL">Todas las Monedas</option>
                  <option value="ARS">ARS</option>
                  <option value="USD">USD</option>
                </select>
                <select value={filterStatus} onChange={e => setFilterStatus(e.target.value as any)} className="bg-white border border-slate-200 px-4 py-3 rounded-xl text-[11px] font-bold text-slate-600 outline-none hover:bg-slate-50 transition-all cursor-pointer">
                  <option value="ALL">Todos los Estados</option>
                  <option value={TransactionStatus.PAID}>Pagados</option>
                  <option value={TransactionStatus.PENDING}>Pendientes</option>
                  <option value={TransactionStatus.OVERDUE}>Vencidos</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50/50 text-[10px] font-black uppercase text-slate-400 tracking-widest border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-5">Fecha</th>
                    <th className="px-6 py-5">Descripción</th>
                    <th className="px-6 py-5 text-center">Moneda</th>
                    <th className="px-6 py-5 text-right">Monto</th>
                    <th className="px-6 py-5 text-center">Estado</th>
                    <th className="px-6 py-5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filteredTransactions.map(t => (
                    <tr key={t.id} className="hover:bg-blue-50/30 transition-all group">
                      <td className="px-6 py-6 text-xs font-bold text-slate-500">{formatDate(t.date)}</td>
                      <td className="px-6 py-6">
                        <div className="flex flex-col">
                          <span className="text-xs font-bold text-slate-800">{t.description}</span>
                          <div className="flex items-center mt-0.5 space-x-1.5">
                            <span className="text-[9px] font-bold text-blue-500 uppercase tracking-widest">{t.category}</span>
                            {t.type === TransactionType.TRANSFER && (
                              <span className="text-[9px] text-slate-400 font-medium">
                                ({getAccountName(t.accountId)} <i className="fas fa-arrow-right mx-1 text-[7px]"></i> {getAccountName(t.toAccountId!)})
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-6 text-center">
                        <span className="bg-slate-100 text-[9px] font-black text-slate-400 px-2.5 py-1.5 rounded-lg border border-slate-200">{t.currency}</span>
                      </td>
                      <td className={`px-6 py-6 text-sm font-black text-right ${t.type === 'INCOME' ? 'text-emerald-500' : t.type === 'EXPENSE' ? 'text-slate-800' : 'text-blue-500'}`}>
                        {t.type === 'INCOME' ? '+' : t.type === 'EXPENSE' ? '-' : '🔄'} {formatCurrency(t.amount, t.currency)}
                      </td>
                      <td className="px-6 py-6 text-center">
                        <span className={`px-3.5 py-1.5 rounded-lg text-[9px] font-black uppercase border transition-all ${getStatusColor(t.status)}`}>
                          {formatStatus(t.status)}
                        </span>
                      </td>
                      <td className="px-6 py-6 text-right">
                        <div className="flex justify-end space-x-2">
                          <button onClick={() => { setEditingTransaction(t); setIsFormOpen(true); }} className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center">
                            <i className="fas fa-edit text-xs"></i>
                          </button>
                          <button onClick={() => handleDeleteTransaction(t.id)} className="w-8 h-8 rounded-lg bg-rose-50 text-rose-500 hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center">
                            <i className="fas fa-trash-alt text-xs"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredTransactions.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-16 text-center">
                        <i className="fas fa-folder-open text-3xl text-slate-200 mb-3 block"></i>
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">No se encontraron movimientos</p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'REPORTES' && <Reports transactions={transactions} />}

        {activeTab === 'CONFIGURACION' && (
          <div className="space-y-6 pb-16 max-w-5xl mx-auto">
            <div className="flex bg-white p-1.5 rounded-2xl border border-slate-200 inline-flex shadow-sm">
              {['CATEGORIAS', 'CUENTAS', 'USUARIOS', 'PREFERENCIAS'].map(t => (
                (t !== 'USUARIOS' || isUserAdmin) && (
                  <button key={t} onClick={() => setSettingsTab(t as any)} className={`px-6 py-2.5 rounded-xl text-[11px] font-bold uppercase transition-all ${settingsTab === t ? 'bg-blue-600 text-white shadow-lg shadow-blue-50' : 'text-slate-500 hover:text-blue-600'}`}>{t}</button>
                )
              ))}
            </div>
            
            {settingsTab === 'CATEGORIAS' && (
              <CategoryManager 
                categories={categories} 
                onAdd={async cat => { if(currentUser) { await api.saveCategory(currentUser.id, cat); fetchData(); } }} 
                onUpdate={async (id, cat) => { if(currentUser) { await api.updateCategory(currentUser.id, id, cat); fetchData(); } }}
                onDelete={async id => { if(currentUser && confirm('¿Borrar categoría?')) { await api.deleteCategory(currentUser.id, id); fetchData(); } }} 
              />
            )}
            
            {settingsTab === 'CUENTAS' && (
              <AccountManager 
                accounts={accounts} 
                onAdd={async acc => { if(currentUser) { try { await api.saveAccount(currentUser.id, acc); fetchData(); } catch(e) { alert('Error al crear cuenta'); } } }} 
                onUpdate={async (id, acc) => { if(currentUser) { try { await api.updateAccount(currentUser.id, id, acc); fetchData(); } catch(e) { alert('Error al actualizar cuenta'); } } }}
                onDelete={async id => { if(currentUser && confirm('¿Seguro quieres eliminar esta cuenta?')) { try { await api.deleteAccount(currentUser.id, id); fetchData(); } catch(e) { alert('No se pudo eliminar la cuenta'); } } }} 
              />
            )}
            
            {settingsTab === 'USUARIOS' && isUserAdmin && <UserManager />}
            
            {settingsTab === 'PREFERENCIAS' && (
              <form onSubmit={handleSavePreferences} className="space-y-6">
                <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm space-y-8">
                  <h3 className="text-lg font-black text-slate-800 flex items-center">
                    <i className="fas fa-sliders-h mr-3 text-blue-600"></i> Ajustes Generales
                  </h3>
                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-3 tracking-widest">Email Notificaciones</label>
                      <input type="email" value={preferences.notificationEmail || ''} onChange={e => setPreferences({...preferences, notificationEmail: e.target.value})} className="w-full bg-slate-50 border border-slate-100 py-3.5 px-4 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500 outline-none transition-all" placeholder="tu@email.com" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-3 tracking-widest">Moneda Principal</label>
                      <select value={preferences.currency} onChange={e => setPreferences({...preferences, currency: e.target.value})} className="w-full bg-slate-50 border border-slate-100 py-3.5 px-4 rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500 outline-none transition-all cursor-pointer">
                        <option value="ARS">ARS - Pesos</option>
                        <option value="USD">USD - Dólares</option>
                      </select>
                    </div>
                  </div>
                  <label className="flex items-center space-x-4 cursor-pointer p-1.5 rounded-xl hover:bg-slate-50 transition-all inline-flex">
                    <div className="relative inline-flex items-center">
                      <input type="checkbox" className="sr-only peer" checked={preferences.enableNotifications} onChange={e => setPreferences({...preferences, enableNotifications: e.target.checked})} />
                      <div className="w-12 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600 shadow-inner"></div>
                    </div>
                    <span className="text-xs font-bold text-slate-700">Activar alertas automáticas por correo</span>
                  </label>
                </div>

                <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm space-y-8">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-black text-slate-800 flex items-center">
                      <i className="fas fa-envelope-open-text mr-3 text-blue-600"></i> Servidor SMTP
                    </h3>
                    <button type="button" onClick={handleTestSmtp} className="text-[10px] font-bold uppercase text-blue-600 tracking-widest hover:underline hover:text-blue-700 transition-all">Probar SMTP</button>
                  </div>
                  <div className="grid md:grid-cols-3 gap-6">
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-3 tracking-widest">Host del Servidor</label>
                      <input type="text" value={preferences.smtpHost || ''} onChange={e => setPreferences({...preferences, smtpHost: e.target.value})} className="w-full bg-slate-50 border border-slate-100 py-3.5 px-4 rounded-xl text-sm font-medium" placeholder="smtp.gmail.com" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-3 tracking-widest">Puerto</label>
                      <input type="number" value={preferences.smtpPort || ''} onChange={e => setPreferences({...preferences, smtpPort: parseInt(e.target.value) || 587})} className="w-full bg-slate-50 border border-slate-100 py-3.5 px-4 rounded-xl text-sm font-medium" placeholder="587" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-3 tracking-widest">Usuario / Email</label>
                      <input type="text" value={preferences.smtpUser || ''} onChange={e => setPreferences({...preferences, smtpUser: e.target.value})} className="w-full bg-slate-50 border border-slate-100 py-3.5 px-4 rounded-xl text-sm font-medium" placeholder="usuario@gmail.com" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-3 tracking-widest">Contraseña</label>
                      <input type="password" value={preferences.smtpPass || ''} onChange={e => setPreferences({...preferences, smtpPass: e.target.value})} className="w-full bg-slate-50 border border-slate-100 py-3.5 px-4 rounded-xl text-sm font-medium" placeholder="••••••••" />
                    </div>
                    <div className="flex items-end">
                       <label className="flex items-center space-x-3 cursor-pointer p-4 bg-slate-50 rounded-xl border border-slate-100 w-full hover:bg-slate-100 transition-all">
                          <input type="checkbox" checked={preferences.smtpSecure} onChange={e => setPreferences({...preferences, smtpSecure: e.target.checked})} className="w-5 h-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
                          <span className="text-xs font-bold text-slate-700 tracking-tighter">Utilizar SSL/TLS</span>
                       </label>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm space-y-8">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-black text-slate-800 flex items-center">
                      <i className="fab fa-telegram-plane mr-3 text-blue-500"></i> Alertas Telegram
                    </h3>
                    <button type="button" onClick={handleTestTelegram} className="text-[10px] font-bold uppercase text-blue-600 tracking-widest hover:underline hover:text-blue-700 transition-all">Probar Telegram</button>
                  </div>
                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-3 tracking-widest">Token del Bot</label>
                      <input type="text" value={preferences.telegramBotToken || ''} onChange={e => setPreferences({...preferences, telegramBotToken: e.target.value})} className="w-full bg-slate-50 border border-slate-100 py-3.5 px-4 rounded-xl text-sm font-medium" placeholder="Bot Token..." />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-3 tracking-widest">Chat ID Personal</label>
                      <input type="text" value={preferences.telegramChatId || ''} onChange={e => setPreferences({...preferences, telegramChatId: e.target.value})} className="w-full bg-slate-50 border border-slate-100 py-3.5 px-4 rounded-xl text-sm font-medium" placeholder="Chat ID..." />
                    </div>
                  </div>
                  <label className="flex items-center space-x-4 cursor-pointer p-1.5 rounded-xl hover:bg-slate-50 transition-all inline-flex">
                    <div className="relative inline-flex items-center">
                      <input type="checkbox" className="sr-only peer" checked={preferences.telegramEnabled} onChange={e => setPreferences({...preferences, telegramEnabled: e.target.checked})} />
                      <div className="w-12 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600 shadow-inner"></div>
                    </div>
                    <span className="text-xs font-bold text-slate-700">Habilitar notificaciones inmediatas por Telegram</span>
                  </label>
                </div>

                <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm space-y-8">
                  <h3 className="text-lg font-black text-slate-800 flex items-center">
                    <i className="fas fa-calendar-alt mr-3 text-blue-600"></i> Sincronización de Calendario
                  </h3>
                  <div className="space-y-6">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-3 tracking-widest">DNS / Dominio Público (Base)</label>
                      <input type="text" value={preferences.publicUrl || ''} onChange={e => setPreferences({...preferences, publicUrl: e.target.value})} className="w-full bg-slate-50 border border-slate-100 py-3.5 px-4 rounded-xl text-sm font-medium" placeholder="http://vpnjcoppini.synology.me" />
                      <p className="text-[10px] text-slate-400 font-medium mt-3 italic">Ingresa el dominio público que configuraste en tu router/NAS para conectar con Google Calendar.</p>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-400 mb-3 tracking-widest">URL Final para Google Calendar (Webcal)</label>
                      <div className="p-3 bg-blue-50/50 rounded-2xl border border-blue-100 flex items-center justify-between shadow-inner">
                         <code className="text-[11px] font-bold text-blue-700 break-all">{preferences.publicUrl || 'http://dominio'}/api/calendar/{currentUser.id}</code>
                         <button type="button" onClick={copyWebcalUrl} className="w-9 h-9 bg-white border border-blue-200 rounded-lg text-blue-600 hover:bg-blue-600 hover:text-white transition-all flex items-center justify-center shadow-sm">
                            <i className="fas fa-copy text-[10px]"></i>
                         </button>
                      </div>
                      <p className="text-[10px] text-slate-400 font-medium mt-3 italic">Usa esta URL en "Añadir desde URL" en Google Calendar o Apple Calendar.</p>
                    </div>
                  </div>
                  <label className="flex items-center space-x-4 cursor-pointer p-1.5 rounded-xl hover:bg-slate-50 transition-all inline-flex">
                    <div className="relative inline-flex items-center">
                      <input type="checkbox" className="sr-only peer" checked={preferences.autoCalendar} onChange={e => setPreferences({...preferences, autoCalendar: e.target.checked})} />
                      <div className="w-12 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600 shadow-inner"></div>
                    </div>
                    <span className="text-xs font-bold text-slate-700">Habilitar exportación automática de movimientos</span>
                  </label>
                </div>

                <button type="submit" disabled={isSavingPrefs} className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold text-sm uppercase shadow-xl shadow-blue-100 hover:bg-blue-700 transition-all transform active:scale-[0.98]">
                  {isSavingPrefs ? 'Actualizando...' : 'Actualizar toda la configuración'}
                </button>
              </form>
            )}
          </div>
        )}
      </main>

      {isFormOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-center justify-center p-6">
          <div className="max-w-lg w-full">
            <TransactionForm categories={categories} accounts={accounts} onSave={handleSaveTransaction} onCancel={() => { setIsFormOpen(false); setEditingTransaction(null); }} initialData={editingTransaction || undefined} autoCalendarPreference={preferences.autoCalendar} />
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
