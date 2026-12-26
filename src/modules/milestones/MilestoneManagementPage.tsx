"use client";

import { useCallback, useEffect, useState } from "react";
import { adminApi } from "@/services/adminApi";
import { Button } from "@/shared/components/Button";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { Modal } from "@/shared/components/Modal";
import { Flag, Pencil, Power, Plus, Loader2, Trash2 } from "lucide-react";

type Milestone = {
  _id?: string;
  id?: string;
  name: string;
  description?: string;
  minDeposit: number;
  maxDeposit: number;
  currency: "USD" | "EUR";
  requiredTotalDeposit?: number;
  withdrawalEligibilityPercent: number;
  sortOrder: number;
  enabled: boolean;
  createdAt?: string;
  updatedAt?: string;
};

const blank = {
  name: "",
  description: "",
  minDeposit: "",
  maxDeposit: "",
  currency: "USD" as "USD" | "EUR",
  withdrawalEligibilityPercent: "0",
  sortOrder: "0",
  enabled: true,
};

export function MilestoneManagementPage() {
  const [items, setItems] = useState<Milestone[]>([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await adminApi.milestones();
      setItems(Array.isArray(result) ? (result as Milestone[]) : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load milestones.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function edit(item: Milestone) {
    setEditing(item._id || item.id || null);
    setForm({
      name: item.name,
      description: item.description || "",
      minDeposit: String(item.minDeposit ?? item.requiredTotalDeposit ?? ""),
      maxDeposit: String(item.maxDeposit ?? item.requiredTotalDeposit ?? ""),
      currency: item.currency === "EUR" ? "EUR" : "USD",
      withdrawalEligibilityPercent: String(item.withdrawalEligibilityPercent),
      sortOrder: String(item.sortOrder ?? 0),
      enabled: item.enabled,
    });
    setError("");
    setNotice("");
  }

  function reset() {
    setEditing(null);
    setForm(blank);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      minDeposit: Number(form.minDeposit),
      maxDeposit: Number(form.maxDeposit),
      currency: form.currency,
      withdrawalEligibilityPercent: Number(form.withdrawalEligibilityPercent),
      sortOrder: Number(form.sortOrder),
      enabled: form.enabled,
    };
    try {
      if (editing) await adminApi.updateMilestone(editing, payload);
      else await adminApi.createMilestone(payload);
      setNotice(editing ? "Milestone updated." : "Milestone created.");
      reset();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save milestone.");
    } finally {
      setSaving(false);
    }
  }

  async function toggle(item: Milestone) {
    const id = item._id || item.id;
    if (!id) return;
    setError("");
    setNotice("");
    try {
      await adminApi.updateMilestone(id, { enabled: !item.enabled });
      setNotice(
        item.enabled ? "Milestone deactivated." : "Milestone activated.",
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update milestone.");
    }
  }

  async function remove(item: Milestone) {
    const id = item._id || item.id;
    if (!id || deleting) return;
    const confirmed = window.confirm(
      `Delete "${item.name}" permanently? This action cannot be undone.`,
    );
    if (!confirmed) return;

    setDeleting(id);
    setError("");
    setNotice("");
    try {
      await adminApi.deleteMilestone(id);
      if (selected === id) setSelected(null);
      if (editing === id) reset();
      setNotice(`"${item.name}" was deleted.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete milestone.");
    } finally {
      setDeleting(null);
    }
  }

  const selectedDetail = selected
    ? items.find((item) => (item._id || item.id) === selected)
    : null;

  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      <SectionHeader
        title="Milestone Management"
        eyebrow="Programme configuration"
      />

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}

      {notice ? (
        <p
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          {notice}
        </p>
      ) : null}

      <div className="grid items-start gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* Milestone List */}
        <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line p-4 sm:p-5">
            <div className="min-w-0">
              <h2 className="font-semibold text-ink">Configured milestones</h2>
              <p className="mt-1 text-xs text-slate-500">
                Manage visibility, deposit targets and eligibility.
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {items.length} total
            </span>
          </div>

          {loading ? (
            <div className="flex items-center gap-2 p-6 text-sm text-slate-500 sm:p-8">
              <Loader2 size={16} className="animate-spin" /> Loading milestones…
            </div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center sm:p-10">
              <Flag className="mx-auto text-slate-300" size={28} />
              <p className="mt-3 font-semibold text-ink">No milestones yet</p>
              <p className="mt-1 text-sm text-slate-500">
                Create your first milestone using the form.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {[...items]
                .sort(
                  (a, b) =>
                    a.sortOrder - b.sortOrder ||
                    (a.minDeposit ?? a.requiredTotalDeposit ?? 0) - (b.minDeposit ?? b.requiredTotalDeposit ?? 0),
                )
                .map((item, index) => {
                  const id = item._id || item.id || null;
                  const isOpen = selected === id;
                  return (
                    <article
                      key={id || item.name}
                      className="flex flex-col gap-4 p-4 sm:p-5 2xl:flex-row 2xl:items-center 2xl:justify-between"
                    >
                      <div className="flex min-w-0 gap-3">
                        <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
                          <Flag size={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="break-words font-semibold text-ink">
                              {item.name}
                            </h3>
                            <span
                              className={
                                item.enabled
                                  ? "rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700"
                                  : "rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500"
                              }
                            >
                              {item.enabled ? "Active" : "Inactive"}
                            </span>
                          </div>
                          <p className="mt-1 break-words text-sm text-slate-500">
                            {item.description || "No description."}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                            <span>Deposit range: {Number(item.minDeposit ?? item.requiredTotalDeposit ?? 0).toLocaleString()} – {Number(item.maxDeposit ?? item.requiredTotalDeposit ?? 0).toLocaleString()} {item.currency || "USD"}</span>
                            <span>
                              Profit eligibility:{" "}
                              {item.withdrawalEligibilityPercent}%
                            </span>
                            <span>Order: {item.sortOrder ?? index}</span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:pl-[52px] 2xl:shrink-0 2xl:pl-0">
                        <Button
                          variant="secondary"
                          className="justify-center"
                          onClick={() => setSelected(isOpen ? null : id)}
                        >
                          {isOpen ? "Hide details" : "View details"}
                        </Button>
                        <Button
                          variant="secondary"
                          className="justify-center"
                          onClick={() => edit(item)}
                        >
                          <Pencil size={14} /> Edit
                        </Button>
                        <Button
                          variant="ghost"
                          className="justify-center"
                          onClick={() => void toggle(item)}
                        >
                          <Power size={14} />{" "}
                          {item.enabled ? "Deactivate" : "Activate"}
                        </Button>
                        <Button
                          variant="danger"
                          className="justify-center"
                          disabled={!id || deleting === id}
                          onClick={() => void remove(item)}
                        >
                          {deleting === id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                          {deleting === id ? "Deleting…" : "Delete"}
                        </Button>
                      </div>
                    </article>
                  );
                })}
            </div>
          )}
        </section>

        {/* Create / Edit Form */}
        <section className="min-w-0 rounded-xl border border-line bg-white p-4 shadow-sm sm:p-5 xl:sticky xl:top-6">
          <div className="mb-4 flex items-center gap-3 sm:mb-5">
            <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
              <Plus size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold text-ink">
                {editing ? "Edit milestone" : "Create milestone"}
              </h2>
              <p className="text-xs text-slate-500">
                Define the rules for this level.
              </p>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <label className="block text-sm font-medium text-ink">
              Name
              <input
                required
                minLength={2}
                maxLength={100}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1.5 h-10 w-full rounded-md border border-line px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              />
            </label>

            <label className="block text-sm font-medium text-ink">
              Description
              <textarea
                rows={3}
                maxLength={1000}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="mt-1.5 w-full rounded-md border border-line px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              />
            </label>

            <fieldset className="block text-sm font-medium text-ink">
              <legend>Milestone currency</legend>
              <div className="mt-1.5 grid grid-cols-2 gap-2" role="group" aria-label="Choose milestone currency">
                <button
                  type="button"
                  aria-pressed={form.currency === "USD"}
                  onClick={() => setForm((current) => ({ ...current, currency: "USD" }))}
                  className={form.currency === "USD"
                    ? "h-11 rounded-md border border-brand bg-brand/10 px-3 text-sm font-semibold text-brand ring-1 ring-brand"
                    : "h-11 rounded-md border border-line bg-white px-3 text-sm font-medium text-slate-600 hover:border-brand/50"}
                >
                  $ US Dollar (USD)
                </button>
                <button
                  type="button"
                  aria-pressed={form.currency === "EUR"}
                  onClick={() => setForm((current) => ({ ...current, currency: "EUR" }))}
                  className={form.currency === "EUR"
                    ? "h-11 rounded-md border border-brand bg-brand/10 px-3 text-sm font-semibold text-brand ring-1 ring-brand"
                    : "h-11 rounded-md border border-line bg-white px-3 text-sm font-medium text-slate-600 hover:border-brand/50"}
                >
                  € Euro (EUR)
                </button>
              </div>
              <p className="mt-1 text-xs font-normal text-slate-500">
                Select the fiat currency for the progress range. Cumulative approved deposits complete the milestone at the maximum.
              </p>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <label className="block text-sm font-medium text-ink">
                Progress range start ({form.currency})
                <input
                  required
                  type="number"
                  min="0"
                  step="any"
                  value={form.minDeposit}
                  onChange={(e) =>
                    setForm({ ...form, minDeposit: e.target.value })
                  }
                  className="mt-1.5 h-10 w-full rounded-md border border-line px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                />
              </label>


              <label className="block text-sm font-medium text-ink">
                Completion target ({form.currency})
                <input required type="number" min={form.minDeposit || "0"} step="any" value={form.maxDeposit}
                  onChange={(e) => setForm({ ...form, maxDeposit: e.target.value })}
                  className="mt-1.5 h-10 w-full rounded-md border border-line px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15" />
              </label>
              <label className="block text-sm font-medium text-ink">
                Profit withdrawal eligibility (%)
                <input
                  required
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={form.withdrawalEligibilityPercent}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      withdrawalEligibilityPercent: e.target.value,
                    })
                  }
                  className="mt-1.5 h-10 w-full rounded-md border border-line px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
                />
              </label>
            </div>

            <label className="block text-sm font-medium text-ink">
              Display order
              <input
                required
                type="number"
                min="0"
                step="1"
                value={form.sortOrder}
                onChange={(e) =>
                  setForm({ ...form, sortOrder: e.target.value })
                }
                className="mt-1.5 h-10 w-full rounded-md border border-line px-3 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/15"
              />
            </label>

            <label className="flex items-center gap-2 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) =>
                  setForm({ ...form, enabled: e.target.checked })
                }
                className="size-4 rounded border-line text-brand"
              />
              Active and visible to users
            </label>

            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="submit"
                disabled={saving}
                className="w-full justify-center sm:w-auto"
              >
                {saving ? (
                  <Loader2 className="animate-spin" size={15} />
                ) : (
                  <Plus size={15} />
                )}{" "}
                {editing ? "Save changes" : "Create milestone"}
              </Button>
              {editing ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full justify-center sm:w-auto"
                  onClick={reset}
                >
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        </section>
      </div>

      {/* Details Modal with Full-Screen Backdrop Blur */}
      <Modal
        open={Boolean(selectedDetail)}
        title={selectedDetail?.name ?? "Milestone details"}
        onClose={() => setSelected(null)}
        className="max-w-2xl"
      >
        {selectedDetail ? (
          <>
            <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand">
              <Flag size={15} /> Milestone details
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Programme configuration
              </p>
              <span className={selectedDetail.enabled
                ? "rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"
                : "rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600"}>
                {selectedDetail.enabled ? "Active" : "Inactive"}
              </span>
            </div>
            <p className="mt-3 break-words text-sm leading-7 text-slate-600">
              {selectedDetail.description || "No description has been added for this milestone."}
            </p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <article className="rounded-xl border border-line bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Minimum deposit</p>
                <p className="mt-2 break-words text-lg font-bold text-ink sm:text-xl">{Number(selectedDetail.minDeposit ?? selectedDetail.requiredTotalDeposit ?? 0).toLocaleString()} {selectedDetail.currency || "USD"}</p>
                <span className="text-xs text-slate-500">Progress range start</span>
              </article>
              <article className="rounded-xl border border-line bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Maximum deposit</p>
                <p className="mt-2 break-words text-lg font-bold text-ink sm:text-xl">{Number(selectedDetail.maxDeposit ?? selectedDetail.requiredTotalDeposit ?? 0).toLocaleString()} {selectedDetail.currency || "USD"}</p>
                <span className="text-xs text-slate-500">Cumulative completion target</span>
              </article>
              <article className="rounded-xl border border-line bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Profit withdrawal eligibility</p>
                <p className="mt-2 text-lg font-bold text-ink sm:text-xl">{selectedDetail.withdrawalEligibilityPercent}%</p>
                <span className="text-xs text-slate-500">Eligible profit percentage</span>
              </article>
              <article className="rounded-xl border border-line bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Display order</p>
                <p className="mt-2 text-lg font-bold text-ink sm:text-xl">{selectedDetail.sortOrder}</p>
              </article>
              <article className="rounded-xl border border-line bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Visibility</p>
                <p className="mt-2 text-base font-bold text-ink sm:text-lg">{selectedDetail.enabled ? "Visible to users" : "Hidden from users"}</p>
              </article>
              <article className="rounded-xl border border-line bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Created</p>
                <p className="mt-2 text-sm font-semibold text-ink">{selectedDetail.createdAt ? new Date(selectedDetail.createdAt).toLocaleString() : "Not available"}</p>
              </article>
              <article className="rounded-xl border border-line bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Last updated</p>
                <p className="mt-2 text-sm font-semibold text-ink">{selectedDetail.updatedAt ? new Date(selectedDetail.updatedAt).toLocaleString() : "Not available"}</p>
              </article>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
              <Button variant="secondary" className="w-full justify-center sm:w-auto" onClick={() => setSelected(null)}>Close details</Button>
              <Button className="w-full justify-center sm:w-auto" onClick={() => { const detail = selectedDetail; setSelected(null); edit(detail); }}>
                <Pencil size={14} /> Edit milestone
              </Button>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}