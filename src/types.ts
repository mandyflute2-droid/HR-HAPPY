export type UserRole = 'ADMIN' | 'MANAGER' | 'INSTRUCTOR' | 'EMPLOYEE';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  department?: string;
  jobTitle?: string;
  createdAt: string;
}

export interface Competency {
  id: string;
  name: string;
  category: string;
  description: string;
  benchmark: number;
}

export interface UserCompetencyScore {
  competencyId: string;
  score: number;
  updatedAt: string;
}

export type CourseType = 'ONLINE' | 'OFFLINE' | 'OJT' | 'HYBRID';
export type CourseStatus = 'PLANNING' | 'PLANNED' | 'APPROVED' | 'SKIPPED' | 'PUBLISHED';

export interface CourseVersion {
  version: number;
  updatedAt: string;
  notes?: string;
  design: any;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  department?: string;
  providerId: string;
  instructor: string;
  type: CourseType;
  startDate: string;
  endDate: string;
  location?: string;
  capacity?: number;
  status: CourseStatus;
  competencies: string[];
  // Detailed Design Fields
  goals?: string;
  outline?: string;
  methods?: string;
  evaluation?: string;
  expectedResults?: string;
  duration?: string;
  tnaDesign?: any;
  versions?: CourseVersion[];
  currentVersion?: number;
  dismissalNotes?: string;
  isExported?: boolean;
}

export type EnrollmentStatus = 'ENROLLED' | 'ATTENDED' | 'COMPLETED' | 'DROPPED';

export interface Enrollment {
  id: string;
  userId: string;
  courseId: string;
  status: EnrollmentStatus;
  checkInTime?: string;
  l1_reaction_score?: number;
  l2_learning_score?: number;
  l3_behavior_score?: number;
  l4_results_score?: number;
  certificateUrl?: string;
}

export interface Provider {
  id: string;
  name: string;
  type: 'INSTITUTION' | 'INDEPENDENT';
  contact: string;
  email: string;
  rating: number;
  blacklisted: boolean;
}

export type InstructorType = 'INTERNAL' | 'EXTERNAL' | 'INSTITUTION';

export interface Instructor {
  id: string;
  name: string;
  type: InstructorType;
  expertise: string[];
  experience?: string;
  qualifications?: string[]; // 遴選資格/認證
  contact?: string;
  email?: string;
  phone?: string;
  institutionName?: string;
  rating?: number;
  notes?: string;
  createdAt: string;
}

export interface Employee {
  id?: string;
  employeeId: string; // 工號
  name: string;       // 姓名
  department: string; // 部門
  title: string;      // 職稱
  email: string;      // mail
}
