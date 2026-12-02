export interface LessonQuizQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
}

export interface LessonQuizData {
  passingPct: number;
  timeLimitMins: number;
  questions: LessonQuizQuestion[];
}

export interface LessonItem {
  id: string;
  title: string;
  lessonType?: "video" | "article" | "pdf" | "quiz";
  duration: string;
  durationSeconds: number;
  isFreePreview?: boolean;
  completed?: boolean;
  muxPlaybackId?: string;
  summary: string;
  quizData?: LessonQuizData;
  resources: { label: string; type: string }[];
}

export interface ModuleItem {
  id: string;
  title: string;
  lessons: LessonItem[];
}

export interface CourseItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  instructor: string;
  price: number;
  students: number;
  status: "Published" | "Draft";
  progress: number;
  totalDuration: string;
  updatedAt: string;
  modules: ModuleItem[];
}
