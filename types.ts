
export enum TransactionType {
  INCOME = 'INCOME',
  EXPENSE = 'EXPENSE',
  TRANSFER = 'TRANSFER'
}

export enum TransactionStatus {
  PAID = 'PAID',
  PENDING = 'PENDING',
  OVERDUE = 'OVERDUE'
}

export enum Currency {
  ARS = 'ARS',
  USD = 'USD'
}

export interface Account {
  id: string;
  userId: string;
  name: string;
  currency: Currency;
  initialBalance: number;
}

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  color: string;
}

export interface User {
  id: string;
  username: string;
  email: string;
  isAdmin?: boolean;
  isActive?: boolean;
}

export interface Transaction {
  id: string;
  userId: string;
  accountId: string;
  toAccountId?: string; // Cuenta de destino para transferencias
  description: string;
  amount: number;
  currency: Currency;
  type: TransactionType;
  category: string;
  date: string;
  dueDate?: string;
  status: TransactionStatus;
  isSyncedToCalendar?: boolean;
}

export interface BudgetInsight {
  summary: string;
  recommendations: string[];
  alertLevel: 'low' | 'medium' | 'high';
}

export interface UserPreferences {
  currency: string;
  enableNotifications: boolean;
  notificationEmail?: string;
  autoCalendar: boolean;
  lastSync?: string;
  publicUrl?: string; 
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  smtpSecure?: boolean;
  // Telegram Config
  telegramEnabled?: boolean;
  telegramBotToken?: string;
  telegramChatId?: string;
}
