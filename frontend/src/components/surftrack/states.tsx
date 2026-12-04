import { LoaderCircle, SearchX, TriangleAlert, CheckCircle2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
export function LoadingState({ label = "Loading conditions…" }: { label?: string }) {
  return (
    <div className="status-view">
      <LoaderCircle className="mx-auto mb-4 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
export function EmptyState({
  title = "No results yet",
  message = "Try a different location or filter.",
}: {
  title?: string;
  message?: string;
}) {
  return (
    <div className="status-view">
      <SearchX className="mx-auto mb-4 text-primary" />
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
export function ErrorState({ retry }: { retry: () => void }) {
  return (
    <div className="status-view">
      <TriangleAlert className="mx-auto mb-4 text-warning" />
      <h3 className="text-lg font-semibold">Conditions are unavailable</h3>
      <p className="mt-2 mb-5 text-sm text-muted-foreground">Please try again in a moment.</p>
      <Button onClick={retry}>Try again</Button>
    </div>
  );
}
export function SuccessState({
  title,
  message,
  children,
}: {
  title: string;
  message: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="status-view">
      <CheckCircle2 className="mx-auto mb-5 size-12 text-primary" />
      <h2 className="text-2xl font-bold">{title}</h2>
      <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-muted-foreground">{message}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}
export function SafetyNote() {
  return (
    <div className="safety-note">
      <Info />
      <p>
        Community observations are not official water-quality measurements. No reported pollution
        does not mean the water is safe. Check local bathing advisories before entering the ocean.
      </p>
    </div>
  );
}
export function DemoLabel() {
  return (
    <span className="demo-label">
      <span className="size-1.5 rounded-full bg-primary" /> DEMO DATA
    </span>
  );
}
