
import React, { useState } from 'react';
import { Category, TransactionType } from '../types';
import { CATEGORY_COLORS } from '../constants';

interface CategoryManagerProps {
  categories: Category[];
  onAdd: (cat: Omit<Category, 'id'>) => void;
  onUpdate: (id: string, cat: Omit<Category, 'id'>) => void;
  onDelete: (id: string) => void;
}

const CategoryManager: React.FC<CategoryManagerProps> = ({ categories, onAdd, onUpdate, onDelete }) => {
  const [name, setName] = useState('');
  const [type, setType] = useState<TransactionType>(TransactionType.EXPENSE);
  const [color, setColor] = useState(CATEGORY_COLORS[0]);
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;
    
    if (editingId) {
      onUpdate(editingId, { name, type, color });
    } else {
      onAdd({ name, type, color });
    }
    
    cancelEdit();
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setType(cat.type);
    setColor(cat.color);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setName('');
    setType(TransactionType.EXPENSE);
    setColor(CATEGORY_COLORS[0]);
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
      <h3 className="text-lg font-black mb-6 text-slate-900 flex items-center">
        <i className="fas fa-tags mr-2 text-blue-500"></i> {editingId ? 'Editar Categoría' : 'Administrar Categorías'}
      </h3>
      
      <form onSubmit={handleSubmit} className="mb-6 p-5 bg-slate-50/50 rounded-2xl border border-slate-100 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[9px] font-bold text-slate-400 uppercase mb-2 tracking-widest ml-1">Nombre</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder="Ej. Compras Online..."
            />
          </div>
          <div>
            <label className="block text-[9px] font-bold text-slate-400 uppercase mb-2 tracking-widest ml-1">Flujo</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as TransactionType)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs font-bold focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
            >
              <option value={TransactionType.INCOME}>Ingreso (+)</option>
              <option value={TransactionType.EXPENSE}>Egreso (-)</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-[9px] font-bold text-slate-400 uppercase mb-2 tracking-widest ml-1">Color</label>
          <div className="flex flex-wrap gap-2 p-1">
            {CATEGORY_COLORS.slice(0, 12).map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`w-6 h-6 rounded-full border-2 shadow-sm transition-transform hover:scale-110 ${color === c ? 'border-slate-800 ring-2 ring-slate-100 scale-110' : 'border-transparent'}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 bg-blue-600 text-white text-[11px] font-black uppercase py-3 rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-50 transition transform active:scale-[0.98]"
          >
            {editingId ? 'Guardar Cambios' : 'Agregar Categoría'}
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
        {categories.map(cat => (
          <div key={cat.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-white hover:border-blue-100 transition shadow-sm group">
            <div className="flex items-center">
              <div className="w-8 h-8 rounded-lg mr-3 shadow-inner flex items-center justify-center text-white" style={{ backgroundColor: cat.color }}>
                <i className={`fas ${cat.type === TransactionType.INCOME ? 'fa-arrow-up' : 'fa-arrow-down'} text-[10px]`}></i>
              </div>
              <div>
                <span className="text-xs font-bold text-slate-800">{cat.name}</span>
                <span className={`text-[8px] ml-2 px-2 py-0.5 rounded font-black uppercase tracking-widest ${cat.type === TransactionType.INCOME ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' : 'bg-rose-50 text-rose-600 border border-rose-100'}`}>
                  {cat.type === TransactionType.INCOME ? 'Ingreso' : 'Egreso'}
                </span>
              </div>
            </div>
            <div className="flex items-center space-x-1">
              <button 
                onClick={() => startEdit(cat)}
                className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 transition-all flex items-center justify-center hover:bg-blue-600 hover:text-white"
              >
                <i className="fas fa-pencil-alt text-[10px]"></i>
              </button>
              <button 
                onClick={() => onDelete(cat.id)}
                className="w-8 h-8 rounded-lg bg-rose-50 text-rose-400 transition-all flex items-center justify-center hover:bg-rose-500 hover:text-white"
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

export default CategoryManager;
