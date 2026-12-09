import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
      <p className="font-mono text-xs uppercase tracking-widest text-accent">
        404 · Route Not Found
      </p>
      <h1 className="mt-3 text-3xl font-semibold text-ink">
        This page does not exist
      </h1>
      <p className="mt-2 text-sm text-muted-ink">
        Use the navigation links or return to the CivicBridge overview.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-editorial bg-accent px-5 py-2.5 text-sm font-medium"
      >
        Return Home
      </Link>
    </div>
  );
}
