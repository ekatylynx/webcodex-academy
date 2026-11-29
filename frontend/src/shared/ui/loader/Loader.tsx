import "./loader.css";

interface LoaderProps {
  size?: "sm" | "md" | "lg";
  label?: string;
  showLabel?: boolean;
  centered?: boolean;
}

export function Loader({
  size = "md",
  label = "Загрузка…",
  showLabel = true,
  centered = false,
}: LoaderProps) {
  return (
    <div
      className="loader"
      data-size={size}
      data-centered={centered}
      role="status"
      aria-live="polite"
    >
      <span className="loader-spinner" aria-hidden="true" />

      <span
        className={
          showLabel ? "loader-label" : "loader-label-hidden"
        }
      >
        {label}
      </span>
    </div>
  );
}
