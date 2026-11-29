
export type Difficulty = 1 | 2 | 3;

export type QuestionType =
  | "single_choice"
  | "multiple_choice"
  | "true_false";

export type AttemptStatus =
  | "in_progress"
  | "completed"
  | "abandoned";

export interface QuizSummary {
  id: string;
  title: string;
  description: string | null;
  categoryId: string | null;
  difficulty: Difficulty;
}

export interface QuizOption {
  id: string;
  content: string;
  position: number;
}

export interface QuizQuestion {
  id: string; // question_versions.id
  type: QuestionType;
  content: string;
  difficulty: Difficulty;
  position: number;
  points: number;
  options: QuizOption[];
}

export interface QuizDetails extends QuizSummary {
  quizVersionId: string;
  versionNumber: number;
  passingScore: number;
  questions: QuizQuestion[];
}

export interface CreatedAttempt {
  id: string;
  quizId: string;
  quizVersionId: string;
  status: "in_progress";
  startedAt: string;
}

export interface SubmitAttemptBody {
  answers: Array<{
    questionVersionId: string;
    optionIds: string[];
  }>;
}

export interface SubmittedAttempt {
  id: string;
  score: number;
  maxScore: number;
  scorePercent: number;
  isPassed: boolean;
  completedAt: string;
}

export interface AttemptHistoryItem {
  id: string;
  quizId: string;
  quizTitle: string;
  quizVersionId: string;
  versionNumber: number;
  status: AttemptStatus;
  score: number | null;
  maxScore: number | null;
  scorePercent: number | null;
  isPassed: boolean | null;
  startedAt: string;
  completedAt: string | null;
}

export interface AttemptResultQuestion {
  questionVersionId: string;
  type: QuestionType;
  content: string;
  explanation: string | null;
  points: number;
  awardedPoints: number;
  isCorrect: boolean;

  options: Array<{
    id: string;
    content: string;
    isCorrect: boolean;
    selected: boolean;
  }>;
}

export interface AttemptResult extends AttemptHistoryItem {
  questions: AttemptResultQuestion[];
}

export const difficultyLabels: Record<Difficulty, string> = {
  1: "Начальный",
  2: "Средний",
  3: "Продвинутый",
};
