import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import usePageTitle from "@/hooks/usePageTitle";

export default function ContactPage() {
  usePageTitle("ChopBox | Contact Support");

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-muted/30 px-4 py-16 md:px-8">
      <Card className="w-full max-w-xl bg-card shadow-xl">
        <CardHeader className="gap-4 text-center">
          <a href="/" className="mx-auto text-2xl font-bold tracking-tight">
            ChopBox
          </a>
          <div className="flex flex-col gap-2">
            <CardTitle className="text-2xl font-semibold tracking-tight">
              Contact ChopBox Support
            </CardTitle>
            <p className="text-sm leading-6 text-muted-foreground">
              Questions about Meal Credits, campus orders, vendor onboarding,
              or rider delivery? We will help route you to the right team.
            </p>
          </div>
        </CardHeader>

        <CardContent className="flex flex-col gap-5 text-center">
          <Button asChild size="lg" className="h-12">
            <a href="mailto:hello@chopbox.club">Email hello@chopbox.club</a>
          </Button>
          <p className="text-sm text-muted-foreground">
            We usually respond with the next operational update window.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
