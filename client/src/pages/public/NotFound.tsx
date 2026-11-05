import { Link } from "react-router-dom";
import { usePageMeta } from "../../lib/site";

export function NotFound() {
  usePageMeta("Page not found");
  return (
    <div className="wrap grid min-h-[60vh] place-items-center py-20 text-center">
      <div>
        <div className="mx-auto mb-6 flex w-fit gap-1.5" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`size-5 rounded-[4px] ${i === 3 ? "bg-accent" : "bg-brand"}`} style={{ opacity: 1 - i * 0.2 }} />
          ))}
        </div>
        <h1 className="display text-4xl">Page not found</h1>
        <p className="mt-3 text-muted">This page doesn't exist or has been moved.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/" className="btn btn-primary">
            Go to the homepage
          </Link>
          <Link to="/projects" className="btn btn-outline">
            Browse projects
          </Link>
        </div>
      </div>
    </div>
  );
}
