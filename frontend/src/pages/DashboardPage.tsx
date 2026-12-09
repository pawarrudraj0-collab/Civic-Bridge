import { ArrowRight, RotateCcw, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { DemoNoticeBanner } from "../components/DemoNoticeBanner";
import { StatusBadge } from "../components/StatusBadge";
import {
  CATEGORY_LABELS,
  CIVIC_CATEGORIES,
  DEMO_REPORTS,
  STATUS_LABELS,
} from "../data/demoReports";
import type { CivicCategory, VerificationStatus } from "../types/civic";

export function DashboardPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CivicCategory | "all">(
    "all",
  );
  const [stateFilter, setStateFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<VerificationStatus | "all">(
    "all",
  );

  const availableStates = useMemo(
    () => Array.from(new Set(DEMO_REPORTS.map((r) => r.location.state))).sort(),
    [],
  );

  const filteredReports = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return DEMO_REPORTS.filter((report) => {
      if (categoryFilter !== "all" && report.category !== categoryFilter) {
        return false;
      }
      if (stateFilter !== "all" && report.location.state !== stateFilter) {
        return false;
      }
      if (
        statusFilter !== "all" &&
        report.verification.status !== statusFilter
      ) {
        return false;
      }
      if (query) {
        const haystack = [
          report.referenceCode,
          report.title,
          report.description,
          report.location.city,
          report.location.locality,
          report.location.state,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    });
  }, [searchQuery, categoryFilter, stateFilter, statusFilter]);

  const summaryStats = useMemo(() => {
    const total = DEMO_REPORTS.length;
    const verified = DEMO_REPORTS.filter(
      (r) => r.verification.status === "verified",
    ).length;
    const needsEvidence = DEMO_REPORTS.filter(
      (r) => r.verification.status === "needs_evidence",
    ).length;
    const flaggedOrPending = DEMO_REPORTS.filter(
      (r) =>
        r.verification.status === "flagged" ||
        r.verification.status === "pending_review",
    ).length;
    return { total, verified, needsEvidence, flaggedOrPending };
  }, []);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    categoryFilter !== "all" ||
    stateFilter !== "all" ||
    statusFilter !== "all";

  const resetFilters = () => {
    setSearchQuery("");
    setCategoryFilter("all");
    setStateFilter("all");
    setStatusFilter("all");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
      <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            Civic Intelligence Overview
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink">
            Incident Dossiers
          </h1>
        </div>
        <Link
          to="/report"
          className="inline-flex items-center gap-2 self-start rounded-editorial bg-accent px-4 py-2.5 text-sm font-medium transition-opacity hover:opacity-90 sm:self-auto"
        >
          Submit New Report
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-6">
        <DemoNoticeBanner
          title="Demo Dataset Active"
          message="These records and summary counts reflect the local Phase 01 sample dataset only—not live municipal statistics. Real database queries will be connected in Phase 04."
        />
      </div>

      {/* Summary Statistics (Sample Dataset Only) */}
      <section
        aria-label="Sample dataset summary"
        className="mt-6 grid grid-cols-2 gap-px border border-hairline bg-[var(--cb-border)] lg:grid-cols-4"
      >
        <div className="bg-surface p-4 sm:p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted-ink">
            Sample Records
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-ink">
            {summaryStats.total}
          </p>
        </div>
        <div className="bg-surface p-4 sm:p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted-ink">
            Verified
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-accent">
            {summaryStats.verified}
          </p>
        </div>
        <div className="bg-surface p-4 sm:p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted-ink">
            Needs Evidence
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-ink">
            {summaryStats.needsEvidence}
          </p>
        </div>
        <div className="bg-surface p-4 sm:p-5">
          <p className="font-mono text-xs uppercase tracking-wider text-muted-ink">
            Pending / Flagged
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold text-ink">
            {summaryStats.flaggedOrPending}
          </p>
        </div>
      </section>

      {/* Search and Filters */}
      <section
        aria-label="Filter incidents"
        className="mt-6 grid gap-3 rounded-editorial border border-hairline bg-surface p-4 sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="lg:col-span-5">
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
              placeholder="Search reference ID, locality, city, or issue..."
              className="w-full rounded-editorial border border-hairline bg-canvas py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted-ink/70"
            />
          </div>
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="filter-category" className="sr-only">
            Filter by category
          </label>
          <select
            id="filter-category"
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as CivicCategory | "all")
            }
            className="w-full rounded-editorial border border-hairline bg-canvas px-3 py-2 text-sm text-ink"
          >
            <option value="all">All Categories</option>
            {CIVIC_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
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
            onChange={(e) => setStateFilter(e.target.value)}
            className="w-full rounded-editorial border border-hairline bg-canvas px-3 py-2 text-sm text-ink"
          >
            <option value="all">All States</option>
            {availableStates.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label htmlFor="filter-status" className="sr-only">
            Filter by verification status
          </label>
          <select
            id="filter-status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as VerificationStatus | "all")
            }
            className="w-full rounded-editorial border border-hairline bg-canvas px-3 py-2 text-sm text-ink"
          >
            <option value="all">All Statuses</option>
            {(Object.keys(STATUS_LABELS) as VerificationStatus[]).map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>
      </section>

      <div className="mt-4 flex items-center justify-between text-xs text-muted-ink">
        <p className="font-mono">
          Showing {filteredReports.length} of {DEMO_REPORTS.length} sample
          records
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

      {/* Incident List */}
      {filteredReports.length === 0 ? (
        <div className="mt-4 rounded-editorial border border-hairline bg-surface p-10 text-center">
          <p className="text-base font-medium text-ink">
            No sample incidents match your current filters
          </p>
          <p className="mt-1 text-sm text-muted-ink">
            Try clearing your search query or selecting a broader location or
            status filter.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-editorial border border-hairline bg-canvas px-4 py-2 text-sm font-medium text-ink hover:bg-surface-alt"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="mt-4 divide-y divide-[var(--cb-border)] rounded-editorial border border-hairline bg-surface">
          {filteredReports.map((report) => (
            <Link
              key={report.id}
              to={`/reports/${report.id}`}
              className="grid gap-4 p-5 transition-colors hover:bg-surface-alt/70 lg:grid-cols-12 lg:items-center"
            >
              <div className="lg:col-span-6">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-medium text-muted-ink">
                    {report.referenceCode}
                  </span>
                  <span className="text-muted-ink">·</span>
                  <span className="font-mono text-accent">
                    {CATEGORY_LABELS[report.category]}
                  </span>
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
                  {report.location.city}, {report.location.state}
                </p>
                <p className="text-xs text-muted-ink">
                  {report.location.locality}
                </p>
                <p className="mt-1 font-mono text-xs text-muted-ink">
                  Observed: {report.observationDate}
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 lg:col-span-3 lg:justify-end">
                <div className="text-left lg:text-right">
                  <StatusBadge status={report.verification.status} />
                  <p className="mt-1.5 font-mono text-xs text-muted-ink">
                    Completeness: {report.verification.completenessScore}%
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
      )}
    </div>
  );
}
