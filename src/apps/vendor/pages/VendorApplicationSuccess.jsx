import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import usePageTitle from "@/hooks/usePageTitle";

export default function VendorApplicationSuccess() {
  usePageTitle("ChopBox Vendor | Application Submitted");

  return (
    <div className="dark flex min-h-[calc(100vh-4rem)] items-center justify-center bg-zinc-950 px-4 py-16 text-zinc-50 md:px-8">
      <Card className="w-full max-w-xl border-zinc-800 bg-zinc-950/90 text-center text-zinc-50 shadow-2xl">
        <CardHeader className="gap-3">
          <p className="text-sm font-medium text-zinc-400">Vendor onboarding</p>
          <CardTitle className="text-3xl font-semibold tracking-tight">
            Application Submitted.
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <p className="text-sm leading-6 text-zinc-400">
            The ChopBox Admin team will review your kitchen details shortly.
          </p>
          <Button asChild className="mx-auto h-11 px-6">
            <a href="/">Return Home</a>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
