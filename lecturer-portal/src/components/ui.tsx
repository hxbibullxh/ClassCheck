import { clsx } from "clsx";
import { AlertCircle, CheckCircle2, Info, Loader2, TriangleAlert } from "lucide-react";
import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="grid h-9 w-9 place-items-center rounded-[11px] bg-ink-900 text-white shadow-sm"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path d="M4 12.5 9 17.5 20 6.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {!compact && (
        <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink-950">
          ClassCheck
        </span>
      )}
    </span>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
  icon?: ReactNode;
};

export function Button({
  variant = "primary",
  loading = false,
  icon,
  className,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const styles = {
    primary:
      "bg-ink-900 text-white shadow-sm hover:bg-ink-800 active:bg-ink-950 disabled:bg-slate-300",
    secondary:
      "border border-line bg-white text-ink-900 shadow-sm hover:border-slate-300 hover:bg-mist disabled:text-slate-400",
    ghost: "text-ink-800 hover:bg-mist disabled:text-slate-400",
    danger:
      "border border-danger-600/20 bg-danger-50 text-danger-700 hover:bg-danger-100 disabled:opacity-60",
  }[variant];

  return (
    <button
      className={clsx(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:cursor-not-allowed",
        styles,
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : icon}
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  className,
  children,
  icon,
}: {
  href: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  className?: string;
  children: ReactNode;
  icon?: ReactNode;
}) {
  const styles = {
    primary: "bg-ink-900 text-white shadow-sm hover:bg-ink-800",
    secondary: "border border-line bg-white text-ink-900 shadow-sm hover:bg-mist",
    ghost: "text-ink-800 hover:bg-mist",
    danger: "border border-danger-600/20 bg-danger-50 text-danger-700 hover:bg-danger-100",
  }[variant];

  return (
    <Link
      href={href}
      className={clsx(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition",
        styles,
        className,
      )}
    >
      {icon}
      {children}
    </Link>
  );
}

export function Card({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <section className={clsx("card", className)}>{children}</section>;
}

export function StatusPill({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  const config =
    normalized === "open" || normalized === "present"
      ? { label: normalized === "open" ? "Open" : "Present", className: "bg-success-50 text-success-700 border-success-600/20" }
      : normalized === "closed"
        ? { label: "Closed", className: "bg-mist text-slate-600 border-line" }
        : normalized === "draft"
          ? { label: "Draft", className: "bg-warning-50 text-warning-700 border-warning-600/20" }
          : normalized === "late"
            ? { label: "Late", className: "bg-warning-50 text-warning-700 border-warning-600/20" }
            : normalized === "excused"
              ? { label: "Excused", className: "bg-accent-50 text-accent-700 border-accent-500/20" }
              : { label: "Absent", className: "bg-danger-50 text-danger-700 border-danger-600/20" };

  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        config.className,
      )}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {config.label}
    </span>
  );
}

type AlertProps = {
  tone?: "info" | "success" | "error" | "warning";
  title: string;
  children?: ReactNode;
  requestId?: string | null;
};

export function Alert({ tone = "info", title, children, requestId }: AlertProps) {
  const config = {
    info: { className: "border-accent-500/20 bg-accent-50 text-accent-700", Icon: Info },
    success: { className: "border-success-600/20 bg-success-50 text-success-700", Icon: CheckCircle2 },
    error: { className: "border-danger-600/20 bg-danger-50 text-danger-700", Icon: AlertCircle },
    warning: { className: "border-warning-600/20 bg-warning-50 text-warning-700", Icon: TriangleAlert },
  }[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={clsx("flex items-start gap-3 rounded-xl border px-3.5 py-3 text-sm", config.className)}
    >
      <config.Icon className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        {children && <div className="mt-1 leading-5 opacity-90">{children}</div>}
        {requestId && (
          <p className="mt-1.5 font-mono text-[11px] opacity-70">Request ID: {requestId}</p>
        )}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-mist/50 px-6 py-10 text-center">
      <p className="text-sm font-semibold text-ink-900">{title}</p>
      <p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-slate-500" role="status">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      {label}
    </span>
  );
}
