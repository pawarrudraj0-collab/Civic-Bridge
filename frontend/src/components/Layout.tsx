import { Menu, Moon, Sun, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";

import { useTheme } from "../context/themeStore";

const NAV_LINKS = [
  { to: "/", label: "Overview", end: true },
  { to: "/dashboard", label: "Intelligence", end: false },
  { to: "/report", label: "Submit Report", end: false },
  { to: "/about", label: "Methodology", end: false },
];

export function Layout({ children }: { children: ReactNode }) {
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-editorial focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-40 border-b border-hairline bg-[var(--cb-canvas)]/[0.98] backdrop-blur-md print:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="group flex items-baseline gap-2.5 text-ink no-underline"
            >
              <span className="inline-block h-2.5 w-2.5 rounded-editorial bg-accent transition-transform group-hover:scale-110" />
              <span className="text-lg font-semibold tracking-tight">
                CivicBridge
              </span>
              <span className="hidden font-mono text-[11px] uppercase tracking-widest text-muted-ink sm:inline">
                IN · Civic Intelligence
              </span>
            </Link>

            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-1 md:flex"
            >
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `rounded-editorial px-3 py-1.5 text-sm transition-colors ${
                      isActive
                        ? "bg-surface font-medium text-ink shadow-sm ring-1 ring-inset ring-black/5 dark:ring-white/10"
                        : "text-muted-ink hover:text-ink"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={theme === "dark"}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-editorial border border-hairline bg-surface text-ink transition-colors hover:bg-surface-alt"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <Link
              to="/report"
              className="hidden rounded-editorial bg-accent px-4 py-2 text-sm font-medium transition-opacity hover:opacity-90 sm:inline-flex"
            >
              Report an Issue
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-editorial border border-hairline bg-surface text-ink md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="border-t border-hairline bg-surface px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded-editorial px-3 py-2 text-sm ${
                      isActive
                        ? "bg-surface-alt font-medium text-ink"
                        : "text-muted-ink hover:text-ink"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <Link
                to="/report"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-2 rounded-editorial bg-accent px-3 py-2 text-center text-sm font-medium"
              >
                Report an Issue
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>

      <footer className="border-t border-hairline bg-surface/60 print:hidden">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-12 lg:px-8">
          <div className="md:col-span-6">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-editorial bg-accent" />
              <span className="font-semibold tracking-tight">CivicBridge</span>
            </div>
            <p className="mt-2 max-w-md text-sm text-muted-ink">
              From civic chaos to verified action. Transforming unstructured
              citizen reports across India into structured, evidence-assessed
              records.
            </p>
          </div>

          <div className="md:col-span-3">
            <h2 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
              Platform
            </h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/report" className="text-ink hover:text-accent">
                  Submit a Report
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="text-ink hover:text-accent">
                  Intelligence Dashboard
                </Link>
              </li>
              <li>
                <Link to="/about" className="text-ink hover:text-accent">
                  Verification Methodology
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h2 className="font-mono text-xs uppercase tracking-wider text-muted-ink">
              System Status
            </h2>
            <p className="mt-3 text-xs leading-relaxed text-muted-ink">
              Live multimodal Gemini extraction, deterministic rule
              verification, and Supabase persistence active.
            </p>
          </div>
        </div>
        <div className="border-t border-hairline px-4 py-4 text-center font-mono text-xs text-muted-ink sm:px-6 lg:px-8">
          CivicBridge · Civic Intelligence Platform · Built for India
        </div>
      </footer>
    </div>
  );
}
