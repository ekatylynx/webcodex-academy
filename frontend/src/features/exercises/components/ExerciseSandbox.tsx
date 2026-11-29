
import {
  SandpackProvider,
  SandpackLayout,
  SandpackCodeEditor,
  SandpackPreview,
  SandpackTests,
} from "@codesandbox/sandpack-react";

const starterFiles = {
  "/App.js": {
    code: `
import "./styles.css";

export default function App() {
  return (
    <button className="btn">
      Сохранить
    </button>
  );
}
`,
    readOnly: true,
  },

  "/styles.css": {
    code: `
.btn {
  /* Добавьте стили кнопки */
}
`,
    active: true,
  },

  // Открытые тесты — только для обучения.
  // Они НЕ являются защищённой проверкой.
  "/App.test.js": {
    code: `
import React from "react";
import { render, screen } from "@testing-library/react";
import App from "./App";

test("Кнопка отображается", () => {
  render(<App />);

  expect(
    screen.getByRole("button", {
      name: "Сохранить",
    })
  ).toBeTruthy();
});
`,
    hidden: true,
    readOnly: true,
  },
};

export function ExerciseSandbox() {
  return (
    <SandpackProvider
      template="react"
      files={starterFiles}
      customSetup={{
        dependencies: {
          "@testing-library/react": "^16.0.0",
        },
      }}
      options={{
        activeFile: "/styles.css",
        visibleFiles: ["/App.js", "/styles.css"],
      }}
    >
      <SandpackLayout>
        <SandpackCodeEditor
          showTabs
          showLineNumbers
          showInlineErrors
        />

        <SandpackPreview
          showOpenInCodeSandbox={false}
          showOpenNewtab={false}
        />
      </SandpackLayout>

      <SandpackTests />
    </SandpackProvider>
  );
}
