import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Compass className="h-6 w-6" />
      </span>
      <h1 className="text-xl font-bold">Page not found</h1>
      <p className="mt-1 text-sm text-fg-muted">The page you are looking for does not exist or has moved.</p>
      <Link href="/dashboard" className="mt-5 inline-flex h-9 items-center rounded-sm bg-primary px-4 text-sm font-medium text-primary-fg hover:bg-primary-hover">
        Back to dashboard
      </Link>
    </div>
  );
}
