import type { RecommendationCandidate } from './recommendation.rules.js'
import assert from 'node:assert/strict'

import test from 'node:test'
import {
  buildRecommendations,

} from './recommendation.rules.js'

const beginner: RecommendationCandidate = {
  quizId: 'quiz-beginner',
  quizTitle: 'JavaScript Beginner',
  categoryId: 'category-js',
  difficulty: 1,

  articleId: 'article-variables',
  articleTitle: 'Переменные',
  volumeSlug: 'javascript',
  articleCompleted: true,

  lastScorePercent: null,
}

const intermediate: RecommendationCandidate = {
  ...beginner,
  quizId: 'quiz-intermediate',
  quizTitle: 'JavaScript Intermediate',
  difficulty: 2,
  lastScorePercent: null,
}

test('Нет попыток: рекомендуем диагностику', () => {
  const result = buildRecommendations([beginner])

  assert.equal(result.length, 1)
  const [first] = result
  assert.ok(first)
  assert.equal(first.kind, 'diagnostic')
  assert.equal(
    first.targetHref,
    '/quizzes/quiz-beginner',
  )
})

test('Низкий результат: повторяем теорию', () => {
  const result = buildRecommendations([
    {
      ...beginner,
      lastScorePercent: 45,
    },
  ])

  const [first] = result
  assert.ok(first)
  assert.equal(first.kind, 'review')
  assert.equal(
    first.targetHref,
    '/learn/javascript/articles/article-variables',
  )
})

test('Средний результат: повторяем тест', () => {
  const result = buildRecommendations([
    {
      ...beginner,
      lastScorePercent: 72,
    },
  ])

  const [first] = result
  assert.ok(first)
  assert.equal(first.kind, 'practice')
  assert.equal(
    first.targetHref,
    '/quizzes/quiz-beginner',
  )
})

test('Высокий результат: повышаем сложность', () => {
  const result = buildRecommendations([
    {
      ...beginner,
      lastScorePercent: 95,
    },
    intermediate,
  ])

  const [first] = result
  assert.ok(first)
  assert.equal(first.kind, 'advance')
  assert.equal(
    first.targetHref,
    '/quizzes/quiz-intermediate',
  )
})

test('Без следующего уровня нет ложной рекомендации', () => {
  const result = buildRecommendations([
    {
      ...beginner,
      lastScorePercent: 95,
    },
  ])

  assert.deepEqual(result, [])
})

test('Не рекомендуем повышение в другой категории', () => {
  const result = buildRecommendations([
    {
      ...beginner,
      lastScorePercent: 95,
    },
    {
      ...intermediate,
      categoryId: 'category-react',
    },
  ])

  assert.equal(
    result.some(item => item.kind === 'advance'),
    false,
  )
})

test('Дубли связей не дублируют рекомендацию', () => {
  const result = buildRecommendations([
    {
      ...beginner,
      lastScorePercent: 40,
    },
    {
      ...beginner,
      articleId: 'article-operators',
      articleTitle: 'Операторы',
      articleCompleted: false,
      lastScorePercent: 40,
    },
  ])

  const [first] = result
  assert.ok(first)
  assert.equal(result.length, 1)
  assert.equal(first.kind, 'review')
})
