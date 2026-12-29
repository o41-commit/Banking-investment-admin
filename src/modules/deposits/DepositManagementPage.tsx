"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpDown,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Pencil,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { adminApi } from "@/services/adminApi";
import { Button } from "@/shared/components/Button";
import { Modal } from "@/shared/components/Modal";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatusBadge } from "@/shared/components/StatusBadge";
import { formatCurrency } from "@/shared/lib/utils";
import type { MoneyRequest, StatusTone, TransactionStatus } from "@/shared/types";

type DepositAction = "approve" | "reject" | "edit";
type SortField = "id" | "user" | "amount" | "riskScore" | "createdAt";
type SortDirection = "asc" | "desc";

const statusTone: Record<TransactionStatus, StatusTone> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  paid: "success",
  failed: "danger",
};

function amountLabel(row: MoneyRequest) {
  return row.status === "pending" || row.amount <= 0
    ? "Awaiting verification"
    : `${formatCurrency(row.amount)} ${row.asset}`;
}

export function DepositManagementPage() {
  const [rows, setRows] = useState<MoneyRequest[]>([]);
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<SortField>("createdAt");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [selected, setSelected] = useState<MoneyRequest | null>(null);
  const [action, setAction] = useState<DepositAction>("approve");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadDeposits = useCallback(async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    try {
      const data = await adminApi.deposits();
      setRows(data);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load deposits");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDeposits();
    const interval = window.setInterval(() => void loadDeposits(), 15000);
    return () => window.clearInterval(interval);
  }, [loadDeposits]);

  const metrics = useMemo(() => {
    const total = rows.length;
    const pending = rows.filter((row) => row.status === "pending").length;
    const approved = rows.filter((row) => row.status === "approved").length;
    const highRisk = rows.filter((row) => row.riskScore > 70).length;
    return [
      {
        label: "Total deposits",
        value: total,
        hint: "All submitted records",
        accent: "border-l-slate-400",
      },
      {
        label: "Awaiting review",
        value: pending,
        hint: "Needs verification",
        accent: "border-l-amber-500",
      },
      {
        label: "Approved & high risk",
        value: `${approved} / ${highRisk}`,
        hint: "Verified / Risk > 70",
        accent: "border-l-emerald-500",
      },
    ];
  }, [rows]);

  const visibleRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = query
      ? rows.filter((row) =>
          [
            row.id,
            row.user,
            row.asset,
            row.status,
            row.txHash ?? "",
            String(row.amount),
            String(row.riskScore),
          ]
            .join(" ")
            .toLowerCase()
            .includes(query),
        )
      : rows;

    return [...filtered].sort((a, b) => {
      const factor = sortDirection === "asc" ? 1 : -1;
      if (sortField === "amount" || sortField === "riskScore") {
        return (Number(a[sortField] ?? 0) - Number(b[sortField] ?? 0)) * factor;
      }
      return (
        String(a[sortField] ?? "").localeCompare(String(b[sortField] ?? ""), undefined, {
          sensitivity: "base",
        }) * factor
      );
    });
  }, [rows, search, sortField, sortDirection]);

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection(field === "amount" || field === "riskScore" ? "desc" : "asc");
    }
  }

  function copyHash(id: string, hash?: string | null) {
    if (!hash || typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(hash).then(() => {
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1600);
    });
  }

  function openAction(row: MoneyRequest, nextAction: DepositAction) {
    setSelected(row);
    setAction(nextAction);
    setAmount(row.amount > 0 ? String(row.amount) : "");
    setNote("");
    setError(null);
  }

  function closeAction() {
    if (saving) return;
    setSelected(null);
    setAmount("");
    setNote("");
    setError(null);
  }

  async function submitAction() {
    if (!selected || saving) return;
    setError(null);

    const verifiedAmount = Number(amount);
    if (action !== "reject" && (!Number.isFinite(verifiedAmount) || verifiedAmount <= 0)) {
      setError("Enter the actual amount verified on the blockchain.");
      return;
    }
    if (action === "reject" && note.trim().length < 3) {
      setError("Please provide a short reason for rejecting this deposit.");
      return;
    }

    setSaving(true);
    try {
      if (action === "approve") {
        await adminApi.approveDeposit(selected.id, {
          amount: verifiedAmount,
          adminNotes: note.trim() || undefined,
        });
      } else if (action === "edit") {
        await adminApi.updateDepositAmount(selected.id, {
          amount: verifiedAmount,
          adminNotes: note.trim() || undefined,
        });
      } else {
        await adminApi.rejectDeposit(selected.id, note.trim());
      }

      setSelected(null);
      setAmount("");
      setNote("");
      await loadDeposits();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update deposit");
    } finally {
      setSaving(false);
    }
  }

  function downloadCsv(headers: string[], data: string[][], filename: string) {
    const csvContent = [headers, ...data]
      .map((line) =>
        line.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","),
      )
      .join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  function exportDeposits() {
    if (!rows.length) return;
    downloadCsv(
      ["Deposit ID", "User", "Amount", "Asset", "Transaction hash", "Risk score", "Status", "Submitted"],
      rows.map((row) => [
        row.id,
        row.user,
        row.amount > 0 ? String(row.amount) : "Unverified",
        row.asset,
        row.txHash ?? "",
        String(row.riskScore),
        row.status,
        row.createdAt,
      ]),
      "deposits.csv",
    );
  }

  function renderActions(row: MoneyRequest) {
    const isPending = row.status === "pending";
    const isApproved = row.status === "approved";
    const isRejected = row.status === "rejected";
    const locked = !isPending && !isApproved;

    return (
      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <Button
          variant="primary"
          className={`h-8 justify-center gap-1.5 rounded-lg px-3 text-xs font-medium shadow-none transition ${
            isApproved
              ? "bg-emerald-700/90 text-white"
              : "bg-emerald-600 text-white hover:bg-emerald-700"
          }`}
          icon={<CheckCircle2 size={14} />}
          disabled={!isPending}
          title={
            isApproved
              ? "This deposit is already approved"
              : locked
                ? "This deposit cannot be approved in its current status"
                : "Verify and approve deposit"
          }
          onClick={() => openAction(row, "approve")}
        >
          {isApproved ? "Approved" : "Approve"}
        </Button>
        <Button
          variant="danger"
          className="h-8 justify-center gap-1.5 rounded-lg px-3 text-xs font-medium shadow-none transition"
          icon={<XCircle size={14} />}
          disabled={locked || isRejected}
          title={
            isApproved
              ? "Reject this approved deposit and reverse its wallet credit"
              : isRejected
                ? "This deposit has already been rejected"
                : locked
                  ? "This deposit cannot be rejected in its current status"
                  : "Reject deposit"
          }
          onClick={() => openAction(row, "reject")}
        >
          Reject
        </Button>
        <Button
          variant="secondary"
          className="h-8 justify-center gap-1.5 rounded-lg px-3 text-xs font-medium shadow-none transition"
          icon={<Pencil size={13} />}
          disabled={!isApproved}
          title={
            isApproved
              ? "Edit the verified amount"
              : "Approve the deposit before editing its credited amount"
          }
          onClick={() => openAction(row, "edit")}
        >
          Edit amount
        </Button>
      </div>
    );
  }

  const sortOptions: { field: SortField; label: string }[] = [
    { field: "createdAt", label: "Submitted" },
    { field: "amount", label: "Amount" },
    { field: "riskScore", label: "Risk" },
    { field: "user", label: "User" },
  ];

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <SectionHeader
        eyebrow="Deposit management"
        title="Review and verify deposits"
        actions={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            <Button
              variant="secondary"
              className="w-full justify-center sm:w-auto"
              icon={
                <RefreshCw
                  size={15}
                  className={refreshing ? "animate-spin text-slate-600" : "text-slate-500"}
                />
              }
              onClick={() => void loadDeposits(true)}
              disabled={loading || refreshing}
            >
              {refreshing ? "Syncing..." : "Refresh"}
            </Button>
            <Button
              variant="secondary"
              className="w-full justify-center sm:w-auto"
              icon={<FileText size={16} />}
              onClick={exportDeposits}
              disabled={!rows.length}
            >
              Export CSV
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className={`min-w-0 rounded-2xl border border-slate-200/80 border-l-4 ${metric.accent} bg-white p-4 shadow-xs transition-colors hover:border-slate-300`}
          >
            <p className="truncate text-xs font-semibold uppercase tracking-wider text-slate-500">
              {metric.label}
            </p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-ink">
              {loading ? "—" : metric.value}
            </p>
            <p className="mt-1 truncate text-xs text-slate-400">{metric.hint}</p>
          </div>
        ))}
      </div>

      {error && !selected ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50/90 p-4 text-sm text-red-800 shadow-xs sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert size={18} className="mt-0.5 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
          <Button
            variant="secondary"
            className="h-8 shrink-0 bg-white"
            onClick={() => void loadDeposits(true)}
          >
            Try again
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="relative min-w-0 flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by user, deposit ID, transaction hash, status..."
            className="input w-full pr-9 pl-9 text-sm"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-slate-500">Sort by:</span>
          {sortOptions.map((item) => {
            const active = sortField === item.field;
            return (
              <button
                key={item.field}
                type="button"
                onClick={() => toggleSort(item.field)}
                className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-slate-50/70 text-slate-600 hover:bg-slate-100 hover:text-ink"
                }`}
              >
                <span>{item.label}</span>
                <ArrowUpDown
                  size={12}
                  className={active && sortDirection === "asc" ? "rotate-180 transition-transform" : "transition-transform"}
                />
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div
          aria-busy="true"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {[0, 1, 2, 3, 4, 5].map((skeleton) => (
            <div
              key={skeleton}
              className="h-64 animate-pulse rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
            />
          ))}
        </div>
      ) : visibleRows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-xs">
          <p className="text-sm font-semibold text-ink">No matching deposits found</p>
          <p className="mt-1 text-xs text-slate-500">
            {search
              ? "Try clearing or adjusting your search query."
              : "Deposit submissions will appear here automatically."}
          </p>
          {search ? (
            <Button
              variant="secondary"
              className="mt-4 h-8 text-xs"
              onClick={() => setSearch("")}
            >
              Reset search
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleRows.map((row) => (
            <article
              key={row.id}
              className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-4 shadow-xs transition hover:border-slate-300 hover:shadow-sm sm:p-5"
            >
              <div className="min-w-0 space-y-3.5">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{row.user}</p>
                    <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400" title={row.id}>
                      {row.id}
                    </p>
                  </div>
                  <StatusBadge tone={statusTone[row.status]}>{row.status}</StatusBadge>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50/90 px-3.5 py-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Verified amount
                  </p>
                  <p className="mt-1 truncate text-base font-bold tabular-nums text-ink">
                    {amountLabel(row)}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="text-slate-400">Risk score</p>
                    <div className="mt-1">
                      <StatusBadge
                        tone={
                          row.riskScore > 70 ? "danger" : row.riskScore > 35 ? "warning" : "success"
                        }
                      >
                        {row.riskScore}/100
                      </StatusBadge>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="text-slate-400">Submitted</p>
                    <p className="mt-1 break-words font-medium text-ink">{row.createdAt}</p>
                  </div>
                </div>

                <div className="min-w-0 border-t border-slate-100 pt-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Transaction hash
                    </p>
                    {row.txHash ? (
                      <button
                        type="button"
                        onClick={() => copyHash(row.id, row.txHash)}
                        className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-ink"
                      >
                        {copiedId === row.id ? (
                          <>
                            <Check size={12} className="text-emerald-600" />
                            <span className="text-emerald-700">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    ) : null}
                  </div>
                  <p
                    className="mt-1 truncate rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-600"
                    title={row.txHash ?? undefined}
                  >
                    {row.txHash || "Not provided"}
                  </p>
                </div>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Deposit actions
                </p>
                {renderActions(row)}
              </div>
            </article>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        title={
          action === "approve"
            ? "Verify and approve deposit"
            : action === "edit"
              ? "Adjust verified deposit amount"
              : "Reject deposit"
        }
        onClose={closeAction}
      >
        {selected ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink">
                  <ShieldCheck size={16} className="shrink-0 text-emerald-600" />
                  <span className="truncate">{selected.user}</span>
                </div>
                <StatusBadge tone={statusTone[selected.status]}>{selected.status}</StatusBadge>
              </div>
              <p className="mt-2 break-all rounded-lg bg-white px-2.5 py-1.5 font-mono text-xs leading-5 text-slate-600 ring-1 ring-slate-200/70">
                {selected.txHash || "No transaction hash submitted"}
              </p>
              <p className="mt-2.5 text-xs leading-5 text-slate-500">
                {action === "edit"
                  ? `Current recorded amount: ${selected.amount} ${selected.asset}`
                  : action === "reject" && selected.status === "approved"
                    ? `This deposit is already approved. Confirming rejection will remove ${selected.amount} ${selected.asset} from the user's available wallet balance.`
                    : "Confirm the transaction on the blockchain before taking action."}
              </p>
            </div>

            {action !== "reject" ? (
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-ink">
                  Verified amount ({selected.asset})
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.00000001"
                  autoFocus
                  className="input w-full tabular-nums"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="Enter the actual amount received"
                  disabled={saving}
                />
                <span className="mt-1.5 block text-xs leading-5 text-slate-500">
                  {action === "approve"
                    ? "This exact amount will be credited to the user's wallet."
                    : "The user's wallet balance and deposit record will be adjusted to this amount."}
                </span>
              </label>
            ) : null}

            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-ink">
                {action === "reject" ? "Reason for rejection (required)" : "Admin note (optional)"}
              </span>
              <textarea
                className="input min-h-24 w-full resize-y py-3"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={
                  action === "reject"
                    ? "Explain why this deposit cannot be approved"
                    : "Add an internal verification note"
                }
                disabled={saving}
              />
            </label>

            {error ? (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            ) : null}

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                className="w-full justify-center sm:w-auto"
                onClick={closeAction}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                variant={action === "reject" ? "danger" : "primary"}
                className={
                  action === "approve"
                    ? "w-full justify-center bg-emerald-600 hover:bg-emerald-700 sm:w-auto"
                    : "w-full justify-center sm:w-auto"
                }
                icon={
                  action === "approve" ? (
                    <CheckCircle2 size={16} />
                  ) : action === "reject" ? (
                    <XCircle size={16} />
                  ) : (
                    <Pencil size={15} />
                  )
                }
                onClick={() => void submitAction()}
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : action === "approve"
                    ? "Confirm approval"
                    : action === "edit"
                      ? "Save amount"
                      : "Confirm rejection"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}