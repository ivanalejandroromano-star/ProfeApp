import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Users, 
  CheckCircle2, 
  AlertCircle, 
  TrendingUp, 
  Plus, 
  Calendar, 
  Clock, 
  ChevronRight,
  ArrowLeft,
  Search,
  Filter,
  MoreVertical,
  GraduationCap,
  LayoutGrid,
  List,
  Download,
  Mail,
  Share2,
  FileSpreadsheet
} from 'lucide-react';
import { Course, Student, AttendanceRecord, Grade, Evaluation } from '../types';
import { useCourseData, useAllStudentsCount } from '../hooks/useEduData';
import { Modal } from './Modal';
import { StudentDetail } from './StudentDetail';
import { ShareModal } from './ShareModal';
import * as XLSX from 'xlsx';

const CourseCardStats: React.FC<{ schoolId: string, courseId: string, studentCount: number }> = ({ schoolId, courseId, studentCount }) => {
  const { attendance, evaluations, students, grades } = useCourseData(schoolId, courseId);
  
  const pendingCount = useMemo(() => {
    if (students.length === 0 || evaluations.length === 0) return 0;
    const now = new Date();
    let pending = 0;
    evaluations.forEach(evalItem => {
      const dueDate = evalItem.dueDate ? new Date(evalItem.dueDate + (evalItem.dueDate.includes('T') ? '' : 'T12:00:00')) : null;
      if (dueDate) dueDate.setHours(23, 59, 59, 999);

      students.forEach(student => {
        const grade = grades[student.id]?.[evalItem.id];
        
        if (evalItem.type === 'Entrega de Documentación') {
          if (!grade?.documentationDate) pending++;
          return;
        }

        // For other types, only if past due
        if (dueDate && dueDate < now) {
          const isFinished = evalItem.type === 'Proyecto' 
            ? (grade?.currentStep || 0) >= (evalItem.steps?.length || 12)
            : grade?.score !== undefined;
            
          if (!isFinished) pending++;
        }
      });
    });
    return pending;
  }, [evaluations, students, grades]);

  const avg = useMemo(() => {
    if (attendance.length === 0 || studentCount === 0) return null;
    
    // Only consider days that are not holidays AND have at least one record
    const activeDays = attendance.filter(a => {
      if (a.isHoliday) return false;
      return Object.values(a.records).some(val => val && val !== '');
    });

    if (activeDays.length === 0) return null;
    
    let totalPresents = 0;
    let totalPossible = 0;
    
    activeDays.forEach(record => {
      Object.values(record.records).forEach(status => {
        if (status && status !== '') {
          totalPossible++;
          if (status === 'P' || status === 'T') {
            totalPresents++;
          }
        }
      });
    });
    
    if (totalPossible === 0) return null;
    return (totalPresents / totalPossible) * 100;
  }, [attendance, studentCount]);

  if (avg === null) {
    return (
      <div className="hidden md:block text-right">
        <div className="text-xs font-bold text-slate-900">Sin datos</div>
        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Asistencia</div>
      </div>
    );
  }

  return (
    <div className="hidden md:flex items-center gap-4 text-right">
      {pendingCount > 0 && (
        <div className="flex flex-col items-end">
          <div className="text-xs font-bold text-rose-500">{pendingCount} Pendientes</div>
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Tareas</div>
        </div>
      )}
      <div className="flex flex-col items-end">
        <div className="text-xs font-bold text-slate-900">{avg.toFixed(0)}% Asistencia</div>
        <div className={`text-[10px] font-bold uppercase tracking-widest ${avg >= 90 ? 'text-emerald-500' : avg >= 75 ? 'text-amber-500' : 'text-rose-500'}`}>
          {avg >= 90 ? 'Excelente' : avg >= 75 ? 'Bueno' : 'Bajo'}
        </div>
      </div>
    </div>
  );
};

interface DashboardProps {
  courses: Course[];
  schoolId: string;
  onAddCourse: () => void;
  onSelectCourse: (courseId: string) => void;
  onSeedData: () => void;
  onShare: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ courses, schoolId, onAddCourse, onSelectCourse, onSeedData, onShare }) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const { students, attendance, evaluations, grades, observations, loading } = useCourseData(schoolId, selectedCourseId);
  const { totalCount: allStudentsCount, counts: courseStudentCounts } = useAllStudentsCount(schoolId, courses);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [groupingMode, setGroupingMode] = useState<'all' | 'group'>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);

  const handleExportReport = () => {
    if (!selectedCourse || students.length === 0) return;

    // Prepare data for Excel
    const reportData = students.map(student => {
      // Attendance
      let presents = 0;
      let totalCountedDays = 0;
      const activeDays = attendance.filter(a => !a.isHoliday && Object.values(a.records).some(v => v !== ''));
      activeDays.forEach(record => {
        const status = record.records[student.id];
        if (status && status !== '') {
          totalCountedDays++;
          if (status === 'P' || status === 'T') presents++;
        }
      });
      const attendancePerc = totalCountedDays > 0 ? (presents / totalCountedDays) * 100 : 0;

      // Grades
      const studentGrades = (grades[student.id] || {}) as Record<string, Grade>;
      const scores = Object.values(studentGrades).map(g => g.score).filter((s): s is number => s !== undefined);
      const avg = scores.length > 0 ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '—';

      const row: any = {
        'Nombre': student.name,
        'Grupo': student.group,
        'Email': student.email || '',
        'Asistencia %': `${attendancePerc.toFixed(0)}%`,
        'Promedio General': avg
      };

      // Add individual evaluation scores
      evaluations.forEach(evalItem => {
        const grade = studentGrades[evalItem.id];
        row[evalItem.title] = grade?.score !== undefined ? grade.score : '—';
      });

      return row;
    });

    const ws = XLSX.utils.json_to_sheet(reportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Reporte de Curso");
    
    // Export to Excel
    XLSX.writeFile(wb, `Reporte_${selectedCourse.name.replace(/\s+/g, '_')}.xlsx`);
  };

  const handleNotifyAll = () => {
    const emails = students.map(s => s.email).filter(Boolean);
    if (emails.length === 0) {
      alert("No hay alumnos con correo electrónico registrado en este curso.");
      return;
    }
    const bcc = emails.join(',');
    const subject = `Aviso importante - ${selectedCourse?.name}`;
    window.location.href = `mailto:?bcc=${bcc}&subject=${encodeURIComponent(subject)}`;
  };

  const selectedCourse = courses.find(c => c.id === selectedCourseId);

  const courseAttendanceAvg = useMemo(() => {
    if (attendance.length === 0 || students.length === 0) return 0;
    
    // Only consider days that are not holidays AND have at least one record
    const activeDays = attendance.filter(a => {
      if (a.isHoliday) return false;
      return Object.values(a.records).some(val => val && val !== '');
    });

    if (activeDays.length === 0) return 0;
    
    let totalPresents = 0;
    let totalPossible = 0;
    
    activeDays.forEach(record => {
      Object.values(record.records).forEach(status => {
        if (status && status !== '') {
          totalPossible++;
          if (status === 'P' || status === 'T') {
            totalPresents++;
          }
        }
      });
    });
    
    if (totalPossible === 0) return 0;
    return (totalPresents / totalPossible) * 100;
  }, [attendance, students]);

  const coursePendingCount = useMemo(() => {
    if (students.length === 0 || evaluations.length === 0) return 0;
    const now = new Date();
    let pending = 0;
    evaluations.forEach(evalItem => {
      if (!evalItem.dueDate) return;
      const dueDate = new Date(evalItem.dueDate + (evalItem.dueDate.includes('T') ? '' : 'T12:00:00'));
      if (dueDate < now) {
        students.forEach(student => {
          const grade = grades[student.id]?.[evalItem.id];
          // Pending if no score and (if project) not finished
          const isFinished = evalItem.type === 'Proyecto' 
            ? (grade?.currentStep || 0) >= (evalItem.steps?.length || 12)
            : grade?.score !== undefined;
            
          if (!isFinished) {
            pending++;
          }
        });
      }
    });
    return pending;
  }, [evaluations, students, grades]);

  const stats = useMemo(() => [
    { label: 'Total Cursos', value: courses.length, icon: Calendar, color: 'bg-blue-500' },
    { label: 'Alumnos Activos', value: allStudentsCount, icon: Users, color: 'bg-indigo-500' },
  ], [courses, allStudentsCount]);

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

  const getStudentPendingItems = (studentId: string) => {
    const now = new Date();
    const pendingItems: string[] = [];
    
    evaluations.forEach(evalItem => {
      const dueDate = evalItem.dueDate ? new Date(evalItem.dueDate + (evalItem.dueDate.includes('T') ? '' : 'T12:00:00')) : null;
      if (dueDate) dueDate.setHours(23, 59, 59, 999);

      const grade = grades[studentId]?.[evalItem.id];
      
      if (evalItem.type === 'Entrega de Documentación') {
        if (!grade?.documentationDate) {
          pendingItems.push(evalItem.title);
        }
        return;
      }
      
      // For other types, only if past due
      if (dueDate && dueDate < now) {
        if (evalItem.type === 'Proyecto') {
          const isFinished = (grade?.currentStep || 0) >= (evalItem.steps?.length || 12);
          if (!isFinished && grade?.score === undefined) {
            pendingItems.push(evalItem.title);
          }
          return;
        }
        
        if (grade?.score === undefined) {
          pendingItems.push(evalItem.title);
        }
      }
    });
    
    return pendingItems;
  };

  if (selectedCourseId && selectedCourse) {
    return (
      <div className="space-y-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-6">
            <button 
              onClick={() => setSelectedCourseId(null)}
              className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-slate-400 hover:text-slate-900 shadow-sm border border-slate-100 transition-all"
            >
              <ArrowLeft className="w-6 h-6" />
            </button>
            <div>
              <h1 className="text-3xl font-bold text-slate-900 tracking-tight">{selectedCourse.name}</h1>
              <p className="text-slate-500 font-medium">Resumen detallado del curso y sus alumnos.</p>
            </div>
          </div>

          <button 
            onClick={onAddCourse}
            className="flex items-center justify-center gap-2 bg-primary text-white px-6 py-3 rounded-2xl font-bold hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
          >
            <Plus className="w-5 h-5" />
            Nuevo Curso
          </button>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Course Summary Card */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-sm">
              <div 
                className="w-16 h-16 rounded-2xl mb-6 flex items-center justify-center text-white shadow-lg"
                style={{ backgroundColor: selectedCourse.color }}
              >
                <GraduationCap className="w-8 h-8" />
              </div>
              
              <div className="space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-1">Horario</h3>
                  <p className="text-lg font-bold text-slate-900">{selectedCourse.schedule}</p>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-1">Turno</h3>
                  <p className="text-lg font-bold text-slate-900">{selectedCourse.shift}</p>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-1">Total Alumnos</h3>
                  <p className="text-lg font-bold text-slate-900">{students.length}</p>
                </div>
              </div>

              <div className="mt-8 pt-8 border-t border-slate-50 space-y-3">
                <button 
                  onClick={handleExportReport}
                  className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold hover:bg-slate-800 transition-all flex items-center justify-center gap-2"
                >
                  <Download className="w-5 h-5" />
                  Exportar Reporte
                </button>
                <button 
                  onClick={handleNotifyAll}
                  className="w-full py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-all flex items-center justify-center gap-2"
                >
                  <Mail className="w-5 h-5" />
                  Notificar a todos
                </button>
              </div>
            </div>
          </div>

          {/* Students List Section */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-8 border-b border-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <h3 className="text-xl font-bold text-slate-900">Alumnos</h3>
                  <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
                    <button 
                      onClick={() => setGroupingMode('all')}
                      className={`p-2 rounded-lg transition-all flex items-center gap-2 text-xs font-bold ${groupingMode === 'all' ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                      <List className="w-4 h-4" />
                      Lista
                    </button>
                    <button 
                      onClick={() => setGroupingMode('group')}
                      className={`p-2 rounded-lg transition-all flex items-center gap-2 text-xs font-bold ${groupingMode === 'group' ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                      <Users className="w-4 h-4" />
                      Grupos
                    </button>
                  </div>
                </div>
                
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Buscar alumno..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/10 outline-none text-xs font-bold"
                  />
                </div>
              </div>

              <div className="divide-y divide-slate-50">
                {(Object.entries(groupedStudents) as [string, Student[]][]).map(([groupName, groupStudents]) => (
                  <React.Fragment key={groupName}>
                    {groupingMode === 'group' && (
                      <div className="px-8 py-3 bg-slate-50/50 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        {groupName}
                      </div>
                    )}
                    {groupStudents.map((student) => (
                      <div 
                        key={student.id} 
                        onClick={() => {
                          setSelectedStudentId(student.id);
                          setIsStudentModalOpen(true);
                        }}
                        className="px-8 py-6 flex items-center justify-between hover:bg-slate-50/30 transition-colors group cursor-pointer"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center font-bold text-slate-500">
                            {student.name.charAt(0)}
                          </div>
                          <div>
                            <h4 className="font-bold text-slate-900">{student.name}</h4>
                            <div className="flex flex-col gap-1 mt-1">
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{student.group}</p>
                              {getStudentPendingItems(student.id).map((item, idx) => (
                                <span key={idx} className="flex items-center gap-1 text-[9px] font-bold text-rose-500 uppercase tracking-widest bg-rose-50 px-2 py-0.5 rounded-lg border border-rose-100 w-fit">
                                  <AlertCircle className="w-2.5 h-2.5" />
                                  Pendiente: {item}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex items-center gap-8">
                          <button className="p-2 hover:bg-slate-100 rounded-xl transition-all text-slate-400 hover:text-slate-900">
                            <ChevronRight className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        </div>

        <Modal
          isOpen={isStudentModalOpen}
          onClose={() => setIsStudentModalOpen(false)}
          title="Detalle del Alumno"
        >
          {selectedStudentId && students.find(s => s.id === selectedStudentId) && (
            <StudentDetail 
              student={students.find(s => s.id === selectedStudentId)!}
              evaluations={evaluations}
              attendance={attendance}
              grades={grades[selectedStudentId] || {}}
              observations={observations[selectedStudentId] || []}
            />
          )}
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Panel General</h1>
          <p className="text-slate-500 font-medium">Bienvenido de nuevo, aquí tienes un resumen de tus clases.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={onShare}
            className="flex items-center justify-center gap-2 bg-white text-slate-600 px-6 py-3 rounded-2xl font-bold hover:bg-slate-50 transition-all border border-slate-100 shadow-sm"
          >
            <Share2 className="w-5 h-5" />
            Compartir App
          </button>
          <button 
            onClick={onAddCourse}
            className="flex items-center justify-center gap-2 bg-primary text-white px-6 py-3 rounded-2xl font-bold hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
          >
            <Plus className="w-5 h-5" />
            Nuevo Curso
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm"
          >
            <div className={`w-12 h-12 ${stat.color} rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-current/10`}>
              <stat.icon className="w-6 h-6 text-white" />
            </div>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">{stat.label}</p>
            <h3 className="text-2xl font-black text-slate-900">{stat.value}</h3>
          </motion.div>
        ))}
      </div>

      <section>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-slate-900">Tus Cursos</h2>
          <button className="text-primary font-bold text-sm hover:underline">Ver todos</button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course, i) => (
            <motion.div
              key={course.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.1 }}
              onClick={() => setSelectedCourseId(course.id)}
              className="group bg-white rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-2xl hover:shadow-slate-200/50 transition-all cursor-pointer overflow-hidden"
            >
              <div 
                className="h-3 w-full" 
                style={{ backgroundColor: course.color }} 
              />
              <div className="p-8">
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <h3 className="text-xl font-bold text-slate-900 group-hover:text-primary transition-colors">{course.name}</h3>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{course.shift}</p>
                  </div>
                  <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                    <ChevronRight className="w-6 h-6 text-slate-400 group-hover:text-primary" />
                  </div>
                </div>

                <div className="space-y-4 mb-8">
                  <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
                    <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center">
                      <Calendar className="w-4 h-4 text-slate-400" />
                    </div>
                    <span>{course.schedule}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm font-medium text-slate-600">
                    <div className="w-8 h-8 rounded-xl bg-slate-50 flex items-center justify-center">
                      <Clock className="w-4 h-4 text-slate-400" />
                    </div>
                    <span>Turno {course.shift}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-6 border-t border-slate-50">
                  <div className="flex flex-col gap-1">
                    <CourseCardStats 
                      schoolId={schoolId} 
                      courseId={course.id} 
                      studentCount={courseStudentCounts[course.id] || 0} 
                    />
                  </div>
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{courseStudentCounts[course.id] || 0} Alumnos</span>
                </div>
              </div>
            </motion.div>
          ))}
          
          {courses.length === 0 && (
            <div className="col-span-full py-20 text-center bg-slate-50 rounded-[3rem] border-2 border-dashed border-slate-200">
              <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-sm">
                <Plus className="w-10 h-10 text-slate-200" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-2">No tienes cursos todavía</h3>
              <p className="text-slate-500 mb-8 max-w-sm mx-auto">Comienza creando tu primer curso para gestionar tus alumnos y evaluaciones.</p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <button 
                  onClick={onAddCourse}
                  className="bg-primary text-white px-10 py-4 rounded-2xl font-bold hover:bg-primary-dark transition-all shadow-xl shadow-primary/20"
                >
                  Crear Curso
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
