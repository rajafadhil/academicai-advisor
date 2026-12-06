// types/academic.ts

export type NodeStatus = "COMPLETED" | "CURRENT" | "RECOMMENDED" | "UNTAKEN";
export type UserRole = "MAHASISWA" | "ADMIN";
export type ValidationStatus = "PENDING" | "APPROVED" | "REVISED";

export interface Prerequisite {
  code: string;
  name: string;
  isFulfilled: boolean;
}

export interface RecommendationItem {
  courseCode: string;
  courseName: string;
  credits: number;
  semester: number;
  confidenceScore: number; // 0 - 100
  confidence?: number;     // 0 - 1
  reasons: string[];
  careerBenefit: string;
  prerequisites: Prerequisite[];
  syllabusSnippet?: string;
}

export interface CourseNode {
  id?: number;
  code: string;
  name: string;
  credits: number;
  semester: number;
  status: NodeStatus;
  grade?: string;
  prerequisites: string[];
  aiReason?: string;
  category?: string;
  description?: string;
}

export interface AuthUser {
  id: number;
  nama: string;
  nim: string;
  email: string;
  jurusan: string;
  semester: number;
  ipk: number;
  minatKarir: string;
  dosenWali: string;
  targetSks: number;
  role: UserRole;
  createdAt?: string;
  updatedAt?: string;
}

export interface StudentEnrollment {
  id: number;
  status: "COMPLETED" | "CURRENT";
  grade?: string | null;
  course: {
    kodeMk: string;
    namaMk: string;
    sks: number;
  };
}

export interface StudentProfile extends AuthUser {
  completedCredits: number;
  totalConsultations: number;
  enrollments?: StudentEnrollment[];
}

export interface StudyPathSummary {
  completedCredits: number;
  currentCredits: number;
  targetCredits: number;
  progressPercent: number;
  totalCourses: number;
  completedCourses: number;
  recommendedCourses: number;
}

export interface CourseRecord {
  id: number;
  kodeMk: string;
  namaMk: string;
  sks: number;
  kategori: string;
  semesterIdeal: number;
  deskripsi: string;
  silabus: string;
  prerequisites: Array<{
    id: number;
    kodeMk: string;
    namaMk: string;
  }>;
}

export interface ConsultationHistoryItem {
  id: string | number;
  code?: string;
  date: string;
  question: string;
  responsePreview: string;
  status: ValidationStatus;
  confidenceScore?: number;
  dosenNotes?: string;
  dosenName?: string;
  responseTimeMs?: number | null;
  studyPathImpact?: string;
  recommendations: RecommendationItem[];
  student?: {
    id: number;
    nama: string;
    nim: string;
    email?: string;
    semester?: number;
    ipk?: number;
    minatKarir?: string;
  };
}

export interface AdminConsultationItem {
  id: number;
  studentId: number;
  courseId?: number | null;
  pertanyaan: string;
  aiRecommendation: string;
  aiReasoning?: {
    mode?: string;
    recommendations?: RecommendationItem[];
    general_advice?: string;
    study_path_impact?: string;
  };
  confidenceScore: number;
  statusValidasi: ValidationStatus;
  catatanRevisi?: string | null;
  validatedBy?: string | null;
  responseTimeMs?: number | null;
  createdAt: string;
  updatedAt: string;
  student: {
    id: number;
    nama: string;
    nim: string;
    email?: string;
    semester?: number;
    ipk?: number;
    minatKarir?: string;
  };
  course?: {
    id: number;
    kodeMk: string;
    namaMk: string;
    sks?: number;
  } | null;
}

export interface CareerDistributionItem {
  title: string;
  count: number;
  percentage: number;
}

export interface AdminDashboardStats {
  totalStudents: number;
  totalCourses: number;
  totalConsultations: number;
  pendingCount: number;
  approvedCount: number;
  revisedCount: number;
  approvalRate: number;
  avgResponseTimeMs: number;
  careerDistribution: CareerDistributionItem[];
}
