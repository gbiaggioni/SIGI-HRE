import React, { useState, useEffect } from 'react';
import { Room, User } from '../types';
import { cn } from '../lib/utils';
import { Plus, Search, Edit2, Trash2, Check, X, MapPin } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface RoomManagementProps {
  onRefresh?: () => void;
  user: User;
  token: string;
}

export const RoomManagement: React.FC<RoomManagementProps> = ({ onRefresh, user, token }) => {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<Partial<Room>>({});
  const [showAddModal, setShowAddModal] = useState(false);

  const fetchWithAuth = async (url: string, options: RequestInit = {}) => {
    const headers = {
      ...options.headers,
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    return fetch(url, { ...options, headers });
  };

  const fetchRooms = async () => {
    const res = await fetchWithAuth('/api/rooms');
    const data = await res.json();
    setRooms(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  const handleSave = async (id: number) => {
    await fetchWithAuth(`/api/rooms/${id}`, {
      method: 'PUT',
      body: JSON.stringify(formData)
    });
    setEditingId(null);
    fetchRooms();
    if (onRefresh) onRefresh();
  };

  const handleDelete = async (id: number) => {
    if (confirm('¿Estás seguro de eliminar esta aula?')) {
      await fetchWithAuth(`/api/rooms/${id}`, { method: 'DELETE' });
      fetchRooms();
      if (onRefresh) onRefresh();
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetchWithAuth('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(formData)
    });
    setShowAddModal(false);
    setFormData({});
    fetchRooms();
    if (onRefresh) onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        {user.role === 'Dirección' && (
          <button 
            onClick={() => { setShowAddModal(true); setFormData({ active: 1, capacity: 30 }); }}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 transition-all"
          >
            <MapPin className="h-4 w-4" />
            Nueva Aula
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/20 backdrop-blur-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/5 text-white/50">
            <tr>
              <th className="p-4 font-medium">Nombre</th>
              <th className="p-4 font-medium">Capacidad</th>
              <th className="p-4 font-medium">Estado</th>
              <th className="p-4 font-medium text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rooms.map(room => (
              <tr key={room.id} className="hover:bg-white/5 transition-colors">
                <td className="p-4">
                  {editingId === room.id ? (
                    <input className="w-full rounded bg-white/10 p-1 text-white outline-none" value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} />
                  ) : (
                    <span className="font-medium text-white">{room.name}</span>
                  )}
                </td>
                <td className="p-4">
                  {editingId === room.id ? (
                    <input type="number" className="w-24 rounded bg-white/10 p-1 text-white outline-none" value={formData.capacity || ''} onChange={e => setFormData({...formData, capacity: parseInt(e.target.value)})} />
                  ) : (
                    <span className="text-white/60">{room.capacity} alumnos</span>
                  )}
                </td>
                <td className="p-4">
                  {editingId === room.id ? (
                    <select className="rounded bg-zinc-100 p-1 text-zinc-900 font-bold outline-none" value={formData.active} onChange={e => setFormData({...formData, active: parseInt(e.target.value)})}>
                      <option value={1} className="text-zinc-900">Habilitada</option>
                      <option value={0} className="text-zinc-900">Deshabilitada</option>
                    </select>
                  ) : (
                    <span className={cn(
                      "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                      room.active ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400"
                    )}>
                      {room.active ? 'Habilitada' : 'Deshabilitada'}
                    </span>
                  )}
                </td>
                <td className="p-4 text-right">
                  <div className="flex justify-end gap-2">
                    {editingId === room.id ? (
                      <>
                        <button onClick={() => handleSave(room.id)} className="text-emerald-400 hover:text-emerald-300"><Check className="h-4 w-4" /></button>
                        <button onClick={() => setEditingId(null)} className="text-red-400 hover:text-red-300"><X className="h-4 w-4" /></button>
                      </>
                    ) : (
                      <>
                        {user.role === 'Dirección' && (
                          <button onClick={() => { setEditingId(room.id); setFormData(room); }} className="text-white/30 hover:text-white"><Edit2 className="h-4 w-4" /></button>
                        )}
                        {user.role === 'Dirección' && (
                          <button onClick={() => handleDelete(room.id)} className="text-white/30 hover:text-red-400"><Trash2 className="h-4 w-4" /></button>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowAddModal(false)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="relative w-full max-w-md rounded-3xl border border-white/10 bg-[#1a1a1a] p-8 shadow-2xl">
              <h3 className="mb-6 text-xl font-bold">Nueva Aula</h3>
              <form onSubmit={handleAdd} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-white/40">Nombre del Aula</label>
                  <input required className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:border-blue-500" onChange={e => setFormData({...formData, name: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-white/40">Capacidad (Alumnos)</label>
                  <input type="number" required className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:border-blue-500" onChange={e => setFormData({...formData, capacity: parseInt(e.target.value)})} />
                </div>
                <div className="flex gap-3 pt-4">
                  <button type="button" onClick={() => setShowAddModal(false)} className="flex-1 rounded-xl border border-white/10 bg-white/5 py-3 text-sm font-bold text-white">Cancelar</button>
                  <button type="submit" className="flex-1 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white">Crear</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
