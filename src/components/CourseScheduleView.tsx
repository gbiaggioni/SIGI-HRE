import React, { useState, useMemo, useRef } from 'react';
import { 
  Printer, 
  Download, 
  ChevronDown, 
  BookOpen, 
  Calendar as CalendarIcon,
  Search,
  Clock,
  User as UserIcon,
  MapPin
} from 'lucide-react';
import { DashboardData, Course, ScheduleEntry, ScheduleBlock, SpecialEntry, User } from '../types';
import { cn } from '../lib/utils';

interface CourseScheduleViewProps {
  data: DashboardData | null;
  user: User;
  token: string;
}

export const CourseScheduleView: React.FC<CourseScheduleViewProps> = ({ data, user, token }) => {
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  const days = [
    { id: 1, name: 'Lunes' },
    { id: 2, name: 'Martes' },
    { id: 3, name: 'Miércoles' },
    { id: 4, name: 'Jueves' },
    { id: 5, name: 'Viernes' }
  ];

  const selectedCourse = useMemo(() => {
    if (!data || !selectedCourseId) return null;
    return data.courses.find(c => c.id === selectedCourseId);
  }, [data, selectedCourseId]);

  // Get unique time slots for the selected course's shift
  const timeSlots = useMemo(() => {
    if (!data || !selectedCourse) return [];
    
    // Filter blocks by the course's shift
    const shiftBlocks = data.blocks.filter(b => b.shift === selectedCourse.shift);
    
    // Get unique start/end time pairs
    const uniqueSlots = Array.from(new Set(shiftBlocks.map(b => `${b.start_time}-${b.end_time}`)))
      .map(slot => {
        const [start, end] = (slot as string).split('-');
        return { start, end };
      })
      .sort((a, b) => a.start.localeCompare(b.start));

    return uniqueSlots;
  }, [data, selectedCourse]);

  const getEntryForSlot = (dayId: number, startTime: string) => {
    if (!data || !selectedCourseId) return null;
    return data.entries.find(e => 
      e.course_id === selectedCourseId && 
      e.day_of_week === dayId && 
      e.start_time === startTime
    );
  };

  const getSpecialEntriesForDay = (dayId: number) => {
    if (!data || !selectedCourseId) return [];
    return data.specialEntries.filter(se => 
      se.course_id === selectedCourseId && 
      se.day_of_week === dayId
    );
  };

  const handlePrint = () => {
    if (window.top !== window.self) {
      alert("El entorno de vista previa bloquea la impresión por seguridad.\n\nPara imprimir, por favor abre la aplicación en una nueva pestaña usando el enlace 'App URL' o 'Shared App URL' que te proporcioné al inicio.");
      return;
    }
    window.print();
  };

  if (!data) return null;

  return (
    <div className="space-y-6 p-6">
      {/* Header & Selection */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between print:hidden">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-white">Horarios por Curso</h2>
          <p className="text-sm text-white/50">Generación de horarios semanales para alumnos</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <BookOpen className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
            <select 
              className="w-64 appearance-none rounded-xl border border-white/10 bg-white/5 py-2 pl-10 pr-10 text-sm text-white outline-none focus:ring-2 focus:ring-blue-500"
              value={selectedCourseId || ''}
              onChange={(e) => setSelectedCourseId(Number(e.target.value))}
            >
              <option value="" className="bg-[#1a1a1a]">Seleccionar Curso...</option>
              {data.courses
                .sort((a, b) => a.year - b.year || a.section.localeCompare(b.section))
                .map(course => (
                  <option key={course.id} value={course.id} className="bg-[#1a1a1a]">
                    {course.year}° {course.section}° - {course.modality} ({course.shift})
                  </option>
                ))
              }
            </select>
            <ChevronDown className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30 pointer-events-none" />
          </div>

          {selectedCourseId && (
            <button 
              onClick={handlePrint}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-500 transition-all"
            >
              <Printer className="h-4 w-4" />
              Imprimir
            </button>
          )}
        </div>
      </div>

      {/* Schedule Content */}
      {!selectedCourseId ? (
        <div className="flex flex-col items-center justify-center py-24 text-white/20 border-2 border-dashed border-white/5 rounded-3xl">
          <CalendarIcon className="mb-4 h-16 w-16 opacity-10" />
          <p className="text-lg font-medium">Seleccione un curso para visualizar su horario semanal</p>
        </div>
      ) : (
        <div ref={printRef} className="overflow-hidden rounded-3xl border border-white/10 bg-white/5 backdrop-blur-xl print:border-none print:bg-white print:text-black print:p-0">
          {/* Print Header */}
          <div className="border-b border-white/10 bg-gradient-to-r from-blue-600/20 to-indigo-600/20 p-8 print:from-transparent print:to-transparent print:border-black/10">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-black tracking-tight text-white print:text-black">
                  {selectedCourse?.year}° {selectedCourse?.section}°
                </h1>
                <p className="text-sm font-bold uppercase tracking-widest text-blue-400 print:text-blue-600">
                  {selectedCourse?.modality} • Turno {selectedCourse?.shift}
                </p>
                <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
                  {selectedCourse?.staff?.filter(s => s.staff_type === 'Preceptor').map((s, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs font-bold text-white/60 print:text-black/60">
                      <span className="uppercase tracking-widest opacity-50">Preceptor:</span>
                      <span className="text-white print:text-black">{s.teacher_name} <span className="text-[10px] opacity-50">({s.role})</span></span>
                    </div>
                  ))}
                  {selectedCourse?.staff?.filter(s => s.staff_type === 'Tutor').map((s, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs font-bold text-white/60 print:text-black/60">
                      <span className="uppercase tracking-widest opacity-50">Tutor:</span>
                      <span className="text-white print:text-black">{s.teacher_name} <span className="text-[10px] opacity-50">({s.role})</span></span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/40 print:text-black/40">Ciclo Lectivo 2026</p>
                <p className="text-sm font-bold text-white/70 print:text-black/70">SIGI-HRE Gestión Escolar</p>
              </div>
            </div>
          </div>

          {/* Schedule Grid */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className="border-b border-r border-white/10 bg-white/5 p-4 text-left print:border-black/10 print:bg-gray-100">
                    <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/40 print:text-black/40">
                      <Clock className="h-3 w-3" />
                      Horario
                    </div>
                  </th>
                  {days.map(day => (
                    <th key={day.id} className="border-b border-white/10 bg-white/5 p-4 text-center print:border-black/10 print:bg-gray-100">
                      <span className="text-sm font-black uppercase tracking-widest text-white print:text-black">{day.name}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {timeSlots.map((slot, idx) => (
                  <tr key={idx} className="group">
                    <td className="border-b border-r border-white/10 bg-white/5 p-4 print:border-black/10 print:bg-gray-50">
                      <div className="text-center">
                        <p className="text-sm font-black text-white print:text-black">{slot.start}</p>
                        <p className="text-[10px] font-bold text-white/30 print:text-black/30">{slot.end}</p>
                      </div>
                    </td>
                    {days.map(day => {
                      const entry = getEntryForSlot(day.id, slot.start);
                      return (
                        <td key={day.id} className="border-b border-white/10 p-2 print:border-black/10">
                          {entry ? (
                            <div 
                              className="h-full rounded-xl border p-3 transition-all print:shadow-none"
                              style={{ 
                                backgroundColor: `${entry.subject_color}15`,
                                borderColor: `${entry.subject_color}30`
                              }}
                            >
                              <p className="mb-1 text-xs font-black leading-tight text-white print:text-black" style={{ color: entry.subject_color }}>
                                {entry.subject_name}
                              </p>
                              <div className="flex items-center gap-1.5 text-[9px] font-bold text-white/50 print:text-black/60">
                                <UserIcon className="h-2.5 w-2.5" />
                                <span className="truncate">{entry.teacher_name}</span>
                              </div>
                              <div className="mt-1.5 flex items-center gap-1.5 text-[9px] font-bold text-white/30 print:text-black/40">
                                <MapPin className="h-2.5 w-2.5" />
                                <span>Aula: {entry.room_name}</span>
                              </div>
                            </div>
                          ) : (
                            <div className="h-full min-h-[80px] rounded-xl border border-dashed border-white/5 bg-white/[0.02] print:border-black/5 print:bg-transparent" />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                
                {/* Special Entries Row in Print View */}
                <tr className="bg-white/5 print:bg-gray-50">
                  <td className="border-b border-r border-white/10 p-4 print:border-black/10">
                    <div className="text-center">
                      <p className="text-[10px] font-black uppercase tracking-widest text-blue-400 print:text-blue-600">Especiales</p>
                      <p className="text-[8px] font-bold text-white/30 print:text-black/30">Hora Reloj</p>
                    </div>
                  </td>
                  {days.map(day => {
                    const specials = getSpecialEntriesForDay(day.id);
                    return (
                      <td key={day.id} className="border-b border-white/10 p-2 print:border-black/10">
                        <div className="space-y-1">
                          {specials.map(se => (
                            <div 
                              key={se.id}
                              className="rounded-lg border p-2 text-[9px] print:border-black/10"
                              style={{ 
                                backgroundColor: `${se.subject_color}10`,
                                borderColor: `${se.subject_color}25`
                              }}
                            >
                              <p className="font-black leading-tight" style={{ color: se.subject_color }}>
                                {se.subject_name}
                              </p>
                              <p className="font-bold text-white/70 print:text-black/70">{se.start_time} - {se.end_time}</p>
                              <p className="opacity-50 truncate">{se.teacher_name}</p>
                            </div>
                          ))}
                          {specials.length === 0 && (
                            <div className="h-8 rounded-lg border border-dashed border-white/5 print:border-black/5" />
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="bg-white/5 p-6 text-center print:bg-transparent print:border-t print:border-black/10">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/20 print:text-black/40">
              Este horario está sujeto a modificaciones por parte de la dirección del establecimiento.
            </p>
          </div>
        </div>
      )}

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

// Wrap the component to handle print targeting
export const CourseScheduleViewWrapper: React.FC<CourseScheduleViewProps> = (props) => {
  return (
    <div id="print-area" className="w-full">
      <CourseScheduleView {...props} />
    </div>
  );
};
