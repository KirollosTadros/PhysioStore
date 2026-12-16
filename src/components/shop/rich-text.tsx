import { Fragment } from "react";
import { cn } from "@/lib/utils";

/**
 * Basic formatting for product descriptions, without HTML:
 * a blank line starts a new paragraph; lines starting with "- " or "• " form a bullet list.
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const blocks = text.replace(/\r\n/g, "\n").trim().split(/\n{2,}/);
  return (
    <div className={cn("space-y-3", className)}>
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        const bullet = /^\s*[-•]\s+/;
        if (lines.every((l) => bullet.test(l))) {
          return (
            <ul key={i} className="list-disc space-y-1 ps-5 marker:text-primary">
              {lines.map((l, j) => (
                <li key={j}>{l.replace(bullet, "")}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i}>
            {lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {l}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
