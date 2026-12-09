import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { INDIAN_STATES } from "../data/demoReports";
import { fetchReports } from "../services/api";
import type {
  AnalysisCategory,
  DeterministicVerificationStatus,
  PaginatedReportsResponse,
  ReportLifecycleStatus,
} from "../types/civic";

const CATEGORY_OPTIONS: Array<{ value: AnalysisCategory; label: string }> = [
  { value: "roads", label: "Roads" },
  { value: "sanitation", label: "Sanitation" },
  { value: "water", label: "Water" },
  { value: "electricity", label: "Electricity" },
  { value: "public_safety", label: "Public Safety" },
  { value: "public_infrastructure", label: "Public Infrastructure" },
  { value: "other", label: "Other" },
];

const LIFECYCLE_LABELS: Record<ReportLifecycleStatus, string> = {
  draft: "Draft",
  needs_information: "Needs Information",
  awaiting_human_review: "Awaiting Human Review",
  in_review: "In Review",
  archived: "Archived",
};

const VERIFICATION_LABELS: Record<DeterministicVerificationStatus, string> = {
  evidence_sufficient: "Evidence Sufficient",
  needs_information: "Needs Information",
  unverified: "Unverified",
};

const VERIFICATION_BADGE_STYLE: Record<DeterministicVerificationStatus, string> = {
  evidence_sufficient:
    "border-forest/40 bg-forest/10 text-forest dark:border-lime/40 dark:bg-lime/15 dark:text-lime",
  needs_information:
    "border-amber-700/35 bg-amber-500/10 text-amber-800 dark:border-amber-400/40 dark:text-amber-300",
  unverified:
    "border-red-700/35 bg-red-500/10 text-red-800 dark:border-red-400/40 dark:text-red-300",
};

export function DashboardPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [stateFilter, setStateFilter] = useState<string>("all");
  const [cityFilter, setCityFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<PaginatedReportsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const loadReports = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetchReports(
        {
          page,
          pageSize: 10,
          search: debouncedSearch,
          category: categoryFilter,
          state: stateFilter,
          city: cityFilter,
          status: statusFilter,
        },
        signal,
      );
      setData(response);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load persisted reports from the backend.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [page, debouncedSearch, categoryFilter, stateFilter, cityFilter, statusFilter]);

  useEffect(() => {
    const controller = new AbortController();
    void loadReports(controller.signal);
    return () => controller.abort();
  }, [loadReports]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    categoryFilter !== "all" ||
    stateFilter !== "all" ||
    cityFilter.trim() !== "" ||
    statusFilter !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setDebouncedSearch("");
    setCategoryFilter("all");
    setStateFilter("all");
    setCityFilter("");
    setStatusFilter("all");
    setPage(1);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            Civic Intelligence Overview
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">
            Persisted Incident Dossiers
          </h1>
          <p className="mt-1.5 text-sm text-muted-ink">
            Live records stored in Supabase PostgreSQL. All reports require
            human review and are not official municipal confirmations.
          </p>
        </div>
        <Link
          to="/report"
          className="inline-flex items-center gap-2 self-start rounded-editorial bg-accent px-4 py-2.5 text-sm font-medium transition-opacity hover:opacity-90 sm:self-auto"
        >
          Submit New Report
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {/* Search and Filters */}
      <section
        aria-label="Filter incidents"
        className="mt-6 grid gap-3 rounded-editorial border border-hairline bg-surface p-4 sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="lg:col-span-4">
          <label htmlFor="dashboard-search" className="sr-only">
            Search reports
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink"
              aria-hidden="true"
            />
            <input
              id="dashboard-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reference (CB-...), locality, or title..."
              className="w-full rounded-editorial border border-hairline bg-canvas py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted-ink/70"
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-category" className="sr-only">
            Filter by category
          </label>
          <select
            id="filter-category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-editorial border border-hairline bg-canvas px-3 py-2 text-sm text-ink"
          >
            <option value="all">All Categories</option>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-state" className="sr-only">
            Filter by state
          </label>
          <select
            id="filter-state"
            value={stateFilter}
            onChange={(e) => {
              setStateFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-editorial border border-hairline bg-canvas px-3 py-2 text-sm text-ink"
          >
            <option value="all">All States</option>
            {INDIAN_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-city" className="sr-only">
            Filter by city
          </label>
          <input
            id="filter-city"
            type="text"
            value={cityFilter}
            onChange={(e) => {
              setCityFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Filter city..."
            className="w-full rounded-editorial border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted-ink/70"
          />
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-status" className="sr-only">
            Filter by lifecycle status
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full rounded-editorial border border-hairline bg-canvas px-3 py-2 text-sm text-ink"
          >
            <option value="all">All Statuses</option>
            {(Object.keys(LIFECYCLE_LABELS) as ReportLifecycleStatus[]).map(
              (st) => (
                <option key={st} value={st}>
                  {LIFECYCLE_LABELS[st]}
                </option>
              ),
            )}
          </select>
        </div>
      </section>

      <div className="mt-4 flex items-center justify-between text-xs text-muted-ink">
        <p className="font-mono">
          {data
            ? `Showing ${data.items.length} of ${data.total} persisted report(s)`
            : isLoading
              ? "Loading persisted reports..."
              : "0 reports"}
        </p>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset filters
          </button>
        )}
      </div>

      {/* Loading Skeletons */}
      {isLoading && (
        <div
          aria-label="Loading reports"
          className="mt-4 divide-y divide-[var(--cb-border)] rounded-editorial border border-hairline bg-surface"
        >
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="animate-pulse space-y-2.5 p-5">
              <div className="h-3 w-40 rounded bg-surface-alt" />
              <div className="h-4 w-2/3 rounded bg-surface-alt" />
              <div className="h-3 w-1/2 rounded bg-surface-alt" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!isLoading && error && (
        <div
          role="alert"
          className="mt-4 space-y-3 rounded-editorial border border-red-700/35 bg-red-500/10 p-6 text-sm text-red-800 dark:border-red-400/40 dark:text-red-300"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Unable to load reports</p>
              <p className="mt-1 text-xs">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadReports()}
            className="inline-flex items-center gap-1.5 rounded-editorial border border-red-700/35 bg-surface px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-alt"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !error && data && data.items.length === 0 && (
        <div className="mt-4 rounded-editorial border border-hairline bg-surface p-10 text-center">
          <p className="text-base font-medium text-ink">
            {hasActiveFilters
              ? "No persisted reports match your current filters"
              : "No civic reports have been persisted yet"}
          </p>
          <p className="mt-1 text-sm text-muted-ink">
            {hasActiveFilters
              ? "Try clearing your search query or selecting a broader filter."
              : "Submit, verify, and save a civic report to see it here."}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-editorial border border-hairline bg-canvas px-4 py-2 text-sm font-medium text-ink hover:bg-surface-alt"
              >
                Clear All Filters
              </button>
            )}
            <Link
              to="/report"
              className="rounded-editorial bg-accent px-4 py-2 text-sm font-medium"
            >
              Submit a Report
            </Link>
          </div>
        </div>
      )}

      {/* Report List */}
      {!isLoading && !error && data && data.items.length > 0 && (
        <>
          <div className="mt-4 divide-y divide-[var(--cb-border)] rounded-editorial border border-hairline bg-surface">
            {data.items.map((report) => (
              <Link
                key={report.id}
                to={`/reports/${report.id}`}
                className="grid gap-4 p-5 transition-colors hover:bg-surface-alt/70 lg:grid-cols-12 lg:items-center"
              >
                <div className="lg:col-span-6">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-medium text-accent">
                      {report.report_reference}
                    </span>
                    <span className="text-muted-ink">·</span>
                    <span className="font-mono uppercase text-muted-ink">
                      {report.category.replace("_", " ")}
                    </span>
                    {report.severity === "high" && (
                      <span className="rounded-editorial border border-red-700/35 bg-red-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-red-800 dark:border-red-400/40 dark:text-red-300">
                        Public Hazard Alert
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 font-semibold text-ink">
                    {report.title}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-ink">
                    {report.description}
                  </p>
                </div>

                <div className="text-sm lg:col-span-3">
                  <p className="font-medium text-ink">
                    {[report.city, report.state].filter(Boolean).join(", ") ||
                      "Location not specified"}
                  </p>
                  <p className="text-xs text-muted-ink">
                    {report.locality ?? "Locality not provided"}
                  </p>
                  <p className="mt-1 font-mono text-xs text-muted-ink">
                    {report.observed_at
                      ? `Observed: ${report.observed_at}`
                      : `Submitted: ${new Date(report.created_at).toLocaleDateString("en-IN")}`}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 lg:col-span-3 lg:justify-end">
                  <div className="text-left lg:text-right">
                    <span
                      className={`inline-flex items-center rounded-editorial border px-2.5 py-0.5 font-mono text-xs ${VERIFICATION_BADGE_STYLE[report.verification_status]}`}
                    >
                      {VERIFICATION_LABELS[report.verification_status]}
                    </span>
                    <p className="mt-1.5 font-mono text-xs text-muted-ink">
                      {LIFECYCLE_LABELS[report.status]}
                    </p>
                  </div>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-muted-ink"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination */}
          {data.total_pages > 1 && (
            <div className="mt-5 flex items-center justify-between border-t border-hairline pt-4 text-xs">
              <span className="font-mono text-muted-ink">
                Page {data.page} of {data.total_pages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={data.page <= 1}
                  className="inline-flex items-center gap-1 rounded-editorial border border-hairline bg-surface px-3 py-1.5 font-medium text-ink disabled:opacity-50"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
                  disabled={data.page >= data.total_pages}
                  className="inline-flex items-center gap-1 rounded-editorial border border-hairline bg-surface px-3 py-1.5 font-medium text-ink disabled:opacity-50"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
