import { useState } from "react";
import { authClient } from "../client";
import { YandexIcon } from "../../ui/icons/yandexIcon";
import '../Auth.css'

interface LoginButtonProps {
  callbackURL?: string;
}

export function LoginButton({
  callbackURL = "/learn",
}: LoginButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  async function signIn() {
    setLoading(true);
    setError(false);

    try {
      const result = await authClient.signIn.social({
        provider: "yandex",
        callbackURL: callbackURL,
      });

      if (result.error) {
        setError(true);
        setLoading(false);
      }
    } catch {
      setError(true);
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        className="btn-signin"
        disabled={loading}
        onClick={() => void signIn()}
      >
        {loading
          ? <div className="signin-font">Подключение...</div>
          : <div className="btn-signin-text">
            <YandexIcon />
            <span className="signin-text signin-font">Войти</span>
          </div>}
      </button>

      {error && (
        <p role="alert">
          Не удалось начать авторизацию.
        </p>
      )}
    </div>
  );
}
