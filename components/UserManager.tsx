
import React, { useEffect, useState } from 'react';
import { User } from '../types';
import { api } from '../services/apiService';

const UserManager: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    isAdmin: false,
    isActive: true
  });

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const list = await api.getUsers();
      setUsers(list);
    } catch (e) {
      console.error("Error loading users:", e);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({ username: '', email: '', password: '', isAdmin: false, isActive: true });
    setEditingUser(null);
    setIsFormOpen(false);
  };

  const handleEdit = (user: User) => {
    setEditingUser(user);
    setFormData({
      username: user.username,
      email: user.email,
      password: '',
      isAdmin: user.isAdmin || false,
      isActive: user.isActive !== false
    });
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editingUser) {
        const updateData: any = {
          username: formData.username,
          email: formData.email,
          isAdmin: formData.isAdmin,
          isActive: formData.isActive
        };
        if (formData.password) updateData.password = formData.password;
        await api.updateUser(editingUser.id, updateData);
      } else {
        await api.register(formData.username, formData.email, formData.password, formData.isAdmin);
      }
      resetForm();
      loadUsers();
    } catch (err: any) {
      alert(err.message || 'Error al procesar');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('¿Estás seguro de eliminar este usuario?')) {
      try {
        await api.deleteUser(id);
        loadUsers();
      } catch (err: any) {
        alert('Error al eliminar: ' + err.message);
      }
    }
  };

  const handleToggleActive = async (user: User) => {
    const nextStatus = !user.isActive;
    try {
      await api.updateUser(user.id, { isActive: Boolean(nextStatus) });
      loadUsers();
    } catch (err: any) {
      alert('Error al cambiar el estado: ' + err.message);
    }
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-black text-slate-900 flex items-center">
           <i className="fas fa-users-cog mr-2 text-blue-600"></i> Usuarios
        </h3>
        <button 
          onClick={() => setIsFormOpen(true)}
          className="bg-blue-600 text-white text-[10px] font-black uppercase px-4 py-2.5 rounded-xl hover:bg-blue-700 transition flex items-center shadow-md shadow-blue-50"
        >
          <i className="fas fa-user-plus mr-1.5"></i> Nuevo
        </button>
      </div>
      
      {isFormOpen && (
        <div className="mb-6 p-6 bg-slate-50/50 rounded-2xl border border-slate-100 space-y-5 animate-fade-in relative shadow-sm">
          <button onClick={resetForm} className="absolute top-4 right-4 text-slate-300 hover:text-slate-500 transition">
             <i className="fas fa-times text-md"></i>
          </button>
          
          <h4 className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-4">
            {editingUser ? 'Editar Perfil' : 'Datos del Usuario'}
          </h4>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[9px] font-bold uppercase text-slate-400 mb-1.5 ml-1 tracking-widest">Nombre</label>
                <input 
                  type="text" required 
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none transition" 
                  value={formData.username} 
                  onChange={e => setFormData({...formData, username: e.target.value})} 
                />
              </div>
              <div>
                <label className="block text-[9px] font-bold uppercase text-slate-400 mb-1.5 ml-1 tracking-widest">Email / User</label>
                <input 
                  type="text" required 
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none transition" 
                  value={formData.email} 
                  onChange={e => setFormData({...formData, email: e.target.value})} 
                />
              </div>
              <div>
                <label className="block text-[9px] font-bold uppercase text-slate-400 mb-1.5 ml-1 tracking-widest">Pass</label>
                <input 
                  type="password" 
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-900 text-xs font-semibold focus:ring-2 focus:ring-blue-500 outline-none transition" 
                  value={formData.password} 
                  onChange={e => setFormData({...formData, password: e.target.value})} 
                  placeholder={editingUser ? "En blanco para mantener" : "••••••••"}
                />
              </div>
              
              <div className="flex gap-4 items-center">
                 <label className="flex items-center space-x-2 cursor-pointer">
                    <input type="checkbox" className="w-4 h-4 rounded text-blue-600" checked={formData.isAdmin} onChange={e => setFormData({...formData, isAdmin: e.target.checked})} />
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Admin</span>
                 </label>
                 <label className="flex items-center space-x-2 cursor-pointer">
                    <input type="checkbox" className="w-4 h-4 rounded text-emerald-600" checked={formData.isActive} onChange={e => setFormData({...formData, isActive: e.target.checked})} />
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Activo</span>
                 </label>
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-3 rounded-xl text-[11px] font-black uppercase hover:bg-blue-700 transition shadow-lg shadow-blue-50">
                Confirmar
              </button>
              <button type="button" onClick={resetForm} className="px-5 py-3 rounded-xl border border-slate-200 bg-white text-slate-500 text-[11px] font-black uppercase hover:bg-slate-50 transition">Salir</button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-1.5">
        {loading ? (
          <div className="text-center py-6 opacity-30">
            <i className="fas fa-circle-notch fa-spin text-xl"></i>
          </div>
        ) : users.map(user => (
          <div key={user.id} className="flex items-center justify-between p-3 border border-slate-100 rounded-xl bg-white hover:border-blue-100 transition shadow-sm group">
            <div className="flex items-center">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs uppercase shadow-inner mr-3 ${user.isActive ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400'}`}>
                {user.username[0]}
              </div>
              <div className="flex flex-col">
                <div className="flex items-center space-x-2">
                  <span className={`text-xs font-bold leading-none ${user.isActive ? 'text-slate-800' : 'text-slate-400'}`}>
                    {user.username}
                  </span>
                  {user.isAdmin && (
                    <span className="text-[7px] font-black uppercase text-blue-500 bg-blue-50 px-1 py-0.5 rounded border border-blue-100 tracking-tighter">
                      Admin
                    </span>
                  )}
                  <span className={`w-1.5 h-1.5 rounded-full ${user.isActive ? 'bg-emerald-500 shadow-[0_0_5px_rgba(16,185,129,0.5)]' : 'bg-rose-400'}`}></span>
                </div>
                <span className="text-[9px] font-medium text-slate-400 mt-1">{user.email}</span>
              </div>
            </div>
            
            <div className="flex items-center space-x-1">
              <button 
                onClick={() => handleEdit(user)} 
                className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white transition flex items-center justify-center"
              >
                <i className="fas fa-pencil-alt text-[9px]"></i>
              </button>
              <button 
                onClick={() => handleToggleActive(user)} 
                className={`w-7 h-7 rounded-lg transition flex items-center justify-center ${user.isActive ? 'bg-amber-50 text-amber-500 hover:bg-amber-500 hover:text-white' : 'bg-emerald-50 text-emerald-500 hover:bg-emerald-500 hover:text-white'}`}
              >
                <i className="fas fa-power-off text-[9px]"></i>
              </button>
              {user.id !== 'admin-id' && (
                <button 
                  onClick={() => handleDelete(user.id)} 
                  className="w-7 h-7 rounded-lg bg-rose-50 text-rose-400 hover:bg-rose-500 hover:text-white transition flex items-center justify-center"
                >
                  <i className="fas fa-trash-alt text-[9px]"></i>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default UserManager;
