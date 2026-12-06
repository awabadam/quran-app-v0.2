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
        "rounded-2xl bg-white/[0.025] border border-white/[0.06]",
        interactive &&
          "transition-colors duration-200 hover:bg-white/[0.045]",
        className
      )}
      {...props}
    />
  )
);
Card.displayName = "Card";

export { Card };
