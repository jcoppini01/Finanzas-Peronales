
import { Transaction, Currency, TransactionType, TransactionStatus } from "../types.ts";

export const safeParseDate = (dateInput: any): Date => {
  if (!dateInput) return new Date();
  if (dateInput instanceof Date) return dateInput;
  
  const dateStr = String(dateInput);
  let d = new Date(dateStr);
  
  // Si el parseo estándar falla (común con formatos DD/MM/YYYY o inconsistencias de zona horaria)
  if (isNaN(d.getTime())) {
    const parts = dateStr.split(/[-/]/);
    if (parts.length === 3) {
      // Caso YYYY-MM-DD
      if (parts[0].length === 4) {
        d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
      } 
      // Caso DD/MM/YYYY
      else if (parts[2].length === 4) {
        d = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
      }
    }
  }
  return d;
};

export const formatCurrency = (amount: number, currency: Currency = Currency.ARS) => {
  return new Intl.NumberFormat(currency === Currency.ARS ? 'es-AR' : 'en-US', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2
  }).format(amount);
};

export const formatDate = (dateInput: string | Date) => {
  if (!dateInput) return '-';
  const d = safeParseDate(dateInput);
  return d.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
};

export const formatStatus = (status: TransactionStatus | string) => {
  switch (status) {
    case TransactionStatus.PAID: return 'Pagado';
    case TransactionStatus.PENDING: return 'Pendiente';
    case TransactionStatus.OVERDUE: return 'Vencido';
    default: return status;
  }
};

export const getStatusColor = (status: string) => {
  switch (status) {
    case 'PAID': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
    case 'PENDING': return 'bg-amber-100 text-amber-700 border-amber-200';
    case 'OVERDUE': return 'bg-rose-100 text-rose-700 border-rose-200';
    default: return 'bg-slate-100 text-slate-700 border-slate-200';
  }
};

export const exportTransactionsToICS = (transactions: Transaction[]) => {
  const pending = transactions.filter(t => 
    t.status !== TransactionStatus.PAID && 
    t.isSyncedToCalendar === true
  );

  if (pending.length === 0) return null;

  const now = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  let icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FinanzaSmart//NONSGML v1.0//ES',
    'X-WR-CALNAME:FinanzaSmart AI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH'
  ].join('\r\n');

  pending.forEach(t => {
    const d = safeParseDate(t.dueDate || t.date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dtStart = `${year}${month}${day}`;
    
    const nextD = new Date(d);
    nextD.setDate(d.getDate() + 1);
    const nYear = nextD.getFullYear();
    const nMonth = String(nextD.getMonth() + 1).padStart(2, '0');
    const nDay = String(nextD.getDate()).padStart(2, '0');
    const dtEnd = `${nYear}${nMonth}${nDay}`;

    const label = t.type === TransactionType.INCOME ? 'COBRO' : 'PAGO';

    icsContent += '\r\n' + [
      'BEGIN:VEVENT',
      `UID:${t.id}@finanzasmart.ai`,
      `DTSTAMP:${now}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${label}: ${t.description}`,
      `DESCRIPTION:Categoria: ${t.category} - Estado actual: ${t.status}`,
      'STATUS:CONFIRMED',
      'TRANSP:TRANSPARENT',
      'END:VEVENT'
    ].join('\r\n');
  });

  icsContent += '\r\nEND:VCALENDAR';
  return icsContent;
};
