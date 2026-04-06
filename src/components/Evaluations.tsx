import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  CheckSquare, 
  Plus, 
  LayoutGrid, 
  List, 
  ChevronRight, 
  Star, 
  Calendar,
  MessageSquare, 
  MoreVertical, 
  Trash2, 
  Edit2,
  Edit3, 
  Search, 
  Filter, 
  Layers, 
  CheckCircle2, 
  Check,
  Clock,
  Minus,
  History,
  Send,
  Users,
  LayoutList,
  Zap,
  Loader2,
  AlertCircle,
  Download,
  FileText
} from 'lucide-react';
import { Course, Student, Evaluation, Grade, Observation } from '../types';
import { useCourseData, useSchoolsData, useEduData, addEvaluationToCourse } from '../hooks/useEduData';
import { Modal } from './Modal';
import { StudentDetail } from './StudentDetail';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Document, Packer, Paragraph, TextRun, AlignmentType } from 'docx';
import { saveAs } from 'file-saver';

interface EvaluationsProps {
  courses: Course[];
  schoolId: string;
}

interface SchoolCourseSelectorProps {
  schoolId: string;
  selectedCourseIds: string[];
  onToggle: (courseId: string) => void;
  dueDates: Record<string, string>;
  onDueDateChange: (courseId: string, date: string) => void;
}

const SchoolCourseSelector: React.FC<SchoolCourseSelectorProps> = ({ schoolId, selectedCourseIds, onToggle, dueDates, onDueDateChange }) => {
  const { courses } = useEduData(schoolId);

  return (
    <div className="space-y-3">
      {courses.map(course => (
        <div key={course.id} className="flex flex-col gap-2 p-2 rounded-xl hover:bg-white transition-colors">
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-3 cursor-pointer">
              <input 
                type="checkbox" 
                className="w-4 h-4 rounded border-slate-300 text-primary focus:ring-primary/20"
                checked={selectedCourseIds.includes(course.id)}
                onChange={() => onToggle(course.id)}
              />
              <span className="text-xs font-bold text-slate-700">{course.name}</span>
            </label>
            {selectedCourseIds.includes(course.id) && (
              <span className="text-[9px] font-bold text-primary uppercase tracking-widest">Seleccionado</span>
            )}
          </div>
          {selectedCourseIds.includes(course.id) && (
            <div className="pl-7">
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Fecha de Entrega específica</label>
              <input 
                type="date" 
                value={dueDates[course.id] || ''}
                onChange={(e) => onDueDateChange(course.id, e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-100 text-[10px] font-bold focus:ring-1 focus:ring-primary/20 outline-none"
              />
            </div>
          )}
        </div>
      ))}
      {courses.length === 0 && (
        <p className="text-[10px] text-slate-400 italic ml-2">No hay cursos registrados en este colegio.</p>
      )}
    </div>
  );
};

export const Evaluations: React.FC<EvaluationsProps> = ({ courses, schoolId }) => {
  const { schools } = useSchoolsData();
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(courses[0]?.id || null);
  
  // For multi-course creation
  const [selectedCoursesForEval, setSelectedCoursesForEval] = useState<Record<string, string[]>>({}); // schoolId -> courseIds[]
  const [dueDatesByCourse, setDueDatesByCourse] = useState<Record<string, string>>({}); // courseId -> dueDate

  React.useEffect(() => {
    if (courses.length > 0) {
      if (!selectedCourseId || !courses.find(c => c.id === selectedCourseId)) {
        setSelectedCourseId(courses[0].id);
      }
    } else {
      setSelectedCourseId(null);
    }
  }, [courses, selectedCourseId]);

  const { course, students, evaluations, attendance, grades, observations, addEvaluation, updateEvaluation, deleteEvaluation, updateGrade, addObservation, deleteObservation, updateObservation, updateStudent, loading, isProcessing, setIsProcessing } = useCourseData(schoolId, selectedCourseId);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedEvalId, setSelectedEvalId] = useState<string | null>(null);
  const [editingEvalId, setEditingEvalId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [groupingMode, setGroupingMode] = useState<'all' | 'group'>('all');
  
  // Observation Modal State
  const [obsStudent, setObsStudent] = useState<Student | null>(null);
  const [newObsText, setNewObsText] = useState('');
  const [newObsDate, setNewObsDate] = useState(new Date().toISOString().split('T')[0]);
  const [editingObsId, setEditingObsId] = useState<string | null>(null);

  // Student Detail Modal State
  const [detailStudent, setDetailStudent] = useState<Student | null>(null);

  // Batch Grading State
  const [isBatchGrading, setIsBatchGrading] = useState(false);
  const [currentBatchIndex, setCurrentBatchIndex] = useState(0);

  // Group Assignment State
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [evalForGroups, setEvalForGroups] = useState<Evaluation | null>(null);
  const [tempGroups, setTempGroups] = useState<string[]>(['Grupo 1', 'Grupo 2']);
  const [studentGroupMappings, setStudentGroupMappings] = useState<Record<string, string>>({});

  const handleCriterionScoreChange = async (studentId: string, evaluationId: string, criterion: string, score: number, currentGrade: Grade) => {
    if (!criterion.trim()) return;
    setIsProcessing(true);
    try {
      const isSameScore = currentGrade.scores?.[criterion] === score;
      const newScores = { ...(currentGrade.scores || {}) };
      
      if (isSameScore) {
        delete newScores[criterion];
      } else {
        newScores[criterion] = score;
      }

      const updates: Partial<Grade> = { scores: newScores };
      
      const selectedEvaluation = evaluations.find(e => e.id === evaluationId);
      
      if (selectedEvaluation?.isAutoAverage && selectedEvaluation.criteria) {
        const criteria = selectedEvaluation.criteria;
        const allGraded = criteria.every(c => newScores[c] && newScores[c] > 0);
        
        if (allGraded) {
          const total = criteria.reduce((acc, c) => acc + (newScores[c] || 0), 0);
          const average = Math.round(total / criteria.length);
          updates.score = average;
        } else {
          updates.score = undefined;
        }
      }
      
      await updateGrade(studentId, evaluationId, updates);
    } finally {
      setIsProcessing(false);
    }
  };

  const [isAddEvalModalOpen, setIsAddEvalModalOpen] = useState(false);
  const [isNewMenuOpen, setIsNewMenuOpen] = useState(false);
  const [evalToDelete, setEvalToDelete] = useState<string | null>(null);
  const [newEval, setNewEval] = useState<Omit<Evaluation, 'id'>>({
    title: '',
    description: '',
    type: 'Examen',
    icon: '📝',
    date: new Date().toISOString(),
    dueDate: '',
    topics: '',
    steps: [],
    criteria: ['Nota final'],
    isAutoAverage: false
  });

  const handleCreateEval = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    try {
      const filteredCriteria = (newEval.criteria || []).filter(c => c.trim() !== '');
      const evalToCreate = {
        ...newEval,
        criteria: newEval.type === 'Examen' ? ['Nota final'] : 
                  newEval.type === 'Entrega de Documentación' ? [] : 
                  (filteredCriteria.length > 0 ? filteredCriteria : ['Nota final']),
        steps: (newEval.type === 'Proyecto' && (newEval.steps?.length === 0 || newEval.steps?.every(s => !s.label.trim()))) ? [
        { label: 'Paso 1', icon: '🔌' },
        { label: 'Paso 2', icon: '🛠️' },
        { label: 'Paso 3', icon: '🔍' },
        { label: 'Paso 4', icon: '⚡' },
        { label: 'Paso 5', icon: '📏' },
        { label: 'Paso 6', icon: '🧪' },
        { label: 'Paso 7', icon: '📋' },
        { label: 'Paso 8', icon: '🔧' },
        { label: 'Paso 9', icon: '🏗️' },
        { label: 'Paso 10', icon: '⚙️' },
        { label: 'Paso 11', icon: '✅' },
        { label: 'Paso 12', icon: '🏆' }
      ] : (newEval.steps || []).filter(s => s.label.trim() !== '')
    };

    if (editingEvalId) {
      await updateEvaluation(editingEvalId, evalToCreate);
      setEditingEvalId(null);
    } else {
      // Create for multiple courses/schools
      const targetEntries = Object.entries(selectedCoursesForEval) as [string, string[]][];
      
      if (targetEntries.length === 0) {
        // Fallback to current course if none selected (shouldn't happen with UI)
        await addEvaluation(evalToCreate);
      } else {
        for (const [sId, cIds] of targetEntries) {
          for (const cId of cIds) {
            const courseSpecificEval = {
              ...evalToCreate,
              dueDate: dueDatesByCourse[cId] || evalToCreate.dueDate || ''
            };
            await addEvaluationToCourse(sId, cId, courseSpecificEval);
          }
        }
      }
    }
    setIsAddEvalModalOpen(false);
    if (newEval.id) {
      setSelectedEvalId(newEval.id);
    }
    setNewEval({
      title: '',
      description: '',
      type: 'Examen',
      icon: '📝',
      date: new Date().toISOString(),
      dueDate: '',
      topics: '',
      steps: [],
      criteria: []
    });
    setSelectedCoursesForEval({});
    setDueDatesByCourse({});
    } finally {
      setIsProcessing(false);
    }
  };

  const openAddEval = (type: Evaluation['type']) => {
    const icons: Record<string, string> = {
      'Examen': '📝',
      'Trabajo Práctico': '📚',
      'Oral': '🗣️',
      'Proyecto': '🚀',
      'Entrega de Documentación': '📂'
    };
    setEditingEvalId(null);
    setSelectedCoursesForEval({ [schoolId]: [selectedCourseId || ''] });
    setDueDatesByCourse({});
    setNewEval({
      title: '',
      description: '',
      type,
      icon: icons[type] || '📝',
      date: new Date().toISOString(),
      topics: '',
      steps: type === 'Proyecto' ? [
        { label: 'Paso 1', icon: '🔌' },
        { label: 'Paso 2', icon: '🛠️' },
        { label: 'Paso 3', icon: '🔍' },
        { label: 'Paso 4', icon: '⚡' },
        { label: 'Paso 5', icon: '📏' },
        { label: 'Paso 6', icon: '🧪' },
        { label: 'Paso 7', icon: '📋' },
        { label: 'Paso 8', icon: '🔧' },
        { label: 'Paso 9', icon: '🏗️' },
        { label: 'Paso 10', icon: '⚙️' },
        { label: 'Paso 11', icon: '✅' },
        { label: 'Paso 12', icon: '🏆' }
      ] : [],
      criteria: []
    });
    setIsAddEvalModalOpen(true);
  };

  const openEditEval = (evaluation: Evaluation) => {
    setEditingEvalId(evaluation.id);
    setSelectedCoursesForEval({});
    setDueDatesByCourse({});
    setNewEval({
      title: evaluation.title,
      description: evaluation.description,
      type: evaluation.type,
      icon: evaluation.icon,
      date: evaluation.date,
      dueDate: evaluation.dueDate || '',
      topics: evaluation.topics || '',
      steps: evaluation.steps || [],
      criteria: evaluation.criteria || [],
      isAutoAverage: evaluation.isAutoAverage || false
    });
    setIsAddEvalModalOpen(true);
  };

  const handleDeleteEval = (id: string) => {
    setEvalToDelete(id);
  };

  const confirmDeleteEval = async () => {
    if (evalToDelete) {
      setIsProcessing(true);
      try {
        await deleteEvaluation(evalToDelete);
        setEvalToDelete(null);
        setSelectedEvalId(null);
      } finally {
        setIsProcessing(false);
      }
    }
  };

  const selectedEvaluation = useMemo(() => 
    evaluations.find(e => e.id === selectedEvalId),
    [evaluations, selectedEvalId]
  );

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

  const handleStepChange = async (studentId: string, evalId: string, delta: number) => {
    setIsProcessing(true);
    try {
      const currentGrade = grades[studentId]?.[evalId] || { currentStep: 0, completedSteps: [] };
      const evaluation = evaluations.find(e => e.id === evalId);
      const maxSteps = evaluation?.steps?.length || 12;
      const nextStep = Math.max(0, Math.min(maxSteps, (currentGrade.currentStep || 0) + delta));
      
      await updateGrade(studentId, evalId, { 
        currentStep: nextStep,
        completedSteps: Array.from({ length: nextStep }, (_, i) => i)
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleScoreChange = async (studentId: string, evalId: string, score: number) => {
    setIsProcessing(true);
    try {
      const currentGrade = grades[studentId]?.[evalId];
      const newScore = currentGrade?.score === score ? undefined : score;
      await updateGrade(studentId, evalId, { score: newScore });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDocumentationToggle = async (studentId: string, evalId: string, currentGrade: Grade) => {
    setIsProcessing(true);
    try {
      const isDelivered = !!currentGrade.documentationDate;
      const newDate = isDelivered ? "" : new Date().toISOString().split('T')[0];
      await updateGrade(studentId, evalId, { documentationDate: newDate });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDocumentationDateChange = async (studentId: string, evalId: string, date: string) => {
    setIsProcessing(true);
    try {
      await updateGrade(studentId, evalId, { documentationDate: date });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddObservation = async () => {
    if (!obsStudent || !newObsText.trim()) return;
    setIsProcessing(true);
    try {
      // Use noon to avoid timezone shifts when parsing YYYY-MM-DD
      const dateToSave = new Date(newObsDate + 'T12:00:00').toISOString();
      
      if (editingObsId) {
        await updateObservation(obsStudent.id, editingObsId, {
          text: newObsText,
          date: dateToSave
        });
        setEditingObsId(null);
      } else {
        await addObservation(obsStudent.id, {
          text: newObsText,
          date: dateToSave,
          category: 'Académico'
        });
      }
      setNewObsText('');
      setNewObsDate(new Date().toISOString().split('T')[0]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEditObservation = (obs: Observation) => {
    setNewObsText(obs.text);
    setNewObsDate(new Date(obs.date).toISOString().split('T')[0]);
    setEditingObsId(obs.id);
  };

  const cancelEditObservation = () => {
    setEditingObsId(null);
    setNewObsText('');
    setNewObsDate(new Date().toISOString().split('T')[0]);
  };

  const handleDeleteObservation = async (studentId: string, obsId: string) => {
    setIsProcessing(true);
    try {
      await deleteObservation(studentId, obsId);
    } finally {
      setIsProcessing(false);
    }
  };

  const exportToPDF = (evaluation: Evaluation) => {
    const doc = new jsPDF();
    const title = evaluation.title;
    const type = evaluation.type;
    const date = evaluation.date ? format(new Date(evaluation.date + (evaluation.date.includes('T') ? '' : 'T12:00:00')), 'dd/MM/yyyy') : 'Sin fecha';

    doc.setFontSize(20);
    doc.text(title, 14, 22);
    doc.setFontSize(12);
    doc.text(`Tipo: ${type}`, 14, 30);
    doc.text(`Fecha: ${date}`, 14, 38);
    if (evaluation.description) {
      doc.text(`Descripción: ${evaluation.description}`, 14, 46);
    }

    // Sort students alphabetically
    const sortedStudents = [...students].sort((a, b) => a.name.localeCompare(b.name));

    const tableData = sortedStudents.map(student => {
      const grade = grades[student.id]?.[evaluation.id];
      let scoreStr = grade?.score !== undefined ? grade.score.toString() : '—';
      let statusStr = '—';
      
      if (evaluation.type === 'Entrega de Documentación') {
        statusStr = grade?.documentationDate ? `Entregado (${format(new Date(grade.documentationDate + (grade.documentationDate.includes('T') ? '' : 'T12:00:00')), 'dd/MM/yyyy')})` : 'Pendiente';
        scoreStr = '—';
      } else if (evaluation.type === 'Proyecto') {
        const progress = `${grade?.currentStep || 0}/${evaluation.steps?.length || 12}`;
        statusStr = `Paso ${progress}`;
      } else {
        statusStr = grade?.score !== undefined ? 'Calificado' : 'Pendiente';
      }

      // Format observations
      const studentObs = observations[student.id] || [];
      const obsStr = studentObs
        .map(obs => `[${format(new Date(obs.date + (obs.date.includes('T') ? '' : 'T12:00:00')), 'dd/MM/yy')}] ${obs.text}`)
        .join('\n');

      return [
        student.name,
        student.group,
        scoreStr,
        statusStr,
        obsStr || grade?.comment || ''
      ];
    });

    autoTable(doc, {
      startY: 55,
      head: [['Alumno', 'Grupo', 'Nota', 'Estado/Progreso', 'Observaciones/Comentario']],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [59, 130, 246] },
      styles: { cellPadding: 3, fontSize: 9 },
      columnStyles: {
        4: { cellWidth: 60 } // Observations column width
      }
    });

    doc.save(`Evaluacion_${title.replace(/\s+/g, '_')}.pdf`);
  };

  const exportToWord = async (evaluation: Evaluation) => {
    const studentsWithoutGrade = students.filter(student => {
      const grade = grades[student.id]?.[evaluation.id];
      if (evaluation.type === 'Entrega de Documentación') {
        return !grade?.documentationDate;
      }
      return grade?.score === undefined;
    });

    const doc = new Document({
      sections: [{
        properties: {},
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: "Nota para exportar al Classroom",
                bold: true,
                size: 32,
              }),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { after: 400 },
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `Los alumnos que adeudan el "${evaluation.type}" "${evaluation.title}" son:`,
                bold: true,
                size: 24,
              }),
            ],
            spacing: { after: 200 },
          }),
          ...studentsWithoutGrade.map(student => 
            new Paragraph({
              children: [
                new TextRun({
                  text: `• ${student.name} (${student.group})`,
                  size: 24,
                }),
              ],
              spacing: { before: 100 },
            })
          ),
          new Paragraph({
            children: [
              new TextRun({
                text: studentsWithoutGrade.length === 0 ? "¡Todos los alumnos tienen su nota cargada!" : "",
                italics: true,
                size: 20,
              }),
            ],
            spacing: { before: 400 },
          }),
        ],
      }],
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, `Nota_Classroom_${evaluation.title.replace(/\s+/g, '_')}.docx`);
  };

  const getEvaluationStats = (evaluation: Evaluation) => {
    const total = students.length;
    const completed = students.filter(student => {
      const grade = grades[student.id]?.[evaluation.id];
      if (evaluation.type === 'Entrega de Documentación') {
        return !!grade?.documentationDate;
      }
      return grade?.score !== undefined;
    }).length;
    return { completed, total };
  };

  const isEvalPending = (evaluation: Evaluation) => {
    if (!evaluation.dueDate || students.length === 0) return false;
    const dueDate = new Date(evaluation.dueDate + (evaluation.dueDate.includes('T') ? '' : 'T12:00:00'));
    if (dueDate >= new Date()) return false;

    return students.some(student => {
      const grade = grades[student.id]?.[evaluation.id];
      const isFinished = evaluation.type === 'Proyecto'
        ? (grade?.currentStep || 0) >= (evaluation.steps?.length || 12)
        : grade?.score !== undefined;
      return !isFinished;
    });
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Evaluaciones y Proyectos</h1>
          <p className="text-slate-500 font-medium">Seguimiento detallado de actividades y desempeño académico.</p>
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

      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
          <button 
            onClick={() => setViewMode('grid')}
            className={`p-2 rounded-lg transition-all ${viewMode === 'grid' ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
          >
            <LayoutGrid className="w-5 h-5" />
          </button>
          <button 
            onClick={() => setViewMode('list')}
            className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
          >
            <List className="w-5 h-5" />
          </button>
        </div>
        
        <div className="relative">
          <button 
            onClick={() => setIsNewMenuOpen(!isNewMenuOpen)}
            className="flex items-center gap-2 bg-primary text-white px-6 py-3 rounded-2xl font-bold hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
          >
            <Plus className={`w-5 h-5 transition-transform ${isNewMenuOpen ? 'rotate-45' : ''}`} />
            Nuevo
          </button>

          <AnimatePresence>
            {isNewMenuOpen && (
              <>
                <div 
                  className="fixed inset-0 z-[100]" 
                  onClick={() => setIsNewMenuOpen(false)} 
                />
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  className="absolute right-0 mt-3 w-56 bg-white rounded-2xl shadow-2xl border border-slate-100 p-2 z-[101] overflow-hidden"
                >
                  {[
                    { type: 'Examen', icon: '📝', color: 'text-rose-500', bg: 'bg-rose-50' },
                    { type: 'Trabajo Práctico', icon: '📚', color: 'text-amber-500', bg: 'bg-amber-50' },
                    { type: 'Oral', icon: '🗣️', color: 'text-emerald-500', bg: 'bg-emerald-50' },
                    { type: 'Proyecto', icon: '🚀', color: 'text-indigo-500', bg: 'bg-indigo-50' },
                    { type: 'Entrega de Documentación', icon: '📂', color: 'text-blue-500', bg: 'bg-blue-50' }
                  ].map((item) => (
                    <button
                      key={item.type}
                      onClick={(e) => {
                        e.stopPropagation();
                        openAddEval(item.type as any);
                        setIsNewMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-slate-50 transition-colors text-left group"
                    >
                      <div className={`w-10 h-10 rounded-lg ${item.bg} ${item.color} flex items-center justify-center text-xl group-hover:scale-110 transition-transform`}>
                        {item.icon}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900">{item.type}</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Crear nueva</p>
                      </div>
                    </button>
                  ))}
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {evaluations.map((evaluation, i) => (
          <motion.div
            key={evaluation.id}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.1 }}
            onClick={() => setSelectedEvalId(evaluation.id)}
            className={`group bg-white rounded-[2rem] border transition-all cursor-pointer overflow-hidden flex flex-col ${
              isEvalPending(evaluation) 
                ? 'border-rose-200 shadow-lg shadow-rose-100 hover:shadow-rose-200' 
                : 'border-slate-100 shadow-sm hover:shadow-xl hover:shadow-slate-200/50'
            }`}
          >
            <div className="p-8 flex-1">
              <div className="flex items-start justify-between mb-6">
                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl transition-colors ${
                  isEvalPending(evaluation) ? 'bg-rose-50 text-rose-500' : 'bg-slate-50 group-hover:bg-primary/10'
                }`}>
                  {evaluation.icon || '📝'}
                </div>
                <div className="flex flex-col items-end gap-2">
                  {isEvalPending(evaluation) && (
                    <span className="px-3 py-1 rounded-lg bg-rose-500 text-white text-[10px] font-bold uppercase tracking-widest animate-pulse">
                      Pendiente
                    </span>
                  )}
                  <div className="flex items-center gap-2">
                    <span className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest ${
                      evaluation.type === 'Proyecto' ? 'bg-indigo-50 text-indigo-600' :
                      evaluation.type === 'Examen' ? 'bg-rose-50 text-rose-600' :
                      evaluation.type === 'Entrega de Documentación' ? 'bg-amber-50 text-amber-600' :
                      'bg-emerald-50 text-emerald-600'
                    }`}>
                      {evaluation.type}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-50 px-2 py-1 rounded-full">
                      {getEvaluationStats(evaluation).completed}/{getEvaluationStats(evaluation).total}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={(e) => { e.stopPropagation(); exportToPDF(evaluation); }}
                      title="Exportar PDF"
                      className="p-2 text-slate-300 hover:text-rose-500 transition-colors"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={(e) => { e.stopPropagation(); exportToWord(evaluation); }}
                      title="Exportar Word (Classroom)"
                      className="p-2 text-slate-300 hover:text-blue-500 transition-colors"
                    >
                      <FileText className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteEval(evaluation.id);
                      }}
                      className="p-2 text-slate-300 hover:text-rose-500 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
              
              <h3 className="text-xl font-bold text-slate-900 mb-2 group-hover:text-primary transition-colors">{evaluation.title}</h3>
              <p className="text-sm text-slate-500 line-clamp-2 mb-6 font-medium">{evaluation.description}</p>
              
              <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-400 mb-4">
                <div className="flex items-center gap-2">
                  <Clock className="w-3 h-3" />
                  <span>Inicio: {evaluation.date ? format(new Date(evaluation.date + (evaluation.date.includes('T') ? '' : 'T12:00:00')), 'PP', { locale: es }) : 'Sin fecha'}</span>
                </div>
                {evaluation.dueDate && (
                  <div className="flex items-center gap-2 text-rose-500">
                    <Calendar className="w-3 h-3" />
                    <span>Entrega: {format(new Date(evaluation.dueDate + (evaluation.dueDate.includes('T') ? '' : 'T12:00:00')), 'PP', { locale: es })}</span>
                  </div>
                )}
              </div>
            </div>
            
            <div className="px-8 py-4 bg-slate-50/50 border-t border-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-slate-400" />
                <span className="text-xs font-bold text-slate-500">{evaluation.steps?.length || 0} Pasos</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-slate-400" />
                <span className="text-xs font-bold text-slate-500">{students.length} Alumnos</span>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Evaluation Detail View */}
      <AnimatePresence>
        {selectedEvalId && selectedEvaluation && (
          <motion.div 
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            className="fixed inset-0 bg-white z-[200] overflow-y-auto no-scrollbar"
          >
            <div className="max-w-7xl mx-auto px-4 md:px-8 py-8">
              <header className="flex items-center justify-between mb-12">
                <button 
                  onClick={() => setSelectedEvalId(null)}
                  className="flex items-center gap-2 text-slate-500 hover:text-slate-900 font-bold transition-colors"
                >
                  <ChevronRight className="w-5 h-5 rotate-180" />
                  Volver al listado
                </button>
                
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => exportToPDF(selectedEvaluation)}
                      className="p-3 bg-white text-rose-500 rounded-2xl shadow-sm border border-slate-100 hover:bg-rose-50 transition-all flex items-center gap-2 font-bold text-sm"
                    >
                      <Download className="w-5 h-5" />
                      PDF
                    </button>
                    <button 
                      onClick={() => exportToWord(selectedEvaluation)}
                      className="p-3 bg-white text-blue-500 rounded-2xl shadow-sm border border-slate-100 hover:bg-blue-50 transition-all flex items-center gap-2 font-bold text-sm"
                    >
                      <FileText className="w-5 h-5" />
                      Word
                    </button>
                  </div>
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
                  <div className="flex items-center gap-2">
                    {['Proyecto', 'Trabajo Práctico'].includes(selectedEvaluation.type) && (
                      <button 
                        onClick={() => {
                          setEvalForGroups(selectedEvaluation);
                          setTempGroups(selectedEvaluation.groups || ['Grupo 1', 'Grupo 2']);
                          const mappings: Record<string, string> = {};
                          students.forEach(s => {
                            const grade = grades[s.id]?.[selectedEvaluation.id];
                            if (grade?.groupName) {
                              mappings[s.id] = grade.groupName;
                            }
                          });
                          setStudentGroupMappings(mappings);
                          setIsGroupModalOpen(true);
                        }}
                        className="flex items-center gap-2 px-4 py-3 bg-emerald-500 text-white rounded-xl font-bold hover:bg-emerald-600 transition-all shadow-lg shadow-emerald-200"
                      >
                        <Users className="w-5 h-5" />
                        Asignar Grupos
                      </button>
                    )}
                    <button 
                      onClick={() => {
                        setCurrentBatchIndex(0);
                        setIsBatchGrading(true);
                      }}
                      className="flex items-center gap-2 px-4 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
                    >
                      <Zap className="w-5 h-5" />
                      Carga Rápida
                    </button>
                    <button 
                      onClick={() => openEditEval(selectedEvaluation)}
                      className="p-3 bg-slate-50 rounded-xl text-slate-500 hover:text-primary transition-all"
                    >
                      <Edit3 className="w-5 h-5" />
                    </button>
                    <button 
                      onClick={() => handleDeleteEval(selectedEvaluation.id)}
                      className="p-3 bg-rose-50 rounded-xl text-rose-500 hover:bg-rose-100 transition-all"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </header>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                <div className="lg:col-span-4 space-y-8">
                  <div className="bg-slate-50 rounded-[2.5rem] p-8 sticky top-8">
                    <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center text-4xl shadow-sm mb-6">
                      {selectedEvaluation.icon}
                    </div>
                    <h2 className="text-3xl font-bold text-slate-900 mb-4">{selectedEvaluation.title}</h2>
                    
                    <div className="flex flex-wrap gap-4 mb-6">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                        <Clock className="w-4 h-4" />
                        <span>Inicio: {selectedEvaluation.date ? format(new Date(selectedEvaluation.date + (selectedEvaluation.date.includes('T') ? '' : 'T12:00:00')), 'PP', { locale: es }) : 'Sin fecha'}</span>
                      </div>
                      {selectedEvaluation.dueDate && (
                        <div className="flex items-center gap-2 text-xs font-bold text-rose-500">
                          <Calendar className="w-4 h-4" />
                          <span>Entrega: {format(new Date(selectedEvaluation.dueDate + (selectedEvaluation.dueDate.includes('T') ? '' : 'T12:00:00')), 'PP', { locale: es })}</span>
                        </div>
                      )}
                    </div>

                    <p className="text-slate-600 font-medium leading-relaxed mb-8">{selectedEvaluation.description}</p>
                    
                    <div className="space-y-6">
                      {selectedEvaluation.topics && (
                        <div>
                          <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Temas Evaluados</h4>
                          <p className="text-sm font-bold text-slate-700 bg-white p-4 rounded-2xl border border-slate-100">{selectedEvaluation.topics}</p>
                        </div>
                      )}
                      
                      {selectedEvaluation.type === 'Proyecto' && selectedEvaluation.steps && (
                        <div>
                          <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Pasos del Proceso</h4>
                          <div className="space-y-3">
                            {selectedEvaluation.steps.map((step, i) => (
                              <div key={i} className="flex items-center gap-3 bg-white p-3 rounded-2xl border border-slate-100 shadow-sm">
                                <span className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-sm">{step.icon}</span>
                                <span className="text-sm font-bold text-slate-700">{step.label}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-8">
                  <div className="flex items-center justify-between mb-8">
                    <h3 className="text-2xl font-bold text-slate-900">Seguimiento de Alumnos</h3>
                    <div className="relative max-w-xs w-full">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input 
                        type="text" 
                        placeholder="Buscar alumno..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/10 outline-none text-xs font-bold"
                      />
                    </div>
                  </div>

                  <div className="space-y-6">
                    {(Object.entries(groupedStudents) as [string, Student[]][]).map(([groupName, groupStudents]) => (
                      <div key={groupName} className="space-y-4">
                        {groupingMode === 'group' && (
                          <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-4">{groupName}</h4>
                        )}
                        {groupStudents.map((student) => {
                          const grade = grades[student.id]?.[selectedEvaluation.id] || { currentStep: 0, score: 0 };
                          const studentObs = observations[student.id] || [];
                          
                          return (
                            <div key={student.id} className="group bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-lg hover:shadow-slate-100 transition-all">
                              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                <div className="flex items-center gap-4 min-w-[200px]">
                                  <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center font-bold text-slate-500">
                                    {student.name.charAt(0)}
                                  </div>
                                  <div>
                                    <h4 className="font-bold text-slate-900">{student.name}</h4>
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">{student.group}</p>
                                  </div>
                                </div>
                                
                                {selectedEvaluation.type === 'Entrega de Documentación' ? (
                                  <div className="flex-1 flex items-center gap-6">
                                    <div className="flex items-center gap-3">
                                      <input 
                                        type="checkbox"
                                        checked={!!grade.documentationDate}
                                        onChange={() => handleDocumentationToggle(student.id, selectedEvaluation.id, grade)}
                                        className="w-6 h-6 rounded-lg border-slate-200 text-primary focus:ring-primary/20"
                                      />
                                      <span className="text-sm font-bold text-slate-700 uppercase tracking-wider">Entregado</span>
                                    </div>
                                    {grade.documentationDate && (
                                      <div className="flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-slate-400" />
                                        <input 
                                          type="date"
                                          value={grade.documentationDate}
                                          onChange={(e) => handleDocumentationDateChange(student.id, selectedEvaluation.id, e.target.value)}
                                          className="px-3 py-1.5 rounded-xl bg-slate-50 border-none text-xs font-bold focus:ring-2 focus:ring-primary/20 outline-none"
                                        />
                                      </div>
                                    )}
                                  </div>
                                ) : selectedEvaluation.type === 'Proyecto' ? (
                                  <div className="flex-1 flex flex-col gap-4">
                                    <div className="flex items-center gap-6">
                                      <div className="flex-1">
                                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                                          <div className="flex flex-col">
                                            <span>Paso: {grade.currentStep || 0}/{selectedEvaluation.steps?.length || 12}</span>
                                            <span className="text-primary mt-1 lowercase first-letter:uppercase">
                                              {grade.currentStep && grade.currentStep > 0 && selectedEvaluation.steps
                                                ? selectedEvaluation.steps[grade.currentStep - 1]?.label 
                                                : 'Sin iniciar'}
                                            </span>
                                          </div>
                                          <span>{Math.round(((grade.currentStep || 0) / (selectedEvaluation.steps?.length || 12)) * 100)}%</span>
                                        </div>
                                        <div className="h-2 w-full bg-slate-50 rounded-full overflow-hidden">
                                          <div 
                                            className="h-full bg-primary rounded-full transition-all duration-500" 
                                            style={{ width: `${((grade.currentStep || 0) / (selectedEvaluation.steps?.length || 12)) * 100}%` }} 
                                          />
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <button 
                                          onClick={() => handleStepChange(student.id, selectedEvaluation.id, -1)}
                                          className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-rose-100 hover:text-rose-600 transition-all"
                                        >
                                          <Minus className="w-4 h-4" />
                                        </button>
                                        <button 
                                          onClick={() => handleStepChange(student.id, selectedEvaluation.id, 1)}
                                          className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600 hover:bg-emerald-100 hover:text-emerald-600 transition-all"
                                        >
                                          <Plus className="w-4 h-4" />
                                        </button>
                                      </div>
                                    </div>
                                    
                                    {selectedEvaluation.criteria && selectedEvaluation.criteria.length > 0 && (
                                      <div className="space-y-4">
                                        {selectedEvaluation.criteria.map((criterion, idx) => (
                                          <div key={idx} className="space-y-2">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">{criterion}</p>
                                            <div className="flex flex-wrap gap-1">
                                              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                                                <button
                                                  key={n}
                                                  onClick={() => handleCriterionScoreChange(student.id, selectedEvaluation.id, criterion, n, grade)}
                                                  className={`w-8 h-8 rounded-lg text-[10px] font-bold transition-all ${grade.scores?.[criterion] === n ? 'bg-primary text-white shadow-lg shadow-primary/20 scale-110' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'}`}
                                                >
                                                  {n}
                                                </button>
                                              ))}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div className="flex-1 flex flex-col gap-4">
                                    {/* Only show general score buttons if there's only one criterion or no criteria */}
                                    {(!selectedEvaluation.criteria || selectedEvaluation.criteria.length <= 1) ? (
                                      <div className="flex items-center justify-center gap-4">
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                          Nota final:
                                        </span>
                                        <div className="flex gap-1">
                                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                                            <button
                                              key={n}
                                              disabled={selectedEvaluation.isAutoAverage}
                                              onClick={() => handleScoreChange(student.id, selectedEvaluation.id, n)}
                                              className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${grade.score === n ? 'bg-primary text-white shadow-lg shadow-primary/20 scale-110' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'} ${selectedEvaluation.isAutoAverage ? 'opacity-50 cursor-not-allowed' : ''}`}
                                            >
                                              {n}
                                            </button>
                                          ))}
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="space-y-4">
                                        {selectedEvaluation.criteria.map((criterion, idx) => (
                                          <div key={idx} className="space-y-2">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">{criterion || `Nota ${idx + 1}`}</p>
                                            <div className="flex flex-wrap gap-1">
                                              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                                                <button
                                                  key={n}
                                                  onClick={() => handleCriterionScoreChange(student.id, selectedEvaluation.id, criterion, n, grade)}
                                                  className={`w-8 h-8 rounded-lg text-[10px] font-bold transition-all ${grade.scores?.[criterion] === n ? 'bg-primary text-white shadow-lg shadow-primary/20 scale-110' : 'bg-slate-50 text-slate-400 hover:bg-slate-100'}`}
                                                >
                                                  {n}
                                                </button>
                                              ))}
                                            </div>
                                          </div>
                                        ))}
                                        {selectedEvaluation.isAutoAverage && (
                                          <div className="flex items-center justify-center gap-4 pt-2 border-t border-slate-50">
                                            <span className="text-[10px] font-bold text-primary uppercase tracking-widest">Promedio:</span>
                                            <span className="text-xl font-black text-primary">{grade.score || 0}</span>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}

                                <div className="flex items-center gap-2">
                                  <button 
                                    onClick={() => setObsStudent(student)}
                                    className={`p-3 rounded-xl transition-all relative ${studentObs.length > 0 ? 'bg-amber-50 text-amber-600' : 'bg-slate-50 text-slate-400 hover:text-primary'}`}
                                  >
                                    <MessageSquare className="w-5 h-5" />
                                    {studentObs.length > 0 && (
                                      <span className="absolute -top-1 -right-1 w-4 h-4 bg-amber-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center ring-2 ring-white">
                                        {studentObs.length}
                                      </span>
                                    )}
                                  </button>
                                  <button 
                                    onClick={() => updateStudent(student.id, { isFavorite: !student.isFavorite })}
                                    className={`p-3 rounded-xl transition-all ${student.isFavorite ? 'bg-amber-50 text-amber-500' : 'bg-slate-50 text-slate-400 hover:text-primary'}`}
                                  >
                                    <Star className={`w-5 h-5 ${student.isFavorite ? 'fill-current' : ''}`} />
                                  </button>
                                  <button 
                                    onClick={() => setDetailStudent(student)}
                                    className="w-10 h-10 bg-slate-900 text-white rounded-xl flex items-center justify-center hover:bg-slate-800 transition-all"
                                  >
                                    <ChevronRight className="w-5 h-5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Batch Grading Wizard Modal */}
      <AnimatePresence>
        {isBatchGrading && selectedEvaluation && filteredStudents.length > 0 && (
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
              className="fixed inset-x-4 top-4 bottom-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full max-w-2xl max-h-[95vh] bg-white rounded-[2.5rem] shadow-2xl z-[501] overflow-hidden flex flex-col"
            >
              <div className="p-6 border-b border-slate-50 bg-primary/5 flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-sm">
                    <Zap className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 leading-none">Carga Rápida</h2>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                      {selectedEvaluation.title} • {currentBatchIndex + 1}/{filteredStudents.length}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setIsBatchGrading(false)}
                  className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-900 shadow-sm"
                >
                  <Plus className="w-5 h-5 rotate-45" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center font-bold text-xl text-primary shadow-sm">
                    {filteredStudents[currentBatchIndex].name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 leading-none">{filteredStudents[currentBatchIndex].name}</h3>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{filteredStudents[currentBatchIndex].group}</p>
                  </div>
                </div>

                <div className="space-y-8">
                  {selectedEvaluation.type === 'Entrega de Documentación' ? (
                    <div className="flex flex-col items-center gap-6 p-8 bg-white rounded-[2rem] border border-slate-100 shadow-sm">
                      <div className="flex items-center gap-4">
                        <input 
                          type="checkbox"
                          checked={!!grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.documentationDate}
                          onChange={() => handleDocumentationToggle(
                            filteredStudents[currentBatchIndex].id, 
                            selectedEvaluation.id, 
                            grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id] || { score: 0 }
                          )}
                          className="w-8 h-8 rounded-xl border-slate-200 text-primary focus:ring-primary/20"
                        />
                        <span className="text-lg font-bold text-slate-700 uppercase tracking-wider">Entregado</span>
                      </div>
                      {grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.documentationDate && (
                        <div className="flex flex-col items-center gap-2">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Fecha de Entrega</label>
                          <input 
                            type="date"
                            value={grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.documentationDate}
                            onChange={(e) => handleDocumentationDateChange(filteredStudents[currentBatchIndex].id, selectedEvaluation.id, e.target.value)}
                            className="px-6 py-3 rounded-2xl bg-slate-50 border-none text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {selectedEvaluation.type === 'Proyecto' && (
                        <div className="space-y-4">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Progreso del Proyecto (Paso Actual)</label>
                          <div className="flex items-center gap-4">
                            <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                              <div 
                                className="h-full bg-primary transition-all duration-500"
                                style={{ width: `${((grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.currentStep || 0) / (selectedEvaluation.steps?.length || 12)) * 100}%` }}
                              />
                            </div>
                            <span className="text-sm font-bold text-slate-600">
                              {grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.currentStep || 0}/{selectedEvaluation.steps?.length || 12}
                            </span>
                          </div>
                          {selectedEvaluation.steps && selectedEvaluation.steps.length > 0 ? (
                            <>
                              {grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.currentStep && grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.currentStep! > 0 ? (
                                <p className="text-xs font-bold text-primary bg-primary/5 p-2 rounded-lg border border-primary/10">
                                  Paso completado: {selectedEvaluation.steps[grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.currentStep! - 1]?.label}
                                </p>
                              ) : (grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.currentStep || 0) === 0 ? (
                                <p className="text-xs font-bold text-slate-400 bg-slate-50 p-2 rounded-lg border border-slate-100">
                                  Sin iniciar
                                </p>
                              ) : (grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.currentStep || 0) >= selectedEvaluation.steps.length ? (
                                <p className="text-xs font-bold text-emerald-600 bg-emerald-50 p-2 rounded-lg border border-emerald-100">
                                  Proyecto Finalizado
                                </p>
                              ) : null}
                            </>
                          ) : (
                            <>
                              {(grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.currentStep || 0) >= 12 ? (
                                <p className="text-xs font-bold text-emerald-600 bg-emerald-50 p-2 rounded-lg border border-emerald-100">
                                  Proyecto Finalizado
                                </p>
                              ) : (grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.currentStep || 0) === 0 ? (
                                <p className="text-xs font-bold text-slate-400 bg-slate-50 p-2 rounded-lg border border-slate-100">
                                  Sin iniciar
                                </p>
                              ) : (
                                <p className="text-xs font-bold text-slate-400 bg-slate-50 p-2 rounded-lg border border-slate-100">
                                  Paso {grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.currentStep}
                                </p>
                              )}
                            </>
                          )}
                          <div className="flex gap-2 flex-wrap">
                            {Array.from({ length: (selectedEvaluation.steps?.length || 12) + 1 }).map((_, i) => (
                              <button
                                key={i}
                                onClick={() => handleStepChange(filteredStudents[currentBatchIndex].id, selectedEvaluation.id, i - (grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.currentStep || 0))}
                                className={`w-10 h-10 rounded-xl text-xs font-bold transition-all ${
                                  (grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.currentStep || 0) === i 
                                    ? 'bg-primary text-white shadow-lg shadow-primary/20 scale-110' 
                                    : 'bg-slate-50 text-slate-400 hover:bg-slate-100'
                                }`}
                              >
                                {i}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Final Score Section */}
                      <div className="space-y-4">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">
                          Nota Final {selectedEvaluation.isAutoAverage && selectedEvaluation.type !== 'Examen' ? '(Calculada)' : ''}
                        </label>
                        <select
                          value={grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.score || ''}
                          onChange={(e) => handleScoreChange(filteredStudents[currentBatchIndex].id, selectedEvaluation.id, parseInt(e.target.value))}
                          disabled={selectedEvaluation.isAutoAverage && selectedEvaluation.type !== 'Examen'}
                          className="w-full px-6 py-4 rounded-2xl bg-slate-50 border-none text-lg font-bold focus:ring-2 focus:ring-primary/20 outline-none appearance-none disabled:opacity-50 disabled:bg-slate-100"
                        >
                          <option value="">Seleccionar Nota</option>
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                            <option key={n} value={n}>{n}</option>
                          ))}
                        </select>
                      </div>

                      {/* Criteria Section (Dropdowns) */}
                      {selectedEvaluation.criteria && selectedEvaluation.criteria.length > 0 && (
                        <div className="space-y-6 pt-6 border-t border-slate-100">
                          {selectedEvaluation.criteria.filter(c => c !== 'Nota final').map((criterion, idx) => (
                            <div key={idx} className="space-y-3">
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">{criterion}</label>
                              <select
                                value={grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id]?.scores?.[criterion] || ''}
                                onChange={(e) => handleCriterionScoreChange(
                                  filteredStudents[currentBatchIndex].id, 
                                  selectedEvaluation.id, 
                                  criterion, 
                                  parseInt(e.target.value), 
                                  grades[filteredStudents[currentBatchIndex].id]?.[selectedEvaluation.id] || { score: 0 }
                                )}
                                className="w-full px-4 py-3 rounded-xl bg-slate-50 border-none text-sm font-bold focus:ring-2 focus:ring-primary/20 outline-none appearance-none"
                              >
                                <option value="">Nota...</option>
                                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => (
                                  <option key={n} value={n}>{n}</option>
                                ))}
                              </select>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="p-6 bg-slate-50/50 border-t border-slate-50 flex gap-4 flex-shrink-0">
                <button 
                  onClick={() => setCurrentBatchIndex(prev => Math.max(0, prev - 1))}
                  disabled={currentBatchIndex === 0}
                  className="flex-1 py-3 bg-white text-slate-600 rounded-xl font-bold hover:bg-slate-100 transition-all border border-slate-100 disabled:opacity-50"
                >
                  Anterior
                </button>
                {currentBatchIndex < filteredStudents.length - 1 ? (
                  <button 
                    onClick={() => setCurrentBatchIndex(prev => prev + 1)}
                    className="flex-1 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary-dark transition-all shadow-lg shadow-primary/20 flex items-center justify-center gap-2"
                  >
                    <span>Siguiente</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button 
                    onClick={() => setIsBatchGrading(false)}
                    className="flex-1 py-3 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-200"
                  >
                    Finalizar
                  </button>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Observations Modal */}
      <AnimatePresence>
        {obsStudent && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setObsStudent(null)}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[300]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-x-4 bottom-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full max-w-lg bg-white rounded-[2.5rem] shadow-2xl z-[301] overflow-hidden"
            >
              <div className="p-8 border-b border-slate-50 flex items-center justify-between bg-slate-50/30">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center shadow-sm">
                    <History className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{obsStudent.name}</h2>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Historial de Observaciones</p>
                  </div>
                </div>
                <button onClick={() => setObsStudent(null)} className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-900 shadow-sm transition-colors">
                  <Plus className="w-5 h-5 rotate-45" />
                </button>
              </div>
              
              <div className="p-8 space-y-6">
                <div className="space-y-4">
                  <div className="flex flex-col gap-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Fecha de la Observación</label>
                    <input 
                      type="date"
                      value={newObsDate}
                      onChange={(e) => setNewObsDate(e.target.value)}
                      className="px-4 py-3 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/20 outline-none text-sm font-bold"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between ml-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        {editingObsId ? 'Editando Observación' : 'Nueva Observación'}
                      </label>
                      {editingObsId && (
                        <button 
                          onClick={cancelEditObservation}
                          className="text-[10px] font-bold text-rose-500 uppercase tracking-widest hover:underline"
                        >
                          Cancelar Edición
                        </button>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <textarea 
                        value={newObsText}
                        onChange={(e) => setNewObsText(e.target.value)}
                        placeholder="Escribe algo sobre el desempeño del alumno..."
                        className="flex-1 px-4 py-3 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/20 outline-none text-sm font-medium resize-none h-24"
                      />
                      <button 
                        onClick={handleAddObservation}
                        className="bg-primary text-white p-4 rounded-2xl hover:bg-primary-dark transition-all shadow-lg shadow-primary/20 self-end"
                      >
                        {editingObsId ? <Check className="w-5 h-5" /> : <Send className="w-5 h-5" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 max-h-[300px] overflow-y-auto no-scrollbar pr-2">
                  {(observations[obsStudent.id] || []).sort((a, b) => new Date(b.date + (b.date.includes('T') ? '' : 'T12:00:00')).getTime() - new Date(a.date + (a.date.includes('T') ? '' : 'T12:00:00')).getTime()).map((obs) => (
                    <div key={obs.id} className="bg-slate-50 p-4 rounded-2xl border border-slate-100 relative group">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-bold text-primary uppercase tracking-widest">
                          {format(new Date(obs.date + (obs.date.includes('T') ? '' : 'T12:00:00')), 'PPp', { locale: es })}
                        </span>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                          <button 
                            onClick={() => handleEditObservation(obs)}
                            className="p-1 text-slate-400 hover:text-primary transition-all"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                          <button 
                            onClick={() => handleDeleteObservation(obsStudent.id, obs.id)}
                            className="p-1 text-slate-400 hover:text-rose-500 transition-all"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <p className="text-sm text-slate-700 font-medium leading-relaxed">{obs.text}</p>
                    </div>
                  ))}
                  {(!observations[obsStudent.id] || observations[obsStudent.id].length === 0) && (
                    <div className="text-center py-8">
                      <p className="text-sm text-slate-400 font-medium">No hay observaciones registradas.</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Add Evaluation Modal */}
      <AnimatePresence>
        {isAddEvalModalOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddEvalModalOpen(false)}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[400]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-x-4 bottom-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full max-w-lg bg-white rounded-[2.5rem] shadow-2xl z-[401] overflow-hidden"
            >
              <form onSubmit={handleCreateEval}>
                <div className="p-8 border-b border-slate-50 flex items-center justify-between bg-slate-50/30">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center shadow-sm text-2xl">
                      {newEval.icon}
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">{editingEvalId ? 'Editar' : 'Nueva'} {newEval.type}</h2>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Configura la actividad</p>
                    </div>
                  </div>
                  <button type="button" onClick={() => setIsAddEvalModalOpen(false)} className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-900 shadow-sm transition-colors">
                    <Plus className="w-5 h-5 rotate-45" />
                  </button>
                </div>
                
                <div className="p-8 space-y-6 max-h-[60vh] overflow-y-auto no-scrollbar">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Título</label>
                    <input 
                      type="text" 
                      required
                      value={newEval.title}
                      onChange={(e) => setNewEval({...newEval, title: e.target.value})}
                      placeholder="Ej: Examen Primer Cuatrimestre"
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/20 outline-none text-sm font-medium"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Descripción</label>
                    <textarea 
                      value={newEval.description}
                      onChange={(e) => setNewEval({...newEval, description: e.target.value})}
                      placeholder="Breve descripción de la evaluación..."
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/20 outline-none text-sm font-medium resize-none h-24"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Tipo</label>
                      <select 
                        value={newEval.type}
                        onChange={(e) => {
                          const type = e.target.value as Evaluation['type'];
                          const updates: any = { type };
                          if (type === 'Examen') {
                            updates.criteria = ['Nota final'];
                            updates.isAutoAverage = false;
                          }
                          setNewEval({...newEval, ...updates});
                        }}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/20 outline-none text-sm font-bold appearance-none"
                      >
                        <option value="Examen">Examen</option>
                        <option value="Trabajo Práctico">Trabajo Práctico</option>
                        <option value="Oral">Lección Oral</option>
                        <option value="Proyecto">Proyecto</option>
                        <option value="Entrega de Documentación">Entrega de Documentación</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Fecha Inicio</label>
                      <input 
                        type="date" 
                        required
                        value={newEval.date.split('T')[0]}
                        onChange={(e) => setNewEval({...newEval, date: new Date(e.target.value + 'T12:00:00').toISOString()})}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/20 outline-none text-sm font-bold"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Fecha Entrega (Gral)</label>
                      <input 
                        type="date" 
                        value={newEval.dueDate?.split('T')[0] || ''}
                        onChange={(e) => setNewEval({...newEval, dueDate: e.target.value ? new Date(e.target.value + 'T12:00:00').toISOString() : ''})}
                        className="w-full px-4 py-3 rounded-xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/20 outline-none text-sm font-bold"
                      />
                    </div>
                  </div>

                  {!editingEvalId && (
                    <div className="space-y-4">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Asignar a Cursos</label>
                      <div className="space-y-4">
                        {schools.map(school => (
                          <div key={school.id} className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                            <h4 className="text-xs font-bold text-slate-900 mb-3 flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: school.color }} />
                              {school.name}
                            </h4>
                            <SchoolCourseSelector 
                              schoolId={school.id} 
                              selectedCourseIds={selectedCoursesForEval[school.id] || []}
                              onToggle={(courseId) => {
                                setSelectedCoursesForEval(prev => {
                                  const current = prev[school.id] || [];
                                  const next = current.includes(courseId) 
                                    ? current.filter(id => id !== courseId)
                                    : [...current, courseId];
                                  return { ...prev, [school.id]: next };
                                });
                              }}
                              dueDates={dueDatesByCourse}
                              onDueDateChange={(courseId, date) => {
                                setDueDatesByCourse(prev => ({ ...prev, [courseId]: date }));
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Temas (separados por coma)</label>
                    <input 
                      type="text" 
                      value={newEval.topics}
                      onChange={(e) => setNewEval({...newEval, topics: e.target.value})}
                      placeholder="Ej: Circuitos, Resistencias, Ley de Ohm"
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/20 outline-none text-sm font-medium"
                    />
                  </div>

                  {/* Criteria Section */}
                  {newEval.type !== 'Examen' && newEval.type !== 'Entrega de Documentación' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Criterios de Evaluación (Notas Múltiples)</label>
                        <button 
                          type="button"
                          onClick={() => setNewEval(prev => ({ ...prev, criteria: [...(prev.criteria || []), ''] }))}
                          className="text-[10px] font-bold text-primary uppercase tracking-widest hover:underline"
                        >
                          + Agregar Criterio
                        </button>
                      </div>
                      <div className="space-y-2">
                        {newEval.criteria?.map((criterion, idx) => (
                          <div key={idx} className="flex gap-2">
                            <input 
                              type="text" 
                              value={criterion}
                              onChange={(e) => {
                                const newCriteria = [...(newEval.criteria || [])];
                                newCriteria[idx] = e.target.value;
                                setNewEval({ ...newEval, criteria: newCriteria });
                              }}
                              placeholder={newEval.criteria?.length === 1 ? "Nota final" : "Ej: Prolijidad, Contenido, Defensa"}
                              className="flex-1 px-4 py-2 rounded-xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/20 outline-none text-xs font-medium"
                            />
                            {newEval.criteria!.length > 1 && (
                              <button 
                                type="button"
                                onClick={() => {
                                  const newCriteria = [...(newEval.criteria || [])];
                                  newCriteria.splice(idx, 1);
                                  setNewEval({ ...newEval, criteria: newCriteria });
                                }}
                                className="p-2 text-rose-400 hover:text-rose-600 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                      {newEval.criteria && newEval.criteria.length > 1 && (
                        <div className="flex items-center gap-3 mt-2 px-1">
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input 
                              type="checkbox" 
                              className="sr-only peer"
                              checked={newEval.isAutoAverage}
                              onChange={(e) => setNewEval({...newEval, isAutoAverage: e.target.checked})}
                            />
                            <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                            <span className="ml-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Promedio automático</span>
                          </label>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Steps Section (for Projects/TPs) */}
                  {(newEval.type === 'Proyecto' || newEval.type === 'Trabajo Práctico') && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Pasos del Proceso</label>
                        <button 
                          type="button"
                          onClick={() => setNewEval(prev => ({ ...prev, steps: [...(prev.steps || []), { label: '', icon: '📍' }] }))}
                          className="text-[10px] font-bold text-primary uppercase tracking-widest hover:underline"
                        >
                          + Agregar Paso
                        </button>
                      </div>
                      <div className="space-y-2">
                        {newEval.steps?.map((step, idx) => (
                          <div key={idx} className="flex gap-2">
                            <input 
                              type="text" 
                              value={step.icon}
                              onChange={(e) => {
                                const newSteps = [...(newEval.steps || [])];
                                newSteps[idx] = { ...step, icon: e.target.value };
                                setNewEval({ ...newEval, steps: newSteps });
                              }}
                              className="w-12 px-2 py-2 rounded-xl bg-slate-50 border-none text-center text-sm"
                            />
                            <input 
                              type="text" 
                              value={step.label}
                              onChange={(e) => {
                                const newSteps = [...(newEval.steps || [])];
                                newSteps[idx] = { ...step, label: e.target.value };
                                setNewEval({ ...newEval, steps: newSteps });
                              }}
                              placeholder="Nombre del paso..."
                              className="flex-1 px-4 py-2 rounded-xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/20 outline-none text-xs font-medium"
                            />
                            <button 
                              type="button"
                              onClick={() => {
                                const newSteps = [...(newEval.steps || [])];
                                newSteps.splice(idx, 1);
                                setNewEval({ ...newEval, steps: newSteps });
                              }}
                              className="p-2 text-rose-400 hover:text-rose-600 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-8 bg-slate-50/50 border-t border-slate-50">
                  <button 
                    type="submit"
                    className="w-full py-4 bg-primary text-white rounded-2xl font-bold hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
                  >
                    {editingEvalId ? 'Guardar Cambios' : 'Crear Actividad'}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Student Detail Modal */}
      <Modal
        isOpen={!!detailStudent}
        onClose={() => setDetailStudent(null)}
        title="Detalle del Alumno"
      >
        {detailStudent && (
          <StudentDetail
            student={detailStudent}
            evaluations={evaluations}
            attendance={attendance}
            grades={grades[detailStudent.id] || {}}
            observations={observations[detailStudent.id] || []}
          />
        )}
      </Modal>
      {/* Delete Evaluation Confirmation Modal */}
      <AnimatePresence>
        {evalToDelete && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEvalToDelete(null)}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[1000]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-x-4 top-1/2 -translate-y-1/2 md:inset-auto md:left-1/2 md:-translate-x-1/2 w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl z-[1001] p-8 text-center"
            >
              <div className="w-20 h-20 bg-rose-50 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-10 h-10 text-rose-500" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">¿Eliminar Actividad?</h2>
              <p className="text-slate-500 font-medium mb-8">Esta acción borrará permanentemente la evaluación y todas las notas asociadas de los alumnos.</p>
              
              <div className="flex gap-4">
                <button 
                  onClick={() => setEvalToDelete(null)}
                  className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={confirmDeleteEval}
                  className="flex-1 py-4 bg-rose-500 text-white rounded-2xl font-bold hover:bg-rose-600 transition-all shadow-lg shadow-rose-200"
                >
                  Eliminar
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Group Assignment Modal */}
      <AnimatePresence>
        {isGroupModalOpen && evalForGroups && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsGroupModalOpen(false)}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[400]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed inset-x-4 top-4 bottom-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full max-w-3xl max-h-[95vh] bg-white rounded-[2.5rem] shadow-2xl z-[401] overflow-hidden flex flex-col"
            >
              <div className="p-6 border-b border-slate-50 flex items-center justify-between bg-slate-50/30 flex-shrink-0">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-sm">
                    <Users className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 leading-none">Asignación de Grupos</h2>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">{evalForGroups.title}</p>
                  </div>
                </div>
                <button onClick={() => setIsGroupModalOpen(false)} className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-900 shadow-sm transition-colors">
                  <Plus className="w-5 h-5 rotate-45" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                {/* Group Management */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Grupos</h3>
                    <button 
                      onClick={() => setTempGroups([...tempGroups, `Grupo ${tempGroups.length + 1}`])}
                      className="text-xs font-bold text-primary hover:text-primary-dark flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" />
                      Agregar Grupo
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {tempGroups.map((group, idx) => (
                      <div key={idx} className="relative group">
                        <input 
                          type="text"
                          value={group}
                          onChange={(e) => {
                            const newGroups = [...tempGroups];
                            newGroups[idx] = e.target.value;
                            setTempGroups(newGroups);
                          }}
                          className="w-full px-4 py-3 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-primary/20 outline-none text-sm font-bold"
                        />
                        {tempGroups.length > 2 && (
                          <button 
                            onClick={() => {
                              const newGroups = tempGroups.filter((_, i) => i !== idx);
                              setTempGroups(newGroups);
                            }}
                            className="absolute -top-2 -right-2 w-6 h-6 bg-rose-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Plus className="w-4 h-4 rotate-45" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Student Assignment */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-widest">Asignar Alumnos</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {students.map(student => (
                      <div key={student.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{student.name}</p>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{student.group || 'Sin Grupo'}</p>
                        </div>
                        <select 
                          value={studentGroupMappings[student.id] || ''}
                          onChange={(e) => setStudentGroupMappings({ ...studentGroupMappings, [student.id]: e.target.value })}
                          className="ml-4 px-3 py-2 rounded-xl bg-white border-none focus:ring-2 focus:ring-primary/20 outline-none text-xs font-bold shadow-sm"
                        >
                          <option value="">Sin asignar</option>
                          {tempGroups.map((group, idx) => (
                            <option key={idx} value={group}>{group}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Warning if someone is left without group */}
                {students.some(s => !studentGroupMappings[s.id]) && (
                  <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100 flex items-center gap-3 text-amber-600">
                    <AlertCircle className="w-5 h-5 flex-shrink-0" />
                    <p className="text-xs font-bold">Hay alumnos sin grupo asignado.</p>
                  </div>
                )}
              </div>

              <div className="p-6 bg-slate-50/50 border-t border-slate-50 flex gap-4 flex-shrink-0">
                <button 
                  onClick={() => setIsGroupModalOpen(false)}
                  className="flex-1 py-3 bg-white text-slate-600 rounded-xl font-bold hover:bg-slate-100 transition-all border border-slate-100"
                >
                  Cancelar
                </button>
                <button 
                  onClick={async () => {
                    setIsProcessing(true);
                    try {
                      for (const student of students) {
                        const groupName = studentGroupMappings[student.id];
                        if (groupName) {
                          await updateGrade(student.id, evalForGroups.id, { groupName });
                        }
                      }
                      await updateEvaluation(evalForGroups.id, { groups: tempGroups.filter(g => g.trim() !== '') });
                      setIsGroupModalOpen(false);
                    } finally {
                      setIsProcessing(false);
                    }
                  }}
                  className="flex-1 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
                >
                  Guardar
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Loading Overlay */}
      <AnimatePresence>
        {isProcessing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[5000] flex flex-col items-center justify-center text-white"
          >
            <div className="bg-white p-8 rounded-[2.5rem] shadow-2xl flex flex-col items-center gap-6">
              <div className="relative">
                <div className="w-16 h-16 border-4 border-primary/10 rounded-full" />
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 w-16 h-16 border-4 border-primary border-t-transparent rounded-full"
                />
                <Loader2 className="absolute inset-0 m-auto w-6 h-6 text-primary animate-pulse" />
              </div>
              <div className="text-center">
                <h3 className="text-lg font-bold text-slate-900">Procesando...</h3>
                <p className="text-sm font-medium text-slate-400">Por favor, espera un momento</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
