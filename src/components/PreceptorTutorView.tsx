import React, { useState, useMemo } from 'react';
import { 
  Search, 
  User as UserIcon, 
  BookOpen, 
  Filter,
  Users,
  ShieldCheck,
  GraduationCap
} from 'lucide-react';
import { DashboardData, Course, User } from '../types';
import { cn } from '../lib/utils';

interface PreceptorTutorViewProps {
  data: DashboardData | null;
  user: User;
  token: string;
  onRefresh?: () => void;
}

export const PreceptorTutorView: React.FC<PreceptorTutorViewProps> = ({ data, user, token, onRefresh }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedShift, setSelectedShift] = useState<string>('Todos');

  const shifts = ['Todos', 'Mañana', 'Tarde', 'Noche'];

  const filteredCourses = useMemo(() => {
    if (!data) return [];
    return data.courses.filter(course => {
      const matchesSearch = 
        `${course.year}° ${course.section}°`.includes(searchTerm) ||
        course.modality.toLowerCase().includes(searchTerm.toLowerCase()) ||
        course.staff?.some(s => s.teacher_name?.toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchesShift = selectedShift === 'Todos' || course.shift === selectedShift;
      
      return matchesSearch && matchesShift;
    }).sort((a, b) => a.year - b.year || a.section.localeCompare(b.section));
  }, [data, searchTerm, selectedShift]);

  if (!data) return null;

  return (
    <div className="space-y-6 p-6">
      {/* Header & Filters */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Preceptores y Tutores</h2>
          <p className="text-sm text-white/50">Asignación de referentes por curso y división</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
            <input 
              type="text"
              placeholder="Buscar curso, preceptor o tutor..."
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

      {/* Grid of Courses */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filteredCourses.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center py-24 text-white/20 border-2 border-dashed border-white/5 rounded-3xl">
            <Users className="mb-4 h-16 w-16 opacity-10" />
            <p className="text-lg font-medium">No se encontraron cursos con los filtros aplicados</p>
          </div>
        ) : (
          filteredCourses.map(course => (
            <div 
              key={course.id}
              className="group relative overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-6 transition-all hover:border-blue-500/30 hover:bg-white/10"
            >
              {/* Decorative background element */}
              <div className="absolute -right-4 -top-4 h-24 w-24 rounded-full bg-blue-600/5 blur-2xl transition-all group-hover:bg-blue-600/10" />
              
              <div className="relative space-y-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-2xl font-black text-white">
                      {course.year}° {course.section}°
                    </h3>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-blue-400">
                      {course.modality}
                    </p>
                  </div>
                  <span className={cn(
                    "rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-wider",
                    course.shift === 'Mañana' ? "bg-amber-500/10 text-amber-500" :
                    course.shift === 'Tarde' ? "bg-blue-500/10 text-blue-500" :
                    "bg-indigo-500/10 text-indigo-500"
                  )}>
                    {course.shift}
                  </span>
                </div>

                <div className="space-y-6">
                  {/* Preceptors Section */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
                      <ShieldCheck className="h-3 w-3" />
                      Preceptores
                    </div>
                    <div className="space-y-2">
                      {course.staff?.filter(s => s.staff_type === 'Preceptor').map((s, idx) => (
                        <div key={idx} className="flex items-center gap-3 rounded-2xl bg-black/20 p-3 border border-white/5 group/staff">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-500/10 text-blue-400 font-bold text-xs">
                            {s.teacher_name ? s.teacher_name.charAt(0) : '?'}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">{s.teacher_name}</p>
                            <p className={cn(
                              "text-[9px] font-bold uppercase tracking-tighter",
                              s.role === 'Titular' ? "text-emerald-400" :
                              s.role === 'Interino' ? "text-blue-400" :
                              s.role === 'Suplente' ? "text-amber-400" :
                              "text-red-400"
                            )}>
                              {s.role}
                            </p>
                          </div>
                        </div>
                      ))}
                      {(!course.staff || course.staff.filter(s => s.staff_type === 'Preceptor').length === 0) && (
                        <div className="flex items-center gap-3 rounded-2xl bg-black/10 p-3 border border-dashed border-white/5 text-white/20 italic text-xs">
                          Sin preceptor asignado
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Tutors Section */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/30">
                      <GraduationCap className="h-3 w-3" />
                      Profesores Tutores
                    </div>
                    <div className="space-y-2">
                      {course.staff?.filter(s => s.staff_type === 'Tutor').map((s, idx) => (
                        <div key={idx} className="flex items-center gap-3 rounded-2xl bg-black/20 p-3 border border-white/5 group/staff">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400 font-bold text-xs">
                            {s.teacher_name ? s.teacher_name.charAt(0) : '?'}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white truncate">{s.teacher_name}</p>
                            <p className={cn(
                              "text-[9px] font-bold uppercase tracking-tighter",
                              s.role === 'Titular' ? "text-emerald-400" :
                              s.role === 'Interino' ? "text-blue-400" :
                              s.role === 'Suplente' ? "text-amber-400" :
                              "text-red-400"
                            )}>
                              {s.role}
                            </p>
                          </div>
                        </div>
                      ))}
                      {(!course.staff || course.staff.filter(s => s.staff_type === 'Tutor').length === 0) && (
                        <div className="flex items-center gap-3 rounded-2xl bg-black/10 p-3 border border-dashed border-white/5 text-white/20 italic text-xs">
                          Sin tutor asignado
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
