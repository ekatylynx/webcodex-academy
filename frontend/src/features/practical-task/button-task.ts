/**
 * Первый пример практического задания.
 * В будущем эти данные будут приходить из Fastify API.
 */
export interface CssCheckDefinition {
  id: string
  title: string
  selector: string
  property: string
  acceptedValues: readonly string[]
  hint: string
}

export interface PracticalTaskDefinition {
  id: string
  title: string
  track: string
  difficulty: string
  description: string
  requirements: readonly string[]
  starterApp: string
  starterCss: string
  checks: readonly CssCheckDefinition[]
}

export const buttonTask: PracticalTaskDefinition = {
  id: 'react-button-styles-v1',
  title: 'Стилизовать кнопку React',
  track: 'React · CSS',
  difficulty: 'Junior',
  description:
    'Компонент Button уже написан. Отредактируй только styles.css, чтобы получить оформление, заданное в требованиях. Изменения сразу появятся в предпросмотре.',
  requirements: [
    'Фон кнопки: #2563eb (синий).',
    'Цвет текста: #ffffff (белый).',
    'Скругление углов: 8px.',
    'При наведении фон меняется на #1d4ed8.',
  ],
  starterApp: `import React from "react";
import "./styles.css";

export default function App() {
  return (
    <main className="demo">
      <h2>Профиль сотрудника</h2>
      <p>Измени оформление кнопки через файл styles.css.</p>
      <button className="btn" type="button">
        Сохранить
      </button>
    </main>
  );
}
`,
  starterCss: `.demo {
  font-family: system-ui, sans-serif;
  max-width: 480px;
  margin: 48px auto;
  padding: 24px;
  color: #1f2937;
}

.btn {
  padding: 12px 20px;
  cursor: pointer;
  border: 0;
  /* Добавь фон, цвет текста и скругление. */
}

.btn:hover {
  /* Измени фон кнопки при наведении. */
}
`,
  checks: [
    {
      id: 'background',
      title: 'Синий фон кнопки',
      selector: '.btn',
      property: 'background-color',
      acceptedValues: ['#2563eb', 'rgb(37, 99, 235)'],
      hint: 'В .btn укажи background-color: #2563eb;',
    },
    {
      id: 'text',
      title: 'Белый текст',
      selector: '.btn',
      property: 'color',
      acceptedValues: ['#ffffff', '#fff', 'white', 'rgb(255, 255, 255)'],
      hint: 'В .btn укажи color: #ffffff;',
    },
    {
      id: 'radius',
      title: 'Скругление 8px',
      selector: '.btn',
      property: 'border-radius',
      acceptedValues: ['8px'],
      hint: 'В .btn укажи border-radius: 8px;',
    },
    {
      id: 'hover',
      title: 'Изменение фона при наведении',
      selector: '.btn:hover',
      property: 'background-color',
      acceptedValues: ['#1d4ed8', 'rgb(29, 78, 216)'],
      hint: 'В .btn:hover укажи background-color: #1d4ed8;',
    },
  ],
}
