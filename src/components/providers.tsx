"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { LanguageProvider } from "@/components/i18n/language-provider";
import type { AppLanguage } from "@/lib/i18n/config";

export function Providers({
  initialLang,
  children,
}: {
  initialLang: AppLanguage;
  children: React.ReactNode;
}) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <LanguageProvider initialLang={initialLang}>
          {children}
          <Toaster
            position="bottom-right"
            toastOptions={{
              className:
                "border border-border-hairline bg-surface text-ink shadow-md rounded-lg text-sm",
            }}
          />
        </LanguageProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
