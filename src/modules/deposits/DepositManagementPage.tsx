"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, FileText, Pencil, XCircle } from "lucide-react";
import { adminApi } from "@/services/adminApi";
import { Button } from "@/shared/components/Button";
import { DataTable, type Column } from "@/shared/components/DataTable";
import { Modal } from "@/shared/components/Modal";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatusBadge } from "@/shared/components/StatusBadge";
import { formatCurrency } from "@/shared/lib/utils";
import type {
  MoneyRequest,
  StatusTone,
  TransactionStatus,
} from "@/shared/types";

const statusTone: Record<TransactionStatus, StatusTone> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  paid: "success",
  failed: "danger",
};

export function DepositManagementPage() {
  const [rows, setRows] = useState<MoneyRequest[]>([]);
  const [selected, setSelected] = useState<MoneyRequest | null>(null);
  const [editing, setEditing] = useState<MoneyRequest | null>(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  function loadDeposits() {
    adminApi
      .deposits()
      .then(setRows)
      .catch((caught) =>
        setError(
          caught instanceof Error ? caught.message : "Unable to load deposits",
        ),
      );
  }

  useEffect(() => {
    loadDeposits();
    const interval = window.setInterval(loadDeposits, 15000);
    return () => window.clearInterval(interval);
  }, []);

  const columns: Column<MoneyRequest>[] = [
    { key: "id", header: "Deposit ID", sortable: true },
    { key: "user", header: "User", sortable: true },
    {
      key: "amount",
      header: "Amount",
      sortable: true,
      render: (row) => `${formatCurrency(row.amount)} ${row.asset}`,
    },
    {
      key: "txHash",
      header: "Transaction hash",
      render: (row) => row.txHash ?? "Pending upload",
    },
    {
      key: "riskScore",
      header: "Risk",
      sortable: true,
      render: (row) => (
        <StatusBadge
          tone={
            row.riskScore > 70
              ? "danger"
              : row.riskScore > 35
                ? "warning"
                : "success"
          }
        >
          {row.riskScore}/100
        </StatusBadge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <StatusBadge tone={statusTone[row.status]}>{row.status}</StatusBadge>
      ),
    },
    { key: "createdAt", header: "Submitted" },
  ];

  function downloadCsv(headers: string[], rows: string[][], filename: string) {
    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","),
      )
      .join("\r\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.setAttribute("download", filename);
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  function exportDeposits() {
    if (rows.length === 0) return;

    const headers = [
      "Deposit ID",
      "User",
      "Amount",
      "Asset",
      "Transaction hash",
      "Risk score",
      "Status",
      "Submitted",
    ];

    const csvRows = rows.map((row) => [
      row.id,
      row.user,
      `${formatCurrency(row.amount)} ${row.asset}`,
      row.asset,
      row.txHash ?? "Pending upload",
      `${row.riskScore}/100`,
      row.status,
      row.createdAt,
    ]);

    downloadCsv(headers, csvRows, "deposits.csv");
  }

  function openEdit(row: MoneyRequest) {
    setEditing(row);
    setAmount(String(row.amount));
    setReason("");
    setEditError(null);
  }

  async function saveAmount() {
    if (!editing || saving) return;
    const next = Number(amount);
    if (!amount.trim() || !Number.isFinite(next) || next <= 0 || next === editing.amount || reason.trim().length < 3) {
      setEditError("Enter a different positive amount and a reason of at least three characters.");
      return;
    }
    setSaving(true);
    setEditError(null);
    try {
      await adminApi.updateDepositAmount(editing.id, { amount: next, expectedAmount: editing.amount, reason: reason.trim() });
      setEditing(null);
      setError(null);
      loadDeposits();
    } catch (caught) {
      setEditError(caught instanceof Error ? caught.message : "Unable to update deposit");
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(row: MoneyRequest, status: TransactionStatus) {
    setError(null);
    try {
      if (status === "approved") await adminApi.approveDeposit(row.id);
      if (status === "rejected") await adminApi.rejectDeposit(row.id, note);
      setSelected(null);
      setNote("");
      loadDeposits();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to update deposit",
      );
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Deposit management"
        title="Review hashes, notes, approvals, and deposit statistics"
        actions={
          <Button
            variant="secondary"
            icon={<FileText size={17} />}
            onClick={exportDeposits}
          >
            Export deposits
          </Button>
        }
      />
      {error ? (
        <p className="rounded-md bg-red-50 p-3 text-sm font-semibold text-red-700">
          {error}
        </p>
      ) : null}
      <DataTable
        rows={rows}
        columns={columns}
        searchPlaceholder="Search deposits by user, hash, asset, status"
        rowActions={(row) => (
          <div className="flex justify-end gap-2">
            {(row.status === "pending" || row.status === "approved") && (
              <Button variant="ghost" className="size-9 p-0" aria-label="Edit deposit amount" onClick={() => openEdit(row)}>
                <Pencil size={16} />
              </Button>
            )}
            <Button
              variant="ghost"
              className="size-9 p-0"
              aria-label="Approve deposit"
              onClick={() => void setStatus(row, "approved")}
            >
              <CheckCircle2 size={16} />
            </Button>
            <Button
              variant="ghost"
              className="size-9 p-0 text-danger"
              aria-label="Reject deposit"
              onClick={() => setSelected(row)}
            >
              <XCircle size={16} />
            </Button>
          </div>
        )}
      />
      <Modal open={Boolean(editing)} title="Edit deposit amount" onClose={() => { if (!saving) setEditing(null); }}>
        {editing && <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void saveAmount(); }}>
          <p className="text-sm text-slate-600">{editing.user} · {editing.status} · Current amount {editing.amount} {editing.asset}</p>
          <label className="block">
            <span className="label mb-2 block">New amount ({editing.asset})</span>
            <input className="input" type="number" step="any" min="0" required value={amount} onChange={(event) => setAmount(event.target.value)} />
          </label>
          <label className="block">
            <span className="label mb-2 block">Reason for correction</span>
            <textarea className="input min-h-24" required minLength={3} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} />
          </label>
          <p className="text-sm text-slate-600">{editing.status === "approved" ? "The difference will adjust the available balance and be recorded in transaction history." : "The corrected amount will be used when the deposit is approved."}</p>
          {editError && <p role="alert" className="text-sm text-red-700">{editError}</p>}
          <Button type="submit" className="w-full" disabled={saving}>{saving ? "Saving…" : "Save amount"}</Button>
        </form>}
      </Modal>
      <Modal
        open={Boolean(selected)}
        title="Reject deposit"
        onClose={() => setSelected(null)}
      >
        <label>
          <span className="label mb-2 block">Admin note</span>
          <textarea
            className="input min-h-28 py-3"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Explain rejection reason for audit logs"
          />
        </label>
        <Button
          className="mt-4 w-full"
          variant="danger"
          onClick={() => selected && void setStatus(selected, "rejected")}
        >
          Reject deposit
        </Button>
      </Modal>
    </div>
  );
}
