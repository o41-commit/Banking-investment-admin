"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Eye,
  Flag,
  Inbox,
  Layers3,
  Pencil,
  Plus,
  SlidersHorizontal,
  X
} from "lucide-react";
import { adminApi, type Milestone, type MilestoneInput } from "@/services/adminApi";
import { Button } from "@/shared/components/Button";
import { Modal } from "@/shared/components/Modal";

const field =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100";

const formatDeposit = (value: number | null | undefined) =>
  typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString(undefined, { maximumFractionDigits: 8 })
    : "Not set";

function MilestoneSkeletonGrid() {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="h-6 w-20 rounded-full bg-slate-200/80" />
            <div className="h-6 w-16 rounded-full bg-slate-100" />
          </div>
          <div className="mt-4 h-6 w-48 rounded bg-slate-200" />
          <div className="mt-2 h-4 w-72 rounded bg-slate-100" />
          <div className="mt-4 h-24 rounded-xl bg-slate-50" />
          <div className="mt-4 flex gap-2">
            <div className="h-9 w-24 rounded-xl bg-slate-100" />
            <div className="h-9 w-20 rounded-xl bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

function MilestoneEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-12 text-center">
      <div className="mb-3 grid size-12 place-items-center rounded-full bg-white text-slate-400 shadow-sm ring-1 ring-slate-200/70">
        <Inbox size={22} />
      </div>
      <p className="text-sm font-semibold text-slate-700">No milestones configured yet</p>
      <p className="mt-1 max-w-sm text-xs text-slate-500">
        Create your first progression stage to define deposit ranges and profit withdrawal eligibility.
      </p>
    </div>
  );
}

export function MilestoneManagementPage() {
  const [items, setItems] = useState<Milestone[]>([]);
  const [detail, setDetail] = useState<Milestone | null>(null);
  const [editing, setEditing] = useState<Milestone | "new" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    total: 0,
    activeTotal: 0,
    page: 1,
    pages: 1,
    maxOrder: -1
  });

  const load = useCallback(async () => {
    try {
      const result = await adminApi.milestones();
      if (!Array.isArray(result.items)) {
        throw new Error("Unexpected milestone response. Please refresh and try again.");
      }
      setItems(result.items);
      setPagination(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load milestones");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function loadMore() {
    setBusy(true);
    setError("");
    try {
      const result = await adminApi.milestones(pagination.page + 1);
      setItems((current) => [
        ...current,
        ...result.items.filter((item) => !current.some((existing) => existing._id === item._id))
      ]);
      setPagination(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load more milestones");
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input: MilestoneInput = {
      name: String(form.get("name")).trim(),
      description: String(form.get("description")).trim(),
      minDeposit: Number(form.get("minDeposit")),
      maxApprovedDeposit: Number(form.get("maxApprovedDeposit")),
      order: Number(form.get("order")),
      withdrawalPercent: Number(form.get("withdrawalPercent")),
      active: form.get("active") === "on"
    };
    if (input.maxApprovedDeposit! <= input.minDeposit!) {
      setError("Maximum approved deposit must be greater than the minimum deposit.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (editing && editing !== "new") await adminApi.updateMilestone(editing._id, input);
      else await adminApi.createMilestone(input);
      setEditing(null);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save milestone");
    } finally {
      setBusy(false);
    }
  }

  async function change(item: Milestone) {
    setBusy(true);
    setError("");
    try {
      await adminApi.updateMilestone(item._id, { active: !item.active });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update milestone");
    } finally {
      setBusy(false);
    }
  }

  const current = editing && editing !== "new" ? editing : null;
  const nextOrder = pagination.maxOrder + 1;

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 p-6 text-white shadow-lg sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-sky-500/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-12 size-52 rounded-full border-[32px] border-sky-400/10"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-sky-300/20 bg-sky-400/10 px-3 py-1 text-xs font-semibold text-sky-200 backdrop-blur-sm">
              <Flag size={14} />
              <span>Deposit progression</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Milestone Management
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
              Configure deposit ranges and profit eligibility for each step of the user journey.
            </p>
          </div>
          <Button
            className="shrink-0 bg-sky-300 text-slate-950 shadow-sm hover:bg-sky-200"
            icon={<Plus size={17} />}
            onClick={() => {
              setError("");
              setEditing("new");
            }}
          >
            New milestone
          </Button>
        </div>
      </header>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {[
          {
            label: "Total milestones",
            count: pagination.total,
            Icon: Layers3,
            tone: "text-sky-600 bg-sky-50"
          },
          {
            label: "Active milestones",
            count: pagination.activeTotal,
            Icon: Activity,
            tone: "text-emerald-600 bg-emerald-50"
          }
        ].map(({ label, count, Icon, tone }) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all hover:border-slate-300 hover:shadow-md sm:p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {label}
              </p>
              <div className={`grid size-8 shrink-0 place-items-center rounded-lg ${tone}`}>
                <Icon size={16} />
              </div>
            </div>
            <p className="mt-2.5 text-2xl font-bold tabular-nums text-slate-900">{count}</p>
          </div>
        ))}
      </div>

      {/* Section Intro */}
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-slate-900">
          <Layers3 size={19} className="text-sky-700" />
          <h2 className="text-lg font-semibold tracking-tight">Progression stages</h2>
        </div>
        <p className="text-sm leading-6 text-slate-600">
          Progress runs from the minimum deposit to the maximum approved deposit. Completing a stage
          unlocks its withdrawal percentage.
        </p>
      </div>

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle size={18} className="shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
            className="rounded-lg p-1 text-rose-500 transition hover:bg-rose-100 hover:text-rose-800"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Milestones Grid */}
      {loading ? (
        <MilestoneSkeletonGrid />
      ) : !items.length ? (
        <MilestoneEmptyState />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {items.map((item) => (
            <article
              key={item._id}
              className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:border-slate-300 hover:shadow-md"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full border border-sky-200/80 bg-sky-50 px-3 py-1 text-xs font-semibold tabular-nums text-sky-800">
                    Stage {item.order}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                      item.active
                        ? "border-emerald-200/80 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-slate-100 text-slate-600"
                    }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${
                        item.active ? "bg-emerald-500" : "bg-slate-400"
                      }`}
                    />
                    {item.active ? "Active" : "Inactive"}
                  </span>
                </div>

                <h3 className="mt-4 break-words text-xl font-semibold tracking-tight text-slate-900">
                  {item.name}
                </h3>
                {item.description && (
                  <p className="mt-1.5 break-words text-sm leading-6 text-slate-600">
                    {item.description}
                  </p>
                )}

                <div className="mt-4 rounded-xl border border-slate-200/70 bg-slate-50/80 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Deposit range
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm font-semibold tabular-nums text-slate-900 sm:text-base">
                    <span>{formatDeposit(item.minDeposit ?? 0)}</span>
                    <ArrowRight size={16} className="shrink-0 text-slate-400" />
                    <span>{formatDeposit(item.maxApprovedDeposit ?? item.requiredDeposit)}</span>
                  </div>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                    <div className="h-full w-full rounded-full bg-gradient-to-r from-sky-400 to-sky-700" />
                  </div>
                  <p className="mt-3 text-sm text-slate-600">
                    Profit eligibility{" "}
                    <strong className="font-semibold tabular-nums text-slate-900">
                      {item.withdrawalPercent}%
                    </strong>
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <Button
                  variant="secondary"
                  icon={<Eye size={15} />}
                  onClick={() => setDetail(item)}
                >
                  Details
                </Button>
                <Button
                  variant="secondary"
                  icon={<Pencil size={15} />}
                  disabled={busy}
                  onClick={() => {
                    setError("");
                    setEditing(item);
                  }}
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void change(item)}
                >
                  {item.active ? "Deactivate" : "Activate"}
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Load More Pagination */}
      {pagination.page < pagination.pages && (
        <div className="flex justify-center pt-1">
          <Button variant="secondary" disabled={busy} onClick={() => void loadMore()}>
            {busy ? "Loading…" : "View more milestones"}
          </Button>
        </div>
      )}

      {/* Milestone Details Modal */}
      <Modal
        open={Boolean(detail)}
        title="Milestone details"
        onClose={() => setDetail(null)}
        className="max-h-[90dvh] max-w-xl overflow-y-auto p-4 sm:p-6"
      >
        {detail && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 p-5 text-white shadow-md">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-300 tabular-nums">
                Stage {detail.order}
              </p>
              <h3 className="mt-1.5 break-words text-2xl font-semibold tracking-tight">
                {detail.name}
              </h3>
              <p className="mt-1.5 text-xs font-medium text-slate-300">
                Status: {detail.active ? "Active" : "Inactive"}
              </p>
            </div>

            <p className="text-sm leading-6 text-slate-600">
              {detail.description || "No description provided."}
            </p>

            <dl className="grid gap-2.5 sm:grid-cols-2">
              {[
                ["Minimum deposit", formatDeposit(detail.minDeposit ?? 0)],
                [
                  "Maximum approved deposit",
                  formatDeposit(detail.maxApprovedDeposit ?? detail.requiredDeposit)
                ],
                ["Profit withdrawal eligibility", `${detail.withdrawalPercent}%`],
                ["Progression order", String(detail.order)]
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5"
                >
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {label}
                  </dt>
                  <dd className="mt-1 break-words text-sm font-semibold tabular-nums text-slate-900">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Modal>

      {/* Create / Edit Milestone Modal */}
      <Modal
        open={editing !== null}
        title={editing === "new" ? "Create milestone" : "Edit milestone"}
        className="max-h-[90dvh] max-w-xl overflow-y-auto p-4 sm:p-6"
        onClose={() => {
          if (!busy) setEditing(null);
        }}
      >
        <form onSubmit={save} className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl border border-sky-200/70 bg-sky-50/60 px-3.5 py-2.5 text-sm font-semibold text-sky-800">
            <SlidersHorizontal size={16} />
            <span>Stage settings</span>
          </div>

          <label className="block text-sm font-semibold text-slate-800">
            Name
            <input
              className={field}
              name="name"
              required
              maxLength={120}
              defaultValue={current?.name ?? ""}
            />
          </label>

          <label className="block text-sm font-semibold text-slate-800">
            Description
            <textarea
              className={field}
              name="description"
              rows={3}
              maxLength={2000}
              defaultValue={current?.description ?? ""}
            />
          </label>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-slate-800">
              Minimum deposit
              <input
                className={`${field} tabular-nums`}
                name="minDeposit"
                type="number"
                min="0"
                step="any"
                required
                defaultValue={current?.minDeposit ?? 0}
              />
            </label>

            <label className="block text-sm font-semibold text-slate-800">
              Maximum approved deposit
              <input
                className={`${field} tabular-nums`}
                name="maxApprovedDeposit"
                type="number"
                min="0.00000001"
                step="any"
                required
                defaultValue={current?.maxApprovedDeposit ?? current?.requiredDeposit ?? ""}
              />
            </label>

            <label className="block text-sm font-semibold text-slate-800">
              Progression order
              <input
                className={`${field} tabular-nums`}
                name="order"
                type="number"
                min="0"
                max="1000000"
                step="1"
                required
                defaultValue={current?.order ?? nextOrder}
              />
            </label>

            <label className="block text-sm font-semibold text-slate-800">
              Profit eligibility (%)
              <input
                className={`${field} tabular-nums`}
                name="withdrawalPercent"
                type="number"
                min="0"
                max="100"
                step="any"
                required
                defaultValue={current?.withdrawalPercent ?? 0}
              />
            </label>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-slate-800">
            <input
              name="active"
              type="checkbox"
              className="size-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              defaultChecked={current?.active ?? true}
            />
            <span>Active milestone</span>
          </label>

          {error && (
            <p role="alert" className="text-sm font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setError("");
                setEditing(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save milestone"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}