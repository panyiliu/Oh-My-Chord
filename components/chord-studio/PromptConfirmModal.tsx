"use client";

type PromptConfirmModalProps = {
  open: boolean;
  title: string;
  description?: string;
  mode: "prompt" | "confirm";
  value?: string;
  placeholder?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  onValueChange?: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
};

export function PromptConfirmModal({
  open,
  title,
  description,
  mode,
  value = "",
  placeholder,
  confirmText = "确认",
  cancelText = "取消",
  destructive = false,
  onValueChange,
  onConfirm,
  onCancel,
}: PromptConfirmModalProps) {
  if (!open) return null;
  const confirmClass = destructive
    ? "bg-red-600 hover:bg-red-500"
    : "bg-[var(--accent)] hover:bg-[var(--accent-dim)]";
  return (
    <div
      className="chord-studio-no-print fixed inset-0 z-[60] flex items-center justify-center bg-stone-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="cs-panel w-full max-w-md rounded-2xl bg-[var(--surface)] p-4 shadow-2xl">
        <h3 className="text-base font-semibold text-[var(--ink)]">{title}</h3>
        {description ? (
          <p className="mt-1 text-sm text-[var(--muted)]">{description}</p>
        ) : null}
        {mode === "prompt" ? (
          <input
            type="text"
            value={value}
            onChange={(e) => onValueChange?.(e.target.value)}
            placeholder={placeholder}
            className="cs-control mt-3 w-full text-sm text-stone-900"
          />
        ) : null}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="cs-control h-auto rounded-xl bg-white px-4 py-2 text-sm text-stone-800 hover:bg-stone-100"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`cs-control h-auto rounded-xl px-4 py-2 text-sm font-medium text-white ${confirmClass}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
