import { Info } from "lucide-react";

interface DemoNoticeBannerProps {
  title?: string;
  message: string;
}

export function DemoNoticeBanner({
  title = "Illustrative Demo Data",
  message,
}: DemoNoticeBannerProps) {
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-editorial border border-hairline bg-surface-alt px-4 py-3 text-sm"
    >
      <Info
        className="mt-0.5 h-4 w-4 shrink-0 text-accent"
        aria-hidden="true"
      />
      <div>
        <span className="font-mono text-xs font-medium uppercase tracking-wider text-accent">
          {title}
        </span>
        <p className="mt-0.5 text-muted-ink">{message}</p>
      </div>
    </div>
  );
}
