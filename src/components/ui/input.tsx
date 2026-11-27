import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "w-full min-h-12 rounded-xl border-2 border-[#C8962E]/60 bg-white px-4 py-2.5 text-base text-[#2A0E12] placeholder:text-[#2A0E12]/40 focus:border-[#B3202A] focus:outline-none focus:ring-2 focus:ring-[#F6C21C]/50 transition-colors",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "w-full min-h-12 rounded-xl border-2 border-[#C8962E]/60 bg-white px-3.5 py-2.5 text-base text-[#2A0E12] focus:border-[#B3202A] focus:outline-none focus:ring-2 focus:ring-[#F6C21C]/50 transition-colors",
      className
    )}
    {...props}
  />
));
Select.displayName = "Select";
