import React, { useState, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import { 
  Calendar, 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertCircle, 
  Download, 
  Search, 
  Filter,
  Users,
  LayoutList,
  Palmtree
} from 'lucide-react';
import { Course, Student, AttendanceRecord } from '../types';
import { useCourseData } from '../hooks/useEduData';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isWeekend, addMonths, subMonths, getDay } from 'date-fns';
import { es } from 'date-fns/locale';

interface AttendanceProps {
  courses: Course[];
  schoolId: string;
}

export const Attendance: React.FC<AttendanceProps> = ({ courses, schoolId }) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(courses[0]?.id || null);
  
  React.useEffect(() => {
    if (courses.length > 0) {
      if (!selectedCourseId || !courses.find(c => c.id === selectedCourseId)) {
        setSelectedCourseId(courses[0].id);
      }
    } else {
      setSelectedCourseId(null);
    }
  }, [courses, selectedCourseId]);

  const { students, attendance, saveAttendance, loading } = useCourseData(schoolId, selectedCourseId);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState('');
  const [groupingMode, setGroupingMode] = useState<'all' | 'group'>('all');
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const scrollAmount = 300;
      scrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  const selectedCourse = courses.find(c => c.id === selectedCourseId);

  const daysInMonth = useMemo(() => {
    const allDays = eachDayOfInterval({
      start: startOfMonth(currentDate),
      end: endOfMonth(currentDate),
    });

    if (!selectedCourse || selectedCourse.dayOfWeek === undefined) return allDays;

    // Filter days that match the course's dayOfWeek
    return allDays.filter(day => getDay(day) === selectedCourse.dayOfWeek);
  }, [currentDate, selectedCourse]);

  const handleStatusChange = async (studentId: string, date: Date, currentStatus: string) => {
    if (!selectedCourseId) return;
    const dateStr = format(date, 'yyyy-MM-dd');
    const existingRecord = attendance.find(a => a.date === dateStr);
    
    if (existingRecord?.isHoliday) return;

    const statuses: ('P' | 'A' | 'AJ' | 'T' | '')[] = ['', 'P', 'A', 'AJ', 'T'];
    const nextStatus = statuses[(statuses.indexOf(currentStatus as any) + 1) % statuses.length];
    
    const newRecords = { ...(existingRecord?.records || {}), [studentId]: nextStatus };
    await saveAttendance(dateStr, newRecords as any, existingRecord?.isHoliday || false);
  };

  const toggleHoliday = async (date: Date) => {
    if (!selectedCourseId) return;
    const dateStr = format(date, 'yyyy-MM-dd');
    const existingRecord = attendance.find(a => a.date === dateStr);
    
    await saveAttendance(dateStr, existingRecord?.records || {}, !existingRecord?.isHoliday);
  };

  const markAllPresent = async (date: Date) => {
    if (!selectedCourseId || !students.length) return;
    const dateStr = format(date, 'yyyy-MM-dd');
    const existingRecord = attendance.find(a => a.date === dateStr);
    
    if (existingRecord?.isHoliday) return;

    const allPresent = students.every(s => existingRecord?.records?.[s.id] === 'P');
    const newRecords: Record<string, string> = { ...(existingRecord?.records || {}) };
    students.forEach(student => {
      newRecords[student.id] = allPresent ? '' : 'P';
    });
    
    await saveAttendance(dateStr, newRecords as any, existingRecord?.isHoliday || false);
  };

  const getStatusColor = (status: string, isHoliday: boolean) => {
    if (isHoliday) return 'bg-slate-200 text-slate-400 cursor-not-allowed';
    switch (status) {
      case 'P': return 'bg-emerald-500 text-white';
      case 'A': return 'bg-rose-500 text-white';
      case 'AJ': return 'bg-amber-500 text-white';
      case 'T': return 'bg-blue-500 text-white';
      default: return 'bg-slate-100 text-slate-400 hover:bg-slate-200';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'P': return 'Presente';
      case 'A': return 'Ausente';
      case 'AJ': return 'Ausente Justificado';
      case 'T': return 'Tarde';
      default: return 'Sin marcar';
    }
  };

  const filteredStudents = useMemo(() => {
    const filtered = students.filter(s => 
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      s.group.toLowerCase().includes(searchQuery.toLowerCase())
    );

    if (groupingMode === 'all') {
      return filtered.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      return filtered.sort((a, b) => {
        if (a.group !== b.group) return a.group.localeCompare(b.group);
        return a.name.localeCompare(b.name);
      });
    }
  }, [students, searchQuery, groupingMode]);

  const groupedStudents = useMemo<Record<string, Student[]>>(() => {
    if (groupingMode === 'all') return { 'Todos los Alumnos': filteredStudents };
    
    const groups: Record<string, Student[]> = {};
    filteredStudents.forEach(s => {
      const groupName = s.group || 'Sin Grupo';
      if (!groups[groupName]) groups[groupName] = [];
      groups[groupName].push(s);
    });
    return groups;
  }, [filteredStudents, groupingMode]);

  const studentAttendance = useMemo(() => {
    const stats: Record<string, number> = {};
    
    // Only consider days that are not holidays AND have at least one record
    const activeDays = attendance.filter(a => {
      if (a.isHoliday) return false;
      // Check if there's at least one non-empty record for this day
      return Object.values(a.records).some(val => val && val !== '');
    });

    if (activeDays.length === 0) return stats;

    students.forEach(student => {
      let presents = 0;
      let totalCountedDays = 0;

      activeDays.forEach(record => {
        const status = record.records[student.id];
        // Only count the day if the student has a non-empty status
        if (status && status !== '') {
          totalCountedDays++;
          // 'P' (Present) and 'T' (Tardy) count as "came to school"
          if (status === 'P' || status === 'T') {
            presents++;
          }
        }
      });

      if (totalCountedDays > 0) {
        stats[student.id] = (presents / totalCountedDays) * 100;
      }
    });
    return stats;
  }, [attendance, students]);

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Registro de Asistencia</h1>
          <p className="text-slate-500 font-medium">Control diario filtrado por días de clase ({selectedCourse?.schedule || '—'}).</p>
        </div>
        
        <div className="flex items-center gap-3 bg-white p-1.5 rounded-2xl border border-slate-100 shadow-sm overflow-x-auto no-scrollbar max-w-full">
          {courses.map(course => (
            <button
              key={course.id}
              onClick={() => setSelectedCourseId(course.id)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${
                selectedCourseId === course.id 
                  ? 'bg-slate-900 text-white shadow-lg shadow-slate-200' 
                  : 'text-slate-500 hover:bg-slate-50'
              }`}
            >
              {course.name}
            </button>
          ))}
        </div>
      </header>

      <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-4 md:p-8 border-b border-slate-50 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-6">
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setCurrentDate(subMonths(currentDate, 1))}
                className="p-2 hover:bg-slate-100 rounded-xl transition-all text-slate-500"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h2 className="text-lg md:text-xl font-bold text-slate-900 min-w-[140px] md:min-w-[160px] text-center capitalize">
                {format(currentDate, 'MMMM yyyy', { locale: es })}
              </h2>
              <button 
                onClick={() => setCurrentDate(addMonths(currentDate, 1))}
                className="p-2 hover:bg-slate-100 rounded-xl transition-all text-slate-500"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-full sm:w-auto overflow-x-auto no-scrollbar">
              <button 
                onClick={() => setGroupingMode('all')}
                className={`flex-1 sm:flex-none px-3 py-2 rounded-lg transition-all flex items-center justify-center gap-2 text-[10px] md:text-xs font-bold whitespace-nowrap ${groupingMode === 'all' ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
              >
                <LayoutList className="w-3.5 h-3.5 md:w-4 h-4" />
                Lista Completa
              </button>
              <button 
                onClick={() => setGroupingMode('group')}
                className={`flex-1 sm:flex-none px-3 py-2 rounded-lg transition-all flex items-center justify-center gap-2 text-[10px] md:text-xs font-bold whitespace-nowrap ${groupingMode === 'group' ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
              >
                <Users className="w-3.5 h-3.5 md:w-4 h-4" />
                Por Grupos
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
              <button 
                onClick={() => scroll('left')}
                className="p-2 hover:bg-white rounded-lg transition-all text-slate-500 hover:text-primary shadow-sm hover:shadow-md"
                title="Desplazar a la izquierda"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button 
                onClick={() => scroll('right')}
                className="p-2 hover:bg-white rounded-lg transition-all text-slate-500 hover:text-primary shadow-sm hover:shadow-md"
                title="Desplazar a la derecha"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="relative flex-1 sm:flex-none">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="text" 
                placeholder="Filtrar alumnos..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-auto pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/10 outline-none text-xs font-bold"
              />
            </div>
            <button className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-100 transition-all">
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Exportar</span>
            </button>
          </div>
        </div>

        <div ref={scrollRef} className="overflow-x-auto no-scrollbar scroll-smooth">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-50/50">
                <th className="sticky left-0 z-10 bg-white px-6 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 shadow-[2px_0_10px_rgba(0,0,0,0.02)] min-w-[200px]">
                  Alumno
                </th>
                {daysInMonth.map(day => {
                  const dateStr = format(day, 'yyyy-MM-dd');
                  const record = attendance.find(a => a.date === dateStr);
                  const isHoliday = record?.isHoliday || false;
                  
                  return (
                    <th 
                      key={day.toString()} 
                      className={`px-2 py-4 text-center border-b border-slate-100 min-w-[60px] ${isHoliday ? 'bg-amber-50/50' : ''}`}
                    >
                      <div className="flex flex-col items-center gap-1">
                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">
                          {format(day, 'eee', { locale: es })}
                        </span>
                        <span className={`text-xs font-bold ${isSameDay(day, new Date()) ? 'text-primary' : 'text-slate-600'}`}>
                          {format(day, 'd')}
                        </span>
                        <div className="flex items-center gap-1 mt-1">
                          <button 
                            onClick={() => toggleHoliday(day)}
                            className={`px-2 py-1 rounded text-[10px] font-bold uppercase transition-all ${isHoliday ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-400 hover:bg-amber-200 hover:text-amber-600'}`}
                            title={isHoliday ? 'Quitar Feriado' : 'Marcar como Feriado'}
                          >
                            {isHoliday ? 'F' : 'F?'}
                          </button>
                          {!isHoliday && (
                            <button 
                              onClick={() => markAllPresent(day)}
                              className="p-1 rounded bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white transition-all"
                              title="Marcar todos presentes"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {(Object.entries(groupedStudents) as [string, Student[]][]).map(([groupName, groupStudents]) => (
                <React.Fragment key={groupName}>
                  {groupingMode === 'group' && (
                    <tr className="bg-slate-50/30">
                      <td colSpan={daysInMonth.length + 1} className="px-6 py-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-y border-slate-100">
                        {groupName}
                      </td>
                    </tr>
                  )}
                  {groupStudents.map((student) => (
                    <tr key={student.id} className="group hover:bg-slate-50/30 transition-colors">
                      <td className="sticky left-0 z-10 bg-white px-6 py-4 border-b border-slate-50 shadow-[2px_0_10px_rgba(0,0,0,0.02)]">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center font-bold text-slate-500 text-xs">
                            {student.name.charAt(0)}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900 truncate max-w-[140px]">{student.name}</p>
                            <div className="flex items-center gap-2">
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{student.group}</p>
                              {studentAttendance[student.id] !== undefined && (
                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                  studentAttendance[student.id] >= 90 ? 'bg-emerald-50 text-emerald-600' :
                                  studentAttendance[student.id] >= 75 ? 'bg-amber-50 text-amber-600' :
                                  'bg-rose-50 text-rose-600'
                                }`}>
                                  {studentAttendance[student.id].toFixed(0)}%
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      {daysInMonth.map(day => {
                        const dateStr = format(day, 'yyyy-MM-dd');
                        const record = attendance.find(a => a.date === dateStr);
                        const isHoliday = record?.isHoliday || false;
                        const status = record?.records?.[student.id] || '';
                        const isToday = isSameDay(day, new Date());

                        return (
                          <td 
                            key={day.toString()} 
                            className={`px-1 py-2 border-b border-slate-50 text-center ${isHoliday ? 'bg-amber-50/20' : ''}`}
                          >
                            <button
                              disabled={isHoliday}
                              onClick={() => handleStatusChange(student.id, day, status)}
                              className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold transition-all active:scale-90 ${getStatusColor(status, isHoliday)} ${isToday ? 'ring-2 ring-primary ring-offset-2 ring-offset-white' : ''}`}
                            >
                              {isHoliday ? <Palmtree className="w-4 h-4" /> : (status || (isToday ? '•' : ''))}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
        
        {daysInMonth.length === 0 && (
          <div className="py-20 text-center">
            <div className="w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-8 h-8 text-amber-500" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">No hay clases este mes</h3>
            <p className="text-slate-500 max-w-xs mx-auto">
              No se encontraron días que coincidan con el horario del curso ({selectedCourse?.schedule}). 
              Verifica la configuración del curso en la pestaña de Gestión.
            </p>
          </div>
        )}

        {daysInMonth.length > 0 && filteredStudents.length === 0 && (
          <div className="py-20 text-center">
            <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-8 h-8 text-slate-200" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">No hay alumnos para mostrar</h3>
            <p className="text-slate-500">Asegúrate de tener alumnos registrados en este curso.</p>
          </div>
        )}
      </div>
    </div>
  );
};
