import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-[#B3202A] text-white hover:bg-[#7A1424] border-2 border-[#F6C21C] shadow-md active:scale-[0.99]",
      secondary:
        "bg-[#F6C21C] text-[#7A1424] hover:bg-[#eab308] font-semibold border border-[#C8962E] shadow-sm",
      outline:
        "bg-white/90 text-[#7A1424] border-2 border-[#C8962E] hover:bg-[#FBF4E4]",
      ghost: "bg-transparent text-[#7A1424] hover:bg-[#7A1424]/10",
      danger: "bg-red-700 text-white hover:bg-red-800 border border-red-900",
    };

    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "min-h-9 px-3 py-1.5 text-sm rounded-lg",
      md: "min-h-11 px-5 py-2.5 text-base rounded-xl",
      lg: "min-h-14 px-7 py-3.5 text-lg rounded-xl",
    };

    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center gap-2 font-semibold transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none cursor-pointer",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
