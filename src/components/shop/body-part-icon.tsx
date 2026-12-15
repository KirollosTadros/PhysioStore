import { cn } from "@/lib/utils";

const paths: Record<string, React.ReactNode> = {
  neck: (
    <>
      <circle cx="24" cy="12" r="7" />
      <path d="M20 19v6M28 19v6M12 38c1.5-7 6-11 12-11s10.5 4 12 11" />
      <path d="M20 23h8" strokeDasharray="2 3" />
    </>
  ),
  shoulder: (
    <>
      <circle cx="20" cy="10" r="5.5" />
      <path d="M20 16v6M8 40V30c0-5 4-8 12-8 5 0 9 2 11 5l7 9" />
      <circle cx="31" cy="25" r="4" />
    </>
  ),
  back: (
    <>
      <path d="M24 6v36" />
      <path d="M19 11h10M18 17h12M18 23h12M18 29h12M19 35h10" />
    </>
  ),
  wrist: (
    <>
      <path d="M17 42V26l-4-7c-1-2 1-4 3-2l3 4V9c0-2 3-2 3 0v10V7c0-2 3-2 3 0v12V9c0-2 3-2 3 0v11-6c0-2 3-2 3 0v14c0 5-3 8-5 9v5" />
      <path d="M16 34h14" />
    </>
  ),
  knee: (
    <>
      <path d="M18 4l2 16c0 2-1 4-1 6l-2 18M30 4l-1 16c1 3 2 5 2 7l-1 17" />
      <ellipse cx="24" cy="23" rx="7" ry="5" />
    </>
  ),
  ankle: (
    <>
      <path d="M18 4v26c0 3-1 5-4 7-2 2-1 5 2 5h22c3 0 3-4 0-5l-8-3c-3-1-5-3-5-6V4" />
      <circle cx="25" cy="31" r="2.5" />
    </>
  ),
};

export function BodyPartIcon({ slug, className }: { slug: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={cn("h-8 w-8", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[slug] ?? <circle cx="24" cy="24" r="10" />}
    </svg>
  );
}
