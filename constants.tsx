
import { TransactionType, Category } from './types.ts';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: '1', name: 'Salario', type: TransactionType.INCOME, color: '#10b981' },
  { id: '2', name: 'Freelance', type: TransactionType.INCOME, color: '#059669' },
  { id: '3', name: 'Vivienda', type: TransactionType.EXPENSE, color: '#3b82f6' },
  { id: '4', name: 'Alimentación', type: TransactionType.EXPENSE, color: '#f59e0b' },
  { id: '5', name: 'Transporte', type: TransactionType.EXPENSE, color: '#ef4444' },
  { id: '6', name: 'Salud', type: TransactionType.EXPENSE, color: '#8b5cf6' },
  { id: '7', name: 'Entretenimiento', type: TransactionType.EXPENSE, color: '#ec4899' },
  { id: '8', name: 'Suscripciones', type: TransactionType.EXPENSE, color: '#64748b' }
];

export const CATEGORY_COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', 
  '#06b6d4', '#f97316', '#14b8a6', '#f43f5e', '#a855f7', '#6366f1'
];
