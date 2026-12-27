"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Ban,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FileText,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Trash2,
  WalletCards,
  Eye,
  UserRound,
} from "lucide-react";
import { adminApi } from "@/services/adminApi";
import { Button } from "@/shared/components/Button";
import { DataTable, type Column } from "@/shared/components/DataTable";
import { Modal } from "@/shared/components/Modal";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatusBadge } from "@/shared/components/StatusBadge";
import { formatCurrency } from "@/shared/lib/utils";
import type {
  KycReviewRecord,
  KycStatus,
  ManagedUser,
  StatusTone,
  UserStatus,
} from "@/shared/types";

const userStatusTone: Record<UserStatus, StatusTone> = {
  active: "success",
  pending: "warning",
  flagged: "danger",
  banned: "neutral",
};

const kycTone: Record<KycStatus, StatusTone> = {
  approved: "success",
  pending: "warning",
  rejected: "danger",
  not_submitted: "neutral",
};

export function UserManagementPage() {
  const [rows, setRows] = useState<ManagedUser[]>([]);
  const [kycRows, setKycRows] = useState<KycReviewRecord[]>([]);
  const [selectedUser, setSelectedUser] = useState<ManagedUser | null>(null);
  const [viewUser, setViewUser] = useState<ManagedUser | null>(null);
  const [viewUserLoading, setViewUserLoading] = useState(false);
  const [kycQueueOpen, setKycQueueOpen] = useState(false);
  const [balance, setBalance] = useState("");
  const [approvedDepositBalance, setApprovedDepositBalance] = useState("");
  const [btcUsdRate, setBtcUsdRate] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<UserStatus | "all">("all");
  const [kycStatusFilter, setKycStatusFilter] = useState<KycStatus | "all">(
    "pending",
  );
  const [kycLoading, setKycLoading] = useState(false);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function openUserDetails(row: ManagedUser) {
    setViewUser(row);
    setViewUserLoading(true);
    try {
      const details = await adminApi.userDetails(row.id);
      setViewUser(details);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to load complete user details",
      );
    } finally {
      setViewUserLoading(false);
    }
  }

  function loadUsers() {
    adminApi
      .users()
      .then(setRows)
      .catch((caught) =>
        setError(
          caught instanceof Error ? caught.message : "Unable to load users",
        ),
      );
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function loadKycQueue() {
    setKycLoading(true);
    try {
      setKycRows(await adminApi.kycQueue());
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to load KYC queue",
      );
    } finally {
      setKycLoading(false);
    }
  }

  const filteredRows = useMemo(
    () =>
      statusFilter === "all"
        ? rows
        : rows.filter((row) => row.status === statusFilter),
    [rows, statusFilter],
  );

  const filteredKycRows = useMemo(
    () =>
      kycStatusFilter === "all"
        ? kycRows
        : kycRows.filter((row) => row.status === kycStatusFilter),
    [kycRows, kycStatusFilter],
  );

  const columns: Column<ManagedUser>[] = [
    {
      key: "name",
      header: "User",
      sortable: true,
      render: (row) => (
        <div className="min-w-[160px]">
          <p className="font-semibold text-ink">{row.name}</p>
          <p className="break-all text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    { key: "id", header: "ID", sortable: true },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <StatusBadge tone={userStatusTone[row.status]}>
          {row.status}
        </StatusBadge>
      ),
    },
    {
      key: "kyc",
      header: "KYC",
      render: (row) => (
        <StatusBadge tone={kycTone[row.kyc] ?? "neutral"}>
          {String(row.kyc ?? "not_submitted").replaceAll("_", " ")}
        </StatusBadge>
      ),
    },
    {
      key: "balance",
      header: "Balance",
      sortable: true,
      render: (row) => (
        <span className="whitespace-nowrap font-semibold text-ink">
          {formatCurrency(row.balance)}
        </span>
      ),
    },
    {
      key: "invested",
      header: "Invested",
      render: (row) => (
        <span className="whitespace-nowrap">
          {formatCurrency(row.invested)}
        </span>
      ),
    },
    { key: "referrals", header: "Refs", sortable: true },
    { key: "lastSeen", header: "Last seen" },
  ];

  async function openEditUser(row: ManagedUser) {
    try {
      const quote = await adminApi.adminBtcUsdRate();
      if (quote.baseCurrency !== "BTC" || quote.currency !== "USD" || !Number.isFinite(quote.rate) || quote.rate <= 0) throw new Error("A valid BTC/USD exchange rate is unavailable.");
      setBtcUsdRate(quote.rate);
      setSelectedUser(row);
      setBalance((Number(row.balance ?? 0) * quote.rate).toFixed(2));
      setApprovedDepositBalance((Number(row.approvedDepositBalance ?? 0) * quote.rate).toFixed(2));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load the BTC/USD exchange rate");
    }
  }

  async function updateUser(next: Partial<ManagedUser>) {
    if (!selectedUser) return;
    try {
      // Save the absolute approved-deposit figure first. If the wallet adjustment then fails,
      // retrying this idempotent set operation will not double-adjust the wallet.
      if (!btcUsdRate || btcUsdRate <= 0) throw new Error("A valid BTC/USD exchange rate is required.");
      if (next.approvedDepositBalance !== undefined) {
        await adminApi.editApprovedDepositBalance(selectedUser.id, next.approvedDepositBalance / btcUsdRate);
      }
      if (next.balance !== undefined) {
        await adminApi.editUserBalance(selectedUser.id, {
          asset: "BTC",
          amount: (Number(next.balance) / btcUsdRate) - selectedUser.balance,
          reason: "Admin dashboard balance adjustment",
        });
      }
      setSelectedUser(null);
      setBalance("");
      setApprovedDepositBalance("");
      setBtcUsdRate(null);
      loadUsers();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to update user",
      );
    }
  }

  async function toggleBan(row: ManagedUser) {
    const status = row.status === "banned" ? "active" : "banned";
    try {
      await adminApi.updateUserStatus(row.id, status);
      loadUsers();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to update status",
      );
    }
  }

  async function deleteUser(row: ManagedUser) {
    const confirmed = window.confirm(
      `Delete ${row.name}? This removes the user and their account records.`,
    );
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
      setError(
        caught instanceof Error ? caught.message : "Unable to delete user",
      );
    } finally {
      setDeletingUserId(null);
    }
  }

  function openKycQueue() {
    setKycQueueOpen(true);
    void loadKycQueue();
  }

  async function reviewKyc(
    row: KycReviewRecord,
    status: "approved" | "rejected",
  ) {
    const rejectionReason =
      status === "rejected"
        ? window.prompt("Reason for rejecting this KYC?")?.trim()
        : undefined;
    if (status === "rejected" && !rejectionReason) return;

    try {
      await adminApi.reviewKyc(row.id, { status, rejectionReason });
      await loadKycQueue();
      loadUsers();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Unable to review KYC",
      );
    }
  }

  function isImageFile(url: string) {
    return (
      /\/image\/upload\//.test(url) ||
      /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(url)
    );
  }

  return (
    <div className="min-w-0 space-y-4 sm:space-y-6">
      <SectionHeader
        eyebrow="User management"
        title="Users, wallets, balances, KYC, and account controls"
        actions={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Button
              variant="secondary"
              icon={<ShieldCheck size={17} />}
              onClick={openKycQueue}
              className="w-full justify-center sm:w-auto"
            >
              KYC queue
            </Button>
            <Button
              icon={<WalletCards size={17} />}
              className="w-full justify-center sm:w-auto"
            >
              Wallet audit
            </Button>
          </div>
        }
      />

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700"
        >
          {error}
        </p>
      ) : null}

      <div className="min-w-0 overflow-hidden rounded-xl border border-line bg-white shadow-xs">
        <div className="w-full overflow-x-auto">
          <DataTable
            rows={filteredRows}
            columns={columns}
            responsive
            searchPlaceholder="Search users by name, email, status, wallet, KYC"
            filters={
              <select
                className="input w-full sm:w-44"
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as UserStatus | "all")
                }
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="flagged">Flagged</option>
                <option value="banned">Banned</option>
              </select>
            }
            rowActions={(row) => (
              <div className="flex shrink-0 items-center justify-end gap-1.5 sm:gap-2">
                <Button
                  variant="secondary"
                  className="size-9 shrink-0 p-0"
                  aria-label={`View details for ${row.name}`}
                  onClick={() => void openUserDetails(row)}
                >
                  <Eye size={16} />
                </Button>
                <Button
                  variant="ghost"
                  className="size-9 shrink-0 p-0"
                  aria-label="Edit user balance"
                  onClick={() => void openEditUser(row)}
                >
                  <Edit3 size={16} />
                </Button>
                <Button
                  variant="ghost"
                  className="size-9 shrink-0 p-0"
                  aria-label={row.status === "banned" ? "Unban user" : "Ban user"}
                  onClick={() => void toggleBan(row)}
                >
                  <Ban size={16} />
                </Button>
                <Button
                  variant="danger"
                  className="size-9 shrink-0 p-0"
                  aria-label="Delete user"
                  onClick={() => void deleteUser(row)}
                  disabled={deletingUserId === row.id}
                >
                  <Trash2 size={16} />
                </Button>
              </div>
            )}
          />
        </div>
      </div>

      {/* User Details Modal */}
      <Modal
        open={Boolean(viewUser)}
        title={viewUser ? `${viewUser.name} — User details` : "User details"}
        className="max-h-[calc(100dvh-1rem)] w-full max-w-3xl overflow-y-auto sm:max-h-[calc(100dvh-2rem)]"
        onClose={() => setViewUser(null)}
      >
        {viewUserLoading ? (
          <div className="py-12 text-center text-sm font-medium text-slate-500">
            Loading the user’s saved profile information…
          </div>
        ) : null}

        {viewUser && !viewUserLoading ? (
          <div className="space-y-5">
            <div className="flex flex-col gap-4 rounded-xl border border-line bg-slate-50 p-4 sm:flex-row sm:items-center">
              <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand/10 text-brand">
                <UserRound size={25} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="break-words text-lg font-bold text-ink">
                  {viewUser.name}
                </h3>
                <p className="break-all text-sm text-slate-500">
                  {viewUser.email}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <StatusBadge tone={userStatusTone[viewUser.status]}>
                    {viewUser.status}
                  </StatusBadge>
                  <StatusBadge tone={kycTone[viewUser.kyc] ?? "neutral"}>
                    KYC:{" "}
                    {String(viewUser.kyc ?? "not_submitted").replaceAll("_", " ")}
                  </StatusBadge>
                </div>
              </div>
              <div className="min-w-0 text-left sm:text-right">
                <p className="text-xs text-slate-500">User ID</p>
                <p className="max-w-full break-all text-xs font-semibold text-ink sm:max-w-48">
                  {viewUser.id}
                </p>
              </div>
            </div>

            <section className="rounded-xl border border-line p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">KYC verification</h4>
                  <p className="mt-1 text-xs text-slate-500">Identity verification status and submitted documents</p>
                </div>
                <StatusBadge tone={kycTone[viewUser.kyc] ?? "neutral"}>
                  {viewUser.kyc === "not_submitted" ? "Not submitted" : viewUser.kyc.charAt(0).toUpperCase() + viewUser.kyc.slice(1)}
                </StatusBadge>
              </div>
              {viewUser.kyc === "not_submitted" ? (
                <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">This user has not submitted KYC documents.</p>
              ) : (
                <>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Document type</p><p className="mt-1 break-words text-sm font-semibold text-ink">{viewUser.kycDocumentType || "Not provided"}</p></div>
                    <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Document number</p><p className="mt-1 break-all text-sm font-semibold text-ink">{viewUser.kycDocumentNumber || "Not provided"}</p></div>
                    <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Issuing country</p><p className="mt-1 break-words text-sm font-semibold text-ink">{viewUser.kycCountry || "Not provided"}</p></div>
                  </div>
                  {viewUser.kycRejectionReason ? <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">Rejection reason: {viewUser.kycRejectionReason}</p> : null}
                  <div className="mt-4">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">Submitted documents</p>
                    {viewUser.kycFiles?.length ? (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {viewUser.kycFiles.map((file, index) => (
                          <div key={`${viewUser.id}-kyc-${index}`} className="overflow-hidden rounded-lg border border-line bg-white">
                            {isImageFile(file) ? (
                              <img
                                src={file}
                                alt={`KYC document ${index + 1}`}
                                className="max-h-[420px] w-full object-contain"
                                loading="lazy"
                              />
                            ) : (
                              <div className="flex min-h-40 flex-col items-center justify-center gap-2 bg-slate-50 p-4 text-center text-slate-500">
                                <FileText className="size-9" />
                                <span className="text-xs font-medium">Image preview unavailable</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-500">No KYC documents are attached.</p>}
                  </div>
                </>
              )}
            </section>

            <section>
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                Personal information
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ["Phone number", viewUser.phone || "Not provided"],
                  [
                    "Date of birth",
                    viewUser.dateOfBirth
                      ? new Date(viewUser.dateOfBirth).toLocaleDateString()
                      : "Not provided",
                  ],
                  ["Country", viewUser.country || "Not provided"],
                  ["Address", viewUser.address || "Not provided"],
                  ["Source of funds", viewUser.sourceOfFunds || "Not provided"],
                  ["Preferred currency", viewUser.currency || "Not provided"],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0 rounded-xl border border-line p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {label}
                    </p>
                    <p className="mt-1 break-words text-sm font-semibold text-ink">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                Account overview
              </h4>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                  ["Wallet balance", formatCurrency(viewUser.balance)],
                  ["Approved deposits (BTC)", `${Number(viewUser.approvedDepositBalance ?? 0).toLocaleString("en-US", { maximumFractionDigits: 8 })} BTC`],
                  ["Total invested", formatCurrency(viewUser.invested)],
                  ["Referrals", String(viewUser.referrals)],
                  ["Account status", viewUser.status],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="min-w-0 rounded-xl border border-line bg-slate-50 p-3"
                  >
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      {label}
                    </p>
                    <p className="mt-1 break-words text-sm font-bold capitalize text-ink">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0 rounded-xl border border-line p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Joined
                </p>
                <p className="mt-1 break-words text-sm font-semibold text-ink">
                  {viewUser.joinedAt}
                </p>
              </div>
              <div className="min-w-0 rounded-xl border border-line p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Last seen
                </p>
                <p className="mt-1 break-words text-sm font-semibold text-ink">
                  {viewUser.lastSeen}
                </p>
              </div>
            </section>

            <div className="flex justify-end border-t border-line pt-4">
              <Button
                variant="secondary"
                className="w-full justify-center sm:w-auto"
                onClick={() => setViewUser(null)}
              >
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Edit User Modal */}
      <Modal
        open={Boolean(selectedUser)}
        title={selectedUser ? `Manage ${selectedUser.name}` : "Manage user"}
        className="w-full max-w-xl"
        onClose={() => setSelectedUser(null)}
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-500">Enter amounts in USD. The platform converts them to the account BTC balance; the user sees the equivalent in their selected currency.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="min-w-0">
              <span className="label mb-2 block">Wallet balance (USD)</span>
              <input className="input w-full" type="number" min="0" step="any" value={balance} onChange={(event) => setBalance(event.target.value)} />
            </label>
            <label className="min-w-0">
              <span className="label mb-2 block">Approved deposit balance (USD)</span>
              <input className="input w-full" type="number" min="0" step="any" value={approvedDepositBalance} onChange={(event) => setApprovedDepositBalance(event.target.value)} />
            </label>
            <label className="min-w-0">
              <span className="label mb-2 block">KYC decision</span>
              <select
                className="input w-full"
                defaultValue={selectedUser?.kyc}
              >
                <option value="approved">Approve KYC</option>
                <option value="rejected">Reject KYC</option>
                <option value="pending">Pending review</option>
              </select>
            </label>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <Button
              variant="secondary"
              icon={<KeyRound size={16} />}
              className="w-full justify-center"
            >
              Reset password
            </Button>
            <Button
              variant="secondary"
              icon={<CheckCircle2 size={16} />}
              disabled
              className="w-full justify-center"
            >
              Approve KYC
            </Button>
            <Button
              onClick={() => {
                const walletAmount = Number(balance);
                const approvedAmount = Number(approvedDepositBalance);
                if (!balance.trim() || !approvedDepositBalance.trim() || !Number.isFinite(walletAmount) || walletAmount < 0 || !Number.isFinite(approvedAmount) || approvedAmount < 0) {
                  setError("Enter valid non-negative amounts for both balances.");
                  return;
                }
                void updateUser({ balance: walletAmount, approvedDepositBalance: approvedAmount });
              }}
              className="w-full justify-center"
            >
              Save changes
            </Button>
          </div>
        </div>
      </Modal>

      {/* KYC Queue Modal */}
      <Modal
        open={kycQueueOpen}
        title="KYC queue"
        className="max-h-[calc(100dvh-1rem)] w-full max-w-5xl overflow-y-auto sm:max-h-[calc(100dvh-2rem)]"
        onClose={() => setKycQueueOpen(false)}
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <select
              className="input w-full sm:w-48"
              value={kycStatusFilter}
              onChange={(event) =>
                setKycStatusFilter(event.target.value as KycStatus | "all")
              }
            >
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="not_submitted">Not submitted</option>
              <option value="all">All statuses</option>
            </select>
            <Button
              variant="secondary"
              icon={<RefreshCw size={16} />}
              onClick={() => void loadKycQueue()}
              disabled={kycLoading}
              className="w-full justify-center sm:w-auto"
            >
              Refresh
            </Button>
          </div>

          {kycLoading ? (
            <p className="text-sm font-semibold text-slate-500">
              Loading KYC records...
            </p>
          ) : null}

          {!kycLoading && filteredKycRows.length === 0 ? (
            <p className="text-sm font-semibold text-slate-500">
              No KYC records found.
            </p>
          ) : null}

          <div className="max-h-[65dvh] space-y-3 overflow-y-auto pr-0.5 sm:pr-1">
            {filteredKycRows.map((record) => (
              <article
                key={record.id}
                className="rounded-xl border border-line bg-white p-3.5 sm:p-4"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="break-words font-semibold text-ink">
                        {record.userName}
                      </h3>
                      <StatusBadge tone={kycTone[record.status]}>
                        {record.status.replace("_", " ")}
                      </StatusBadge>
                    </div>
                    <p className="mt-1 break-all text-xs text-slate-500 sm:break-words">
                      {record.userEmail || "No email"} - Submitted{" "}
                      {record.submittedAt}
                    </p>
                    <p className="mt-2 break-words text-sm text-slate-700">
                      {record.documentType} -{" "}
                      {record.documentNumber || "No document number"} -{" "}
                      {record.country || "No country"}
                    </p>
                    {record.rejectionReason ? (
                      <p className="mt-2 break-words text-sm font-semibold text-red-600">
                        {record.rejectionReason}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row lg:shrink-0">
                    <Button
                      variant="secondary"
                      icon={<CheckCircle2 size={16} />}
                      onClick={() => void reviewKyc(record, "approved")}
                      className="w-full justify-center sm:w-auto"
                    >
                      Approve
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => void reviewKyc(record, "rejected")}
                      className="w-full justify-center sm:w-auto"
                    >
                      Reject
                    </Button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {record.files.length ? (
                    record.files.map((file, index) => (
                      <a
                        key={`${record.id}-${file}`}
                        href={file}
                        target="_blank"
                        rel="noreferrer"
                        className="group min-w-0 overflow-hidden rounded-lg border border-line bg-slate-50 text-sm font-semibold text-slate-700 transition hover:border-slate-300"
                      >
                        <div className="grid aspect-[4/3] place-items-center bg-white">
                          {isImageFile(file) ? (
                            <img
                              src={file}
                              alt={`KYC document ${index + 1}`}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <FileText className="size-9 text-slate-400" />
                          )}
                        </div>
                        <span className="flex items-center justify-between gap-2 px-3 py-2">
                          <span className="truncate">
                            Document {index + 1}
                          </span>
                          <ExternalLink
                            size={14}
                            className="shrink-0 text-slate-400 group-hover:text-ink"
                          />
                        </span>
                      </a>
                    ))
                  ) : (
                    <p className="text-sm font-semibold text-slate-500">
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