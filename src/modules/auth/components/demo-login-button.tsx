"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { signInAsDemo } from "@/modules/auth/actions";

type DemoLoginButtonProps = {
  disabled?: boolean;
  variant?: "default" | "secondary" | "outline";
  size?: "default" | "sm" | "lg";
  className?: string;
  label?: string;
};

export function DemoLoginButton({
  disabled = false,
  variant = "secondary",
  size = "default",
  className,
  label = "Try Live Demo",
}: DemoLoginButtonProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  function handleDemoClick() {
    startTransition(async () => {
      const result = await signInAsDemo();
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      router.push(result.data.redirectTo);
      router.refresh();
    });
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={disabled || isPending}
      onClick={handleDemoClick}
      className={className}
    >
      {isPending ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Sparkles className="h-4 w-4 text-brand" strokeWidth={1.75} />
      )}
      <span>{isPending ? "Opening Demo..." : label}</span>
    </Button>
  );
}
