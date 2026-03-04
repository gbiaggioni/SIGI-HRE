export interface Role {
  id: number;
  name: string;
  description: string;
  can_manage_users: number;
  can_manage_teachers: number;
  can_manage_courses: number;
  can_manage_rooms: number;
  can_manage_schedule: number;
  can_manage_licenses: number;
  can_view_reports: number;
}

export interface User {
  id: number;
  username: string;
  role_id: number;
  role: string;
  name: string;
  can_manage_users: number;
  can_manage_teachers: number;
  can_manage_courses: number;
  can_manage_rooms: number;
  can_manage_schedule: number;
  can_manage_licenses: number;
  can_view_reports: number;
}

export interface Teacher {
  id: number;
  name: string;
  email: string;
  phone?: string;
  specialty: string;
  max_hours: number;
  active: number;
}

export interface CourseStaff {
  id?: number;
  course_id?: number;
  teacher_id: number;
  teacher_name?: string;
  staff_type: 'Preceptor' | 'Tutor';
  role: 'Titular' | 'Interino' | 'Suplente' | 'Suplente del Suplente';
  status: 'Activo' | 'Licencia';
  position: number;
}

export interface Course {
  id: number;
  year: number;
  section: string;
  shift: 'Mañana' | 'Tarde' | 'Noche';
  modality: string;
  staff?: CourseStaff[];
}

export interface Subject {
  id: number;
  name: string;
  color: string;
}

export interface Room {
  id: number;
  name: string;
  capacity: number;
  active: number;
}

export interface License {
  id: number;
  teacher_id: number;
  type: string;
  start_date: string;
  end_date: string;
  status: 'Activa' | 'Finalizada';
}

export interface ScheduleBlock {
  id: number;
  shift: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  block_number: number;
}

export interface ScheduleEntryTeacher {
  id: number;
  entry_id: number;
  teacher_id: number;
  teacher_name: string;
  role: 'Titular' | 'Interino' | 'Suplente';
  status: 'Activo' | 'Licencia';
  position: number;
}

export interface ScheduleEntry {
  id: number;
  block_id: number;
  course_id: number;
  subject_id: number;
  teacher_id: number;
  room_id: number;
  status: 'active' | 'cancelled' | 'substitution';
  teacher_chain: ScheduleEntryTeacher[];
  
  // Joined fields
  day_of_week: number;
  start_time: string;
  end_time: string;
  shift: string;
  teacher_name: string;
  year: number;
  section: string;
  modality: string;
  subject_name: string;
  subject_color: string;
  room_name: string;
}

export interface SpecialEntry {
  id: number;
  course_id: number;
  subject_id: number;
  teacher_id: number;
  room_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  status: 'active' | 'cancelled';
  
  // Joined fields
  teacher_name: string;
  subject_name: string;
  subject_color: string;
  room_name: string;
  year: number;
  section: string;
  modality: string;
}

export interface DashboardData {
  teachers: Teacher[];
  courses: Course[];
  subjects: Subject[];
  rooms: Room[];
  licenses: License[];
  blocks: ScheduleBlock[];
  entries: ScheduleEntry[];
  specialEntries: SpecialEntry[];
}
