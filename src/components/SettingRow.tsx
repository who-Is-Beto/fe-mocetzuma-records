import { useId } from "react";

type Props = {
  title: string;
  description: string;
  /** null = still loading. */
  on: boolean | null;
  saving?: boolean;
  error?: string;
  onToggle: () => void;
};

/** Mi perfil: one preference with its switch. */
export function SettingRow({ title, description, on, saving = false, error, onToggle }: Props) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-navy/10 bg-white/90 p-4 shadow-card sm:p-5">
      <div className="min-w-0">
        <p id={id} className="font-semibold text-denim">{title}</p>
        <p className="mt-0.5 text-sm text-navy/70">{description}</p>
        {error && <p role="alert" className="mt-1 text-sm text-coral">{error}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on === true}
        aria-labelledby={id}
        disabled={on === null || saving}
        onClick={onToggle}
        className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange disabled:opacity-60 ${
          on ? "bg-orange" : "bg-navy/20"
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-block h-6 w-6 rounded-full bg-white shadow transition-transform duration-300 ${on ? "translate-x-7" : "translate-x-1"}`}
        />
      </button>
    </div>
  );
}
