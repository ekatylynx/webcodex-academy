export type Difficulty = 1 | 2 | 3

export type RecommendationKind
  = | 'review'
    | 'practice'
    | 'advance'
    | 'diagnostic'

export interface RecommendationCandidate {
  quizId: string
  quizTitle: string
  categoryId: string | null
  difficulty: Difficulty

  articleId: string
  articleTitle: string
  volumeSlug: string
  articleCompleted: boolean

  lastScorePercent: number | null
}

export interface LearningRecommendation {
  id: string
  kind: RecommendationKind
  title: string
  reason: string
  lastScorePercent: number | null
  targetHref: string
  actionLabel: string
}

const LOW_THRESHOLD = 60
const HIGH_THRESHOLD = 85
const MAX_RECOMMENDATIONS = 5

export function buildRecommendations(
  candidates: RecommendationCandidate[],
): LearningRecommendation[] {
  // Один тест может быть связан с несколькими статьями.
  // Для повторения предпочитаем ранее изученную статью.
  const byQuiz = new Map<string, RecommendationCandidate>()

  for (const candidate of candidates) {
    const existing = byQuiz.get(candidate.quizId)

    if (
      !existing
      || (!existing.articleCompleted && candidate.articleCompleted)
    ) {
      byQuiz.set(candidate.quizId, candidate)
    }
  }

  const quizzes = [...byQuiz.values()].sort(
    (a, b) =>
      a.difficulty - b.difficulty
      || a.quizTitle.localeCompare(b.quizTitle, 'ru')
      || a.quizId.localeCompare(b.quizId),
  )

  const recommendations: LearningRecommendation[] = []
  const usedTargets = new Set<string>()

  function add(recommendation: LearningRecommendation): void {
    if (usedTargets.has(recommendation.targetHref)) {
      return
    }

    usedTargets.add(recommendation.targetHref)
    recommendations.push(recommendation)
  }

  const completed = quizzes.filter(
    quiz => quiz.lastScorePercent !== null,
  )

  // 1. Низкие результаты: повторение теории.
  for (const quiz of completed) {
    const score = quiz.lastScorePercent!

    if (score >= LOW_THRESHOLD)
      continue

    add({
      id: `review-${quiz.quizId}`,
      kind: 'review',
      title: `Повторите: ${quiz.articleTitle}`,
      reason:
        `Последний результат теста «${quiz.quizTitle}» — `
        + `${score}%. Рекомендуется вернуться к теории.`,
      lastScorePercent: score,
      targetHref:
        `/learn/${quiz.volumeSlug}/articles/${quiz.articleId}`,
      actionLabel: 'Повторить материал',
    })
  }

  // 2. Средние результаты: дополнительная практика.
  for (const quiz of completed) {
    const score = quiz.lastScorePercent!

    if (score < LOW_THRESHOLD || score >= HIGH_THRESHOLD) {
      continue
    }

    add({
      id: `practice-${quiz.quizId}`,
      kind: 'practice',
      title: `Закрепите знания: ${quiz.quizTitle}`,
      reason:
        `Последний результат — ${score}%. `
        + 'Повторное прохождение поможет закрепить материал.',
      lastScorePercent: score,
      targetHref: `/quizzes/${quiz.quizId}`,
      actionLabel: 'Пройти тест повторно',
    })
  }

  // 3. Высокие результаты: тест следующего уровня.
  for (const quiz of completed) {
    const score = quiz.lastScorePercent!

    if (score < HIGH_THRESHOLD || !quiz.categoryId) {
      continue
    }

    const next = quizzes
      .filter(
        candidate =>
          candidate.quizId !== quiz.quizId
          && candidate.categoryId === quiz.categoryId
          && candidate.difficulty === quiz.difficulty + 1
          && (
            candidate.lastScorePercent === null
            || candidate.lastScorePercent < HIGH_THRESHOLD
          ),
      )
      .sort((a, b) => {
        if (a.lastScorePercent === null
          && b.lastScorePercent !== null) {
          return -1
        }

        if (a.lastScorePercent !== null
          && b.lastScorePercent === null) {
          return 1
        }

        return (
          (a.lastScorePercent ?? 0)
          - (b.lastScorePercent ?? 0)
        ) || a.quizTitle.localeCompare(b.quizTitle, 'ru')
      })[0]

    if (!next)
      continue

    add({
      id: `advance-${quiz.quizId}-${next.quizId}`,
      kind: 'advance',
      title: `Повышаем сложность: ${next.quizTitle}`,
      reason:
        `Результат теста «${quiz.quizTitle}» — ${score}%. `
        + 'Можно попробовать следующий уровень.',
      lastScorePercent: score,
      targetHref: `/quizzes/${next.quizId}`,
      actionLabel: 'Перейти к сложному тесту',
    })
  }

  // 4. Для тестов без результатов — начальная диагностика.
  for (const quiz of quizzes) {
    if (
      quiz.lastScorePercent !== null
      || quiz.difficulty !== 1
    ) {
      continue
    }

    add({
      id: `diagnostic-${quiz.quizId}`,
      kind: 'diagnostic',
      title: `Проверьте знания: ${quiz.quizTitle}`,
      reason:
        'Вы ещё не завершали этот тест. '
        + 'Пройдите его, чтобы получить рекомендации по теме.',
      lastScorePercent: null,
      targetHref: `/quizzes/${quiz.quizId}`,
      actionLabel: 'Начать тестирование',
    })
  }

  return recommendations.slice(0, MAX_RECOMMENDATIONS)
}
