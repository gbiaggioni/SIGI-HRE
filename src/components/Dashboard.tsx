import React, { useState, useEffect } from 'react';
import { DashboardData, ScheduleEntry, ScheduleBlock, Course, User as UserType } from '../types';
import { ScheduleGrid } from './ScheduleGrid';
import { TeacherManagement } from './TeacherManagement';
import { CourseManagement } from './CourseManagement';
import { RoomManagement } from './RoomManagement';
import { PersonnelView } from './PersonnelView';
import { PreceptorTutorView } from './PreceptorTutorView';
import { CourseScheduleViewWrapper as CourseScheduleView } from './CourseScheduleView';
import { cn } from '../lib/utils';
import { UserManagement } from './UserManagement';
import { 
  Calendar, 
  Clock, 
  Users, 
  MapPin, 
  Bell, 
  Filter, 
  Plus, 
  ChevronRight, 
  LayoutDashboard,
  Search,
  AlertCircle,
  Trash2,
  Briefcase,
  Printer,
  ShieldCheck,
  LogOut,
  Settings
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { CustomModal } from './ui/CustomModal';

interface DashboardProps {
  user: UserType;
  token: string;
  onLogout: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ user, token, onLogout }) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedShift, setSelectedShift] = useState<'Mañana' | 'Tarde' | 'Noche'>('Mañana');
  const [selectedDay, setSelectedDay] = useState(1); // 1 = Lunes
  const [viewMode, setViewMode] = useState<'shift' | 'general'>('shift');
  const [activeTab, setActiveTab] = useState<'dashboard' | 'teachers' | 'courses' | 'rooms' | 'personnel' | 'preceptors-tutors' | 'course-schedules' | 'users'>('dashboard');
  const [isSpecial, setIsSpecial] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showNewModal, setShowNewModal] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [modalConfig, setModalConfig] = useState({ title: '', message: '', onConfirm: () => {} });
  const [editingEntryId, setEditingEntryId] = useState<number | null>(null);
  const [newEntry, setNewEntry] = useState({
    block_id: '',
    course_id: '',
    subject_id: '',
    teacher_id: '',
    room_id: '',
    status: 'active',
    teacher_chain: [] as any[]
  });
  const [error, setError] = useState<string | null>(null);

  // Auto-assign teacher if the subject is already assigned in the same course
  useEffect(() => {
    if (newEntry.course_id && newEntry.subject_id && !editingEntryId) {
      const existingEntry = data?.entries.find(e => 
        e.course_id === Number(newEntry.course_id) && 
        e.subject_id === Number(newEntry.subject_id)
      );
      
      if (existingEntry) {
        const existingChain = existingEntry.teacher_chain || [];
        const existingChainMapped = existingChain.map(tc => ({
          teacher_id: tc.teacher_id.toString(),
          role: tc.role,
          status: tc.status
        }));
        
        // If no chain exists in existing entry, create a default one from teacher_id
        if (existingChainMapped.length === 0 && existingEntry.teacher_id) {
          existingChainMapped.push({
            teacher_id: existingEntry.teacher_id.toString(),
            role: 'Titular',
            status: 'Activo'
          });
        }

        const currentChainString = JSON.stringify(newEntry.teacher_chain);
        const existingChainString = JSON.stringify(existingChainMapped);

        if (currentChainString !== existingChainString) {
          setNewEntry(prev => ({
            ...prev,
            teacher_id: existingEntry.teacher_id.toString(),
            teacher_chain: existingChainMapped
          }));
        }
      }
    }
  }, [newEntry.course_id, newEntry.subject_id, editingEntryId, data?.entries]);

  // Auto-assign room if it's a continuation of the previous block
  useEffect(() => {
    if (newEntry.block_id && newEntry.course_id && !editingEntryId && data) {
      const currentBlock = data.blocks.find(b => b.id === Number(newEntry.block_id));
      if (!currentBlock) return;

      const previousBlockNumber = currentBlock.block_number - 1;
      if (previousBlockNumber < 1) return;

      const previousEntry = data.entries.find(e => 
        e.course_id === Number(newEntry.course_id) && 
        e.day_of_week === currentBlock.day_of_week &&
        data.blocks.find(b => b.id === e.block_id)?.block_number === previousBlockNumber
      );

      if (previousEntry && previousEntry.room_id) {
        if (newEntry.room_id !== previousEntry.room_id.toString()) {
          setNewEntry(prev => ({
            ...prev,
            room_id: previousEntry.room_id.toString()
          }));
        }
      }
    }
  }, [newEntry.block_id, newEntry.course_id, editingEntryId, data]);

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (isSpecial) {
        const response = await fetchWithAuth('/api/special-entries', {
          method: 'POST',
          body: JSON.stringify({
            course_id: Number(newEntry.course_id),
            subject_id: Number(newEntry.subject_id),
            teacher_id: Number(newEntry.teacher_id),
            room_id: Number(newEntry.room_id),
            day_of_week: selectedDay,
            start_time: newEntry.start_time,
            end_time: newEntry.end_time
          })
        });
        if (!response.ok) throw new Error('Error al crear la asignación especial');
      } else {
        const url = editingEntryId ? `/api/schedule/${editingEntryId}` : '/api/schedule';
        const method = editingEntryId ? 'PUT' : 'POST';
        
        const response = await fetchWithAuth(url, {
          method,
          body: JSON.stringify(newEntry)
        });
        const result = await response.json();
        if (!response.ok) {
          setError(result.error);
          return;
        } else {
          // Propagation logic: Update all other entries of the same course and subject
          // to have the same teacher and teacher chain.
          // ALSO: Propagate room if it's on the same day (continuation/double period)
          const currentBlock = data?.blocks.find(b => b.id === Number(newEntry.block_id));
          
          const otherEntries = data?.entries.filter(ent => 
            ent.course_id === Number(newEntry.course_id) && 
            ent.subject_id === Number(newEntry.subject_id) &&
            ent.id !== (editingEntryId || result.id)
          );

          if (otherEntries && otherEntries.length > 0) {
            try {
              await Promise.all(otherEntries.map(ent => {
                const entBlock = data?.blocks.find(b => b.id === ent.block_id);
                // Propagate room only if it's the same day (likely a continuation)
                const shouldPropagateRoom = currentBlock && entBlock && 
                  entBlock.day_of_week === currentBlock.day_of_week;

                return fetchWithAuth(`/api/schedule/${ent.id}`, {
                  method: 'PUT',
                  body: JSON.stringify({
                    block_id: ent.block_id.toString(),
                    course_id: ent.course_id.toString(),
                    subject_id: ent.subject_id.toString(),
                    room_id: shouldPropagateRoom ? newEntry.room_id : ent.room_id.toString(),
                    status: ent.status,
                    teacher_id: newEntry.teacher_id,
                    teacher_chain: newEntry.teacher_chain
                  })
                });
              }));
            } catch (propErr) {
              console.error('Error propagating changes:', propErr);
            }
          }
        }
      }

      setShowNewModal(false);
      setEditingEntryId(null);
      setIsSpecial(false);
      setNewEntry({ 
        block_id: '', 
        course_id: '', 
        subject_id: '', 
        teacher_id: '', 
        room_id: '', 
        status: 'active',
        teacher_chain: []
      });
      fetchData();
    } catch (err: any) {
      setError(err.message || 'Error al procesar la asignación');
    }
  };

  const handleDeleteSpecialEntry = async (id: number) => {
    setModalConfig({
      title: '¿Confirmar eliminación?',
      message: '¿Estás seguro de eliminar esta asignación especial?',
      onConfirm: async () => {
        try {
          await fetchWithAuth(`/api/special-entries/${id}`, { method: 'DELETE' });
          fetchData();
        } catch (err) {
          console.error('Error deleting special entry:', err);
        }
      }
    });
    setIsConfirmOpen(true);
  };

  const handleDeleteEntry = async (id: number) => {
    setModalConfig({
      title: '¿Confirmar eliminación?',
      message: '¿Estás seguro de eliminar esta asignación?',
      onConfirm: async () => {
        try {
          const response = await fetchWithAuth(`/api/schedule/${id}`, { method: 'DELETE' });
          if (response.ok) {
            fetchData();
          }
        } catch (err) {
          console.error('Error deleting entry:', err);
        }
      }
    });
    setIsConfirmOpen(true);
  };

  const handleEditEntry = (entry: ScheduleEntry) => {
    setEditingEntryId(entry.id);
    setNewEntry({
      block_id: entry.block_id.toString(),
      course_id: entry.course_id.toString(),
      subject_id: entry.subject_id.toString(),
      teacher_id: entry.teacher_id.toString(),
      room_id: entry.room_id.toString(),
      status: entry.status,
      teacher_chain: entry.teacher_chain || []
    });
    setShowNewModal(true);
  };

  const handlePrint = () => {
    if (window.top !== window.self) {
      alert("El entorno de vista previa bloquea la impresión por seguridad.\n\nPara imprimir, por favor abre la aplicación en una nueva pestaña usando el enlace 'App URL' o 'Shared App URL' que te proporcioné al inicio.");
      return;
    }
    window.print();
  };

  const addTeacherToChain = () => {
    const updatedChain = [
      ...newEntry.teacher_chain,
      { teacher_id: '', role: 'Suplente', status: 'Activo' }
    ];
    
    const activeTeachers = updatedChain.filter(tc => tc.status === 'Activo' && tc.teacher_id);
    const lastActive = activeTeachers.length > 0 ? activeTeachers[activeTeachers.length - 1] : null;
    
    setNewEntry({
      ...newEntry,
      teacher_chain: updatedChain,
      teacher_id: lastActive ? lastActive.teacher_id.toString() : newEntry.teacher_id
    });
  };

  const removeTeacherFromChain = (index: number) => {
    const updatedChain = [...newEntry.teacher_chain];
    updatedChain.splice(index, 1);
    
    const activeTeachers = updatedChain.filter(tc => tc.status === 'Activo' && tc.teacher_id);
    const lastActive = activeTeachers.length > 0 ? activeTeachers[activeTeachers.length - 1] : null;

    setNewEntry({ 
      ...newEntry, 
      teacher_chain: updatedChain,
      teacher_id: lastActive ? lastActive.teacher_id.toString() : ''
    });
  };

  const updateChainTeacher = (index: number, field: string, value: any) => {
    const updatedChain = [...newEntry.teacher_chain];
    updatedChain[index] = { ...updatedChain[index], [field]: value };
    
    // If we update the last active teacher in the chain, we should also update newEntry.teacher_id
    // for conflict detection and backward compatibility
    const activeTeachers = updatedChain.filter(tc => tc.status === 'Activo');
    if (activeTeachers.length > 0) {
      const lastActive = activeTeachers[activeTeachers.length - 1];
      setNewEntry({ 
        ...newEntry, 
        teacher_chain: updatedChain,
        teacher_id: lastActive.teacher_id.toString()
      });
    } else {
      setNewEntry({ ...newEntry, teacher_chain: updatedChain });
    }
  };

  const fetchWithAuth = async (url: string, options: RequestInit = {}) => {
    const headers = {
      ...options.headers,
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    return fetch(url, { ...options, headers });
  };

  const fetchData = async () => {
    try {
      const response = await fetchWithAuth('/api/dashboard');
      const result = await response.json();
      console.log('Dashboard Data Fetched:', result);
      setData(result);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    }
  };

  const fetchNotifications = async () => {
    try {
      const response = await fetchWithAuth('/api/notifications');
      const result = await response.json();
      setNotifications(result);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  useEffect(() => {
    fetchData();
    fetchNotifications();

    // WebSocket connection for real-time updates
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}`);

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.type === 'SCHEDULE_UPDATED') {
        fetchData();
        fetchNotifications();
      }
    };

    return () => ws.close();
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0a0a0a] text-white">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"></div>
          <p className="font-medium text-white/50">Cargando SIGI-HRE...</p>
        </div>
      </div>
    );
  }

  const days = [
    { id: 1, name: 'Lunes' },
    { id: 2, name: 'Martes' },
    { id: 3, name: 'Miércoles' },
    { id: 4, name: 'Jueves' },
    { id: 5, name: 'Viernes' }
  ];

  const shifts = ['Mañana', 'Tarde', 'Noche'];

  const criticalEntriesCount = data?.entries.filter(e => 
    !e.teacher_id || 
    (e.teacher_chain && e.teacher_chain.length > 0 && e.teacher_chain.every(tc => tc.status === 'Licencia'))
  ).length || 0;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white selection:bg-blue-500/30">
      {/* Sidebar - Desktop Only */}
      <aside className="fixed left-0 top-0 hidden h-full w-64 border-r border-white/5 bg-black/40 backdrop-blur-xl lg:block">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg shadow-blue-500/20">
              <Calendar className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">SIGI-HRE</h1>
              <p className="text-[10px] uppercase tracking-widest text-white/40">Gestión Inteligente</p>
            </div>
          </div>

          <nav className="space-y-1">
            {user.can_manage_schedule === 1 && (
              <button 
                onClick={() => setActiveTab('dashboard')}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors",
                  activeTab === 'dashboard' ? "bg-white/5 text-blue-400" : "text-white/50 hover:bg-white/5 hover:text-white"
                )}
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </button>
            )}
            {user.can_manage_teachers === 1 && (
              <button 
                onClick={() => setActiveTab('teachers')}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors",
                  activeTab === 'teachers' ? "bg-white/5 text-blue-400" : "text-white/50 hover:bg-white/5 hover:text-white"
                )}
              >
                <Users className="h-4 w-4" />
                Docentes
              </button>
            )}
            {user.can_manage_courses === 1 && (
              <button 
                onClick={() => setActiveTab('courses')}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors",
                  activeTab === 'courses' ? "bg-white/5 text-blue-400" : "text-white/50 hover:bg-white/5 hover:text-white"
                )}
              >
                <Clock className="h-4 w-4" />
                Cursos
              </button>
            )}
            {user.can_manage_rooms === 1 && (
              <button 
                onClick={() => setActiveTab('rooms')}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors",
                  activeTab === 'rooms' ? "bg-white/5 text-blue-400" : "text-white/50 hover:bg-white/5 hover:text-white"
                )}
              >
                <MapPin className="h-4 w-4" />
                Aulas
              </button>
            )}
            {user.can_manage_licenses === 1 && (
              <button 
                onClick={() => setActiveTab('personnel')}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors",
                  activeTab === 'personnel' ? "bg-white/5 text-blue-400" : "text-white/50 hover:bg-white/5 hover:text-white"
                )}
              >
                <Briefcase className="h-4 w-4" />
                Personal
              </button>
            )}
            {user.can_manage_courses === 1 && (
              <button 
                onClick={() => setActiveTab('preceptors-tutors')}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors",
                  activeTab === 'preceptors-tutors' ? "bg-white/5 text-blue-400" : "text-white/50 hover:bg-white/5 hover:text-white"
                )}
              >
                <ShieldCheck className="h-4 w-4" />
                Preceptores/Tutores
              </button>
            )}
            <button 
              onClick={() => setActiveTab('course-schedules')}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors",
                activeTab === 'course-schedules' ? "bg-white/5 text-blue-400" : "text-white/50 hover:bg-white/5 hover:text-white"
              )}
            >
              <Printer className="h-4 w-4" />
              Horarios Alumnos
            </button>
            {user.can_manage_users === 1 && (
              <button 
                onClick={() => setActiveTab('users')}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors",
                  activeTab === 'users' ? "bg-white/5 text-blue-400" : "text-white/50 hover:bg-white/5 hover:text-white"
                )}
              >
                <Settings className="h-4 w-4" />
                Usuarios
              </button>
            )}
          </nav>
        </div>
      </aside>

      {/* Main Content */}
      <main className="lg:pl-64">
        {/* Header */}
        <header className="sticky top-0 z-30 border-b border-white/5 bg-black/40 backdrop-blur-xl">
          <div className="flex h-16 items-center justify-between px-6">
            <div className="flex items-center gap-4">
              <div className="hidden lg:block">
                <h2 className="text-sm font-bold text-white/90">Bienvenido, {user.name}</h2>
                <p className="text-[10px] font-bold uppercase tracking-widest text-blue-400">{user.role}</p>
              </div>
              <div className="lg:hidden flex items-center gap-2">
                <Calendar className="h-5 w-5 text-blue-500" />
                <span className="font-bold">SIGI-HRE</span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative">
                <button 
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white/5 hover:bg-white/10 transition-colors"
                >
                  <Bell className="h-5 w-5 text-white/70" />
                  {notifications.length > 0 && (
                    <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-black"></span>
                  )}
                </button>

                <AnimatePresence>
                  {showNotifications && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute right-0 mt-2 w-80 rounded-2xl border border-white/10 bg-[#1a1a1a] p-4 shadow-2xl shadow-black/50"
                    >
                      <h3 className="mb-4 text-sm font-bold">Notificaciones Recientes</h3>
                      <div className="space-y-3">
                        {notifications.length > 0 ? (
                          notifications.map((notif, idx) => (
                            <div key={idx} className="flex gap-3 rounded-lg bg-white/5 p-3">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-blue-400">
                                <AlertCircle className="h-4 w-4" />
                              </div>
                              <div>
                                <p className="text-xs font-medium text-white/90">{notif.message}</p>
                                <p className="mt-1 text-[10px] text-white/40">{format(new Date(notif.created_at), 'HH:mm')}</p>
                              </div>
                            </div>
                          ))
                        ) : (
                          <p className="py-8 text-center text-xs text-white/30 italic">No hay notificaciones nuevas</p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              
              <div className="flex items-center gap-3">
                <div className="hidden flex-col items-end md:flex">
                  <p className="text-xs font-bold text-white/40">{format(new Date(), "EEEE d 'de' MMMM", { locale: es })}</p>
                </div>
                <button 
                  onClick={onLogout}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-colors"
                  title="Cerrar Sesión"
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Dashboard Content */}
        <div className="p-6">
          {activeTab === 'dashboard' ? (
            <>
              {/* Top Stats/Actions */}
              <div className="mb-8 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex items-start gap-4">
                  <div>
                    <h3 className="text-2xl font-bold tracking-tight">Panel de Horarios</h3>
                    <p className="text-sm text-white/40">Visualización y gestión multi-turno en tiempo real.</p>
                  </div>
                  {criticalEntriesCount > 0 && (
                    <div className="flex items-center gap-2 rounded-full bg-red-500/10 px-3 py-1 border border-red-500/20 animate-pulse">
                      <AlertCircle className="h-4 w-4 text-red-400" />
                      <span className="text-xs font-bold text-red-400">{criticalEntriesCount} Alertas</span>
                    </div>
                  )}
                </div>
                
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex rounded-xl bg-white/5 p-1">
                    <button
                      onClick={() => setViewMode('shift')}
                      className={cn(
                        "rounded-lg px-4 py-2 text-xs font-medium transition-all",
                        viewMode === 'shift' ? "bg-white/10 text-white" : "text-white/40 hover:text-white"
                      )}
                    >
                      Vista por Turno
                    </button>
                    <button
                      onClick={() => setViewMode('general')}
                      className={cn(
                        "rounded-lg px-4 py-2 text-xs font-medium transition-all",
                        viewMode === 'general' ? "bg-white/10 text-white" : "text-white/40 hover:text-white"
                      )}
                    >
                      Vista General
                    </button>
                  </div>

                  {viewMode === 'shift' && (
                    <div className="flex rounded-xl bg-white/5 p-1">
                      {shifts.map(shift => (
                        <button
                          key={shift}
                          onClick={() => setSelectedShift(shift as any)}
                          className={cn(
                            "rounded-lg px-4 py-2 text-xs font-medium transition-all",
                            selectedShift === shift ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" : "text-white/40 hover:text-white"
                          )}
                        >
                          {shift}
                        </button>
                      ))}
                    </div>
                  )}
                  
                  {user.can_manage_schedule === 1 && (
                    <button 
                      onClick={() => {
                        setEditingEntryId(null);
                        setNewEntry({ 
                          block_id: '', 
                          course_id: '', 
                          subject_id: '', 
                          teacher_id: '', 
                          room_id: '', 
                          status: 'active',
                          teacher_chain: []
                        });
                        setShowNewModal(true);
                      }}
                      className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 transition-all active:scale-95"
                    >
                      <Plus className="h-4 w-4" />
                      Nueva Asignación
                    </button>
                  )}

                  <button 
                    onClick={handlePrint}
                    className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20 transition-all active:scale-95"
                    title="Imprimir Horario"
                  >
                    <Printer className="h-4 w-4" />
                    Imprimir
                  </button>
                </div>
              </div>

              {/* Day Filters */}
              <div className="mb-6 flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                {days.map(day => (
                  <button
                    key={day.id}
                    onClick={() => setSelectedDay(day.id)}
                    className={cn(
                      "flex min-w-[100px] flex-col items-center gap-1 rounded-2xl border px-4 py-3 transition-all",
                      selectedDay === day.id 
                        ? "border-blue-500/50 bg-blue-500/10 text-blue-400" 
                        : "border-white/5 bg-white/5 text-white/40 hover:border-white/10 hover:bg-white/10 hover:text-white"
                    )}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-widest opacity-60">Día</span>
                    <span className="text-sm font-bold">{day.name}</span>
                  </button>
                ))}
              </div>

              {/* Main Grid */}
              <motion.div
                key={`${selectedShift}-${selectedDay}`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: "easeOut" }}
                id="print-area"
              >
                <ScheduleGrid 
                  blocks={data?.blocks || []}
                  entries={data?.entries || []}
                  specialEntries={data?.specialEntries || []}
                  courses={data?.courses || []}
                  selectedShift={selectedShift}
                  selectedDay={selectedDay}
                  viewMode={viewMode}
                  user={user}
                  onEditEntry={handleEditEntry}
                  onDeleteEntry={handleDeleteEntry}
                  onDeleteSpecialEntry={handleDeleteSpecialEntry}
                />
              </motion.div>

              {/* New Assignment Modal */}
              <AnimatePresence>
                {showNewModal && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onClick={() => {
                        setShowNewModal(false);
                        setEditingEntryId(null);
                      }}
                      className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                    />
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.9, y: 20 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9, y: 20 }}
                      className="relative w-full max-w-lg rounded-3xl border border-white/10 bg-[#1a1a1a] p-8 shadow-2xl"
                    >
                      <h3 className="mb-6 text-xl font-bold">
                        {editingEntryId ? 'Editar Asignación' : 'Nueva Asignación de Horario'}
                      </h3>
                      
                      <form onSubmit={handleCreateEntry} className="space-y-4">
                        {!editingEntryId && (
                          <div className="flex items-center gap-3 mb-4 p-3 rounded-2xl bg-white/5 border border-white/10">
                            <button
                              type="button"
                              onClick={() => setIsSpecial(false)}
                              className={cn(
                                "flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all",
                                !isSpecial ? "bg-blue-600 text-white" : "text-white/40 hover:text-white"
                              )}
                            >
                              Bloque Estándar
                            </button>
                            <button
                              type="button"
                              onClick={() => setIsSpecial(true)}
                              className={cn(
                                "flex-1 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all",
                                isSpecial ? "bg-red-600 text-white" : "text-white/40 hover:text-white"
                              )}
                            >
                              Hora Reloj (EF)
                            </button>
                          </div>
                        )}

                        {editingEntryId && (
                          <div className="space-y-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-white/40">Estado</label>
                            <select 
                              className="w-full rounded-xl border border-white/10 bg-zinc-100 p-3 text-sm text-zinc-900 font-bold outline-none focus:ring-2 focus:ring-blue-500"
                              value={newEntry.status}
                              onChange={e => setNewEntry({...newEntry, status: e.target.value})}
                            >
                              <option value="active" className="text-zinc-900">Activa</option>
                              <option value="cancelled" className="text-zinc-900">Cancelada</option>
                              <option value="substitution" className="text-zinc-900">Suplencia</option>
                            </select>
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-white/40">
                              {isSpecial ? 'Hora Inicio' : 'Bloque Horario'}
                            </label>
                            {isSpecial ? (
                              <input 
                                type="time"
                                required
                                className="w-full rounded-xl border border-white/10 bg-zinc-100 p-3 text-sm text-zinc-900 font-bold outline-none focus:ring-2 focus:ring-blue-500"
                                value={newEntry.start_time || ''}
                                onChange={e => setNewEntry({...newEntry, start_time: e.target.value})}
                              />
                            ) : (
                              <select 
                                required
                                className="w-full rounded-xl border border-white/10 bg-zinc-100 p-3 text-sm text-zinc-900 font-bold outline-none focus:ring-2 focus:ring-blue-500"
                                value={newEntry.block_id}
                                onChange={e => setNewEntry({...newEntry, block_id: e.target.value})}
                              >
                                <option value="" className="text-zinc-500">Seleccionar...</option>
                                {data?.blocks
                                  .filter(b => b.day_of_week === selectedDay && b.shift === selectedShift)
                                  .map(b => (
                                    <option key={b.id} value={b.id} className="text-zinc-900">{b.block_number}° - {b.start_time}</option>
                                  ))
                                }
                              </select>
                            )}
                          </div>
                          <div className="space-y-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-white/40">
                              {isSpecial ? 'Hora Fin' : 'Curso'}
                            </label>
                            {isSpecial ? (
                              <input 
                                type="time"
                                required
                                className="w-full rounded-xl border border-white/10 bg-zinc-100 p-3 text-sm text-zinc-900 font-bold outline-none focus:ring-2 focus:ring-blue-500"
                                value={newEntry.end_time || ''}
                                onChange={e => setNewEntry({...newEntry, end_time: e.target.value})}
                              />
                            ) : (
                              <select 
                                required
                                className="w-full rounded-xl border border-white/10 bg-zinc-100 p-3 text-sm text-zinc-900 font-bold outline-none focus:ring-2 focus:ring-blue-500"
                                value={newEntry.course_id}
                                onChange={e => setNewEntry({...newEntry, course_id: e.target.value})}
                              >
                                <option value="" className="text-zinc-500">Seleccionar...</option>
                                {data?.courses.filter(c => c.shift === selectedShift).map(c => (
                                  <option key={c.id} value={c.id} className="text-zinc-900">{c.year}° {c.section}°</option>
                                ))}
                              </select>
                            )}
                          </div>
                        </div>

                        {isSpecial && (
                          <div className="space-y-2">
                            <label className="text-xs font-bold uppercase tracking-widest text-white/40">Curso</label>
                            <select 
                              required
                              className="w-full rounded-xl border border-white/10 bg-zinc-100 p-3 text-sm text-zinc-900 font-bold outline-none focus:ring-2 focus:ring-blue-500"
                              value={newEntry.course_id}
                              onChange={e => setNewEntry({...newEntry, course_id: e.target.value})}
                            >
                              <option value="" className="text-zinc-500">Seleccionar...</option>
                              {data?.courses.filter(c => c.shift === selectedShift).map(c => (
                                <option key={c.id} value={c.id} className="text-zinc-900">{c.year}° {c.section}°</option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div className="space-y-2">
                          <label className="text-xs font-bold uppercase tracking-widest text-white/40">Asignatura</label>
                          <select 
                            required
                            className="w-full rounded-xl border border-white/10 bg-zinc-100 p-3 text-sm text-zinc-900 font-bold outline-none focus:ring-2 focus:ring-blue-500"
                            value={newEntry.subject_id}
                            onChange={e => setNewEntry({...newEntry, subject_id: e.target.value})}
                          >
                            <option value="" className="text-zinc-500">Seleccionar...</option>
                            {data?.subjects.map(s => (
                              <option key={s.id} value={s.id} className="text-zinc-900">{s.name}</option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-4 border-t border-white/5 pt-4">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-bold uppercase tracking-widest text-white/40">Cadena de Docentes</label>
                            <button 
                              type="button"
                              onClick={addTeacherToChain}
                              className="text-[10px] font-bold text-blue-400 hover:text-blue-300 uppercase tracking-wider"
                            >
                              + Añadir Suplente
                            </button>
                          </div>

                          {newEntry.teacher_chain.length === 0 && !editingEntryId && (
                            <div className="space-y-2">
                              <label className="text-[10px] font-bold uppercase tracking-widest text-white/30">Docente Principal (Titular/Interino)</label>
                              <select 
                                required
                                className="w-full rounded-xl border border-white/10 bg-zinc-100 p-3 text-sm text-zinc-900 font-bold outline-none focus:ring-2 focus:ring-blue-500"
                                value={newEntry.teacher_id}
                                onChange={e => {
                                  const tid = e.target.value;
                                  setNewEntry({
                                    ...newEntry,
                                    teacher_id: tid,
                                    teacher_chain: [{ teacher_id: tid, role: 'Titular', status: 'Activo' }]
                                  });
                                }}
                              >
                                <option value="" className="text-zinc-500">Seleccionar...</option>
                                {data?.teachers.filter(t => t.active === 1).map(t => (
                                  <option key={t.id} value={t.id} className="text-zinc-900">{t.name}</option>
                                ))}
                              </select>
                            </div>
                          )}

                          <div className="space-y-3">
                            {newEntry.teacher_chain.map((tc, idx) => (
                              <div key={idx} className="relative rounded-xl bg-white/5 p-4 border border-white/5">
                                <div className="grid grid-cols-2 gap-3 mb-3">
                                  <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-white/30 uppercase">Rol</label>
                                    <select 
                                      className="w-full rounded-lg bg-zinc-200 p-2 text-xs text-zinc-900 font-bold"
                                      value={tc.role}
                                      onChange={e => updateChainTeacher(idx, 'role', e.target.value)}
                                    >
                                      <option value="Titular">Titular</option>
                                      <option value="Interino">Interino</option>
                                      <option value="Suplente">Suplente</option>
                                    </select>
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[10px] font-bold text-white/30 uppercase">Estado</label>
                                    <select 
                                      className="w-full rounded-lg bg-zinc-200 p-2 text-xs text-zinc-900 font-bold"
                                      value={tc.status}
                                      onChange={e => updateChainTeacher(idx, 'status', e.target.value)}
                                    >
                                      <option value="Activo">Activo</option>
                                      <option value="Licencia">Licencia</option>
                                    </select>
                                  </div>
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[10px] font-bold text-white/30 uppercase">Docente</label>
                                  <div className="flex gap-2">
                                    <select 
                                      required
                                      className="flex-1 rounded-lg bg-zinc-200 p-2 text-xs text-zinc-900 font-bold"
                                      value={tc.teacher_id}
                                      onChange={e => updateChainTeacher(idx, 'teacher_id', e.target.value)}
                                    >
                                      <option value="">Seleccionar...</option>
                                      {data?.teachers.filter(t => t.active === 1).map(t => (
                                        <option key={t.id} value={t.id}>{t.name}</option>
                                      ))}
                                    </select>
                                    {newEntry.teacher_chain.length > 1 && (
                                      <button 
                                        type="button"
                                        onClick={() => removeTeacherFromChain(idx)}
                                        className="text-red-400 hover:text-red-300 p-2"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label className="text-xs font-bold uppercase tracking-widest text-white/40">Aula</label>
                          <select 
                            required
                            className="w-full rounded-xl border border-white/10 bg-zinc-100 p-3 text-sm text-zinc-900 font-bold outline-none focus:ring-2 focus:ring-blue-500"
                            value={newEntry.room_id}
                            onChange={e => setNewEntry({...newEntry, room_id: e.target.value})}
                          >
                            <option value="" className="text-zinc-500">Seleccionar...</option>
                            {data?.rooms.filter(r => r.active === 1).map(r => (
                              <option key={r.id} value={r.id} className="text-zinc-900">{r.name}</option>
                            ))}
                          </select>
                        </div>

                        {error && (
                          <motion.div 
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="flex items-center gap-2 rounded-xl bg-red-500/10 p-4 text-xs font-bold text-red-400"
                          >
                            <AlertCircle className="h-4 w-4" />
                            {error}
                          </motion.div>
                        )}

                        <div className="flex gap-3 pt-4">
                          <button 
                            type="button"
                            onClick={() => {
                              setShowNewModal(false);
                              setEditingEntryId(null);
                            }}
                            className="flex-1 rounded-xl border border-white/10 bg-white/5 py-3 text-sm font-bold text-white hover:bg-white/10 transition-all"
                          >
                            Cancelar
                          </button>
                          <button 
                            type="submit"
                            className="flex-1 rounded-xl bg-blue-600 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 transition-all"
                          >
                            {editingEntryId ? 'Guardar Cambios' : 'Asignar'}
                          </button>
                        </div>
                      </form>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
            </>
          ) : activeTab === 'personnel' ? (
            <PersonnelView data={data} onRefresh={fetchData} user={user} token={token} />
          ) : activeTab === 'preceptors-tutors' ? (
            <PreceptorTutorView data={data} user={user} token={token} onRefresh={fetchData} />
          ) : activeTab === 'course-schedules' ? (
            <CourseScheduleView data={data} user={user} token={token} />
          ) : activeTab === 'teachers' ? (
            <div className="space-y-6">
              <div>
                <h3 className="text-2xl font-bold tracking-tight">Gestión de Docentes</h3>
                <p className="text-sm text-white/40">Planta docente completa (histórica y nueva).</p>
              </div>
              <TeacherManagement onRefresh={fetchData} user={user} token={token} />
            </div>
          ) : activeTab === 'courses' ? (
            <div className="space-y-6">
              <div>
                <h3 className="text-2xl font-bold tracking-tight">Gestión de Cursos</h3>
                <p className="text-sm text-white/40">Administración de años, divisiones y modalidades.</p>
              </div>
              <CourseManagement onRefresh={fetchData} user={user} token={token} />
            </div>
          ) : activeTab === 'users' ? (
            <div className="space-y-6">
              <div>
                <h3 className="text-2xl font-bold tracking-tight">Gestión de Usuarios</h3>
                <p className="text-sm text-white/40">Administración de accesos, roles y contraseñas.</p>
              </div>
              <UserManagement user={user} token={token} />
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <h3 className="text-2xl font-bold tracking-tight">Gestión de Aulas</h3>
                <p className="text-sm text-white/40">Administración de espacios físicos y capacidades.</p>
              </div>
              <RoomManagement onRefresh={fetchData} user={user} token={token} />
            </div>
          )}

          {/* Quick Stats Grid */}
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/5 bg-white/5 p-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
                <Users className="h-5 w-5" />
              </div>
              <p className="text-sm text-white/40">Docentes Activos</p>
              <h4 className="text-2xl font-bold">{data?.teachers.filter(t => t.active === 1).length}</h4>
            </div>
            <div className="rounded-2xl border border-white/5 bg-white/5 p-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/20 text-blue-400">
                <LayoutDashboard className="h-5 w-5" />
              </div>
              <p className="text-sm text-white/40">Cursos Registrados</p>
              <h4 className="text-2xl font-bold">{data?.courses.length}</h4>
            </div>
            <div className="rounded-2xl border border-white/5 bg-white/5 p-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
                <MapPin className="h-5 w-5" />
              </div>
              <p className="text-sm text-white/40">Aulas Disponibles</p>
              <h4 className="text-2xl font-bold">{data?.rooms.length}</h4>
            </div>
            <div className="rounded-2xl border border-white/5 bg-white/5 p-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/20 text-purple-400">
                <Clock className="h-5 w-5" />
              </div>
              <p className="text-sm text-white/40">Bloques por Turno</p>
              <h4 className="text-2xl font-bold">7</h4>
            </div>
          </div>
        </div>
      </main>
      <CustomModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={modalConfig.onConfirm}
        title={modalConfig.title}
        message={modalConfig.message}
        type="confirm"
      />

      {/* Print Styles */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #print-area, #print-area * {
            visibility: visible;
          }
          #print-area {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white !important;
            color: black !important;
          }
          #print-area table {
            border-collapse: collapse !important;
            width: 100% !important;
          }
          #print-area th, #print-area td {
            border: 1px solid #ddd !important;
            color: black !important;
            background: white !important;
          }
          #print-area .subject-color-box {
            border: 1px solid #000 !important;
          }
          .print-hidden, .print\\:hidden {
            display: none !important;
          }
          @page {
            size: landscape;
            margin: 1cm;
          }
        }
      `}</style>
    </div>
  );
};
