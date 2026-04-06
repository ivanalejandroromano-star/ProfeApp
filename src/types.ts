export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role?: 'admin' | 'user';
}

export interface School {
  id: string;
  name: string;
  logo?: string;
  color: string;
  createdAt: string;
}

export interface Course {
  id: string;
  name: string;
  color: string;
  schedule: string;
  shift: 'Mañana' | 'Tarde' | 'Noche';
  dayOfWeek: number; // 0-6 (Sunday-Saturday)
  isDividedByGroups: boolean;
  createdAt: string;
}

export interface Student {
  id: string;
  name: string;
  group: string;
  email?: string;
  isFavorite?: boolean;
}

export interface EvaluationStep {
  label: string;
  icon: string;
}

export interface Evaluation {
  id: string;
  title: string;
  icon: string;
  type: 'Proyecto' | 'Examen' | 'Trabajo Práctico' | 'Oral' | 'Entrega de Documentación' | 'Otro';
  description: string;
  date: string;
  dueDate?: string;
  topics?: string;
  steps?: EvaluationStep[];
  criteria?: string[];
  groups?: string[];
  isAutoAverage?: boolean;
}

export interface AttendanceRecord {
  date: string;
  isHoliday: boolean;
  records: Record<string, 'P' | 'A' | 'AJ' | 'T' | ''>;
}

export interface Grade {
  studentId: string;
  evaluationId: string;
  score?: number;
  currentStep?: number;
  completedSteps?: number[];
  scores?: Record<string, number>; // For criteria-based grading
  groupName?: string; // For evaluation-specific grouping
  documentationDate?: string; // For 'Entrega de Documentación' type
  comment?: string;
  updatedAt: string;
}

export interface Observation {
  id: string;
  text: string;
  date: string;
  category: 'Conducta' | 'Académico' | 'Otro';
}
