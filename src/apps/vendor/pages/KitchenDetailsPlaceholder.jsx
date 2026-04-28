export default function KitchenDetailsPlaceholder() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-muted/30 px-4 py-16 text-center md:px-8">
      <div className="flex max-w-xl flex-col gap-3">
        <p className="text-sm font-medium text-muted-foreground">
          Vendor onboarding
        </p>
        <h1 className="text-4xl font-semibold tracking-tight">
          Kitchen Details - Under Construction
        </h1>
        <p className="text-muted-foreground">
          This is where approved kitchen partners will complete their menu,
          capacity, and campus fulfillment profile.
        </p>
      </div>
    </div>
  );
}
