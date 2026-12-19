import { cn } from "@/lib/utils"

type SkeletonVariant = "default" | "text" | "circular"

const variantClasses: Record<SkeletonVariant, string> = {
  default: "rounded-md",
  text: "rounded w-full",
  circular: "rounded-full",
}

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: SkeletonVariant
}

function Skeleton({ className, variant = "default", ...props }: SkeletonProps) {
  return (
    <div
      className={cn(
        "animate-pulse bg-muted",
        variantClasses[variant],
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
