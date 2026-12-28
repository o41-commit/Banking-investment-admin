"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ArrowUpRight, CheckCircle2, ChevronLeft, ChevronRight, FileText, Pencil } from "lucide-react";
import { adminApi } from "@/services/adminApi";
import { Modal } from "@/shared/components/Modal";
import { Button } from "@/shared/components/Button";
import { formatAccountCurrency, initials } from "@/shared/lib/utils";
import type { ManagedUser } from "@/shared/types";

type RecordData = Record<string, unknown>;
type RecordKind = "investments" | "deposits" | "withdrawals" | "transactions" | "referrals";
type Tab = "profile" | "kyc" | "wallets" | "sessions" | RecordKind;

const tabs: Array<[Tab, string]> = [
  ["profile", "Profile"],
  ["kyc", "KYC"],
  ["wallets", "Wallets"],
  ["sessions", "Sessions"],
  ["investments", "Investments"],
  ["deposits", "Deposits"],
  ["withdrawals", "Withdrawals"],
  ["transactions", "Transactions"],
  ["referrals", "Referrals"]
];

const recordKinds = new Set<string>(["investments", "deposits", "withdrawals", "transactions", "referrals"]);

const object = (value: unknown): RecordData =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as RecordData) : {};
const array = (value: unknown): RecordData[] =>
  Array.isArray(value) ? value.map(object) : [];
const text = (value: unknown) =>
  value === undefined || value === null || value === "" ? "—" : String(value);
const date = (value: unknown) => {
  if (!value) return "—";
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime())
    ? "—"
    : parsed.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

function currencyOf(value: unknown) {
  return typeof value === "string" && ["USD", "GBP", "AUD"].includes(value) ? value : "USD";
}

function documentUrl(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function Pill({ value }: { value: string }) {
  const s = value.toLowerCase();
  const styles = ["active", "approved", "verified", "completed", "paid", "matured", "success"].includes(s)
    ? "bg-emerald-950/[0.06] text-emerald-900 border-emerald-800/20"
    : ["pending", "in_review", "under_review", "processing"].includes(s)
      ? "bg-amber-950/[0.06] text-amber-900 border-amber-800/20"
      : ["rejected", "failed", "suspended", "disabled", "revoked", "banned"].includes(s)
        ? "bg-rose-950/[0.06] text-rose-900 border-rose-800/20"
        : "bg-stone-900/[0.05] text-stone-800 border-stone-800/15";

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${styles}`}>
      {value.replace(/_/g, " ")}
    </span>
  );
}

function LedgerGrid({ fields }: { fields: Array<[string, string]> }) {
  return (
    <dl className="grid grid-cols-1 divide-y divide-stone-200/80 sm:grid-cols-2 sm:divide-y-0 sm:gap-x-8 sm:gap-y-5 lg:grid-cols-3">
      {fields.map(([label, value]) => {
        const isStatus = label.toLowerCase() === "status";
        return (
          <div key={label} className="min-w-0 py-3 sm:border-b sm:border-stone-200/70 sm:py-0 sm:pb-3.5">
            <dt className="text-[11px] font-medium tracking-wide text-stone-400">{label}</dt>
            <dd className="mt-1 break-words text-sm font-medium tabular-nums text-stone-900">
              {isStatus && value !== "—" ? <Pill value={value} /> : value}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function UserDetailsModal({ user, onClose }: { user: ManagedUser; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("profile");
  const [detail, setDetail] = useState<RecordData | null>(null);
  const [detailError, setDetailError] = useState("");
  const [records, setRecords] = useState<RecordData[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [recordError, setRecordError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [editingProfit, setEditingProfit] = useState<RecordData | null>(null);
  const [profitError, setProfitError] = useState("");
  const [profitSaving, setProfitSaving] = useState(false);
  const [profitMessage, setProfitMessage] = useState("");

  useEffect(() => {
    let active = true;
    adminApi
      .userDetails(user.id)
      .then((result) => {
        if (active) setDetail(result);
      })
      .catch((error) => {
        if (active) setDetailError(error instanceof Error ? error.message : "Unable to load user details");
      });
    return () => {
      active = false;
    };
  }, [user.id]);

  useEffect(() => {
    if (!recordKinds.has(tab)) return;
    let active = true;
    setLoading(true);
    setRecordError("");
    adminApi
      .userRecords(user.id, tab as RecordKind, page)
      .then((result) => {
        if (active) {
          setRecords(result.items);
          setTotal(result.total);
        }
      })
      .catch((error) => {
        if (active) setRecordError(error instanceof Error ? error.message : "Unable to load records");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user.id, tab, page, attempt]);

  async function saveProfit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingProfit) return;
    const form = new FormData(event.currentTarget);
    const accruedProfit = Number(form.get("accruedProfit"));
    const reason = String(form.get("reason") ?? "").trim();
    if (!Number.isFinite(accruedProfit) || accruedProfit < 0 || reason.length < 3) {
      setProfitError("Enter a non-negative amount and a reason of at least 3 characters.");
      return;
    }
    setProfitSaving(true);
    setProfitError("");
    setProfitMessage("");
    try {
      await adminApi.adjustAccruedProfit(user.id, String(editingProfit._id), { accruedProfit, reason });
      setEditingProfit(null);
      setProfitMessage("Accrued profit updated.");
      setAttempt((value) => value + 1);
    } catch (caught) {
      setProfitError(caught instanceof Error ? caught.message : "Unable to update accrued profit");
    } finally {
      setProfitSaving(false);
    }
  }

  function selectTab(next: Tab) {
    if (next === tab) return;
    setRecords([]);
    setTotal(0);
    setPage(1);
    setRecordError("");
    setEditingProfit(null);
    setProfitError("");
    setProfitMessage("");
    setLoading(recordKinds.has(next));
    setTab(next);
  }

  const profile = object(detail?.profile);
  const kyc = object(detail?.kyc);
  const currency = currencyOf(profile.currency ?? user.currency);
  const money = (value: unknown) => formatAccountCurrency(Number(value) || 0, currency);
  const files = Array.isArray(kyc.files)
    ? kyc.files.map(documentUrl).filter((url): url is string => Boolean(url))
    : [];
  const wallets = array(detail?.wallets);
  const sessions = array(detail?.loginHistory);
  const balances = array(detail?.balances);
  const isRecords = recordKinds.has(tab);
  const totalPages = Math.max(1, Math.ceil(total / 20));

  function recordFields(record: RecordData): Array<[string, string]> {
    const plan = object(record.plan);
    const person = (value: unknown) => {
      const p = object(value);
      return text(p.name ?? p.email ?? value);
    };
    const common: Array<[string, string]> = [
      ["Created", date(record.createdAt)],
      ["Status", text(record.status)]
    ];
    switch (tab) {
      case "investments":
        return [
          ["Plan", text(plan.name ?? record.plan)],
          ["Amount", money(record.amount)],
          ["Accrued profit", money(record.accruedProfit)],
          ["Paid profit", money(record.paidProfit)],
          [
            "Return rate",
            record.roiType === "fixed"
              ? `${money(record.fixedReturnAmount)} daily`
              : `${text(record.roiPercent)}% daily`
          ],
          ["Started", date(record.startsAt)],
          ["Maturity", date(record.maturesAt)],
          ["Compounding", record.compounding ? "Enabled" : "Disabled"],
          ...common
        ];
      case "deposits":
        return [
          ["Amount", money(record.amount)],
          ["Network", text(record.blockchain)],
          ["Transaction hash", text(record.txHash)],
          ["Approved", date(record.approvedAt)],
          ["Admin notes", text(record.adminNotes)],
          ...common
        ];
      case "withdrawals":
        return [
          ["Amount", money(record.amount)],
          ["Destination", text(record.destinationAddress)],
          ["Transaction hash", text(record.txHash)],
          ["Paid", date(record.paidAt)],
          ["Admin notes", text(record.adminNotes)],
          ...common
        ];
      case "transactions":
        return [
          ["Type", text(record.type)],
          ["Amount", money(record.amount)],
          ["Reference", text(record.reference)],
          ["Balance before", money(record.balanceBefore)],
          ["Balance after", money(record.balanceAfter)],
          ...common
        ];
      case "referrals":
        return [
          ["Referrer", person(record.referrer)],
          ["Referred user", person(record.referred)],
          ["Tier", text(record.tier)],
          ["Commission", money(record.commissionAmount)],
          ["Paid amount", money(record.paidAmount)],
          ["Paid at", date(record.paidAt)],
          ...common
        ];
      default:
        return common;
    }
  }

  return (
    <Modal
      open
      title="User details"
      onClose={onClose}
      className="max-h-[92dvh] w-full max-w-5xl overflow-y-auto bg-[#faf9f6] p-4 text-stone-900 sm:p-7"
    >
      <div className="space-y-6">
        {/* Top Account Header */}
        <div className="flex flex-col gap-4 border-b border-stone-200/90 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="grid size-12 shrink-0 place-items-center rounded-full border border-stone-300 bg-white font-serif text-base font-medium text-stone-900 shadow-2xs sm:size-14 sm:text-lg">
              {initials(user.name)}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate font-serif text-xl font-medium tracking-tight text-stone-950 sm:text-2xl">
                  {user.name}
                </h3>
                <Pill value={user.status} />
              </div>
              <p className="mt-0.5 truncate text-xs text-stone-500 sm:text-sm">
                {user.email} <span className="mx-1.5 text-stone-300">·</span>
                <span className="font-medium text-stone-600">{currency}</span>
              </p>
            </div>
          </div>

          {/* Responsive Key Figures */}
          <div className="grid grid-cols-2 gap-3 border-t border-stone-200/70 pt-3.5 sm:flex sm:items-center sm:gap-6 sm:border-t-0 sm:pt-0">
            <div className="min-w-0">
              <p className="text-[11px] text-stone-400">Balance</p>
              <p className="truncate text-sm font-semibold tabular-nums text-stone-950">
                {money(user.balance)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-stone-400">Invested</p>
              <p className="truncate text-sm font-semibold tabular-nums text-stone-950">
                {money(user.invested)}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-stone-400">Referrals</p>
              <p className="truncate text-sm font-semibold tabular-nums text-stone-950">
                {user.referrals}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] text-stone-400">KYC</p>
              <p className="truncate text-sm font-medium capitalize text-stone-950">
                {user.kyc.replace(/_/g, " ")}
              </p>
            </div>
          </div>
        </div>

        {/* Clean Segmented Tabs */}
        <div
          role="tablist"
          aria-label="User sections"
          className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map(([key, label]) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectTab(key)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition sm:text-[13px] ${
                  active
                    ? "bg-stone-900 text-[#faf9f6] shadow-2xs"
                    : "border border-stone-200/80 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-950"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {detailError && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 sm:text-sm">
            {detailError}
          </p>
        )}

        {!isRecords && !detail && !detailError && (
          <div className="grid animate-pulse grid-cols-1 gap-4 rounded-2xl border border-stone-200/80 bg-white p-5 sm:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <div className="h-2.5 w-16 rounded bg-stone-200/80" />
                <div className="h-4 w-28 rounded bg-stone-200" />
              </div>
            ))}
          </div>
        )}

        {detail && tab === "profile" && (
          <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-2xs sm:p-6">
            <LedgerGrid
              fields={[
                ["User ID", text(detail._id)],
                ["Full name", text(detail.name)],
                ["Email", text(detail.email)],
                ["Email verified", detail.emailVerified ? "Yes" : "No"],
                ["Phone", text(detail.phone)],
                [
                  "Date of birth",
                  typeof profile.dateOfBirth === "string" ? profile.dateOfBirth.slice(0, 10) : "—"
                ],
                ["Source of funds", text(profile.sourceOfFunds)],
                ["Status", text(detail.status)],
                ["Country", text(profile.country)],
                ["Currency", currency],
                ["Address", text(profile.address)],
                ["Referral code", text(detail.referralCode)],
                ["Referred by", text(detail.referredBy)],
                ["Joined", date(detail.createdAt)],
                ["Last login", date(detail.lastLoginAt)]
              ]}
            />
          </div>
        )}

        {detail && tab === "kyc" && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-2xs sm:p-6">
              <LedgerGrid
                fields={[
                  ["Status", text(kyc.status)],
                  ["Document type", text(kyc.documentType)],
                  ["Document number", text(kyc.documentNumber)],
                  ["Country", text(kyc.country)],
                  ["Submitted", date(kyc.submittedAt)],
                  ["Reviewed", date(kyc.reviewedAt)],
                  ["Rejection reason", text(kyc.rejectionReason)]
                ]}
              />
            </div>

            <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-2xs sm:p-6">
              <h4 className="mb-4 text-[11px] font-medium uppercase tracking-wider text-stone-400">
                Attached Documents
              </h4>
              {files.length ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {files.map((url, index) => (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="group overflow-hidden rounded-xl border border-stone-200/90 bg-[#faf9f6] transition hover:border-stone-400"
                    >
                      <div className="grid aspect-[4/3] place-items-center bg-white p-3">
                        {/\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(url) ||
                        url.includes("/image/upload/") ? (
                          <img
                            src={url}
                            alt={`KYC document ${index + 1}`}
                            className="h-full max-h-48 w-full object-contain"
                          />
                        ) : (
                          <FileText size={32} className="text-stone-400" />
                        )}
                      </div>
                      <span className="flex items-center justify-between border-t border-stone-200/70 px-3.5 py-2.5 text-xs font-medium text-stone-700 group-hover:text-stone-950 sm:text-sm">
                        Document {index + 1}
                        <ArrowUpRight size={15} className="text-stone-400 group-hover:text-stone-800" />
                      </span>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="py-4 text-sm text-stone-500">No documents attached.</p>
              )}
            </div>
          </div>
        )}

        {detail && tab === "wallets" && (
          <div className="space-y-5">
            {balances.length > 0 && (
              <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-2xs sm:p-6">
                <h4 className="mb-4 text-[11px] font-medium uppercase tracking-wider text-stone-400">
                  Balances
                </h4>
                <LedgerGrid
                  fields={balances.flatMap(
                    (balance) =>
                      [
                        [`${text(balance.asset)} available`, money(balance.available)],
                        [`${text(balance.asset)} locked`, money(balance.locked)]
                      ] as Array<[string, string]>
                  )}
                />
              </div>
            )}

            <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-2xs sm:p-6">
              <h4 className="mb-4 text-[11px] font-medium uppercase tracking-wider text-stone-400">
                Saved Wallets
              </h4>
              {wallets.length ? (
                <div className="divide-y divide-stone-200/80">
                  {wallets.map((wallet) => (
                    <div key={text(wallet._id)} className="py-4 first:pt-0 last:pb-0">
                      <LedgerGrid
                        fields={[
                          ["Network", text(wallet.network)],
                          ["Address", text(wallet.address)],
                          ["Label", text(wallet.label)],
                          ["Verified", wallet.verified ? "Yes" : "No"],
                          ["Disabled", wallet.disabled ? "Yes" : "No"]
                        ]}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-4 text-sm text-stone-500">No saved wallets.</p>
              )}
            </div>
          </div>
        )}

        {detail && tab === "sessions" && (
          <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-2xs sm:p-6">
            {sessions.length ? (
              <div className="divide-y divide-stone-200/80">
                {sessions.map((session, index) => (
                  <div key={text(session.id) + index} className="py-4 first:pt-0 last:pb-0">
                    <LedgerGrid
                      fields={[
                        ["Login time", date(session.createdAt)],
                        ["Expires", date(session.expiresAt)],
                        ["IP address", text(session.ip)],
                        ["Device / browser", text(session.userAgent)],
                        ["Revoked", date(session.revokedAt)]
                      ]}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-4 text-sm text-stone-500">No recorded login sessions.</p>
            )}
          </div>
        )}

        {isRecords && (
          <div className="space-y-4">
            {profitMessage && (
              <p
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 sm:text-sm"
              >
                <CheckCircle2 size={16} />
                {profitMessage}
              </p>
            )}

            {loading ? (
              <div className="grid animate-pulse grid-cols-1 gap-4 rounded-2xl border border-stone-200/80 bg-white p-5 sm:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <div className="h-2.5 w-16 rounded bg-stone-200/80" />
                    <div className="h-4 w-28 rounded bg-stone-200" />
                  </div>
                ))}
              </div>
            ) : recordError ? (
              <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 sm:flex-row sm:items-center">
                <span role="alert">{recordError}</span>
                <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
                  Retry
                </Button>
              </div>
            ) : records.length ? (
              <div className="divide-y divide-stone-200/80 rounded-2xl border border-stone-200/80 bg-white px-4 shadow-2xs sm:px-6">
                {records.map((record, index) => (
                  <article key={text(record._id) + index} className="py-5">
                    <LedgerGrid fields={recordFields(record)} />
                    {tab === "investments" &&
                      ["active", "matured"].includes(String(record.status)) && (
                        <div className="mt-4">
                          {editingProfit?._id === record._id ? (
                            <form
                              onSubmit={saveProfit}
                              className="space-y-3 rounded-xl border border-stone-200 bg-[#faf9f6] p-4"
                            >
                              <label className="block text-xs font-medium text-stone-700 sm:text-sm">
                                Accrued profit ({currency})
                                <input
                                  className="input mt-1.5 w-full bg-white tabular-nums sm:max-w-xs"
                                  name="accruedProfit"
                                  type="number"
                                  min="0"
                                  step="0.00000001"
                                  required
                                  defaultValue={Number(record.accruedProfit ?? 0)}
                                />
                              </label>
                              <label className="block text-xs font-medium text-stone-700 sm:text-sm">
                                Reason for adjustment
                                <textarea
                                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white p-3 text-sm text-stone-900 outline-none focus:border-stone-400"
                                  name="reason"
                                  rows={2}
                                  minLength={3}
                                  maxLength={500}
                                  required
                                />
                              </label>
                              {record.status === "matured" && (
                                <p className="text-xs text-stone-500">
                                  The difference will also adjust the user’s wallet balance.
                                </p>
                              )}
                              {profitError && (
                                <p role="alert" className="text-xs font-medium text-rose-700">
                                  {profitError}
                                </p>
                              )}
                              <div className="flex flex-wrap gap-2">
                                <Button type="submit" disabled={profitSaving}>
                                  {profitSaving ? "Saving…" : "Save profit"}
                                </Button>
                                <Button
                                  variant="secondary"
                                  disabled={profitSaving}
                                  onClick={() => {
                                    setEditingProfit(null);
                                    setProfitError("");
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </form>
                          ) : (
                            <Button
                              variant="secondary"
                              icon={<Pencil size={14} />}
                              onClick={() => {
                                setEditingProfit(record);
                                setProfitError("");
                                setProfitMessage("");
                              }}
                            >
                              Edit accrued profit
                            </Button>
                          )}
                        </div>
                      )}
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-stone-200/80 bg-white p-6 text-sm text-stone-500">
                No records found.
              </div>
            )}

            {!loading && !recordError && total > 20 && (
              <div className="flex flex-col items-center justify-between gap-3 pt-1 text-xs text-stone-500 sm:flex-row">
                <span className="tabular-nums">
                  Page {page} of {totalPages} · {total} records
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    disabled={page <= 1}
                    icon={<ChevronLeft size={14} />}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={page * 20 >= total}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    <span className="inline-flex items-center gap-1">
                      Next
                      <ChevronRight size={14} />
                    </span>
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}