import { ArticleMarkdown } from "@/shared/ui/markdown";
import type { QuizQuestion } from "./types";

interface QuestionCardProps {
  question: QuizQuestion;
  index: number;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}

export function QuestionCard({
  question,
  index,
  selectedIds,
  onChange,
  disabled = false,
}: QuestionCardProps) {
  const isMultiple = question.type === "multiple_choice";

  function handleOptionChange(
    optionId: string,
    checked: boolean,
  ) {
    if (!isMultiple) {
      onChange([optionId]);
      return;
    }

    if (checked) {
      onChange([...selectedIds, optionId]);
    } else {
      onChange(
        selectedIds.filter((id) => id !== optionId),
      );
    }
  }

  return (
    <fieldset className="quiz-question" disabled={disabled}>
      <legend>
        Вопрос {index + 1} · {question.points} балл.
      </legend>

      <div className="quiz-question-content">
        <ArticleMarkdown content={question.content} />
      </div>

      <p className="muted">
        {isMultiple
          ? "Выберите все правильные ответы."
          : "Выберите один правильный ответ."}
      </p>

      <div className="quiz-options">
        {question.options.map((option) => {
          const checked = selectedIds.includes(option.id);

          return (
            <label
              key={option.id}
              className={
                checked
                  ? "quiz-option quiz-option-selected"
                  : "quiz-option"
              }
            >
              <input
                type={isMultiple ? "checkbox" : "radio"}
                name={`question-${question.id}`}
                value={option.id}
                checked={checked}
                onChange={(event) => {
                  handleOptionChange(
                    option.id,
                    event.currentTarget.checked,
                  );
                }}
              />

              <span>{option.content}</span>
            </label>
          );
        })}
      </div>

      {selectedIds.length > 0 && (
        <button
          type="button"
          className="quiz-clear-button"
          onClick={() => onChange([])}
        >
          Очистить ответ
        </button>
      )}
    </fieldset>
  );
}
