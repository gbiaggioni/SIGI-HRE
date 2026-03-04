import React from 'react';
import { cn } from '../lib/utils';
import { ScheduleEntry, ScheduleBlock, Course, SpecialEntry, User } from '../types';

import { Edit2, Trash2, AlertTriangle, Clock } from 'lucide-react';

interface ScheduleGridProps {
  blocks: ScheduleBlock[];
  entries: ScheduleEntry[];
  specialEntries: SpecialEntry[];
  courses: Course[];
  selectedShift: string;
  selectedDay: number;
  viewMode: 'shift' | 'general';
  user: User;
  onEditEntry?: (entry: ScheduleEntry) => void;
  onDeleteEntry?: (id: number) => void;
  onDeleteSpecialEntry?: (id: number) => void;
}

export const ScheduleGrid: React.FC<ScheduleGridProps> = ({
  blocks,
  entries,
  specialEntries,
  courses,
  selectedShift,
  selectedDay,
  viewMode,
  user,
  onEditEntry,
  onDeleteEntry,
  onDeleteSpecialEntry,
}) => {
  const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
  
  // Filter blocks for the selected shift and day
  const shiftBlocks = blocks
    .filter(b => (viewMode === 'general' || b.shift === selectedShift) && b.day_of_week === selectedDay)
    .sort((a, b) => {
      // Sort by shift first (Mañana, Tarde, Noche) then by block number
      const shiftOrder = { 'Mañana': 1, 'Tarde': 2, 'Noche': 3 };
      if (a.shift !== b.shift) {
        return (shiftOrder[a.shift as keyof typeof shiftOrder] || 99) - (shiftOrder[b.shift as keyof typeof shiftOrder] || 99);
      }
      return a.block_number - b.block_number;
    });

  // Filter courses for the selected shift
  const shiftCourses = courses.filter(c => viewMode === 'general' || c.shift === selectedShift);

  return (
    <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/20 backdrop-blur-sm print:border-black/20 print:bg-white">
      <table className="w-full border-collapse text-sm print:text-black">
        <thead>
          <tr className="border-b border-white/10 bg-white/5 print:border-black/20 print:bg-gray-100">
            <th className="p-4 text-left font-medium text-white/50 print:text-black/60">Bloque / Horario</th>
            {shiftCourses.map(course => (
              <th key={course.id} className="p-4 text-center font-medium text-white print:text-black">
                <div className="flex flex-col items-center">
                  <span>{course.year}° {course.section}°</span>
                  <span className="text-[10px] font-normal text-white/40 uppercase tracking-wider mt-0.5 print:text-black/40">
                    {course.modality}
                  </span>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shiftBlocks.map(block => (
            <tr key={block.id} className="border-b border-white/5 hover:bg-white/5 transition-colors print:border-black/10">
              <td className="p-4 print:bg-gray-50">
                <div className="flex items-center gap-2 mb-1">
                  <div className="font-mono text-[10px] text-white/70 print:text-black/60">
                    {block.block_number === 10 ? 'EF' : `${block.block_number}°`} Bloque
                  </div>
                  {block.block_number === 10 && (
                    <span className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider bg-red-500/20 text-red-400">
                      Especial
                    </span>
                  )}
                  {viewMode === 'general' && (
                    <span className={cn(
                      "px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider",
                      block.shift === 'Mañana' ? "bg-blue-500/20 text-blue-400" :
                      block.shift === 'Tarde' ? "bg-amber-500/20 text-amber-400" :
                      "bg-purple-500/20 text-purple-400"
                    )}>
                      {block.shift}
                    </span>
                  )}
                </div>
                <div className="text-white font-medium print:text-black">
                  {block.start_time} - {block.end_time}
                </div>
              </td>
              {shiftCourses.map(course => {
                const entry = entries.find(
                  e => e.block_id === block.id && e.course_id === course.id
                );

                const isCritical = entry && (
                  !entry.teacher_id || 
                  (entry.teacher_chain && entry.teacher_chain.length > 0 && entry.teacher_chain.every(tc => tc.status === 'Licencia'))
                );

                return (
                  <td key={course.id} className="p-2 min-w-[150px]">
                    {entry ? (
                      <div 
                        className={cn(
                          "p-3 rounded-lg border shadow-sm transition-all hover:scale-[1.02] group relative print:shadow-none print:border-black/20",
                          isCritical ? "border-red-500 bg-red-500/20 animate-pulse shadow-red-500/20 print:bg-red-50 print:animate-none" :
                          entry.status === 'active' ? "border-white/10" : "border-red-500/50 bg-red-500/10 print:bg-red-50"
                        )}
                        style={{ 
                          backgroundColor: !isCritical && entry.status === 'active' ? `${entry.subject_color}20` : undefined,
                          borderColor: !isCritical && entry.status === 'active' ? entry.subject_color : undefined
                        }}
                      >
                        <div className="font-bold text-white mb-1 flex justify-between items-start gap-2 print:text-black">
                          <div className="flex items-center gap-1">
                            {isCritical && <AlertTriangle className="h-3 w-3 text-red-400 print:text-red-600" />}
                            <span>{entry.subject_name}</span>
                          </div>
                          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity print:hidden">
                            {user.can_manage_schedule === 1 && (
                              <>
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onEditEntry?.(entry);
                                  }}
                                  className="p-1 hover:bg-white/20 rounded text-white/70 hover:text-white"
                                  title="Editar"
                                >
                                  <Edit2 className="h-3 w-3" />
                                </button>
                                <button 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteEntry?.(entry.id);
                                  }}
                                  className="p-1 hover:bg-red-500/20 rounded text-white/70 hover:text-red-400"
                                  title="Eliminar"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="text-xs text-white/80 flex items-center gap-1 print:text-black/70">
                          <span className="opacity-60">Doc:</span> {entry.teacher_name}
                        </div>
                        
                        {entry.teacher_chain && entry.teacher_chain.length > 1 && (
                          <div className="mt-2 space-y-1 border-t border-white/5 pt-1 print:border-black/10">
                            {entry.teacher_chain.map((tc, idx) => (
                              <div key={idx} className={cn(
                                "text-[9px] flex items-center justify-between",
                                tc.status === 'Licencia' ? "text-white/30 line-through print:text-black/30" : "text-white/60 print:text-black/60"
                              )}>
                                <span>{tc.teacher_name}</span>
                                <span className="text-[8px] opacity-50">({tc.role})</span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="text-xs text-white/80 flex items-center gap-1 print:text-black/70">
                          <span className="opacity-60">Aula:</span> {entry.room_name}
                        </div>
                        {entry.status !== 'active' && !isCritical && (
                          <div className="mt-2 text-[10px] font-bold uppercase tracking-wider text-red-400 print:text-red-600">
                            {entry.status === 'cancelled' ? 'Cancelada' : 'Suplencia'}
                          </div>
                        )}
                        {isCritical && (
                          <div className="mt-2 text-[10px] font-bold uppercase tracking-wider text-red-400 flex items-center gap-1 print:text-red-600">
                            <AlertTriangle className="h-3 w-3" />
                            Sin Suplente
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="h-20 rounded-lg border border-dashed border-white/5 flex items-center justify-center text-white/10 text-xs italic print:border-black/10 print:text-black/10">
                        Sin asignar
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
          
          {/* Special Entries Row */}
          <tr className="border-t-2 border-white/20 bg-white/5 print:border-black/20 print:bg-gray-100">
            <td className="p-4 print:bg-gray-50">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-400" />
                <div className="font-bold text-white uppercase tracking-widest text-xs print:text-black">
                  Especiales / EF
                </div>
              </div>
              <p className="text-[10px] text-white/40 mt-1 print:text-black/40">Horarios Hora Reloj</p>
            </td>
            {shiftCourses.map(course => {
              const courseSpecialEntries = specialEntries.filter(
                se => se.course_id === course.id && se.day_of_week === selectedDay
              );

              return (
                <td key={course.id} className="p-2 min-w-[150px]">
                  <div className="space-y-2">
                    {courseSpecialEntries.map(se => (
                      <div 
                        key={se.id}
                        className="p-2 rounded-lg border border-white/10 shadow-sm transition-all group relative print:border-black/20"
                        style={{ backgroundColor: `${se.subject_color}20`, borderColor: se.subject_color }}
                      >
                        <div className="flex justify-between items-start gap-1">
                          <p className="text-[10px] font-black text-white print:text-black" style={{ color: se.subject_color }}>
                            {se.subject_name}
                          </p>
                          {user.can_manage_schedule === 1 && (
                            <button 
                              onClick={() => onDeleteSpecialEntry?.(se.id)}
                              className="opacity-0 group-hover:opacity-100 transition-opacity text-white/30 hover:text-red-400 print:hidden"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] font-bold text-white print:text-black">{se.start_time} - {se.end_time}</p>
                        <p className="text-[9px] text-white/60 truncate print:text-black/60">{se.teacher_name}</p>
                      </div>
                    ))}
                    {courseSpecialEntries.length === 0 && (
                      <div className="h-10 rounded-lg border border-dashed border-white/5 flex items-center justify-center text-white/10 text-[10px] italic print:border-black/10">
                        -
                      </div>
                    )}
                  </div>
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
};
