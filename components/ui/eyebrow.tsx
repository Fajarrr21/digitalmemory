import { cn } from "@/lib/utils";

/** A little handwritten label above a heading, like a note in the margin. */
export function Eyebrow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p className={cn("font-hand text-xl leading-tight text-accent-ink", className)}>
      {children}
    </p>
  );
}
