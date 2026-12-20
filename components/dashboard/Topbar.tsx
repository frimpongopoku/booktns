import { ReactNode } from "react";

interface TopbarProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

// Below lg (the phone shell) the title gets the large, bold, borderless
// treatment of a native screen title; every max-lg: class is phone-only, so
// the desktop header is exactly what it was.
export default function Topbar({ title, subtitle, actions }: TopbarProps) {
  return (
    <div
      className="flex items-start sm:items-center justify-between gap-4 pb-5 mb-6 max-lg:!border-b-0 max-lg:pb-0 max-lg:mb-5"
      style={{ borderBottom: "1px solid var(--bd)" }}
    >
      <div>
        <h1
          className="text-2xl font-semibold max-lg:text-[28px]/[34px] max-lg:font-bold max-lg:tracking-tight"
          style={{ color: "var(--tx)" }}
        >
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm mt-0.5" style={{ color: "var(--tx3)" }}>
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex items-center gap-2 flex-shrink-0">{actions}</div>
      )}
    </div>
  );
}
