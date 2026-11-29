import { DataSource } from 'typeorm'
import { env } from '../config/env.js'

import { Article } from '../modules/catalog/entities/article.entity.js'

import { Chapter } from '../modules/catalog/entities/chapter.entity.js'
import { Section } from '../modules/catalog/entities/section.entity.js'
import { Volume } from '../modules/catalog/entities/volume.entity.js'
import { FavoriteArticle } from '../modules/favorites/entities/favorite-article.entity.js'
import { FavoriteQuiz } from '../modules/favorites/entities/favorite-quiz.entity.js'
import { ArticleProgress } from '../modules/progress/entities/article-progress.entity.js'
import {
  AnswerOptionVersion,
  ArticleQuiz,
  AttemptAnswer,
  AttemptAnswerOption,
  Question,
  QuestionVersion,
  Quiz,
  QuizAttempt,
  QuizCategory,
  QuizVersion,
  QuizVersionQuestion,
} from '../modules/quizzes/index.js'
import { User } from '../modules/user/entities/user.entity.js'

import 'reflect-metadata'

export const AppDataSource = new DataSource({
  type: 'postgres',
  url: env.DATABASE_URL,

  synchronize: false,
  logging: env.NODE_ENV === 'development'
    ? ['error', 'warn']
    : ['error'],

  entities: [
    Volume,
    Section,
    Chapter,
    Article,
    User,
    ArticleProgress,
    FavoriteArticle,
    FavoriteQuiz,
    AnswerOptionVersion,
    ArticleQuiz,
    Question,
    QuestionVersion,
    Quiz,
    QuizCategory,
    QuizVersion,
    QuizVersionQuestion,
    AttemptAnswer,
    AttemptAnswerOption,
    QuizAttempt,
  ],

  migrations: [],
})
