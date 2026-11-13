export type UserRole = 'ADMIN' | 'MANAGER' | 'TEAM_LEAD' | 'RECRUITER' | 'SENIOR_RECRUITER' | 'HR_EXECUTIVE';

export type CandidateSource = 'REFERRAL' | 'DIRECT_APPLY' | 'LINKEDIN_SOURCED' | 'JOB_PORTAL' | 'CAMPUS_HIRE' | 'AGENCY' | 'INTERNAL_TRANSFER';

export type ThreadType = 'ACTIVE' | 'PASSIVE';

export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';

export type StageType = 'APPLIED' | 'SCREENING' | 'ONLINE_TEST' | 'INTERVIEW' | 'SELECTED' | 'REJECTED';

export type ProgressStatus = 'IN_PIPELINE' | 'CLEARED' | 'REJECTED' | 'ON_HOLD' | 'WITHDRAWN';

export type InterviewStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

export type JobStatus = 'SUCCESS' | 'FAILED';

export interface IJWTPayload {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  department: string;
  iat?: number;
}

export interface IUserRegistration {
  username: string;
  email: string;
  password: string;
  phone?: string;
  department?: string;
  role?: UserRole;
}

export interface IUserLogin {
  username: string;
  password: string;
}

export interface IUserProfile {
  id: string;
  username: string;
  email: string;
  phone?: string;
  role: UserRole;
  department?: string;
  isMember: boolean;
}

export interface IEducation {
  degree: string;
  institution: string;
  yearOfCompletion?: Date;
}

export interface IExperience {
  company: string;
  position: string;
  duration: string;
  skills?: string[];
  responsibilities?: string;
}

export interface IProject {
  title: string;
  description: string;
}

export interface ICandidateProfile {
  userId: string;
  threadType: ThreadType;
  source: CandidateSource;
  extractedData?: {
    skills: string[];
    experience: IExperience[];
    education: IEducation[];
  };
}

export interface IStageRecord {
  stage: string;
  startDate?: Date;
  endDate?: Date;
  feedback?: string;
  rating?: number;
  interviewerId?: string;
}

export interface IHiringProgress {
  candidateId: string;
  jobId: string;
  currentStage: StageType;
  status: ProgressStatus;
  stageRecords: IStageRecord[];
  rejectionReason?: string;
  holdReason?: string;
  recruiterId?: string;
}

export interface ITestResultDetail {
  questionId: string;
  candidateAnswer?: string;
  correctAnswer?: string;
  isCorrect: boolean;
  timeSpent?: number;
  marksObtained?: number;
}

export interface ITestResult {
  candidateId: string;
  interviewScheduleId: string;
  categoryId: string;
  totalQuestions: number;
  correctAnswers: number;
  incorrectAnswers: number;
  unattempted: number;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  passed: boolean;
  testDuration: number;
  details: ITestResultDetail[];
}

export interface IQuestion {
  categoryId: string;
  text: string;
  marks: number;
  difficultyLevel: DifficultyLevel;
  active: boolean;
  explanation?: string;
}

export interface IQuestionOption {
  questionId: string;
  optionLetter: 'A' | 'B' | 'C' | 'D';
  optionText: string;
  isCorrect: boolean;
}

export interface ITestCategory {
  name: string;
  description?: string;
  totalQuestions: number;
  passingPercentage: number;
}

export interface IInterviewSchedule {
  candidateId: string;
  testDate: Date;
  duration: number;
  interviewerName?: string;
  location?: string;
  meetingLink?: string;
  status: InterviewStatus;
  remarks?: string;
  testLink?: string;
}

export interface IJobDescription {
  title: string;
  description: string;
  originalDescription?: string;
  optimizedDescription?: string;
  status: JobStatus;
  aiScore?: number;
  skills?: string[];
  experience?: string;
  qualifications?: string;
  salary?: string;
  location?: string;
}

export interface IEmailTemplate {
  name: string;
  subject: string;
  htmlContent: string;
  placeholders?: string[];
  description?: string;
  createdBy?: string;
}

export interface ApiResponse<T = any> {
  message: string;
  data?: T;
  error?: string;
  status?: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
}
