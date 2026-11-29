
interface MoveButtonsProps {
  onMove: (direction: "up" | "down") => void;
  isFirst: boolean;
  isLast: boolean;
  disabled?: boolean;
}

export function MoveButtons({
  onMove,
  isFirst,
  isLast,
  disabled = false,
}: MoveButtonsProps) {
  return (
    <div className="admin-move-buttons">
      <button
        type="button"
        title="Переместить вверх"
        aria-label="Переместить вверх"
        disabled={disabled || isFirst}
        onClick={() => onMove("up")}
      >
        ↑
      </button>

      <button
        type="button"
        title="Переместить вниз"
        aria-label="Переместить вниз"
        disabled={disabled || isLast}
        onClick={() => onMove("down")}
      >
        ↓
      </button>
    </div>
  );
}
