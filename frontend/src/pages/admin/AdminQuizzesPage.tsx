
import { useState, type SyntheticEvent } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Link } from "react-router";
import './index.css';

type QuestionType =
  | "single_choice"
  | "multiple_choice"
  | "true_false";

type Difficulty = 1 | 2 | 3;

interface OptionDraft {
  key: string;
  content: string;
  isCorrect: boolean;
}

interface QuestionDraft {
  key: string;
  type: QuestionType;
  content: string;
  explanation: string;
  points: number;
  options: OptionDraft[];
}

interface Category {
  id: string;
  name: string;
}

interface Article {
  id: string;
  title: string;
}

function makeOption(
  content = "",
  isCorrect = false,
): OptionDraft {
  return {
    key: crypto.randomUUID(),
    content,
    isCorrect,
  };
}

function makeQuestion(): QuestionDraft {
  return {
    key: crypto.randomUUID(),
    type: "single_choice",
    content: "",
    explanation: "",
    points: 1,
    options: [
      makeOption("", true),
      makeOption(),
      makeOption(),
    ],
  };
}

async function adminGet<T>(path: string): Promise<T> {
  const response = await fetch(`/api/admin${path}`);

  if (!response.ok) {
    throw new Error(await response.text());
  }

  return response.json() as Promise<T>;
}

export function AdminQuizzesPage() {
  const client = useQueryClient();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>(1);
  const [categoryId, setCategoryId] = useState("");
  const [passingScore, setPassingScore] = useState(70);
  const [articleIds, setArticleIds] = useState<string[]>([]);
  const [questions, setQuestions] = useState<QuestionDraft[]>([
    makeQuestion(),
  ]);

  const [categoryName, setCategoryName] = useState("");
  const [categorySlug, setCategorySlug] = useState("");

  const categories = useQuery({
    queryKey: ["admin", "quiz-categories"],
    queryFn: () =>
      adminGet<Category[]>("/quiz-categories"),
  });

  const articles = useQuery({
    queryKey: ["admin", "articles"],
    queryFn: () =>
      adminGet<Article[]>("/articles"),
  });

  function updateQuestion(
    key: string,
    update: (question: QuestionDraft) => QuestionDraft,
  ) {
    setQuestions((previous) =>
      previous.map((question) =>
        question.key === key ? update(question) : question,
      ),
    );
  }

  function changeType(
    question: QuestionDraft,
    type: QuestionType,
  ) {
    updateQuestion(question.key, (current) => ({
      ...current,
      type,
      options:
        type === "true_false"
          ? [
              makeOption("Верно", true),
              makeOption("Неверно", false),
            ]
          : [
              makeOption("", true),
              makeOption("", type === "multiple_choice"),
              makeOption(),
            ],
    }));
  }

  function toggleCorrect(
    question: QuestionDraft,
    optionKey: string,
  ) {
    updateQuestion(question.key, (current) => ({
      ...current,
      options: current.options.map((option) => ({
        ...option,
        isCorrect:
          current.type === "multiple_choice"
            ? option.key === optionKey
              ? !option.isCorrect
              : option.isCorrect
            : option.key === optionKey,
      })),
    }));
  }

  const createCategory = useMutation({
    mutationFn: async () => {
      const response = await fetch(
        "/api/admin/quiz-categories",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slug: categorySlug,
            name: categoryName,
          }),
        },
      );

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json() as Promise<{ id: string }>;
    },

    onSuccess: async (category) => {
      setCategoryId(category.id);
      setCategoryName("");
      setCategorySlug("");

      await client.invalidateQueries({
        queryKey: ["admin", "quiz-categories"],
      });
    },
  });

  const createQuiz = useMutation({
    mutationFn: async () => {
      const payload = {
        title,
        description,
        categoryId: categoryId || null,
        difficulty,
        passingScore,
        articleIds,
        questions: questions.map((question) => ({
          type: question.type,
          content: question.content,
          explanation: question.explanation,
          points: question.points,
          options: question.options.map((option) => ({
            content: option.content,
            isCorrect: option.isCorrect,
          })),
        })),
      };

      const response = await fetch("/api/admin/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      return response.json() as Promise<{
        id: string;
        quizVersionId: string;
      }>;
    },

    onSuccess: async () => {
      await client.invalidateQueries({
        queryKey: ["quizzes"],
      });
    },
  });

  function handleSave(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    createQuiz.mutate();
  }

  return (
    <section>
      <h2>Конструктор тестов</h2>

      <div className="admin-category-panel">
        <h3>Добавить категорию тестов</h3>

        <form
          className="admin-form-row"
          onSubmit={(event) => {
            event.preventDefault();
            createCategory.mutate();
          }}
        >
          <input
            required
            placeholder="Название категории"
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
          />

          <input
            required
            placeholder="javascript-basics"
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={categorySlug}
            onChange={(e) => setCategorySlug(e.target.value)}
          />

          <button disabled={createCategory.isPending}>
            Создать категорию
          </button>
        </form>

        {createCategory.isError && (
          <p role="alert">{createCategory.error.message}</p>
        )}
      </div>

      <form onSubmit={handleSave} className="admin-form">
        <label>
          Название теста
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <label>
          Описание
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>

        <div className="admin-form-row">
          <label>
            Категория
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Без категории</option>
              {categories.data?.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Сложность
            <select
              value={difficulty}
              onChange={(e) =>
                setDifficulty(
                  Number(e.target.value) as Difficulty,
                )
              }
            >
              <option value={1}>Beginner</option>
              <option value={2}>Intermediate</option>
              <option value={3}>Advanced</option>
            </select>
          </label>

          <label>
            Проходной балл, %
            <input
              type="number"
              min={0}
              max={100}
              value={passingScore}
              onChange={(e) =>
                setPassingScore(Number(e.target.value))
              }
            />
          </label>
        </div>

        <fieldset className="admin-fieldset">
          <legend>Связать со статьями</legend>

          {articles.data?.map((article) => (
            <label key={article.id} className="admin-checkbox">
              <input
                type="checkbox"
                checked={articleIds.includes(article.id)}
                onChange={(event) => {
                  setArticleIds((previous) =>
                    event.target.checked
                      ? [...previous, article.id]
                      : previous.filter((id) => id !== article.id),
                  );
                }}
              />

              {article.title}
            </label>
          ))}
        </fieldset>

        {questions.map((question, index) => (
          <fieldset key={question.key} className="admin-fieldset">
            <legend>Вопрос {index + 1}</legend>

            <label>
              Тип вопроса
              <select
                value={question.type}
                onChange={(e) =>
                  changeType(
                    question,
                    e.target.value as QuestionType,
                  )
                }
              >
                <option value="single_choice">
                  Один правильный ответ
                </option>
                <option value="multiple_choice">
                  Несколько правильных ответов
                </option>
                <option value="true_false">
                  Верно / Неверно
                </option>
              </select>
            </label>

            <label>
              Формулировка (Markdown)
              <textarea
                rows={4}
                required
                value={question.content}
                onChange={(e) =>
                  updateQuestion(question.key, (q) => ({
                    ...q,
                    content: e.target.value,
                  }))
                }
              />
            </label>

            <div className="admin-options">
              {question.options.map((option) => (
                <div key={option.key} className="admin-option-row">
                  <input
                    type={
                      question.type === "multiple_choice"
                        ? "checkbox"
                        : "radio"
                    }
                    name={`correct-${question.key}`}
                    checked={option.isCorrect}
                    onChange={() =>
                      toggleCorrect(question, option.key)
                    }
                    title="Правильный вариант"
                  />

                  <input
                    required
                    value={option.content}
                    placeholder="Текст варианта ответа"
                    onChange={(e) =>
                      updateQuestion(question.key, (q) => ({
                        ...q,
                        options: q.options.map((item) =>
                          item.key === option.key
                            ? { ...item, content: e.target.value }
                            : item,
                        ),
                      }))
                    }
                  />

                  {question.type !== "true_false" &&
                    question.options.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          updateQuestion(question.key, (q) => ({
                            ...q,
                            options: q.options.filter(
                              (item) => item.key !== option.key,
                            ),
                          }))
                        }
                      >
                        ×
                      </button>
                    )}
                </div>
              ))}
            </div>

            {question.type !== "true_false" &&
              question.options.length < 8 && (
                <button
                  type="button"
                  onClick={() =>
                    updateQuestion(question.key, (q) => ({
                      ...q,
                      options: [...q.options, makeOption()],
                    }))
                  }
                >
                  + Вариант ответа
                </button>
              )}

            <label>
              Объяснение правильного ответа
              <textarea
                value={question.explanation}
                onChange={(e) =>
                  updateQuestion(question.key, (q) => ({
                    ...q,
                    explanation: e.target.value,
                  }))
                }
              />
            </label>

            <label>
              Баллы
              <input
                type="number"
                min={0.01}
                max={100}
                step={0.01}
                value={question.points}
                onChange={(e) =>
                  updateQuestion(question.key, (q) => ({
                    ...q,
                    points: Number(e.target.value),
                  }))
                }
              />
            </label>

            {questions.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setQuestions((previous) =>
                    previous.filter(
                      (item) => item.key !== question.key,
                    ),
                  )
                }
              >
                Удалить вопрос
              </button>
            )}
          </fieldset>
        ))}

        <button
          type="button"
          disabled={questions.length >= 30}
          onClick={() =>
            setQuestions((previous) => [
              ...previous,
              makeQuestion(),
            ])
          }
        >
          + Добавить вопрос
        </button>

        <button
          type="submit"
          disabled={createQuiz.isPending}
        >
          {createQuiz.isPending
            ? "Публикация..."
            : "Создать и опубликовать тест"}
        </button>
      </form>

      {createQuiz.isError && (
        <p role="alert">
          Не удалось создать тест: {createQuiz.error.message}
        </p>
      )}

      {createQuiz.isSuccess && (
        <div role="status">
          <p>Тест успешно опубликован.</p>

          <Link to={`/quizzes/${createQuiz.data.id}`}>
            Открыть тест →
          </Link>
        </div>
      )}
    </section>
  );
}
