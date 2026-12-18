import { statusLabel } from "@/lib/domain";

export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge ${status}`}>{statusLabel(status)}</span>;
}

export function InvoiceBadge({ invoiceNumber, paidDate }: { invoiceNumber: number | null; paidDate: string | null }) {
  if (paidDate) return <span className="badge paid">Maksettu</span>;
  if (invoiceNumber) return <span className="badge billed">Laskutettu #{invoiceNumber}</span>;
  return <span className="badge unbilled">Laskuttamatta</span>;
}

/** Lomakekenttä otsikolla. */
export function Field({
  label,
  name,
  defaultValue,
  type = "text",
  required,
  hint,
  placeholder,
  inputMode,
  step,
  list,
}: {
  label: string;
  name: string;
  defaultValue?: string | number | null;
  type?: string;
  required?: boolean;
  hint?: string;
  placeholder?: string;
  inputMode?: "decimal" | "numeric" | "text" | "email" | "tel";
  step?: string;
  list?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={name}>
        {label} {hint && <span className="hint">{hint}</span>}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        defaultValue={defaultValue ?? ""}
        required={required}
        placeholder={placeholder}
        inputMode={inputMode}
        step={step}
        list={list}
      />
    </div>
  );
}

export function TextArea({ label, name, defaultValue, rows = 3, hint }: { label: string; name: string; defaultValue?: string | null; rows?: number; hint?: string }) {
  return (
    <div className="field">
      <label htmlFor={name}>
        {label} {hint && <span className="hint">{hint}</span>}
      </label>
      <textarea id={name} name={name} defaultValue={defaultValue ?? ""} rows={rows} />
    </div>
  );
}

export function Select({
  label,
  name,
  options,
  defaultValue,
  required,
  emptyLabel,
}: {
  label: string;
  name: string;
  options: { value: string | number; label: string }[];
  defaultValue?: string | number | null;
  required?: boolean;
  emptyLabel?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <select id={name} name={name} defaultValue={defaultValue ?? ""} required={required}>
        {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
