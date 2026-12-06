import * as React from "react";
import { cn } from "@/lib/utils";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, interactive = false, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "rounded-xl bg-surface border border-line",
        interactive &&
          "transition-colors duration-150 hover:bg-surface-2 hover:border-line-strong",
        className
      )}
      {...props}
    />
  )
);
Card.displayName = "Card";

export { Card };
