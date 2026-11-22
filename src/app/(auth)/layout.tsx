import { BrandLogo } from "@/components/shared/brand-logo";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="mb-6">
        <BrandLogo href="/" />
      </div>
      <Card className="w-full max-w-sm">
        <CardContent className="p-6">{children}</CardContent>
      </Card>
    </div>
  );
}
