
import { useEffect, useState } from "react";
import { codeToHtml } from "shiki";
import './CodeBlock.css';

interface CodeBlockProps {
  code: string;
  language?: string;
}

const supportedLanguages: Record<string, string> = {
  js: "javascript",
  javascript: "javascript",
  jsx: "jsx",
  ts: "typescript",
  typescript: "typescript",
  tsx: "tsx",
  html: "html",
  css: "css",
  json: "json",
  bash: "bash",
  shell: "bash",
  sql: "sql",
  text: "text",
};

export function CodeBlock({
  code,
  language = "text",
}: CodeBlockProps) {
  const [html, setHtml] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const lang = supportedLanguages[language] ?? "text";

  useEffect(() => {
    let cancelled = false;

    async function highlight() {
      setHtml(null);

      try {
        const result = await codeToHtml(code, {
          lang,
          themes: {
            light: 'catppuccin-latte',
            dark: 'github-dark',
          },
          defaultColor: false,
        });

        if (!cancelled) {
          setHtml(result);
        }
      } catch {
        // Если подсветка недоступна,
        // оставляем обычный блок кода.
        if (!cancelled) {
          setHtml(null);
        }
      }
    }

    void highlight();

    return () => {
      cancelled = true;
    };
  }, [code, lang]);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="code-block">
      <div className="code-toolbar">
        <span className="code-lang">{lang}</span>

        <button
          type="button"
          className="btn-copy"
          onClick={() => void copyCode()}
        >
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>

      {html ? (
        <div
          className="code-highlight"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <pre>
          <code>{code}</code>
        </pre>
      )}
    </div>
  );
}
