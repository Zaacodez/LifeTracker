import { formatCurrency } from "@/lib/money";
import { cn } from "@/lib/utils";

type MoneyDisplayProps = {
  cents: number;
  currency?: string;
  locale?: string;
  signed?: boolean;
  className?: string;
};

export function MoneyDisplay({
  cents,
  currency = "USD",
  locale = "en-US",
  signed = false,
  className,
}: MoneyDisplayProps) {
  const formatted = formatCurrency(Math.abs(cents), currency, locale);
  const prefix = cents < 0 ? "-" : signed && cents > 0 ? "+" : "";

  return (
    <span className={cn("font-mono tabular-nums", className)}>
      {prefix}
      {formatted}
    </span>
  );
}
