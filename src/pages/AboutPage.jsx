import usePageTitle from "@/hooks/usePageTitle";

export default function AboutPage() {
  usePageTitle("ChopBox | Our Story");

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-background text-foreground pt-24 px-4 md:px-8 max-w-4xl mx-auto">
      <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-8">
        Rewiring Campus Food Circulation.
      </h1>

      <div className="space-y-6 text-lg leading-relaxed text-muted-foreground">
        <p>
          Working inside the university environment as an Agribusiness graduate
          and TA at UCC, the pattern is impossible to ignore.
        </p>

        <p>
          Every semester, student meal budgets slowly leak into other daily
          expenses—until mid-semester brings skipped meals, empty stomachs, and
          compromised academic focus.
        </p>

        <p>
          ChopBox was built to fix this. We aren't just another delivery app; we
          are a closed-loop food fintech platform. By converting cash into
          ring-fenced Meal Credits (MC), we ensure that food money stays as food
          money. We connect students directly with verified campus kitchens and
          efficient rider batches, guaranteeing that every cedi meant for
          nourishment actually ends up on a plate.
        </p>
      </div>
    </div>
  );
}
