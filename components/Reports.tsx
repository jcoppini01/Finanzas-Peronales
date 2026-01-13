
import React, { useState, useMemo, useEffect } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, PieChart, Pie, Cell, Legend 
} from 'recharts';
import { Transaction, TransactionType, BudgetInsight, Currency } from '../types.ts';
import { formatCurrency, formatDate, safeParseDate } from '../helpers.ts';
import { analyzeFinances } from '../services/geminiService.ts';

interface ReportsProps {
  transactions: Transaction[];
}

const Reports: React.FC<ReportsProps> = ({ transactions }) => {
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number | 'ALL'>('ALL');
  const [isReady, setIsReady] = useState(false);
  const [aiReport, setAiReport] = useState<BudgetInsight | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#f43f5e', '#a855f7'];
  const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

  // Sincronización de dimensiones para Recharts
  useEffect(() => {
    setIsReady(false);
    const timer = setTimeout(() => setIsReady(true), 250);
    return () => clearTimeout(timer);
  }, [selectedYear, selectedMonth, transactions.length]);

  const availableYears = useMemo(() => {
    if (!transactions.length) return [new Date().getFullYear()];
    const years = transactions.map(t => safeParseDate(t.date).getFullYear());
    const unique = Array.from(new Set(years)).filter(y => !isNaN(y));
    return unique.length > 0 ? unique.sort((a, b) => b - a) : [new Date().getFullYear()];
  }, [transactions]);

  useEffect(() => {
    let isMounted = true;
    if (transactions.length > 0) {
      const getReportAi = async () => {
        setLoadingAi(true);
        try {
          const res = await analyzeFinances(transactions);
          if (isMounted) setAiReport(res);
        } catch (e) {
          console.error("Error IA en Reportes:", e);
        } finally {
          if (isMounted) setLoadingAi(false);
        }
      };
      getReportAi();
    }
    return () => { isMounted = false; };
  }, [transactions.length]);

  const filteredTxs = useMemo(() => {
    return transactions.filter(t => {
      const d = safeParseDate(t.date);
      const matchYear = d.getFullYear() === selectedYear;
      const matchMonth = selectedMonth === 'ALL' || d.getMonth() === selectedMonth;
      return matchYear && matchMonth;
    });
  }, [transactions, selectedYear, selectedMonth]);

  const stats = useMemo(() => {
    const income = filteredTxs.filter(t => t.type === TransactionType.INCOME).reduce((sum, t) => sum + Number(t.amount || 0), 0);
    const expense = filteredTxs.filter(t => t.type === TransactionType.EXPENSE).reduce((sum, t) => sum + Number(t.amount || 0), 0);
    return { income, expense, balance: income - expense };
  }, [filteredTxs]);

  const chartData = useMemo(() => {
    // Si estamos en vista anual, agrupamos por meses
    if (selectedMonth === 'ALL') {
      const data = MONTHS.map(m => ({ name: m.slice(0, 3), ingresos: 0, egresos: 0 }));
      transactions.forEach(tx => {
        const d = safeParseDate(tx.date);
        if (d.getFullYear() === selectedYear) {
          const mIdx = d.getMonth();
          const amt = Number(tx.amount || 0);
          if (tx.type === TransactionType.INCOME) data[mIdx].ingresos += amt;
          else if (tx.type === TransactionType.EXPENSE) data[mIdx].egresos += amt;
        }
      });
      return data;
    } else {
      // Si estamos en un mes específico, agrupamos por días para mayor detalle
      const daysInMonth = new Date(selectedYear, (selectedMonth as number) + 1, 0).getDate();
      const data = Array.from({ length: daysInMonth }, (_, i) => ({ name: (i + 1).toString(), ingresos: 0, egresos: 0 }));
      filteredTxs.forEach(tx => {
        const d = safeParseDate(tx.date);
        const day = d.getDate();
        const amt = Number(tx.amount || 0);
        if (day <= daysInMonth) {
          if (tx.type === TransactionType.INCOME) data[day - 1].ingresos += amt;
          else if (tx.type === TransactionType.EXPENSE) data[day - 1].egresos += amt;
        }
      });
      return data;
    }
  }, [transactions, selectedYear, selectedMonth, filteredTxs]);

  const categoryData = useMemo(() => {
    const categories: Record<string, number> = {};
    filteredTxs.filter(t => t.type === TransactionType.EXPENSE).forEach(t => {
      categories[t.category] = (categories[t.category] || 0) + Number(t.amount || 0);
    });
    return Object.entries(categories)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [filteredTxs]);

  return (
    <div className="space-y-8 animate-fade-in pb-20">
      <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm flex flex-col md:flex-row justify-between items-center gap-6">
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-50">
            <i className="fas fa-chart-pie"></i>
          </div>
          <div>
            <h3 className="text-xl font-black text-slate-900 leading-none uppercase tracking-tight">Reportes de {selectedYear}</h3>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">Sincronización Inteligente</p>
          </div>
        </div>

        <div className="flex gap-3">
          <select value={selectedYear} onChange={e => setSelectedYear(Number(e.target.value))} className="bg-slate-50 border border-slate-200 px-5 py-3 rounded-2xl text-xs font-black text-slate-700 outline-none hover:bg-slate-100 transition-all">
            {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={selectedMonth} onChange={e => setSelectedMonth(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))} className="bg-slate-50 border border-slate-200 px-5 py-3 rounded-2xl text-xs font-black text-slate-700 outline-none hover:bg-slate-100 transition-all">
            <option value="ALL">Todo el Año</option>
            {MONTHS.map((m, i) => <option key={i} value={i}>{m}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: 'Ingresos', val: stats.income, col: 'emerald' },
          { label: 'Egresos', val: stats.expense, col: 'rose' },
          { label: 'Neto', val: stats.balance, col: stats.balance >= 0 ? 'blue' : 'rose' }
        ].map((c, i) => (
          <div key={i} className="bg-white p-8 rounded-[35px] border border-slate-100 shadow-sm transition-all hover:shadow-md">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{c.label}</p>
            <h2 className={`text-3xl font-black tracking-tighter text-${c.col}-500`}>{formatCurrency(c.val, Currency.ARS)}</h2>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="bg-blue-700 p-8 rounded-[40px] shadow-xl text-white flex flex-col min-h-[450px] relative overflow-hidden">
           <div className="absolute top-0 right-0 p-8 opacity-10"><i className="fas fa-brain text-8xl"></i></div>
           <h3 className="text-lg font-black mb-8 relative z-10"><i className="fas fa-robot mr-3"></i> Auditoría IA</h3>
           {loadingAi ? (
              <div className="space-y-6 flex-1 relative z-10">
                <div className="h-4 bg-white/10 rounded-full w-3/4 animate-pulse"></div>
                <div className="h-4 bg-white/10 rounded-full w-full animate-pulse"></div>
                <div className="h-32 bg-white/5 rounded-3xl w-full animate-pulse"></div>
              </div>
           ) : aiReport ? (
             <div className="space-y-6 flex-1 overflow-y-auto custom-scrollbar pr-2 relative z-10 animate-fade-in">
                <p className="italic text-sm leading-relaxed font-medium bg-white/10 p-5 rounded-3xl border border-white/10">"{aiReport.summary}"</p>
                <div className="space-y-3">
                  {(aiReport.recommendations || []).map((r, i) => (
                    <div key={i} className="p-4 bg-white/5 border border-white/5 rounded-2xl text-[11px] font-bold group hover:bg-white/10 transition-all">
                      <i className="fas fa-lightbulb text-amber-300 mr-3"></i> {r}
                    </div>
                  ))}
                </div>
             </div>
           ) : (
             <div className="flex-1 flex flex-col items-center justify-center text-center opacity-40 space-y-3">
                <i className="fas fa-circle-exclamation text-3xl"></i>
                <p className="text-[10px] font-black uppercase tracking-widest">Análisis no disponible sin API Key</p>
             </div>
           )}
        </div>

        <div className="lg:col-span-2 bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 min-h-[450px] flex flex-col transition-all hover:shadow-md">
          <div className="mb-10 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
            <div>
              <h3 className="text-xl font-black text-slate-900 leading-none">{selectedMonth === 'ALL' ? 'Evolución Anual' : `Detalle de ${MONTHS[selectedMonth as number]}`}</h3>
              <p className="text-[10px] text-slate-400 font-black uppercase mt-2 tracking-widest">Flujo de Fondos</p>
            </div>
            <div className="flex gap-4">
              <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm"></span><span className="text-[9px] font-black text-slate-400 uppercase">Ingresos</span></div>
              <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-sm"></span><span className="text-[9px] font-black text-slate-400 uppercase">Egresos</span></div>
            </div>
          </div>
          
          <div className="flex-1 w-full relative min-h-[300px]">
            {isReady && chartData.length > 0 ? (
              <ResponsiveContainer key={`report-chart-${selectedYear}-${selectedMonth}`} width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fontSize: 9, fill: '#94a3b8', fontWeight: 800}} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{fontSize: 8, fill: '#cbd5e1', fontWeight: 700}} tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
                  <Tooltip cursor={{ fill: '#f8fafc', radius: 4 }} contentStyle={{ borderRadius: '15px', border: 'none', backgroundColor: '#1e293b', color: '#fff', fontSize: '10px', fontWeight: 'bold' }} />
                  <Bar dataKey="ingresos" fill="#10b981" radius={[4, 4, 0, 0]} barSize={selectedMonth === 'ALL' ? 20 : 10} />
                  <Bar dataKey="egresos" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={selectedMonth === 'ALL' ? 20 : 10} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex flex-col items-center justify-center opacity-10">
                <i className="fas fa-chart-line text-5xl mb-3"></i>
                <p className="text-[10px] font-black uppercase tracking-widest">Procesando datos del reporte...</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 min-h-[400px] flex flex-col transition-all hover:shadow-md">
          <h3 className="text-xl font-black text-slate-900 mb-1">Gastos por Categoría</h3>
          <p className="text-[10px] text-slate-400 font-black uppercase mb-8 tracking-widest">Desglose del Periodo</p>
          <div className="flex-1 flex flex-col md:flex-row items-center gap-6">
            <div className="w-full md:w-1/2 h-[250px] relative">
              {isReady && categoryData.length > 0 ? (
                <ResponsiveContainer key={`pie-chart-${selectedYear}-${selectedMonth}`} width="100%" height="100%">
                   <PieChart>
                     <Pie data={categoryData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={5} dataKey="value">
                        {categoryData.map((e, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} strokeWidth={0} />)}
                     </Pie>
                     <Tooltip contentStyle={{ borderRadius: '15px', border: 'none', backgroundColor: '#1e293b', color: '#fff', fontSize: '10px' }} />
                   </PieChart>
                </ResponsiveContainer>
              ) : <div className="h-full flex items-center justify-center opacity-10"><i className="fas fa-chart-pie text-5xl"></i></div>}
            </div>
            <div className="w-full md:w-1/2 space-y-2 max-h-[250px] overflow-y-auto custom-scrollbar pr-2">
               {categoryData.length > 0 ? categoryData.map((c, i) => (
                 <div key={i} className="flex justify-between p-3.5 bg-slate-50/50 rounded-2xl border border-slate-100 hover:bg-white transition-all shadow-sm">
                   <div className="flex items-center gap-3">
                      <span className="w-2.5 h-2.5 rounded-full shadow-sm" style={{backgroundColor: COLORS[i % COLORS.length]}}></span>
                      <span className="text-[10px] font-bold text-slate-600 uppercase tracking-tight line-clamp-1">{c.name}</span>
                   </div>
                   <span className="text-[10px] font-black text-slate-900 ml-2">{formatCurrency(c.value)}</span>
                 </div>
               )) : (
                 <p className="text-center py-10 text-[9px] font-black text-slate-300 uppercase tracking-[0.2em]">Sin gastos en este periodo</p>
               )}
            </div>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 min-h-[400px] flex flex-col transition-all hover:shadow-md">
          <h3 className="text-xl font-black text-slate-900 mb-1">Mayores Gastos</h3>
          <p className="text-[10px] text-slate-400 font-black uppercase mb-8 tracking-widest">Ranking del Periodo</p>
          <div className="flex-1 space-y-3 overflow-y-auto custom-scrollbar pr-2">
             {filteredTxs.filter(t => t.type === TransactionType.EXPENSE).sort((a,b) => Number(b.amount) - Number(a.amount)).slice(0, 5).map((t, i) => (
               <div key={t.id} className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex justify-between items-center group hover:bg-white hover:shadow-sm transition-all">
                  <div className="flex items-center gap-4">
                    <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center text-[10px] font-black text-slate-300 group-hover:bg-blue-600 group-hover:text-white transition-all shadow-sm">{i+1}</div>
                    <div>
                      <p className="text-xs font-bold text-slate-800 line-clamp-1">{t.description}</p>
                      <p className="text-[9px] text-slate-400 uppercase font-black mt-0.5">{t.category} • {formatDate(t.date)}</p>
                    </div>
                  </div>
                  <p className="text-sm font-black text-slate-900 ml-4">{formatCurrency(t.amount, t.currency)}</p>
               </div>
             ))}
             {filteredTxs.filter(t => t.type === TransactionType.EXPENSE).length === 0 && (
               <div className="h-full flex flex-col items-center justify-center opacity-10">
                 <i className="fas fa-receipt text-5xl mb-3"></i>
                 <p className="text-[10px] font-black uppercase tracking-widest">Sin registros</p>
               </div>
             )}
          </div>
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

export default Reports;
