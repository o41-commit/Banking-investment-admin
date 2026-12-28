"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  Ban,
  CheckCircle2,
  Edit3,
  Eye,
  ExternalLink,
  FileText,
  Inbox,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
  WalletCards,
  X
} from "lucide-react";
import { adminApi } from "@/services/adminApi";
import { Button } from "@/shared/components/Button";
import { DataTable, type Column } from "@/shared/components/DataTable";
import { Modal } from "@/shared/components/Modal";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatusBadge } from "@/shared/components/StatusBadge";
import { formatAccountCurrency, initials } from "@/shared/lib/utils";
import { UserDetailsModal } from "./UserDetailsModal";
import type { KycReviewRecord, KycStatus, ManagedUser, StatusTone, UserStatus } from "@/shared/types";

const userStatusTone: Record<UserStatus, StatusTone> = {
  active: "success",
  pending: "warning",
  flagged: "danger",
  banned: "neutral"
};

const kycTone: Record<KycStatus, StatusTone> = {
  approved: "success",
  pending: "warning",
  rejected: "danger",
  not_submitted: "neutral"
};

function KycQueueSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 2 }).map((_, idx) => (
        <div key={idx} className="animate-pulse rounded-2xl border border-slate-200/80 bg-white p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="h-4 w-40 rounded bg-slate-200" />
              <div className="h-3 w-56 rounded bg-slate-100" />
            </div>
            <div className="h-8 w-24 rounded-xl bg-slate-100" />
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((__, cardIdx) => (
              <div key={cardIdx} className="aspect-[4/3] rounded-xl bg-slate-100" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function KycEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center">
      <div className="mb-3 grid size-11 place-items-center rounded-full bg-white text-slate-400 shadow-sm ring-1 ring-slate-200/70">
        <Inbox size={20} />
      </div>
      <p className="text-sm font-medium text-slate-600">No KYC records match the selected filter.</p>
    </div>
  );
}

export function UserManagementPage() {
  const [rows, setRows] = useState<ManagedUser[]>([]);
  const [kycRows, setKycRows] = useState<KycReviewRecord[]>([]);
  const [detailsUser, setDetailsUser] = useState<ManagedUser | null>(null);
  const [selectedUser, setSelectedUser] = useState<ManagedUser | null>(null);
  const [kycQueueOpen, setKycQueueOpen] = useState(false);
  const [balance, setBalance] = useState("");
  const [statusFilter, setStatusFilter] = useState<UserStatus | "all">("all");
  const [kycStatusFilter, setKycStatusFilter] = useState<KycStatus | "all">("pending");
  const [kycLoading, setKycLoading] = useState(false);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function loadUsers() {
    adminApi
      .users()
      .then(setRows)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load users"));
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function loadKycQueue() {
    setKycLoading(true);
    try {
      setKycRows(await adminApi.kycQueue());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load KYC queue");
    } finally {
      setKycLoading(false);
    }
  }

  const filteredRows = useMemo(
    () => (statusFilter === "all" ? rows : rows.filter((row) => row.status === statusFilter)),
    [rows, statusFilter]
  );

  const filteredKycRows = useMemo(
    () => (kycStatusFilter === "all" ? kycRows : kycRows.filter((row) => row.status === kycStatusFilter)),
    [kycRows, kycStatusFilter]
  );

  const summary = useMemo(() => {
    const activeCount = rows.filter((r) => r.status === "active").length;
    const pendingKycCount = rows.filter((r) => r.kyc === "pending").length;
    const totalBalance = rows.reduce((sum, r) => sum + (Number(r.balance) || 0), 0);
    const primaryCurrency = rows[0]?.currency || "USD";
    return { activeCount, pendingKycCount, totalBalance, primaryCurrency };
  }, [rows]);

  const columns: Column<ManagedUser>[] = [
    {
      key: "name",
      header: "User",
      sortable: true,
      render: (row) => (
        <div className="flex min-w-[180px] items-center gap-2.5">
          <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-slate-200 bg-slate-100 text-xs font-bold text-slate-700">
            {initials(row.name)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{row.name}</p>
            <p className="truncate text-xs text-slate-500">{row.email}</p>
          </div>
        </div>
      )
    },
    {
      key: "id",
      header: "ID",
      sortable: true,
      className: "hidden 2xl:table-cell",
      render: (row) => (
        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">{row.id}</span>
      )
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge tone={userStatusTone[row.status]}>{row.status}</StatusBadge>
    },
    {
      key: "kyc",
      header: "KYC",
      render: (row) => <StatusBadge tone={kycTone[row.kyc]}>{row.kyc.replace("_", " ")}</StatusBadge>
    },
    {
      key: "balance",
      header: "Balance",
      sortable: true,
      render: (row) => (
        <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-ink">
          {formatAccountCurrency(row.balance, row.currency)}
        </span>
      )
    },
    {
      key: "invested",
      header: "Invested",
      className: "hidden lg:table-cell",
      render: (row) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-slate-700">
          {formatAccountCurrency(row.invested, row.currency)}
        </span>
      )
    },
    {
      key: "referrals",
      header: "Referrals",
      sortable: true,
      className: "hidden xl:table-cell",
      render: (row) => <span className="tabular-nums text-sm text-slate-700">{row.referrals}</span>
    },
    {
      key: "lastSeen",
      header: "Last seen",
      className: "hidden xl:table-cell",
      render: (row) => <span className="whitespace-nowrap text-xs text-slate-500">{row.lastSeen}</span>
    }
  ];

  async function updateUser(next: Partial<ManagedUser>) {
    if (!selectedUser) return;
    try {
      if (next.balance !== undefined) {
        await adminApi.editUserBalance(selectedUser.id, {
          asset: "BTC",
          amount: Number(next.balance) - selectedUser.balance,
          reason: "Admin dashboard balance adjustment"
        });
      }
      setSelectedUser(null);
      setBalance("");
      loadUsers();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update user");
    }
  }

  async function toggleBan(row: ManagedUser) {
    const status = row.status === "banned" ? "active" : "banned";
    try {
      await adminApi.updateUserStatus(row.id, status);
      loadUsers();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update status");
    }
  }

  async function deleteUser(row: ManagedUser) {
    const confirmed = window.confirm(`Delete ${row.name}? This removes the user and their account records.`);
    if (!confirmed) return;

    setDeletingUserId(row.id);
    try {
      await adminApi.deleteUser(row.id);
      if (selectedUser?.id === row.id) {
        setSelectedUser(null);
        setBalance("");
      }
      loadUsers();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to delete user");
    } finally {
      setDeletingUserId(null);
    }
  }

  function openKycQueue() {
    setKycQueueOpen(true);
    void loadKycQueue();
  }

  async function reviewKyc(row: KycReviewRecord, status: "approved" | "rejected") {
    const rejectionReason =
      status === "rejected" ? window.prompt("Reason for rejecting this KYC?")?.trim() : undefined;
    if (status === "rejected" && !rejectionReason) return;

    try {
      await adminApi.reviewKyc(row.id, { status, rejectionReason });
      await loadKycQueue();
      loadUsers();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to review KYC");
    }
  }

  function isImageFile(url: string) {
    return /\/image\/upload\//.test(url) || /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(url);
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <SectionHeader
        eyebrow="User management"
        title="Users, wallets, balances, KYC, and account controls"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" icon={<ShieldCheck size={17} />} onClick={openKycQueue}>
              KYC queue
            </Button>
            <Button icon={<WalletCards size={17} />}>Wallet audit</Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Users",
            value: String(rows.length),
            Icon: Users,
            tone: "text-sky-600 bg-sky-50"
          },
          {
            label: "Active Accounts",
            value: String(summary.activeCount),
            Icon: Activity,
            tone: "text-emerald-600 bg-emerald-50"
          },
          {
            label: "Pending KYC",
            value: String(summary.pendingKycCount),
            Icon: ShieldCheck,
            tone: "text-amber-600 bg-amber-50"
          },
          {
            label: "Aggregate Balance",
            value: formatAccountCurrency(summary.totalBalance, summary.primaryCurrency),
            Icon: Wallet,
            tone: "text-indigo-600 bg-indigo-50"
          }
        ].map(({ label, value, Icon, tone }) => (
          <div
            key={label}
            className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all hover:border-slate-300 hover:shadow-md"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
              <div className={`grid size-8 shrink-0 place-items-center rounded-lg ${tone}`}>
                <Icon size={16} />
              </div>
            </div>
            <p className="mt-2.5 truncate text-lg font-bold tabular-nums text-slate-900 sm:text-xl">
              {value}
            </p>
          </div>
        ))}
      </div>

      {error ? (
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
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="rounded-lg p-1 text-rose-500 transition hover:bg-rose-100 hover:text-rose-800"
          >
            <X size={16} />
          </button>
        </div>
      ) : null}

      <div className="w-full min-w-0 overflow-x-auto">
        <DataTable
          rows={filteredRows}
          columns={columns}
          mobileCard={(row) => (
            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-slate-100 text-xs font-bold text-slate-700">
                    {initials(row.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{row.name}</p>
                    <p className="truncate text-xs text-slate-500">{row.email}</p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                  <StatusBadge tone={userStatusTone[row.status]}>{row.status}</StatusBadge>
                  <StatusBadge tone={kycTone[row.kyc]}>{row.kyc.replace("_", " ")}</StatusBadge>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Balance</p>
                  <p className="mt-0.5 break-words font-semibold tabular-nums text-slate-900">
                    {formatAccountCurrency(row.balance, row.currency)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Invested</p>
                  <p className="mt-0.5 break-words font-semibold tabular-nums text-slate-900">
                    {formatAccountCurrency(row.invested, row.currency)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Referrals</p>
                  <p className="mt-0.5 font-semibold tabular-nums text-slate-900">{row.referrals}</p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Last seen</p>
                  <p className="mt-0.5 truncate text-xs font-semibold text-slate-700">{row.lastSeen}</p>
                </div>
              </div>
            </div>
          )}
          searchPlaceholder="Search users by name, email, status, wallet, KYC"
          filters={
            <select
              className="input w-full sm:w-44"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as UserStatus | "all")}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="flagged">Flagged</option>
              <option value="banned">Banned</option>
            </select>
          }
          rowActions={(row) => (
            <div className="flex items-center justify-end gap-1">
              <Button
                variant="secondary"
                icon={<Eye size={15} />}
                onClick={() => setDetailsUser(row)}
              >
                Details
              </Button>
              <Button
                variant="ghost"
                className="size-8 rounded-lg p-0 hover:bg-slate-100"
                title="Edit balance"
                aria-label="Edit user balance"
                onClick={() => {
                  setSelectedUser(row);
                  setBalance(String(row.balance));
                }}
              >
                <Edit3 size={15} />
              </Button>
              <Button
                variant="ghost"
                className="size-8 rounded-lg p-0 hover:bg-slate-100"
                title={row.status === "banned" ? "Unban user" : "Ban user"}
                aria-label={row.status === "banned" ? "Unban user" : "Ban user"}
                onClick={() => void toggleBan(row)}
              >
                <Ban size={15} />
              </Button>
              <Button
                variant="danger"
                className="size-8 rounded-lg p-0"
                title="Delete user"
                aria-label="Delete user"
                onClick={() => void deleteUser(row)}
                disabled={deletingUserId === row.id}
              >
                <Trash2 size={15} />
              </Button>
            </div>
          )}
        />
      </div>

      {detailsUser && <UserDetailsModal user={detailsUser} onClose={() => setDetailsUser(null)} />}

      <Modal
        open={Boolean(selectedUser)}
        title={selectedUser ? `Manage ${selectedUser.name}` : "Manage user"}
        className="max-w-lg p-4 sm:p-6"
        onClose={() => setSelectedUser(null)}
      >
        <div className="space-y-5">
          {selectedUser && (
            <div className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5">
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-slate-900 text-sm font-bold text-white">
                {initials(selectedUser.name)}
              </div>
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-900">{selectedUser.name}</p>
                <p className="truncate text-xs text-slate-500">{selectedUser.email}</p>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Wallet balance
              </span>
              <input
                className="input w-full tabular-nums"
                value={balance}
                onChange={(event) => setBalance(event.target.value)}
              />
            </label>
            <label className="block">
              <span className="label mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                KYC decision
              </span>
              <select className="input w-full" defaultValue={selectedUser?.kyc}>
                <option value="approved">Approve KYC</option>
                <option value="rejected">Reject KYC</option>
                <option value="pending">Pending review</option>
              </select>
            </label>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" icon={<KeyRound size={15} />}>
                Reset password
              </Button>
              <Button variant="secondary" icon={<CheckCircle2 size={15} />} disabled>
                Approve KYC
              </Button>
            </div>
            <Button onClick={() => void updateUser({ balance: Number(balance) || 0 })}>
              Save changes
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={kycQueueOpen}
        title="KYC review queue"
        className="max-h-[90dvh] max-w-5xl overflow-y-auto p-4 sm:p-6"
        onClose={() => setKycQueueOpen(false)}
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 sm:flex-row sm:items-center sm:justify-between">
            <select
              className="input w-full sm:w-52"
              value={kycStatusFilter}
              onChange={(event) => setKycStatusFilter(event.target.value as KycStatus | "all")}
            >
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="not_submitted">Not submitted</option>
              <option value="all">All statuses</option>
            </select>
            <Button
              variant="secondary"
              icon={<RefreshCw size={15} className={kycLoading ? "animate-spin" : undefined} />}
              onClick={() => void loadKycQueue()}
              disabled={kycLoading}
            >
              Refresh queue
            </Button>
          </div>

          {kycLoading ? <KycQueueSkeleton /> : null}
          {!kycLoading && filteredKycRows.length === 0 ? <KycEmptyState /> : null}

          <div className="max-h-[65vh] space-y-3.5 overflow-y-auto pr-1">
            {filteredKycRows.map((record) => (
              <article
                key={record.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-shadow hover:shadow-md sm:p-5"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold text-ink">{record.userName}</h3>
                      <StatusBadge tone={kycTone[record.status]}>
                        {record.status.replace("_", " ")}
                      </StatusBadge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {record.userEmail || "No email"} · Submitted {record.submittedAt}
                    </p>
                    <p className="mt-2.5 text-sm font-medium text-slate-700">
                      {record.documentType} · {record.documentNumber || "No document number"} ·{" "}
                      {record.country || "No country"}
                    </p>
                    {record.rejectionReason ? (
                      <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700">
                        Reason: {record.rejectionReason}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      icon={<CheckCircle2 size={15} />}
                      onClick={() => void reviewKyc(record, "approved")}
                    >
                      Approve
                    </Button>
                    <Button variant="danger" onClick={() => void reviewKyc(record, "rejected")}>
                      Reject
                    </Button>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {record.files.length ? (
                    record.files.map((file, index) => (
                      <a
                        key={`${record.id}-${file}`}
                        href={file}
                        target="_blank"
                        rel="noreferrer"
                        className="group overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50 text-sm font-semibold text-slate-700 transition-all hover:border-sky-400 hover:shadow-sm"
                      >
                        <div className="grid aspect-[4/3] place-items-center bg-white p-2">
                          {isImageFile(file) ? (
                            <img
                              src={file}
                              alt={`KYC document ${index + 1}`}
                              className="h-full w-full rounded-lg object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                            />
                          ) : (
                            <FileText
                              size={34}
                              className="text-slate-400 transition-colors group-hover:text-sky-600"
                            />
                          )}
                        </div>
                        <span className="flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2.5 text-xs font-semibold text-slate-700 group-hover:text-sky-700">
                          Document {index + 1}
                          <ExternalLink
                            size={14}
                            className="shrink-0 text-slate-400 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-sky-600"
                          />
                        </span>
                      </a>
                    ))
                  ) : (
                    <p className="col-span-full text-sm font-medium text-slate-500">
                      No documents attached.
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
}