import React, { useState, useEffect } from 'react';
import { Course, User } from '../types';
import { cn } from '../lib/utils';
import { Plus, Search, Edit2, Trash2, Check, X, BookOpen, Settings } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CustomModal } from './ui/CustomModal';

interface CourseManagementProps {
  onRefresh?: () => void;
  user: User;
  token: string;
}

export const CourseManagement: React.FC<CourseManagementProps> = ({ onRefresh, user, token }) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<Partial<Course>>({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [showModalityModal, setShowModalityModal] = useState(false);
  const [newModalityName, setNewModalityName] = useState('');
  const [modalities, setModalities] = useState<string[]>([]);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isAlertOpen, setIsAlertOpen] = useState(false);
  const [modalConfig, setModalConfig] = useState({ title: '', message: '', type: 'confirm' as 'confirm' | 'alert', onConfirm: () => {} });

  const fetchWithAuth = async (url: string, options: RequestInit = {}) => {
    const headers = {
      ...options.headers,
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    return fetch(url, { ...options, headers });
  };

  const fetchCourses = async () => {
    const res = await fetchWithAuth('/api/courses');
    const data = await res.json();
    setCourses(data);
    setLoading(false);
  };

  const fetchTeachers = async () => {
    const res = await fetchWithAuth('/api/teachers');
    const data = await res.json();
    setTeachers(data);
  };

  const fetchModalities = async () => {
    const res = await fetchWithAuth('/api/modalities');
    const data = await res.json();
    setModalities(data.map((m: any) => m.name));
  };

  useEffect(() => {
    fetchCourses();
    fetchTeachers();
    fetchModalities();
  }, []);

  const handleAddModality = async () => {
    if (!newModalityName.trim()) return;
    const res = await fetchWithAuth('/api/modalities', {
      method: 'POST',
      body: JSON.stringify({ name: newModalityName.trim() })
    });
    if (res.ok) {
      setNewModalityName('');
      fetchModalities();
    } else {
      const err = await res.json();
      setModalConfig({ title: 'Error', message: err.error, type: 'alert', onConfirm: () => {} });
      setIsAlertOpen(true);
    }
  };

  const handleDeleteModality = async (name: string) => {
    const res = await fetchWithAuth('/api/modalities');
    const data = await res.json();
    const mod = data.find((m: any) => m.name === name);
    if (mod) {
      await fetchWithAuth(`/api/modalities/${mod.id}`, { method: 'DELETE' });
      fetchModalities();
    }
  };

  const handleSave = async (id: number) => {
    await fetchWithAuth(`/api/courses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(formData)
    });
    setEditingId(null);
    fetchCourses();
  };

  const addStaffMember = (type: 'Preceptor' | 'Tutor') => {
    const currentStaff = formData.staff || [];
    const typeStaff = currentStaff.filter(s => s.staff_type === type);
    
    const newMember = {
      staff_type: type,
      teacher_id: 0,
      role: 'Titular' as any,
      status: 'Activo' as any,
      position: typeStaff.length
    };
    
    setFormData({
      ...formData,
      staff: [...currentStaff, newMember]
    });
  };

  const removeStaffMember = (index: number) => {
    const currentStaff = [...(formData.staff || [])];
    currentStaff.splice(index, 1);
    setFormData({ ...formData, staff: currentStaff });
  };

  const updateStaffMember = (index: number, field: string, value: any) => {
    const currentStaff = [...(formData.staff || [])];
    currentStaff[index] = { ...currentStaff[index], [field]: value };
    setFormData({ ...formData, staff: currentStaff });
  };

  const handleDelete = async (id: number) => {
    setModalConfig({
      title: '¿Confirmar eliminación?',
      message: '¿Estás seguro de eliminar este curso? Esta acción borrará también todas sus asignaciones horarias.',
      type: 'confirm',
      onConfirm: async () => {
        try {
          console.log(`Deleting course with ID: ${id}`);
          const res = await fetchWithAuth(`/api/courses/${id}`, { method: 'DELETE' });
          if (!res.ok) throw new Error('Failed to delete course');
          const result = await res.json();
          console.log('Delete result:', result);
          
          setModalConfig({
            title: result.changes > 0 ? 'Éxito' : 'Información',
            message: result.changes > 0 ? 'Curso eliminado correctamente.' : 'No se encontró el curso para eliminar.',
            type: 'alert',
            onConfirm: () => {}
          });
          setIsAlertOpen(true);
          fetchCourses();
          if (onRefresh) onRefresh();
        } catch (error) {
          console.error('Error deleting course:', error);
          setModalConfig({
            title: 'Error',
            message: 'Error al eliminar el curso. Por favor, intente de nuevo.',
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
    await fetchWithAuth('/api/courses', {
      method: 'POST',
      body: JSON.stringify(formData)
    });
    setShowAddModal(false);
    setFormData({});
    fetchCourses();
    if (onRefresh) onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end gap-3">
        <button 
          onClick={() => setShowModalityModal(true)}
          className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/70 hover:bg-white/10 transition-all"
        >
          <Settings className="h-4 w-4" />
          Gestionar Modalidades
        </button>
        <button 
          onClick={() => { setShowAddModal(true); setFormData({ shift: 'Mañana', modality: modalities[0] || '' }); }}
          className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 transition-all"
        >
          <BookOpen className="h-4 w-4" />
          Nuevo Curso
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/20 backdrop-blur-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/5 text-white/50">
            <tr>
              <th className="p-4 font-medium">Año</th>
              <th className="p-4 font-medium">División</th>
              <th className="p-4 font-medium">Turno</th>
              <th className="p-4 font-medium">Modalidad</th>
              <th className="p-4 font-medium">Staff (Preceptores/Tutores)</th>
              <th className="p-4 font-medium text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {courses.map(course => (
              <tr key={course.id} className="hover:bg-white/5 transition-colors">
                <td className="p-4">
                  {editingId === course.id ? (
                    <input type="number" className="w-16 rounded bg-white/10 p-1 text-white outline-none" value={formData.year || ''} onChange={e => setFormData({...formData, year: parseInt(e.target.value)})} />
                  ) : (
                    <span className="font-medium text-white">{course.year}°</span>
                  )}
                </td>
                <td className="p-4">
                  {editingId === course.id ? (
                    <input className="w-16 rounded bg-white/10 p-1 text-white outline-none" value={formData.section || ''} onChange={e => setFormData({...formData, section: e.target.value})} />
                  ) : (
                    <span className="text-white/60">{course.section}°</span>
                  )}
                </td>
                <td className="p-4">
                  {editingId === course.id ? (
                    <select className="rounded bg-zinc-100 p-1 text-zinc-900 font-bold outline-none" value={formData.shift} onChange={e => setFormData({...formData, shift: e.target.value as any})}>
                      <option value="Mañana" className="text-zinc-900">Mañana</option>
                      <option value="Tarde" className="text-zinc-900">Tarde</option>
                      <option value="Noche" className="text-zinc-900">Noche</option>
                    </select>
                  ) : (
                    <span className="text-white/60">{course.shift}</span>
                  )}
                </td>
                <td className="p-4">
                  {editingId === course.id ? (
                    <select 
                      className="w-full rounded bg-zinc-100 p-1 text-zinc-900 font-bold outline-none" 
                      value={formData.modality || ''} 
                      onChange={e => setFormData({...formData, modality: e.target.value})}
                    >
                      {modalities.map(m => (
                        <option key={m} value={m} className="text-zinc-900">{m}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-white/60">{course.modality}</span>
                  )}
                </td>
                <td className="p-4">
                  {editingId === course.id ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1">
                        {formData.staff?.map((s, idx) => (
                          <div key={idx} className="flex items-center gap-1 rounded bg-white/10 p-1 text-[10px]">
                            <span className="font-bold text-blue-400">{s.staff_type.charAt(0)}:</span>
                            <select 
                              className="bg-transparent text-white outline-none"
                              value={s.teacher_id}
                              onChange={e => updateStaffMember(idx, 'teacher_id', parseInt(e.target.value))}
                            >
                              <option value="0">Seleccionar...</option>
                              {teachers.map(t => <option key={t.id} value={t.id} className="text-black">{t.name}</option>)}
                            </select>
                            <select 
                              className="bg-transparent text-white outline-none"
                              value={s.role}
                              onChange={e => updateStaffMember(idx, 'role', e.target.value)}
                            >
                              <option value="Titular" className="text-black">Tit</option>
                              <option value="Interino" className="text-black">Int</option>
                              <option value="Suplente" className="text-black">Sup</option>
                              <option value="Suplente del Suplente" className="text-black">SdS</option>
                            </select>
                            <button onClick={() => removeStaffMember(idx)} className="text-red-400 hover:text-red-300">×</button>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => addStaffMember('Preceptor')} className="text-[10px] text-blue-400 hover:underline">+ Preceptor</button>
                        <button onClick={() => addStaffMember('Tutor')} className="text-[10px] text-emerald-400 hover:underline">+ Tutor</button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {course.staff?.map((s, idx) => (
                        <div key={idx} className="text-[10px] text-white/60">
                          <span className="font-bold text-blue-400/60">{s.staff_type}:</span> {s.teacher_name} ({s.role})
                        </div>
                      ))}
                      {(!course.staff || course.staff.length === 0) && <span className="text-white/20 italic">Sin asignar</span>}
                    </div>
                  )}
                </td>
                <td className="p-4 text-right">
                  <div className="flex justify-end gap-2">
                    {editingId === course.id ? (
                      <>
                        <button onClick={() => handleSave(course.id)} className="text-emerald-400 hover:text-emerald-300"><Check className="h-4 w-4" /></button>
                        <button onClick={() => setEditingId(null)} className="text-red-400 hover:text-red-300"><X className="h-4 w-4" /></button>
                      </>
                    ) : (
                      <>
                        <button onClick={() => { setEditingId(course.id); setFormData(course); }} className="text-white/30 hover:text-white"><Edit2 className="h-4 w-4" /></button>
                        <button 
                          type="button"
                          onClick={() => {
                            console.log('Delete button clicked for course:', course.id);
                            handleDelete(course.id);
                          }} 
                          className="text-white/40 hover:text-red-500 transition-colors p-1 cursor-pointer"
                          title="Eliminar Curso"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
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
              <h3 className="mb-6 text-xl font-bold">Nuevo Curso</h3>
              <form onSubmit={handleAdd} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-widest text-white/40">Año</label>
                    <input type="number" required className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:border-blue-500" onChange={e => setFormData({...formData, year: parseInt(e.target.value)})} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-widest text-white/40">División</label>
                    <input required className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:border-blue-500" onChange={e => setFormData({...formData, section: e.target.value})} />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-white/40">Turno</label>
                  <select required className="w-full rounded-xl border border-white/10 bg-zinc-100 p-3 text-sm text-zinc-900 font-bold outline-none focus:ring-2 focus:ring-blue-500" value={formData.shift} onChange={e => setFormData({...formData, shift: e.target.value as any})}>
                    <option value="Mañana" className="text-zinc-900">Mañana</option>
                    <option value="Tarde" className="text-zinc-900">Tarde</option>
                    <option value="Noche" className="text-zinc-900">Noche</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-widest text-white/40">Modalidad</label>
                  <select 
                    required 
                    className="w-full rounded-xl border border-white/10 bg-zinc-100 p-3 text-sm text-zinc-900 font-bold outline-none focus:ring-2 focus:ring-blue-500" 
                    value={formData.modality || ''} 
                    onChange={e => setFormData({...formData, modality: e.target.value})}
                  >
                    <option value="" disabled className="text-zinc-900">Seleccionar modalidad...</option>
                    {modalities.map(m => (
                      <option key={m} value={m} className="text-zinc-900">{m}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-4 border-t border-white/5 pt-4">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold uppercase tracking-widest text-white/40">Staff Asignado</label>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => addStaffMember('Preceptor')} className="text-[10px] font-bold text-blue-400 hover:text-blue-300 uppercase">+ Preceptor</button>
                      <button type="button" onClick={() => addStaffMember('Tutor')} className="text-[10px] font-bold text-emerald-400 hover:text-emerald-300 uppercase">+ Tutor</button>
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    {formData.staff?.map((s, idx) => (
                      <div key={idx} className="rounded-xl bg-white/5 p-4 border border-white/5">
                        <div className="flex items-center justify-between mb-3">
                          <span className={cn(
                            "rounded-full px-2 py-0.5 text-[9px] font-bold uppercase",
                            s.staff_type === 'Preceptor' ? "bg-blue-500/20 text-blue-400" : "bg-emerald-500/20 text-emerald-400"
                          )}>
                            {s.staff_type}
                          </span>
                          <button type="button" onClick={() => removeStaffMember(idx)} className="text-red-400 hover:text-red-300">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-white/30 uppercase">Docente</label>
                            <select 
                              required
                              className="w-full rounded-lg bg-zinc-100 p-2 text-xs text-zinc-900 font-bold"
                              value={s.teacher_id}
                              onChange={e => updateStaffMember(idx, 'teacher_id', parseInt(e.target.value))}
                            >
                              <option value="0">Seleccionar...</option>
                              {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-white/30 uppercase">Rol</label>
                            <select 
                              className="w-full rounded-lg bg-zinc-100 p-2 text-xs text-zinc-900 font-bold"
                              value={s.role}
                              onChange={e => updateStaffMember(idx, 'role', e.target.value)}
                            >
                              <option value="Titular">Titular</option>
                              <option value="Interino">Interino</option>
                              <option value="Suplente">Suplente</option>
                              <option value="Suplente del Suplente">Suplente del Suplente</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    ))}
                    {(!formData.staff || formData.staff.length === 0) && (
                      <p className="text-center text-xs text-white/20 italic py-4">No hay personal asignado</p>
                    )}
                  </div>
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

      {/* Modality Management Modal */}
      <AnimatePresence>
        {showModalityModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowModalityModal(false)} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="relative w-full max-w-md rounded-3xl border border-white/10 bg-[#1a1a1a] p-8 shadow-2xl">
              <h3 className="mb-6 text-xl font-bold">Gestionar Modalidades</h3>
              
              <div className="mb-6 space-y-4">
                <div className="flex gap-2">
                  <input 
                    className="flex-1 rounded-xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none focus:border-blue-500" 
                    placeholder="Nueva modalidad..."
                    value={newModalityName}
                    onChange={e => setNewModalityName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleAddModality()}
                  />
                  <button 
                    onClick={handleAddModality}
                    className="rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white hover:bg-blue-500"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="max-h-60 overflow-y-auto space-y-2 pr-2 scrollbar-hide">
                  {modalities.map(m => (
                    <div key={m} className="flex items-center justify-between rounded-xl bg-white/5 p-3">
                      <span className="text-sm text-white">{m}</span>
                      <button 
                        onClick={() => handleDeleteModality(m)}
                        className="text-white/20 hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <button 
                onClick={() => setShowModalityModal(false)} 
                className="w-full rounded-xl border border-white/10 bg-white/5 py-3 text-sm font-bold text-white"
              >
                Cerrar
              </button>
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
