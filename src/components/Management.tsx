import React, { useState, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Users, 
  Plus, 
  Search, 
  MoreVertical, 
  Edit3, 
  Trash2, 
  Mail, 
  ChevronRight, 
  Filter, 
  Download, 
  UserPlus, 
  Settings,
  LayoutList,
  CheckCircle2,
  AlertCircle,
  Send,
  FileSpreadsheet,
  Upload
} from 'lucide-react';
import { Course, Student, Grade } from '../types';
import { useCourseData } from '../hooks/useEduData';
import * as XLSX from 'xlsx';

interface ManagementProps {
  courses: Course[];
  schoolId: string;
  onEditCourse: (course: Course) => void;
  onDeleteCourse: (courseId: string) => void;
  onDeleteSchool: (schoolId: string) => void;
  onAddCourse: () => void;
}

export const Management: React.FC<ManagementProps> = ({ courses, schoolId, onEditCourse, onDeleteCourse, onDeleteSchool, onAddCourse }) => {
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

  const { course, students, addStudent, addStudentsBatch, updateStudent, deleteStudent, evaluations, attendance, grades, loading, updateCourse } = useCourseData(schoolId, selectedCourseId);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [deletingStudentId, setDeletingStudentId] = useState<string | null>(null);
  const [newStudent, setNewStudent] = useState({ name: '', group: '', email: '' });
  const [groupingMode, setGroupingMode] = useState<'all' | 'group'>('all');
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importReviewList, setImportReviewList] = useState<Omit<Student, 'id'>[]>([]);
  const [currentImportIndex, setCurrentImportIndex] = useState(0);
  const [isReviewingImport, setIsReviewingImport] = useState(false);
  const [isAssigningGroups, setIsAssigningGroups] = useState(false);
  const [assignmentGroups, setAssignmentGroups] = useState<string[]>(['Grupo 1', 'Grupo 2']);
  const [tempStudentGroups, setTempStudentGroups] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedCourse = courses.find(c => c.id === selectedCourseId);

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const reader = new FileReader();
      reader.onload = async (evt) => {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];

        const importedStudents: Omit<Student, 'id'>[] = [];
        
        data.forEach((row, index) => {
          // Skip header if it looks like one
          if (index === 0 && (row[0]?.toString().toLowerCase().includes('nombre') || row[1]?.toString().toLowerCase().includes('nombre'))) {
            return;
          }

          let name = '';
          const colA = row[0]?.toString().trim();
          const colB = row[1]?.toString().trim();

          // Logic: If Col A is a number, use Col B as name. 
          // If Col A is a string and Col B is empty or also a string, prioritize Col A if it looks like a name.
          if (colA && !isNaN(Number(colA))) {
            name = colB || '';
          } else {
            name = colA || colB || '';
          }

            if (name && name.length > 2) {
              importedStudents.push({
                name,
                group: selectedCourse?.isDividedByGroups ? (row[2]?.toString() || 'A') : '',
                email: row[3]?.toString() || ''
              });
            }
        });

        if (importedStudents.length > 0) {
          setImportReviewList(importedStudents);
          setCurrentImportIndex(0);
          setIsReviewingImport(true);
        } else {
          alert('No se encontraron alumnos válidos en el archivo.');
        }
        setIsImporting(false);
      };
      reader.readAsBinaryString(file);
    } catch (err) {
      console.error(err);
      alert('Error al procesar el archivo Excel.');
      setIsImporting(false);
    }
    
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSaveImportedStudent = async (student: Omit<Student, 'id'>) => {
    await addStudent(student);
    if (currentImportIndex < importReviewList.length - 1) {
      setCurrentImportIndex(prev => prev + 1);
    } else {
      setIsReviewingImport(false);
      setImportReviewList([]);
      alert('Importación finalizada con éxito.');
    }
  };

  const handleSkipImportedStudent = () => {
    if (currentImportIndex < importReviewList.length - 1) {
      setCurrentImportIndex(prev => prev + 1);
    } else {
      setIsReviewingImport(false);
      setImportReviewList([]);
      alert('Importación finalizada.');
    }
  };

  const handleExportReport = () => {
    if (!selectedCourse || students.length === 0) return;

    const reportData = students.map(student => {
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

      evaluations.forEach(evalItem => {
        const grade = studentGrades[evalItem.id];
        row[evalItem.title] = grade?.score !== undefined ? grade.score : '—';
      });

      return row;
    });

    const ws = XLSX.utils.json_to_sheet(reportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Reporte de Curso");
    XLSX.writeFile(wb, `Reporte_${selectedCourse.name.replace(/\s+/g, '_')}.xlsx`);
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

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudent.name.trim()) return;
    if (editingStudent) {
      await updateStudent(editingStudent.id, newStudent);
      setEditingStudent(null);
    } else {
      await addStudent(newStudent);
    }
    setNewStudent({ name: '', group: '', email: '' });
    setShowAddStudent(false);
  };

  const handleSendReport = (student: Student) => {
    if (!student.email) {
      alert(`El alumno ${student.name} no tiene un email registrado.`);
      return;
    }
    
    // Calculate stats for the report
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
    const studentGrades = (grades[student.id] || {}) as Record<string, Grade>;
    const scores = Object.values(studentGrades).map(g => g.score).filter((s): s is number => s !== undefined);
    const avg = scores.length > 0 ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : 'Sin notas';

    const subject = `Reporte Académico - ${student.name}`;
    const body = `Hola,\n\nAdjunto el reporte académico de ${student.name} en el curso ${selectedCourse?.name}:\n\n- Asistencia: ${attendancePerc.toFixed(0)}%\n- Promedio General: ${avg}\n\nSaludos,\nProfeApp`;
    
    window.location.href = `mailto:${student.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setActiveMenu(null);
  };

  const confirmDeleteStudent = async () => {
    if (deletingStudentId) {
      await deleteStudent(deletingStudentId);
      setDeletingStudentId(null);
      setActiveMenu(null);
    }
  };

  const handleOpenGroupAssignment = () => {
    const initialGroups: Record<string, string> = {};
    students.forEach(s => {
      initialGroups[s.id] = s.group || '';
    });
    setTempStudentGroups(initialGroups);
    
    // Extract existing groups or use defaults
    const existingGroups = Array.from(new Set(students.map(s => s.group).filter(g => g !== '')));
    if (existingGroups.length > 0) {
      setAssignmentGroups(existingGroups);
    } else {
      setAssignmentGroups(['Grupo 1', 'Grupo 2']);
    }
    
    setIsAssigningGroups(true);
  };

  const handleSaveGroupAssignment = async () => {
    for (const student of students) {
      const newGroup = tempStudentGroups[student.id];
      if (newGroup !== student.group) {
        await updateStudent(student.id, { group: newGroup });
      }
    }
    setIsAssigningGroups(false);
    alert('Grupos asignados con éxito.');
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Gestión Académica</h1>
          <p className="text-slate-500 font-medium">Administra tus cursos, alumnos y grupos de trabajo.</p>
        </div>

        <button 
          onClick={onAddCourse}
          className="flex items-center justify-center gap-2 bg-primary text-white px-6 py-3 rounded-2xl font-bold hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
        >
          <Plus className="w-5 h-5" />
          Nuevo Curso
        </button>
        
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Course Info & Actions */}
        <div className="lg:col-span-4 space-y-6">
          {selectedCourse ? (
            <div className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-sm">
              <div 
                className="w-16 h-16 rounded-2xl mb-6 flex items-center justify-center text-white shadow-lg"
                style={{ backgroundColor: selectedCourse.color }}
              >
                <Users className="w-8 h-8" />
              </div>
              
              <h2 className="text-2xl font-bold text-slate-900 mb-2">{selectedCourse.name}</h2>
              <div className="flex flex-wrap gap-2 mb-8">
                <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-lg text-[10px] font-bold uppercase tracking-widest">{selectedCourse.shift}</span>
                <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-lg text-[10px] font-bold uppercase tracking-widest">{selectedCourse.schedule}</span>
                {selectedCourse.isDividedByGroups && (
                  <span className="px-3 py-1 bg-primary/10 text-primary rounded-lg text-[10px] font-bold uppercase tracking-widest">Dividido por Grupos</span>
                )}
              </div>

              <div className="space-y-3">
                {selectedCourse.isDividedByGroups && (
                  <button 
                    onClick={handleOpenGroupAssignment}
                    className="w-full flex items-center justify-between p-4 bg-primary/5 rounded-2xl hover:bg-primary/10 transition-all group border border-primary/10"
                  >
                    <div className="flex items-center gap-3">
                      <Users className="w-5 h-5 text-primary" />
                      <span className="text-sm font-bold text-primary">Asignar a Grupos</span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-primary/40" />
                  </button>
                )}

                <button 
                  onClick={() => onEditCourse(selectedCourse)}
                  className="w-full flex items-center justify-between p-4 bg-slate-50 rounded-2xl hover:bg-slate-100 transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <Edit3 className="w-5 h-5 text-slate-400 group-hover:text-primary transition-colors" />
                    <span className="text-sm font-bold text-slate-700">Editar Curso</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300" />
                </button>

                <button 
                  onClick={() => onDeleteCourse(selectedCourse.id)}
                  className="w-full flex items-center justify-between p-4 bg-rose-50/50 rounded-2xl hover:bg-rose-50 transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <Trash2 className="w-5 h-5 text-rose-400 group-hover:text-rose-600 transition-colors" />
                    <span className="text-sm font-bold text-rose-700">Eliminar Curso</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-rose-300" />
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 rounded-[2.5rem] p-12 text-center border-2 border-dashed border-slate-200">
              <Users className="w-12 h-12 text-slate-200 mx-auto mb-4" />
              <p className="text-slate-500 font-medium">Selecciona un curso para ver su configuración.</p>
            </div>
          )}
          
          <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white">
            <h3 className="text-xl font-bold mb-4">Reportes Rápidos</h3>
            <p className="text-slate-400 text-sm mb-6">Genera un informe completo de la situación académica de todo el curso.</p>
            <button 
              onClick={handleExportReport}
              className="w-full py-4 bg-white/10 hover:bg-white/20 rounded-2xl font-bold transition-all flex items-center justify-center gap-2"
            >
              <FileSpreadsheet className="w-5 h-5" />
              Exportar a Excel
            </button>
          </div>

          <div className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-sm">
            <h3 className="text-xl font-bold text-slate-900 mb-4">Configuración del Colegio</h3>
            <p className="text-slate-500 text-sm mb-6">Zona de peligro. Estas acciones afectan a todo el colegio.</p>
            <button 
              onClick={() => onDeleteSchool(schoolId)}
              className="w-full flex items-center justify-between p-4 bg-rose-50 rounded-2xl hover:bg-rose-100 transition-all group"
            >
              <div className="flex items-center gap-3">
                <Trash2 className="w-5 h-5 text-rose-500" />
                <span className="text-sm font-bold text-rose-700">Eliminar Colegio</span>
              </div>
              <ChevronRight className="w-4 h-4 text-rose-300" />
            </button>
          </div>
        </div>

        {/* Students List */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-8 border-b border-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <h3 className="text-xl font-bold text-slate-900">Alumnos ({students.length})</h3>
                <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
                  <button 
                    onClick={() => setGroupingMode('all')}
                    className={`p-2 rounded-lg transition-all flex items-center gap-2 text-xs font-bold ${groupingMode === 'all' ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                  >
                    <LayoutList className="w-4 h-4" />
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
              
              <div className="flex items-center gap-2 md:gap-3 w-full md:w-auto justify-end">
                <div className="relative flex-1 md:flex-none">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Buscar alumno..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/10 outline-none text-xs font-bold"
                  />
                </div>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImportExcel}
                  accept=".xlsx, .xls, .csv"
                  className="hidden"
                />
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isImporting}
                  title="Importar desde Excel"
                  className="p-2.5 md:p-3 bg-emerald-50 text-emerald-700 rounded-xl hover:bg-emerald-100 transition-all border border-emerald-100 disabled:opacity-50 shrink-0"
                >
                  <FileSpreadsheet className="w-5 h-5" />
                </button>
                <button 
                  onClick={() => { setEditingStudent(null); setShowAddStudent(true); }}
                  className="p-2.5 md:p-3 bg-primary text-white rounded-xl hover:bg-primary-dark transition-all shadow-lg shadow-primary/20 shrink-0"
                >
                  <UserPlus className="w-5 h-5" />
                </button>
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
                    <div key={student.id} className="px-8 py-6 flex items-center justify-between hover:bg-slate-50/30 transition-colors group">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center font-bold text-slate-500">
                          {student.name.charAt(0)}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900">{student.name}</h4>
                          <div className="flex items-center gap-3 mt-1">
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{student.group}</span>
                            {student.email && (
                              <span className="flex items-center gap-1 text-[10px] font-bold text-slate-400 lowercase">
                                <Mail className="w-3 h-3" />
                                {student.email}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      <div className="relative">
                        <button 
                          onClick={() => setActiveMenu(activeMenu === student.id ? null : student.id)}
                          className="p-2 hover:bg-slate-100 rounded-xl transition-all text-slate-400 hover:text-slate-900"
                        >
                          <MoreVertical className="w-5 h-5" />
                        </button>
                        
                        <AnimatePresence>
                          {activeMenu === student.id && (
                            <>
                              <div className="fixed inset-0 z-10" onClick={() => setActiveMenu(null)} />
                              <motion.div 
                                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                                className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-100 z-20 py-2"
                              >
                                <button 
                                  onClick={() => handleSendReport(student)}
                                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition-all"
                                >
                                  <Send className="w-4 h-4 text-primary" />
                                  Enviar Reporte Email
                                </button>
                                <button 
                                  onClick={() => {
                                    setEditingStudent(student);
                                    setNewStudent({ name: student.name, group: student.group, email: student.email || '' });
                                    setShowAddStudent(true);
                                    setActiveMenu(null);
                                  }}
                                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition-all"
                                >
                                  <Edit3 className="w-4 h-4 text-slate-400" />
                                  Editar Datos
                                </button>
                                <div className="h-px bg-slate-50 my-2" />
                                <button 
                                  onClick={() => {
                                    setDeletingStudentId(student.id);
                                    setActiveMenu(null);
                                  }}
                                  className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-rose-600 hover:bg-rose-50 transition-all"
                                >
                                  <Trash2 className="w-4 h-4" />
                                  Eliminar Alumno
                                </button>
                              </motion.div>
                            </>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  ))}
                </React.Fragment>
              ))}
              
              {students.length === 0 && (
                <div className="py-20 text-center">
                  <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <UserPlus className="w-8 h-8 text-slate-200" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-1">No hay alumnos registrados</h3>
                  <p className="text-slate-500 mb-6">Comienza agregando alumnos a este curso.</p>
                  <button 
                    onClick={() => setShowAddStudent(true)}
                    className="bg-slate-900 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-slate-800 transition-all"
                  >
                    Agregar Alumno
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Add Student Modal */}
      <AnimatePresence>
        {showAddStudent && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddStudent(false)}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[300]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-x-4 bottom-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl z-[301] overflow-hidden"
            >
              <form onSubmit={handleAddStudent}>
                <div className="p-8 border-b border-slate-50 flex items-center justify-between bg-slate-50/30">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center shadow-sm">
                      <UserPlus className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">{editingStudent ? 'Editar Alumno' : 'Nuevo Alumno'}</h2>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{editingStudent ? 'Actualizar datos' : `Registrar en ${selectedCourse?.name}`}</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => {
                    setShowAddStudent(false);
                    setEditingStudent(null);
                    setNewStudent({ name: '', group: '', email: '' });
                  }} className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-900 shadow-sm transition-colors">
                    <Plus className="w-5 h-5 rotate-45" />
                  </button>
                </div>
                
                <div className="p-8 space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Nombre Completo</label>
                    <input 
                      type="text" 
                      required
                      value={newStudent.name}
                      onChange={(e) => setNewStudent({...newStudent, name: e.target.value})}
                      placeholder="Ej: Juan Pérez"
                      className="w-full px-4 py-3 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/20 outline-none text-sm font-medium"
                    />
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {selectedCourse?.isDividedByGroups && (
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Grupo (Opcional)</label>
                        <input 
                          type="text" 
                          value={newStudent.group}
                          onChange={(e) => setNewStudent({...newStudent, group: e.target.value})}
                          placeholder="Ej: G1"
                          className="w-full px-4 py-3 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/20 outline-none text-sm font-medium"
                        />
                      </div>
                    )}
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Email (Opcional)</label>
                      <input 
                        type="email" 
                        value={newStudent.email}
                        onChange={(e) => setNewStudent({...newStudent, email: e.target.value})}
                        placeholder="ejemplo@mail.com"
                        className="w-full px-4 py-3 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/20 outline-none text-sm font-medium"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-8 bg-slate-50/50 border-t border-slate-50">
                  <button 
                    type="submit"
                    className="w-full py-4 bg-primary text-white rounded-2xl font-bold hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
                  >
                    {editingStudent ? 'Guardar Cambios' : 'Agregar Alumno'}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Import Review Wizard Modal */}
      <AnimatePresence>
        {isReviewingImport && importReviewList.length > 0 && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[500]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-x-4 bottom-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl z-[501] overflow-hidden"
            >
              <div className="p-8 border-b border-slate-50 bg-emerald-50/30 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center shadow-sm">
                    <FileSpreadsheet className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Revisar Importación</h2>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                      Alumno {currentImportIndex + 1} de {importReviewList.length}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => {
                    setIsReviewingImport(false);
                    setImportReviewList([]);
                  }}
                  className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-900 shadow-sm"
                >
                  <Plus className="w-5 h-5 rotate-45" />
                </button>
              </div>

              <div className="p-8 space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Nombre Completo</label>
                  <input 
                    type="text" 
                    value={importReviewList[currentImportIndex].name}
                    onChange={(e) => {
                      const newList = [...importReviewList];
                      newList[currentImportIndex].name = e.target.value;
                      setImportReviewList(newList);
                    }}
                    className="w-full px-4 py-3 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-emerald-500/20 outline-none text-sm font-medium"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {selectedCourse?.isDividedByGroups && (
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Grupo</label>
                      <input 
                        type="text" 
                        value={importReviewList[currentImportIndex].group}
                        onChange={(e) => {
                          const newList = [...importReviewList];
                          newList[currentImportIndex].group = e.target.value;
                          setImportReviewList(newList);
                        }}
                        className="w-full px-4 py-3 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-emerald-500/20 outline-none text-sm font-medium"
                      />
                    </div>
                  )}
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Email</label>
                    <input 
                      type="email" 
                      value={importReviewList[currentImportIndex].email}
                      onChange={(e) => {
                        const newList = [...importReviewList];
                        newList[currentImportIndex].email = e.target.value;
                        setImportReviewList(newList);
                      }}
                      className="w-full px-4 py-3 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-emerald-500/20 outline-none text-sm font-medium"
                    />
                  </div>
                </div>
              </div>

              <div className="p-8 bg-slate-50/50 border-t border-slate-50 flex gap-4">
                <button 
                  onClick={handleSkipImportedStudent}
                  className="flex-1 py-4 bg-white text-slate-600 rounded-2xl font-bold hover:bg-slate-100 transition-all border border-slate-100"
                >
                  Omitir
                </button>
                <button 
                  onClick={() => handleSaveImportedStudent(importReviewList[currentImportIndex])}
                  className="flex-1 py-4 bg-emerald-600 text-white rounded-2xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200 flex items-center justify-center gap-2"
                >
                  <span>Siguiente</span>
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Group Assignment Modal */}
      <AnimatePresence>
        {isAssigningGroups && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[500]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-4 md:inset-10 bg-white rounded-[2.5rem] shadow-2xl z-[501] overflow-hidden flex flex-col"
            >
              <div className="p-8 border-b border-slate-50 bg-primary/5 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center shadow-sm">
                    <Users className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Asignar Alumnos a Grupos</h2>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Organiza tu clase rápidamente</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => {
                      const newGroupName = `Grupo ${assignmentGroups.length + 1}`;
                      setAssignmentGroups([...assignmentGroups, newGroupName]);
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-white text-primary rounded-xl font-bold hover:bg-primary/5 transition-all border border-primary/10 shadow-sm text-sm"
                  >
                    <Plus className="w-4 h-4" />
                    Agregar Grupo
                  </button>
                  <button 
                    onClick={() => setIsAssigningGroups(false)} 
                    className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-900 shadow-sm"
                  >
                    <Plus className="w-5 h-5 rotate-45" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-auto p-8">
                <div className="min-w-full inline-block align-middle">
                  <div className="border border-slate-100 rounded-3xl overflow-hidden">
                    <table className="min-w-full divide-y divide-slate-100">
                      <thead className="bg-slate-50">
                        <tr>
                          <th scope="col" className="px-6 py-4 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest sticky left-0 bg-slate-50 z-10">
                            Alumno
                          </th>
                          {assignmentGroups.map((group, idx) => (
                            <th key={idx} scope="col" className="px-6 py-4 text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest min-w-[120px]">
                              <div className="flex items-center justify-center gap-2">
                                <input 
                                  type="text"
                                  value={group}
                                  onChange={(e) => {
                                    const newGroups = [...assignmentGroups];
                                    newGroups[idx] = e.target.value;
                                    setAssignmentGroups(newGroups);
                                  }}
                                  className="bg-transparent border-none text-center focus:ring-0 w-full p-0 font-bold"
                                />
                                <button 
                                  onClick={() => {
                                    const newGroups = assignmentGroups.filter((_, i) => i !== idx);
                                    setAssignmentGroups(newGroups);
                                  }}
                                  className="text-slate-300 hover:text-rose-500 transition-colors"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </th>
                          ))}
                          <th scope="col" className="px-6 py-4 text-center text-[10px] font-bold text-slate-400 uppercase tracking-widest min-w-[120px]">
                            Sin Grupo
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-slate-50">
                        {students.map((student) => (
                          <tr key={student.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-slate-900 sticky left-0 bg-white z-10 border-r border-slate-50">
                              {student.name}
                            </td>
                            {assignmentGroups.map((group, idx) => (
                              <td key={idx} className="px-6 py-4 whitespace-nowrap text-center">
                                <button
                                  onClick={() => setTempStudentGroups({ ...tempStudentGroups, [student.id]: group })}
                                  className={`w-6 h-6 rounded-full border-2 transition-all mx-auto flex items-center justify-center ${
                                    tempStudentGroups[student.id] === group 
                                      ? 'border-primary bg-primary text-white' 
                                      : 'border-slate-200 hover:border-primary/40'
                                  }`}
                                >
                                  {tempStudentGroups[student.id] === group && <CheckCircle2 className="w-4 h-4" />}
                                </button>
                              </td>
                            ))}
                            <td className="px-6 py-4 whitespace-nowrap text-center">
                              <button
                                onClick={() => setTempStudentGroups({ ...tempStudentGroups, [student.id]: '' })}
                                className={`w-6 h-6 rounded-full border-2 transition-all mx-auto flex items-center justify-center ${
                                  tempStudentGroups[student.id] === '' 
                                    ? 'border-slate-400 bg-slate-400 text-white' 
                                    : 'border-slate-200 hover:border-slate-400/40'
                                }`}
                              >
                                {tempStudentGroups[student.id] === '' && <CheckCircle2 className="w-4 h-4" />}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="p-8 bg-slate-50/50 border-t border-slate-50 flex justify-end gap-4 shrink-0">
                <button 
                  onClick={() => setIsAssigningGroups(false)}
                  className="px-8 py-4 bg-white text-slate-600 rounded-2xl font-bold hover:bg-slate-100 transition-all border border-slate-100"
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleSaveGroupAssignment}
                  className="px-8 py-4 bg-primary text-white rounded-2xl font-bold hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
                >
                  Guardar Cambios
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deletingStudentId && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeletingStudentId(null)}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[400]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-x-4 top-1/2 -translate-y-1/2 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full max-w-sm bg-white rounded-[2.5rem] shadow-2xl z-[401] p-8 text-center"
            >
              <div className="w-16 h-16 bg-rose-50 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <AlertCircle className="w-8 h-8 text-rose-500" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">¿Eliminar alumno?</h3>
              <p className="text-slate-500 text-sm mb-8">
                Esta acción no se puede deshacer. Se borrarán todos los datos de asistencia y notas de este alumno.
              </p>
              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={() => setDeletingStudentId(null)}
                  className="py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={confirmDeleteStudent}
                  className="py-4 bg-rose-600 text-white rounded-2xl font-bold hover:bg-rose-700 transition-all shadow-lg shadow-rose-200"
                >
                  Eliminar
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
