import React, { useState, useEffect } from 'react';
import { Teacher, User } from '../types';
import { cn } from '../lib/utils';
import { Plus, Search, Edit2, Trash2, Check, X, UserPlus, Upload, FileText } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CustomModal } from './ui/CustomModal';

interface TeacherManagementProps {
  onRefresh?: () => void;
  user: User;
  token: string;
}

export const TeacherManagement: React.FC<TeacherManagementProps> = ({ onRefresh, user, token }) => {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<Partial<Teacher>>({});
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isAlertOpen, setIsAlertOpen] = useState(false);
  const [modalConfig, setModalConfig] = useState({ title: '', message: '', type: 'confirm' as 'confirm' | 'alert', onConfirm: () => {} });
  const [teacherToDelete, setTeacherToDelete] = useState<number | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const fetchWithAuth = async (url: string, options: RequestInit = {}) => {
    const headers = {
      ...options.headers,
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    return fetch(url, { ...options, headers });
  };

  const fetchTeachers = async () => {
    const res = await fetchWithAuth('/api/teachers');
    const data = await res.json();
    setTeachers(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchTeachers();
  }, []);

  const handleSave = async (id: number) => {
    await fetchWithAuth(`/api/teachers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(formData)
    });
    setEditingId(null);
    fetchTeachers();
    if (onRefresh) onRefresh();
  };

  const handleDelete = async (id: number) => {
    setTeacherToDelete(id);
    setModalConfig({
      title: '¿Confirmar eliminación?',
      message: '¿Estás seguro de eliminar este docente? Esta acción borrará también todas sus asignaciones horarias.',
      type: 'confirm',
      onConfirm: async () => {
        try {
          console.log(`Deleting teacher with ID: ${id}`);
          const res = await fetchWithAuth(`/api/teachers/${id}`, { method: 'DELETE' });
          if (!res.ok) throw new Error('Failed to delete teacher');
          const result = await res.json();
          console.log('Delete result:', result);
          
          setModalConfig({
            title: result.changes > 0 ? 'Éxito' : 'Información',
            message: result.changes > 0 ? 'Docente eliminado correctamente.' : 'No se encontró el docente para eliminar.',
            type: 'alert',
            onConfirm: () => {}
          });
          setIsAlertOpen(true);
          fetchTeachers();
          if (onRefresh) onRefresh();
        } catch (error) {
          console.error('Error deleting teacher:', error);
          setModalConfig({
            title: 'Error',
            message: 'Error al eliminar el docente. Por favor, intente de nuevo.',
            type: 'alert',
            onConfirm: () => {}
          });
          setIsAlertOpen(true);
        }
      }
    });
    setIsConfirmOpen(true);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetchWithAuth('/api/teachers', {
      method: 'POST',
      body: JSON.stringify(formData)
    });
    setShowAddModal(false);
    setFormData({});
    fetchTeachers();
    if (onRefresh) onRefresh();
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setModalConfig({
      title: '¿Confirmar eliminación masiva?',
      message: `¿Estás seguro de eliminar ${selectedIds.length} docentes? Esta acción es irreversible.`,
      type: 'confirm',
      onConfirm: async () => {
        try {
          const res = await fetchWithAuth('/api/teachers/bulk-delete', {
            method: 'POST',
            body: JSON.stringify({ ids: selectedIds })
          });
          if (res.ok) {
            setSelectedIds([]);
            fetchTeachers();
            if (onRefresh) onRefresh();
            setModalConfig({
              title: 'Éxito',
              message: 'Docentes eliminados correctamente.',
              type: 'alert',
              onConfirm: () => {}
            });
            setIsAlertOpen(true);
          }
        } catch (error) {
          console.error('Error in bulk delete:', error);
        }
      }
    });
    setIsConfirmOpen(true);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const csvData = event.target?.result as string;
      try {
        const res = await fetchWithAuth('/api/teachers/import', {
          method: 'POST',
          body: JSON.stringify({ csvData })
        });
        if (res.ok) {
          const result = await res.json();
          fetchTeachers();
          if (onRefresh) onRefresh();
          setModalConfig({
            title: 'Importación Finalizada',
            message: `Se han importado ${result.count} docentes correctamente.`,
            type: 'alert',
            onConfirm: () => {}
          });
          setIsAlertOpen(true);
        }
      } catch (error) {
        console.error('Error importing teachers:', error);
      }
    };
    reader.readAsText(file);
  };

  const toggleSelect = (id: number) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredTeachers.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredTeachers.map(t => t.id));
    }
  };

  const filteredTeachers = teachers.filter(t => 
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    t.specialty.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
          <input 
            type="text"
            placeholder="Buscar docente o especialidad..."
            className="w-full rounded-xl border border-white/10 bg-white/5 py-2 pl-10 pr-4 text-sm text-white outline-none focus:border-blue-500"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {(user.role === 'Dirección' || user.role === 'Administrativo') && selectedIds.length > 0 && (
            <button 
              onClick={handleBulkDelete}
              className="flex items-center gap-2 rounded-xl bg-red-600/20 px-4 py-2 text-sm font-bold text-red-400 hover:bg-red-600 hover:text-white transition-all"
            >
              <Trash2 className="h-4 w-4" />
              Borrar ({selectedIds.length})
            </button>
          )}
          {(user.role === 'Dirección' || user.role === 'Administrativo') && (
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/70 hover:bg-white/10 transition-all">
              <Upload className="h-4 w-4" />
              Importar (;)
              <input type="file" accept=".txt,.csv" className="hidden" onChange={handleImport} />
            </label>
          )}
          {(user.role === 'Dirección' || user.role === 'Administrativo') && (
            <button 
              onClick={() => { setShowAddModal(true); setFormData({ active: 1 }); }}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 transition-all"
            >
              <UserPlus className="h-4 w-4" />
              Nuevo Docente
            </button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/20 backdrop-blur-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/5 text-white/50">
            <tr>
              <th className="p-4 w-10">
                <input 
                  type="checkbox" 
                  className="rounded border-white/20 bg-white/5"
                  checked={selectedIds.length === filteredTeachers.length && filteredTeachers.length > 0}
                  onChange={toggleSelectAll}
                />
              </th>
              <th className="p-4 font-medium">Nombre</th>
              <th className="p-4 font-medium">Especialidad</th>
              <th className="p-4 font-medium">Email</th>
              <th className="p-4 font-medium">Teléfono</th>
              <th className="p-4 font-medium text-center">Estado</th>
              <th className="p-4 font-medium text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filteredTeachers.map(teacher => (
              <tr key={teacher.id} className={cn(
                "hover:bg-white/5 transition-colors",
                selectedIds.includes(teacher.id) && "bg-blue-600/10"
              )}>
                <td className="p-4">
                  <input 
                    type="checkbox" 
                    className="rounded border-white/20 bg-white/5"
                    checked={selectedIds.includes(teacher.id)}
                    onChange={() => toggleSelect(teacher.id)}
                  />
                </td>
                <td className="p-4">
                  {editingId === teacher.id ? (
                    <input 
                      className="w-full rounded bg-white/10 p-1 text-white outline-none"
                      value={formData.name || ''}
                      onChange={e => setFormData({...formData, name: e.target.value})}
                    />
                  ) : (
                    <span className="font-medium text-white">{teacher.name}</span>
                  )}
                </td>
                <td className="p-4">
                  {editingId === teacher.id ? (
                    <input 
                      className="w-full rounded bg-white/10 p-1 text-white outline-none"
                      value={formData.specialty || ''}
                      onChange={e => setFormData({...formData, specialty: e.target.value})}
                    />
                  ) : (
                    <span className="text-white/60">{teacher.specialty}</span>
                  )}
                </td>
                <td className="p-4">
                  {editingId === teacher.id ? (
                    <input 
                      className="w-full rounded bg-white/10 p-1 text-white outline-none"
                      value={formData.email || ''}
                      onChange={e => setFormData({...formData, email: e.target.value})}
                    />
                  ) : (
                    <span className="text-white/60">{teacher.email}</span>
                  )}
                </td>
                <td className="p-4">
                  {editingId === teacher.id ? (
                    <input 
                      className="w-full rounded bg-white/10 p-1 text-white outline-none"
                      value={formData.phone || ''}
                      onChange={e => setFormData({...formData, phone: e.target.value})}
                    />
                  ) : (
                    <span className="text-white/60">{teacher.phone || '-'}</span>
                  )}
                </td>
                <td className="p-4 text-center">
                  {editingId === teacher.id ? (
                    <select 
                      className="rounded bg-zinc-100 p-1 text-zinc-900 font-bold outline-none"
                      value={formData.active}
                      onChange={e => setFormData({...formData, active: parseInt(e.target.value)})}
                    >
                      <option value={1} className="text-zinc-900">Activo</option>
                      <option value={0} className="text-zinc-900">Inactivo</option>
                    </select>
                  ) : (
                    <span className={cn(
                      "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                      teacher.active ? "bg-emerald-500/20 text-emerald-400" : "bg-red-500/20 text-red-400"
                    )}>
                      {teacher.active ? 'Activo' : 'Inactivo'}
                    </span>
                  )}
                </td>
                <td className="p-4 text-right">
                  <div className="flex justify-end gap-2">
                    {editingId === teacher.id ? (
                      <>
                        <button onClick={() => handleSave(teacher.id)} className="text-emerald-400 hover:text-emerald-300"><Check className="h-4 w-4" /></button>
                        <button onClick={() => setEditingId(null)} className="text-red-400 hover:text-red-300"><X className="h-4 w-4" /></button>
                      </>
                    ) : (
                      <>
                        {(user.role === 'Dirección' || user.role === 'Administrativo') && (
                          <button onClick={() => { setEditingId(teacher.id); setFormData(teacher); }} className="text-white/30 hover:text-white"><Edit2 className="h-4 w-4" /></button>
                        )}
                        {(user.role === 'Dirección' || user.role === 'Administrativo') && (
                          <button 
                            type="button"
                            onClick={() => {
                              console.log('Delete button clicked for teacher:', teacher.id);
                              handleDelete(teacher.id);
                            }} 
                            className="text-white/40 hover:text-red-500 transition-colors p-1 cursor-pointer"
                            title="Eliminar Docente"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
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
              <h3 className="mb-6 text-xl font-bold">Nuevo Docente</h3>
              <form onSubmit={handleAdd} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-white/40">Nombre Completo</label>
                  <input required className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:border-blue-500" onChange={e => setFormData({...formData, name: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-white/40">Especialidad</label>
                  <input required className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:border-blue-500" onChange={e => setFormData({...formData, specialty: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-white/40">Email</label>
                  <input type="email" required className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:border-blue-500" onChange={e => setFormData({...formData, email: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-white/40">Teléfono</label>
                  <input className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:border-blue-500" onChange={e => setFormData({...formData, phone: e.target.value})} />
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

      <CustomModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={modalConfig.onConfirm}
        title={modalConfig.title}
        message={modalConfig.message}
        type="confirm"
      />

      <CustomModal
        isOpen={isAlertOpen}
        onClose={() => setIsAlertOpen(false)}
        title={modalConfig.title}
        message={modalConfig.message}
        type="alert"
      />
    </div>
  );
};
