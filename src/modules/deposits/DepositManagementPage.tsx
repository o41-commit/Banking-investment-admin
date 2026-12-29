"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, FileText, Pencil, ShieldCheck, XCircle } from "lucide-react";
import { adminApi } from "@/services/adminApi";
import { Button } from "@/shared/components/Button";
import { DataTable, type Column } from "@/shared/components/DataTable";
import { Modal } from "@/shared/components/Modal";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatusBadge } from "@/shared/components/StatusBadge";
import { formatCurrency } from "@/shared/lib/utils";
import type { MoneyRequest, StatusTone, TransactionStatus } from "@/shared/types";

type DepositAction = "approve" | "reject" | "edit";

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
  const [selected, setSelected] = useState<MoneyRequest | null>(null);
  const [action, setAction] = useState<DepositAction>("approve");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadDeposits = useCallback(async () => {
    try {
      setRows(await adminApi.deposits());
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load deposits");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDeposits();
    const interval = window.setInterval(() => void loadDeposits(), 15000);
    return () => window.clearInterval(interval);
  }, [loadDeposits]);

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

  const columns: Column<MoneyRequest>[] = [
    { key: "id", header: "Deposit ID", sortable: true, className: "max-w-36 truncate font-mono text-xs" },
    { key: "user", header: "User", sortable: true },
    {
      key: "amount",
      header: "Verified amount",
      sortable: true,
      render: amountLabel,
    },
    {
      key: "txHash",
      header: "Transaction hash",
      render: (row) => (
        <span className="block max-w-44 truncate font-mono text-xs" title={row.txHash ?? ""}>
          {row.txHash || "Not provided"}
        </span>
      ),
    },
    {
      key: "riskScore",
      header: "Risk",
      sortable: true,
      render: (row) => (
        <StatusBadge tone={row.riskScore > 70 ? "danger" : row.riskScore > 35 ? "warning" : "success"}>
          {row.riskScore}/100
        </StatusBadge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge tone={statusTone[row.status]}>{row.status}</StatusBadge>,
    },
    { key: "createdAt", header: "Submitted" },
  ];

  function downloadCsv(headers: string[], data: string[][], filename: string) {
    const csvContent = [headers, ...data]
      .map((line) => line.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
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
      rows.map((row) => [row.id, row.user, row.amount > 0 ? String(row.amount) : "Unverified", row.asset, row.txHash ?? "", String(row.riskScore), row.status, row.createdAt]),
      "deposits.csv",
    );
  }

  function renderActions(row: MoneyRequest) {
    const isPending = row.status === "pending";
    const isApproved = row.status === "approved";
    const isRejected = row.status === "rejected";
    const locked = !isPending && !isApproved;

    return (
      <div className="flex min-w-[260px] flex-wrap items-center gap-2">
        <Button
          variant="primary"
          className={`h-9 gap-1.5 rounded-lg px-3 text-xs ${isApproved ? "bg-emerald-700" : "bg-emerald-600 hover:bg-emerald-700"}`}
          icon={<CheckCircle2 size={15} />}
          disabled={!isPending}
          title={isApproved ? "This deposit is already approved" : locked ? "This deposit cannot be approved in its current status" : "Verify and approve deposit"}
          onClick={() => openAction(row, "approve")}
        >
          {isApproved ? "Approved" : "Approve"}
        </Button>
        <Button
          variant="danger"
          className="h-9 gap-1.5 rounded-lg px-3 text-xs"
          icon={<XCircle size={15} />}
          disabled={locked}
          title={isApproved ? "Reject this approved deposit and reverse its wallet credit" : locked ? "This deposit has already been rejected" : "Reject deposit"}
          onClick={() => openAction(row, "reject")}
        >
          Reject
        </Button>
        <Button
          variant="secondary"
          className="h-9 gap-1.5 rounded-lg px-3 text-xs"
          icon={<Pencil size={14} />}
          disabled={!isApproved}
          title={isApproved ? "Edit the verified amount" : "Approve the deposit before editing its credited amount"}
          onClick={() => openAction(row, "edit")}
        >
          Edit amount
        </Button>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <SectionHeader
        eyebrow="Deposit management"
        title="Review and verify deposits"
        actions={
          <Button
            variant="secondary"
            className="w-full sm:w-auto"
            icon={<FileText size={17} />}
            onClick={exportDeposits}
            disabled={!rows.length}
          >
            Export deposits
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          { label: "All deposits", value: rows.length },
          { label: "Awaiting review", value: rows.filter((row) => row.status === "pending").length },
          { label: "Approved", value: rows.filter((row) => row.status === "approved").length },
        ].map((metric) => (
          <div key={metric.label} className="min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
            <p className="text-xs font-medium text-slate-500 sm:text-sm">{metric.label}</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-ink sm:text-2xl">{metric.value}</p>
          </div>
        ))}
      </div>

      {error ? (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <span>{error}</span>
          <Button variant="secondary" className="h-8 shrink-0" onClick={() => void loadDeposits()}>Try again</Button>
        </div>
      ) : null}

      {loading ? (
        <div aria-busy="true" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
          <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
          <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
        </div>
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          searchPlaceholder="Search by user, transaction hash, status..."
          rowActions={renderActions}
          mobileCard={(row) => (
            <div className="min-w-0 space-y-3">
              <div className="flex min-w-0 items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{row.user}</p>
                  <p className="mt-1 truncate font-mono text-[11px] text-slate-400">{row.id}</p>
                </div>
                <StatusBadge tone={statusTone[row.status]}>{row.status}</StatusBadge>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Verified amount</p>
                <p className="mt-1 text-base font-bold text-ink">{amountLabel(row)}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="min-w-0">
                  <p className="text-slate-400">Risk score</p>
                  <p className="mt-1 font-semibold text-ink">{row.riskScore}/100</p>
                </div>
                <div className="min-w-0">
                  <p className="text-slate-400">Submitted</p>
                  <p className="mt-1 break-words font-medium text-ink">{row.createdAt}</p>
                </div>
              </div>
              <div className="min-w-0 border-t border-slate-100 pt-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Transaction hash</p>
                <p className="mt-1 break-all font-mono text-xs text-slate-600">{row.txHash || "Not provided"}</p>
              </div>
              <div className="border-t border-slate-100 pt-3">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">Deposit actions</p>
                {renderActions(row)}
              </div>
            </div>
          )}
        />
      )}

      <Modal
        open={Boolean(selected)}
        title={action === "approve" ? "Verify and approve deposit" : action === "edit" ? "Adjust verified deposit amount" : "Reject deposit"}
        onClose={closeAction}
      >
        {selected ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <ShieldCheck size={16} className="text-slate-500" />
                {selected.user}
              </div>
              <p className="mt-2 break-all font-mono text-xs leading-5 text-slate-500">
                {selected.txHash || "No transaction hash submitted"}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                {action === "edit" ? `Current recorded amount: ${selected.amount} ${selected.asset}` : action === "reject" && selected.status === "approved" ? `This deposit is already approved. Confirming rejection will remove ${selected.amount} ${selected.asset} from the user's available wallet balance.` : "Confirm the transaction on the blockchain before taking action."}
              </p>
            </div>

            {action !== "reject" ? (
              <label className="block">
                <span className="mb-2 block text-sm font-semibold text-ink">Verified amount ({selected.asset})</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.00000001"
                  autoFocus
                  className="input w-full"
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
              <span className="mb-2 block text-sm font-semibold text-ink">
                {action === "reject" ? "Reason for rejection (required)" : "Admin note (optional)"}
              </span>
              <textarea
                className="input min-h-24 w-full resize-y py-3"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={action === "reject" ? "Explain why this deposit cannot be approved" : "Add an internal verification note"}
                disabled={saving}
              />
            </label>

            {error ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
              <Button variant="secondary" className="w-full sm:w-auto" onClick={closeAction} disabled={saving}>
                Cancel
              </Button>
              <Button
                variant={action === "reject" ? "danger" : "primary"}
                className={action === "approve" ? "w-full bg-emerald-600 hover:bg-emerald-700 sm:w-auto" : "w-full sm:w-auto"}
                icon={action === "approve" ? <CheckCircle2 size={16} /> : action === "reject" ? <XCircle size={16} /> : <Pencil size={15} />}
                onClick={() => void submitAction()}
                disabled={saving}
              >
                {saving ? "Saving..." : action === "approve" ? "Confirm approval" : action === "edit" ? "Save amount" : "Confirm rejection"}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
