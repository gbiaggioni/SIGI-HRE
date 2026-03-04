import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Filter, 
  User as UserIcon, 
  BookOpen, 
  Clock, 
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Info,
  Plus,
  Trash2,
  X,
  Printer
} from 'lucide-react';
import { DashboardData, Teacher, ScheduleEntry, Course, Subject, License, User } from '../types';
import { cn } from '../lib/utils';
import { CustomModal } from './ui/CustomModal';

interface PersonnelViewProps {
  data: DashboardData | null;
  onRefresh?: () => void;
  user: User;
  token: string;
}

export const PersonnelView: React.FC<PersonnelViewProps> = ({ data, onRefresh, user, token }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedShift, setSelectedShift] = useState<string>('Todos');
  const [expandedTeacher, setExpandedTeacher] = useState<number | null>(null);
  const [licenseReport, setLicenseReport] = useState<any[]>([]);
  const [loadingReport, setLoadingReport] = useState(false);
  const [showLicenseModal, setShowLicenseModal] = useState(false);
  const [expandedLicense, setExpandedLicense] = useState<number | null>(null);
  const [reportDate, setReportDate] = useState(new Date().toISOString().split('T')[0]);
  const [newLicense, setNewLicense] = useState({
    teacher_id: '',
    type: '',
    start_date: '',
    end_date: '',
    status: 'Activa'
  });
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isAlertOpen, setIsAlertOpen] = useState(false);
  const [modalConfig, setModalConfig] = useState({ title: '', message: '', type: 'confirm' as 'confirm' | 'alert', onConfirm: () => {} });

  const shifts = ['Todos', 'Mañana', 'Tarde', 'Noche'];

  const fetchWithAuth = async (url: string, options: RequestInit = {}) => {
    const headers = {
      ...options.headers,
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    return fetch(url, { ...options, headers });
  };

  const fetchLicenseReport = async () => {
    setLoadingReport(true);
    try {
      const response = await fetchWithAuth('/api/reports/licenses-pending-substitute');
      const result = await response.json();
      setLicenseReport(result);
    } catch (error) {
      console.error('Error fetching license report:', error);
    } finally {
      setLoadingReport(false);
    }
  };

  const handleCreateLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetchWithAuth('/api/licenses', {
        method: 'POST',
        body: JSON.stringify(newLicense)
      });
      if (response.ok) {
        setShowLicenseModal(false);
        setNewLicense({ teacher_id: '', type: '', start_date: '', end_date: '', status: 'Activa' });
        fetchLicenseReport();
        if (onRefresh) onRefresh();
      }
    } catch (error) {
      console.error('Error creating license:', error);
    }
  };

  const handleDeleteLicense = async (id: number) => {
    setModalConfig({
      title: '¿Confirmar eliminación?',
      message: '¿Estás seguro de eliminar esta licencia?',
      type: 'confirm',
      onConfirm: async () => {
        try {
          const response = await fetchWithAuth(`/api/licenses/${id}`, { method: 'DELETE' });
          if (response.ok) {
            const result = await response.json();
            
            setModalConfig({
              title: result.changes > 0 ? 'Éxito' : 'Información',
              message: result.changes > 0 ? 'Licencia eliminada correctamente.' : 'No se encontró la licencia para eliminar.',
              type: 'alert',
              onConfirm: () => {}
            });
            setIsAlertOpen(true);
            fetchLicenseReport();
            if (onRefresh) onRefresh();
          }
        } catch (error) {
          console.error('Error deleting license:', error);
          setModalConfig({
            title: 'Error',
            message: 'Error al eliminar la licencia. Por favor, intente de nuevo.',
            type: 'alert',
            onConfirm: () => {}
          });
          setIsAlertOpen(true);
        }
      }
    });
    setIsConfirmOpen(true);
  };

  const handlePrintReport = () => {
    if (window.top !== window.self) {
      alert("El entorno de vista previa bloquea la impresión por seguridad.\n\nPara imprimir, por favor abre la aplicación en una nueva pestaña usando el enlace 'App URL' o 'Shared App URL' que te proporcioné al inicio.");
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const selectedDateObj = new Date(reportDate + 'T00:00:00');
    const dayOfWeek = selectedDateObj.getDay(); // 0=Sun, 1=Mon, ..., 5=Fri, 6=Sat
    const dayName = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][dayOfWeek];
    const formattedDate = selectedDateObj.toLocaleDateString('es-AR');
    
    // Filter licenses that are active on the selected date and have classes on that day of week
    const dailyData = licenseReport.map(license => {
      const startDate = new Date(license.start_date + 'T00:00:00');
      const endDate = new Date(license.end_date + 'T00:00:00');
      
      // Check if license is active on selected date
      if (selectedDateObj < startDate || selectedDateObj > endDate) return null;

      const classesOnDay = license.affected_classes.filter((c: any) => c.day_of_week === dayOfWeek);
      if (classesOnDay.length === 0) return null;

      return { ...license, classesOnDay };
    }).filter(Boolean);

    let reportHtml = `
      <html>
        <head>
          <title>Parte Diario de Licencias sin Suplente - ${formattedDate}</title>
          <style>
            body { font-family: sans-serif; padding: 40px; color: #333; }
            .header { border-bottom: 2px solid #333; padding-bottom: 16px; margin-bottom: 24px; }
            h1 { font-size: 22px; margin: 0; text-transform: uppercase; }
            .date-info { font-size: 16px; font-weight: bold; margin-top: 8px; color: #666; }
            .license-card { border: 1px solid #eee; border-radius: 8px; padding: 16px; margin-bottom: 24px; page-break-inside: avoid; }
            .teacher-name { font-size: 16px; font-weight: bold; margin-bottom: 4px; }
            .license-info { font-size: 11px; color: #888; margin-bottom: 12px; font-style: italic; }
            table { width: 100%; border-collapse: collapse; margin-top: 8px; }
            th { text-align: left; font-size: 9px; text-transform: uppercase; color: #999; border-bottom: 1px solid #eee; padding: 8px; }
            td { padding: 8px; border-bottom: 1px solid #f9f9f9; font-size: 11px; }
            .time-col { font-weight: bold; color: #2563eb; width: 120px; }
            .empty-msg { text-align: center; padding: 40px; color: #999; font-style: italic; }
            @media print {
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Parte Diario de Novedades (Sin Suplente)</h1>
            <div class="date-info">${dayName}, ${formattedDate}</div>
          </div>
          
          ${dailyData.length === 0 ? `
            <div class="empty-msg">No se registran licencias sin suplente para la fecha seleccionada.</div>
          ` : dailyData.map(license => `
            <div class="license-card">
              <div class="teacher-name">${license.teacher_name}</div>
              <div class="license-info">
                Licencia: ${license.license_type} | Vigencia: ${license.start_date} al ${license.end_date}
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Horario</th>
                    <th>Curso / División</th>
                    <th>Materia / Asignatura</th>
                    <th>Turno</th>
                  </tr>
                </thead>
                <tbody>
                  ${license.classesOnDay.map((c: any) => `
                    <tr>
                      <td class="time-col">${c.start_time} - ${c.end_time}</td>
                      <td>${c.year}° ${c.section}° - ${c.modality}</td>
                      <td>${c.subject_name}</td>
                      <td>${c.shift}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `).join('')}
          <script>
            window.onload = () => {
              window.print();
              window.onafterprint = () => window.close();
            };
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(reportHtml);
    printWindow.document.close();
  };

  React.useEffect(() => {
    fetchLicenseReport();
  }, []);

  const teacherStats = useMemo(() => {
    if (!data) return [];

    return data.teachers.map(teacher => {
      const teacherEntries = data.entries.filter(entry => 
        entry.teacher_chain && entry.teacher_chain.some(tc => tc.teacher_id === teacher.id)
      );

      const assignedCourses = Array.from(new Set(teacherEntries.map(e => `${e.year}° ${e.section}° - ${e.modality}`)));
      const assignedSubjects = Array.from(new Set(teacherEntries.map(e => e.subject_name)));
      const totalBlocks = teacherEntries.length;
      
      // Group by shift
      const shiftCounts = teacherEntries.reduce((acc, e) => {
        acc[e.shift] = (acc[e.shift] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      return {
        ...teacher,
        entries: teacherEntries,
        assignedCourses,
        assignedSubjects,
        totalBlocks,
        shiftCounts
      };
    }).filter(t => {
      // Only show teachers with at least one assignment (Personnel view requirement)
      if (t.totalBlocks === 0) return false;

      const matchesSearch = t.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                           t.specialty.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesShift = selectedShift === 'Todos' || t.shiftCounts[selectedShift] > 0;
      return matchesSearch && matchesShift;
    });
  }, [data, searchTerm, selectedShift]);

  // Operational Analysis: Find teachers with similar subjects in the same shift
  const subjectOverlaps = useMemo(() => {
    if (!data) return [];
    
    const overlaps: any[] = [];
    const subjectMap: Record<string, Record<string, Set<number>>> = {};

    data.entries.forEach(entry => {
      if (!subjectMap[entry.subject_name]) subjectMap[entry.subject_name] = {};
      if (!subjectMap[entry.subject_name][entry.shift]) subjectMap[entry.subject_name][entry.shift] = new Set();
      subjectMap[entry.subject_name][entry.shift].add(entry.teacher_id);
    });

    Object.entries(subjectMap).forEach(([subject, shifts]) => {
      Object.entries(shifts).forEach(([shift, teacherIds]) => {
        if (teacherIds.size > 1) {
          overlaps.push({
            subject,
            shift,
            teachers: Array.from(teacherIds).map(id => data.teachers.find(t => t.id === id)?.name)
          });
        }
      });
    });

    return overlaps;
  }, [data]);

  if (!data) return null;

  return (
    <div className="space-y-6 p-6">
      {/* Header & Filters */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Vista de Personal</h2>
          <p className="text-sm text-white/50">Docentes con asignación actual en el establecimiento</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {(user.role === 'Dirección' || user.role === 'Administrativo') && (
            <button
              onClick={() => setShowLicenseModal(true)}
              className="flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-red-600/20 transition-all hover:bg-red-700"
            >
              <Plus className="h-4 w-4" />
              Cargar Licencia
            </button>
          )}

          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
            <input 
              type="text"
              placeholder="Buscar docente o especialidad..."
              className="w-64 rounded-xl border border-white/10 bg-white/5 py-2 pl-10 pr-4 text-sm text-white outline-none focus:ring-2 focus:ring-blue-500"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-1">
            {shifts.map(shift => (
              <button
                key={shift}
                onClick={() => setSelectedShift(shift)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-medium transition-all",
                  selectedShift === shift ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20" : "text-white/50 hover:text-white"
                )}
              >
                {shift}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Operational Insights */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-2xl border border-white/5 bg-white/5 p-6 backdrop-blur-xl">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-white/40">
              <UserIcon className="h-4 w-4" />
              Listado de Docentes y Carga Horaria
            </h3>

            <div className="space-y-3">
              {teacherStats.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-white/20">
                  <UserIcon className="mb-2 h-12 w-12 opacity-20" />
                  <p>No se encontraron docentes</p>
                </div>
              ) : (
                teacherStats.map(teacher => (
                  <div 
                    key={teacher.id}
                    className={cn(
                      "overflow-hidden rounded-xl border transition-all",
                      expandedTeacher === teacher.id ? "border-blue-500/30 bg-blue-500/5" : "border-white/5 bg-white/5 hover:border-white/10"
                    )}
                  >
                    <button 
                      onClick={() => setExpandedTeacher(expandedTeacher === teacher.id ? null : teacher.id)}
                      className="flex w-full items-center justify-between p-4 text-left"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/5 font-bold text-blue-400">
                          {teacher.name.charAt(0)}
                        </div>
                        <div>
                          <h4 className="font-bold text-white">{teacher.name}</h4>
                          <p className="text-xs text-white/40">{teacher.specialty}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-8">
                        <div className="hidden md:block">
                          <p className="text-[10px] uppercase tracking-widest text-white/30">Carga Horaria</p>
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-24 rounded-full bg-white/5">
                              <div 
                                className={cn(
                                  "h-full rounded-full",
                                  (teacher.totalBlocks / teacher.max_hours) > 0.9 ? "bg-red-500" : "bg-blue-500"
                                )}
                                style={{ width: `${Math.min((teacher.totalBlocks / teacher.max_hours) * 100, 100)}%` }}
                              ></div>
                            </div>
                            <span className="text-xs font-bold">{teacher.totalBlocks}/{teacher.max_hours} h</span>
                          </div>
                        </div>

                        <div className="hidden lg:block text-right">
                          <p className="text-[10px] uppercase tracking-widest text-white/30">Cursos</p>
                          <p className="text-xs font-medium text-white/70">{teacher.assignedCourses.length} cursos</p>
                        </div>

                        {expandedTeacher === teacher.id ? <ChevronUp className="h-5 w-5 text-white/30" /> : <ChevronDown className="h-5 w-5 text-white/30" />}
                      </div>
                    </button>

                    {expandedTeacher === teacher.id && (
                      <div className="border-t border-white/5 bg-black/20 p-4">
                        <div className="grid gap-6 md:grid-cols-2">
                          <div>
                            <h5 className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">Distribución por Turno</h5>
                            <div className="flex gap-2">
                              {Object.entries(teacher.shiftCounts).map(([shift, count]) => (
                                <div key={shift} className="rounded-lg bg-white/5 px-3 py-2 text-center">
                                  <p className="text-[10px] text-white/40">{shift}</p>
                                  <p className="text-sm font-bold text-white">{count} h</p>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div>
                            <h5 className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">Materias y Cursos</h5>
                            <div className="flex flex-wrap gap-2">
                              {teacher.assignedSubjects.map(subject => (
                                <span key={subject} className="rounded-full bg-blue-500/10 px-2 py-1 text-[10px] font-bold text-blue-400 border border-blue-500/20">
                                  {subject}
                                </span>
                              ))}
                              {teacher.assignedCourses.map(course => (
                                <span key={course} className="rounded-full bg-white/5 px-2 py-1 text-[10px] font-bold text-white/60 border border-white/5">
                                  {course}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="mt-6">
                          <h5 className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">Licencias Registradas</h5>
                          <div className="space-y-2">
                            {data.licenses.filter(l => l.teacher_id === teacher.id).length === 0 ? (
                              <p className="text-xs italic text-white/20">No hay licencias registradas para este docente.</p>
                            ) : (
                              data.licenses.filter(l => l.teacher_id === teacher.id).map(license => (
                                <div key={license.id} className="flex items-center justify-between rounded-lg bg-white/5 p-3 border border-white/5">
                                  <div>
                                    <p className="text-xs font-bold text-white">{license.type}</p>
                                    <p className="text-[10px] text-white/40">{license.start_date} al {license.end_date}</p>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <span className={cn(
                                      "rounded-full px-2 py-0.5 text-[9px] font-bold uppercase",
                                      license.status === 'Activa' ? "bg-red-500/20 text-red-400" : "bg-green-500/20 text-green-400"
                                    )}>
                                      {license.status}
                                    </span>
                                    {(user.role === 'Dirección' || user.role === 'Administrativo') && (
                                      <button 
                                        type="button"
                                        onClick={() => handleDeleteLicense(license.id)}
                                        className="text-white/40 hover:text-red-500 transition-colors cursor-pointer"
                                        title="Eliminar Licencia"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>

                        <div className="mt-6">
                          <h5 className="mb-3 text-[10px] font-bold uppercase tracking-widest text-white/30">Horario Detallado</h5>
                          <div className="grid grid-cols-5 gap-2">
                            {[1, 2, 3, 4, 5].map(day => {
                              const dayEntries = teacher.entries.filter(e => e.day_of_week === day);
                              const dayName = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'][day - 1];
                              
                              return (
                                <div key={day} className="rounded-xl bg-white/5 p-3 border border-white/5">
                                  <p className="mb-2 text-center text-[10px] font-bold uppercase text-white/40">{dayName}</p>
                                  <div className="space-y-2">
                                    {dayEntries.length === 0 ? (
                                      <p className="text-center text-[10px] italic text-white/20">Sin clases</p>
                                    ) : (
                                      dayEntries.sort((a, b) => a.start_time.localeCompare(b.start_time)).map(e => (
                                        <div key={e.id} className="rounded-lg bg-white/5 p-2 border border-white/5">
                                          <p className="text-[9px] font-bold text-blue-400">{e.start_time}</p>
                                          <p className="truncate text-[10px] font-bold text-white">{e.subject_name}</p>
                                          <p className="text-[9px] text-white/40">{e.year}° {e.section}° - {e.modality}</p>
                                        </div>
                                      ))
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Overlap Analysis */}
          <div className="rounded-2xl border border-white/5 bg-white/5 p-6 backdrop-blur-xl">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-white/40">
              <AlertCircle className="h-4 w-4 text-amber-400" />
              Análisis de Materias Similares
            </h3>
            <p className="mb-4 text-xs text-white/40 leading-relaxed">
              Docentes que dictan la misma materia en el mismo turno. Útil para coordinar contenidos o suplencias.
            </p>

            <div className="space-y-3">
              {subjectOverlaps.length === 0 ? (
                <div className="rounded-xl bg-green-500/5 p-4 border border-green-500/10">
                  <p className="text-xs text-green-400">No hay solapamientos de materias por turno.</p>
                </div>
              ) : (
                subjectOverlaps.map((overlap, idx) => (
                  <div key={idx} className="rounded-xl bg-white/5 p-4 border border-white/5">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{overlap.subject}</span>
                      <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[9px] font-bold text-blue-400 uppercase">
                        {overlap.shift}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {overlap.teachers.map((name: string) => (
                        <span key={name} className="text-[10px] text-white/50">• {name}</span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Quick Stats */}
          <div className="rounded-2xl border border-white/5 bg-gradient-to-br from-blue-600/20 to-indigo-600/20 p-6 backdrop-blur-xl">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-white/40">
              <Info className="h-4 w-4" />
              Resumen Operativo
            </h3>
            
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-white/60">Total Docentes Activos</span>
                <span className="text-sm font-bold text-white">{data.teachers.filter(t => t.active === 1).length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-white/60">Docentes con Licencia</span>
                <span className="text-sm font-bold text-red-400">
                  {data.entries.reduce((acc, e) => {
                    e.teacher_chain?.forEach(tc => {
                      if (tc.status === 'Licencia') acc.add(tc.teacher_id);
                    });
                    return acc;
                  }, new Set()).size}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-white/60">Promedio Horas/Docente</span>
                <span className="text-sm font-bold text-white">
                  {(data.entries.length / Math.max(data.teachers.filter(t => t.active === 1).length, 1)).toFixed(1)} h
                </span>
              </div>
            </div>

            <div className="mt-6 rounded-xl bg-white/5 p-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-2">Sugerencia</p>
              <p className="text-xs text-white/60 leading-relaxed italic">
                "La carga horaria promedio es saludable. Considere redistribuir las clases de los docentes que superan el 90% de su capacidad máxima."
              </p>
            </div>
          </div>

          {/* Licenses Pending Substitute */}
          <div className="rounded-2xl border border-white/5 bg-white/5 p-6 backdrop-blur-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-white/40">
                <AlertCircle className="h-4 w-4 text-red-400" />
                Licencias sin Suplente
              </h3>
              <div className="flex items-center gap-2">
                <input 
                  type="date"
                  className="rounded-lg bg-white/5 px-2 py-1 text-[10px] text-white outline-none border border-white/10"
                  value={reportDate}
                  onChange={e => setReportDate(e.target.value)}
                />
                {licenseReport.length > 0 && (
                  <button 
                    onClick={handlePrintReport}
                    className="flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-[10px] font-bold text-white/60 hover:bg-white/10 transition-all"
                  >
                    <Printer className="h-3 w-3" />
                    Imprimir
                  </button>
                )}
              </div>
            </div>
            <p className="mb-4 text-xs text-white/40 leading-relaxed">
              Docentes con licencia activa que tienen clases sin un suplente asignado para el día seleccionado.
            </p>

            <div className="space-y-3">
              {loadingReport ? (
                <div className="flex justify-center py-4">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-blue-500 border-t-transparent"></div>
                </div>
              ) : (
                (() => {
                  const selectedDateObj = new Date(reportDate + 'T00:00:00');
                  const dayOfWeek = selectedDateObj.getDay();
                  
                  const filteredReport = licenseReport.map(license => {
                    const startDate = new Date(license.start_date + 'T00:00:00');
                    const endDate = new Date(license.end_date + 'T00:00:00');
                    
                    if (selectedDateObj < startDate || selectedDateObj > endDate) return null;
                    
                    const classesOnDay = license.affected_classes.filter((c: any) => c.day_of_week === dayOfWeek);
                    if (classesOnDay.length === 0) return null;
                    
                    return { ...license, classesOnDay };
                  }).filter(Boolean);

                  if (filteredReport.length === 0) {
                    return (
                      <div className="rounded-xl bg-green-500/5 p-4 border border-green-500/10">
                        <p className="text-xs text-green-400">No hay licencias pendientes de suplencia para esta fecha.</p>
                      </div>
                    );
                  }

                  return filteredReport.map((item: any, idx) => (
                    <div key={idx} className="overflow-hidden rounded-xl border border-red-500/10 bg-red-500/5">
                      <button 
                        onClick={() => setExpandedLicense(expandedLicense === item.license_id ? null : item.license_id)}
                        className="flex w-full items-center justify-between p-4 text-left"
                      >
                        <div>
                          <span className="text-xs font-bold text-white">{item.teacher_name}</span>
                          <p className="text-[10px] text-white/40">{item.license_type}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[9px] font-bold text-red-400 uppercase">
                            {item.classesOnDay.length} clases hoy
                          </span>
                          {expandedLicense === item.license_id ? <ChevronUp className="h-3 w-3 text-white/20" /> : <ChevronDown className="h-3 w-3 text-white/20" />}
                        </div>
                      </button>
                      
                      {expandedLicense === item.license_id && (
                        <div className="border-t border-red-500/10 bg-black/20 p-4">
                          <div className="space-y-3">
                            {item.classesOnDay.map((cls: any, cIdx: number) => (
                              <div key={cIdx} className="flex items-center justify-between rounded-lg bg-white/5 p-2 border border-white/5">
                                <div>
                                  <p className="text-[10px] font-bold text-white">{cls.subject_name}</p>
                                  <p className="text-[9px] text-white/40">{cls.year}° {cls.section}° - {cls.modality} - {cls.shift}</p>
                                </div>
                                <div className="text-right">
                                  <p className="text-[9px] font-bold text-blue-400">{cls.start_time}</p>
                                  <p className="text-[8px] text-white/30">{cls.end_time}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="mt-4 pt-3 border-t border-white/5">
                            <p className="text-[9px] text-white/30 italic">
                              Vigencia: {item.start_date} al {item.end_date}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  ));
                })()
              )}
            </div>
          </div>
        </div>
      </div>

      {/* License Modal */}
      {showLicenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-zinc-900 p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h3 className="text-xl font-bold text-white">Cargar Nueva Licencia</h3>
              <button onClick={() => setShowLicenseModal(false)} className="text-white/40 hover:text-white">
                <X className="h-6 w-6" />
              </button>
            </div>

            <form onSubmit={handleCreateLicense} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-widest text-white/40">Docente</label>
                <select 
                  required
                  className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-white outline-none focus:ring-2 focus:ring-blue-500"
                  value={newLicense.teacher_id}
                  onChange={e => setNewLicense({...newLicense, teacher_id: e.target.value})}
                >
                  <option value="" className="bg-zinc-900">Seleccionar docente...</option>
                  {data.teachers.map(t => (
                    <option key={t.id} value={t.id} className="bg-zinc-900">{t.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-widest text-white/40">Tipo de Licencia</label>
                <input 
                  type="text"
                  required
                  placeholder="Ej: Médica, Maternidad, Particular..."
                  className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-white outline-none focus:ring-2 focus:ring-blue-500"
                  value={newLicense.type}
                  onChange={e => setNewLicense({...newLicense, type: e.target.value})}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-widest text-white/40">Desde</label>
                  <input 
                    type="date"
                    required
                    className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-white outline-none focus:ring-2 focus:ring-blue-500"
                    value={newLicense.start_date}
                    onChange={e => setNewLicense({...newLicense, start_date: e.target.value})}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-widest text-white/40">Hasta</label>
                  <input 
                    type="date"
                    required
                    className="w-full rounded-xl border border-white/10 bg-white/5 p-3 text-white outline-none focus:ring-2 focus:ring-blue-500"
                    value={newLicense.end_date}
                    onChange={e => setNewLicense({...newLicense, end_date: e.target.value})}
                  />
                </div>
              </div>

              <div className="pt-4">
                <button 
                  type="submit"
                  className="w-full rounded-xl bg-blue-600 py-3 font-bold text-white shadow-lg shadow-blue-600/20 transition-all hover:bg-blue-700"
                >
                  Registrar Licencia
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
