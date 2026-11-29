/** Server-owned task definition: never accept criteria or locked files from the client. */
export const buttonStylesTask = {
  id: 'react-button-styles',
  version: 1,
  title: 'Стилизовать кнопку React',
  track: 'React · CSS',
  difficulty: 'Junior',
  description:
    // eslint-disable-next-line style/operator-linebreak
    'В компоненте уже есть кнопка «Сохранить». Измени styles.css, чтобы выполнить требования. ' +
    'Можно запускать предпросмотр и задавать вопросы ИИ. Зачёт ставится только после серверной проверки.',
  requirements: [
    'Цвет фона кнопки: #2563eb.',
    'Цвет текста: белый (#ffffff).',
    'Скругление: 8px.',
    'При наведении фон меняется на #1d4ed8.',
  ],
  editableFile: '/styles.css',
  files: {
    '/App.js': {
      code: `import React from 'react';
import './styles.css';

export default function App() {
  return (
    <main className="demo">
      <h2>Профиль сотрудника</h2>
      <p>Оформи кнопку через styles.css.</p>
      <button className="btn" type="button">Сохранить</button>
    </main>
  );
}
`,
      readOnly: true,
    },
    '/styles.css': {
      code: `.demo {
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
  /* Добавь background-color, color и border-radius */
}

.btn:hover {
  /* Добавь цвет фона при наведении */
}
`,
      readOnly: false,
    },
  },
} as const
