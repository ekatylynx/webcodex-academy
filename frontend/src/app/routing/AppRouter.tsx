import { Navigate, Route, Routes } from 'react-router';
import {
  ArticlePage,
  CatalogPage,
  VolumePage,
  FavoritesPage,
  NotFoundPage,
  QuizCatalogPage,
  QuizDetailsPage,
  QuizAttemptPage,
  QuizResultPage,
  QuizHistoryPage,
  MyProgressPage,
  AdminArticlesPage,
  AdminCatalogPage,
  AdminQuizzesPage,
  AdminLayout,
  SearchPage
} from '@/pages'
import { OnboardingGate, OnboardingPage } from '@/features/onboarding';
import { BEGINNER_GUIDE_GRADES, GradeGate } from '@/features/grade-access';
import { BeginnerGuidePage } from '@/pages/guide/ui/BeginnerGuidePage';
import { RoadmapPage } from '@/pages/roadmap/ui/RoadmapPage';
import { PracticalTaskRoute } from '@/features/practical-task/PracticalTaskRoute';

export function AppRouter() {
  return (
    <Routes>
      {/* MAIN ROUTES */}
      <Route element={<OnboardingGate />}>
        <Route
          path="/onboarding"
          element={<OnboardingPage />}
        />

        <Route path="/" element={<Navigate to="/learn" replace />} />

        <Route path="/learn" element={<CatalogPage />} />
        <Route path="/learn/:volumeSlug" element={<VolumePage />} />
        <Route path="/learn/:volumeSlug/articles/:articleId" element={<ArticlePage />} />
        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="/roadmap" element={<RoadmapPage />} />

        <Route path="/practice/react/button-styles" element={<PracticalTaskRoute />} />

        <Route path="/search" element={<SearchPage />} />

        <Route path="/quizzes" element={<QuizCatalogPage />} />
        <Route path="/quizzes/:quizId" element={<QuizDetailsPage />} />
        <Route path="/quiz-attempts/:attemptId" element={<QuizAttemptPage />} />
        <Route path="/quiz-attempts/:attemptId/result" element={<QuizResultPage />} />
        <Route path="/my/quiz-attempts" element={<QuizHistoryPage />} />

        <Route path="/my/progress" element={<MyProgressPage />} />

        {/* СПЕЦИАЛЬНЫЕ РОУТЫ */}
        <Route
          element={
            <GradeGate
              allowedGrades={BEGINNER_GUIDE_GRADES}
            />
          }
        >
          <Route
            path="/learn/getting-started"
            element={<BeginnerGuidePage />}
          />
        </Route>
      </Route>

      {/* ADMIN ROUTES */}
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="catalog" replace />} />
        <Route path="catalog" element={<AdminCatalogPage />} />
        <Route path="articles" element={<AdminArticlesPage />} />
        <Route path="quizzes" element={<AdminQuizzesPage />} />
      </Route>


      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

