import { cn } from "@/lib/utils";

type Props = {
  /** icon = only the logomark, full = logomark + wordmark */
  variant?: "icon" | "full";
  className?: string;
  /** size of the logomark in px */
  size?: number;
  /** when the logo is purely decorative next to visible brand text */
  decorative?: boolean;
};

function Mark({ size, decorative }: { size: number; decorative: boolean }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      className="shrink-0"
      {...(decorative
        ? { "aria-hidden": true, focusable: false }
        : { role: "img", "aria-label": "همراه استخدام" })}
    >
      <rect x="1.5" y="1.5" width="29" height="29" rx="8" fill="var(--brand-mark-bg)" />
      <path
        d="M8 9.5h7.2c.44 0 .8.4.8.9v13.2c-1.2-1.1-2.6-1.6-4.3-1.6H8V9.5Z"
        fill="var(--brand-mark-sheet)"
      />
      <path
        d="M24 9.5h-7.2c-.44 0-.8.4-.8.9v13.2c1.2-1.1 2.6-1.6 4.3-1.6H24V9.5Z"
        fill="var(--brand-mark-accent)"
      />
      <path
        d="M10.5 16.6l2.6 2.6 6.4-6.7"
        fill="none"
        stroke="var(--brand-mark-bg)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandLogo({ variant = "full", className, size = 32, decorative }: Props) {
  if (variant === "icon") {
    return (
      <span className={cn("inline-flex", className)}>
        <Mark size={size} decorative={decorative ?? false} />
      </span>
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <Mark size={size} decorative />
      <span className="flex flex-col leading-none">
        <span className="text-base font-extrabold tracking-tight text-foreground">
          همراه استخدام
        </span>
        <span className="mt-0.5 text-[10px] font-medium text-muted-foreground">
          آمادگی آزمون‌های استخدامی
        </span>
      </span>
    </span>
  );
}
