
import { useState } from "react";
import { useNavigate } from "react-router";

import type { SyntheticEvent } from "react";

import "./SearchForm.css";

interface SearchFormProps {
  initialQuery?: string;
}

export function SearchForm({
  initialQuery = "",
}: SearchFormProps) {
  const navigate = useNavigate();

  const [value, setValue] = useState(initialQuery);

  function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();

    const query = value.trim();

    if (!query) {
      return;
    }

    // URL содержит запрос, поэтому страницу
    // можно обновить или отправить ссылку другому.
    navigate(
      `/search?q=${encodeURIComponent(query)}`,
    );
  }

  return (
    <form
      role="search"
      className="site-search-form"
      onSubmit={handleSubmit}
    >
      <div className="searchform-input-container">
        <input
          type="search"
          aria-label="Поиск"
          placeholder="Поиск"
          autoComplete="off"
          maxLength={120}
          required
          className="searchform-input"
          value={value}
          onChange={(event) =>
            setValue(event.target.value)
          }
        />
      </div>

      <div className="searchform-button-container">
        <button
          type="submit"
          className="searchform-button"
        >
          Найти
        </button>
      </div>

    </form>
  );
}
