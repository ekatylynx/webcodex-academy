
import { useTheme } from "@/shared/lib/theme";

import './ThemeSelect.css';

export function ThemeSelect() {
  const { preference, setPreference } = useTheme();

  const isDark = preference === "dark";

  function toggleTheme() {
    setPreference(isDark ? "light" : "dark");
  }

  const label = isDark
    ? "Включить светлую тему"
    : "Включить тёмную тему";

  return (
    <button
      type="button"
      className="theme-button"
      data-theme={preference}
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    >
      {/* Луна */}
      <svg
        className={`${"theme-icon"} ${"theme-moon"}`}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20.9 13.1A9 9 0 0 1 10.9 3.1a9 9 0 1 0 10 10Z" />
      </svg>

      {/* Солнце */}
      <svg
        className={`${"theme-icon"} ${"theme-sun"}`}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" />

        <path
          d="
            M12 2v2
            m0 16v2
            M4.93 4.93l1.42 1.42
            m11.3 11.3 1.42 1.42
            M2 12h2
            m16 0h2
            M4.93 19.07l1.42-1.42
            m11.3-11.3 1.42-1.42
          "
        />
      </svg>
    </button>
  );
}
