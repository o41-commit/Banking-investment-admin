"use client";

import { useEffect, useMemo, useState } from "react";
import { ChartCandlestick, Clock3, RefreshCw, TrendingUp, Eye, X, CalendarDays } from "lucide-react";
import { adminApi } from "@/services/adminApi";
import { Button } from "@/shared/components/Button";
import { DataTable, type Column } from "@/shared/components/DataTable";
import { MetricCard } from "@/shared/components/MetricCard";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatusBadge } from "@/shared/components/StatusBadge";
import { formatCurrency } from "@/shared/lib/utils";
import type { InvestmentRecord, StatusTone } from "@/shared/types";

const statusTone: Record<InvestmentRecord["status"], StatusTone> = {
  active: "success",
  matured: "info",
  cancelled: "danger"
};

export function InvestmentManagementPage() {
  const [rows, setRows] = useState<InvestmentRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<InvestmentRecord["status"] | "all">("active");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedInvestment, setSelectedInvestment] = useState<InvestmentRecord | null>(null);

  async function loadInvestments() {
    setLoading(true);
    try {
      setRows(await adminApi.investments());
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load investments");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadInvestments();
    const interval = window.setInterval(loadInvestments, 15000);
    return () => window.clearInterval(interval);
  }, []);

  const filteredRows = useMemo(
    () => (statusFilter === "all" ? rows : rows.filter((row) => row.status === statusFilter)),
    [rows, statusFilter]
  );

  const stats = useMemo(() => {
    const active = rows.filter((row) => row.status === "active");
    const activeInvestors = new Set(active.map((row) => row.userEmail || row.user)).size;
    return {
      activeInvestors,
      totalInvested: active.reduce((total, row) => total + row.amount, 0),
      accruedProfit: active.reduce((total, row) => total + row.accruedProfit, 0),
      dailyReturn: active.reduce((total, row) => total + row.dailyReturn, 0)
    };
  }, [rows]);

  const columns: Column<InvestmentRecord>[] = [
    {
      key: "user",
      header: "User",
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-semibold text-ink">{row.user}</p>
          <p className="text-xs text-slate-500">{row.userEmail || "No email"}</p>
        </div>
      )
    },
    { key: "plan", header: "Plan", sortable: true },
    { key: "amount", header: "Invested", sortable: true, render: (row) => `${formatCurrency(row.amount)} ${row.asset}` },
    { key: "roiDisplay", header: "Daily ROI", sortable: true },
    { key: "dailyReturn", header: "Daily earning", sortable: true, render: (row) => formatCurrency(row.dailyReturn) },
    { key: "accruedProfit", header: "Earned", sortable: true, render: (row) => formatCurrency(row.accruedProfit) },
    { key: "totalReturn", header: "Return so far", sortable: true, render: (row) => formatCurrency(row.totalReturn) },
    { key: "status", header: "Status", render: (row) => <StatusBadge tone={statusTone[row.status]}>{row.status}</StatusBadge> },
    { key: "maturesAt", header: "Ends" },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Investment monitoring"
        title="Active plans, user earnings, maturity dates, and profit tracking"
        actions={
          <Button variant="secondary" icon={<RefreshCw size={17} />} onClick={() => void loadInvestments()} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh"}
          </Button>
        }
      />
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm font-semibold text-red-700">{error}</p> : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Active Investors" value={stats.activeInvestors} change={0} icon={<ChartCandlestick size={18} />} />
        <MetricCard label="Active Capital" value={stats.totalInvested} change={0} currency="USD" icon={<TrendingUp size={18} />} />
        <MetricCard label="Accrued Earnings" value={stats.accruedProfit} change={0} currency="USD" icon={<TrendingUp size={18} />} />
        <MetricCard label="Daily ROI Due" value={stats.dailyReturn} change={0} currency="USD" icon={<Clock3 size={18} />} />
      </section>

      {selectedInvestment ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedInvestment(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="admin-investment-title" className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl">
            <header className="flex items-center justify-between gap-4 border-b border-line bg-slate-50 px-5 py-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand"><TrendingUp size={20}/></span><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[.16em] text-brand">Investment record</p><h2 id="admin-investment-title" className="truncate text-lg font-bold text-ink">{selectedInvestment.plan}</h2><p className="text-xs text-slate-500">{selectedInvestment.user} · {selectedInvestment.userEmail}</p></div></div>
              <button type="button" onClick={() => setSelectedInvestment(null)} aria-label="Close details" className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-white text-slate-500 hover:bg-slate-100"><X size={18}/></button>
            </header>
            <div className="overflow-y-auto p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between"><p className="text-xs font-bold uppercase tracking-wider text-slate-500">Investment overview</p><StatusBadge tone={statusTone[selectedInvestment.status]}>{selectedInvestment.status}</StatusBadge></div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ["Principal invested", formatCurrency(selectedInvestment.amount) + " " + selectedInvestment.asset],
                  ["Accrued profit", formatCurrency(selectedInvestment.accruedProfit) + " " + selectedInvestment.asset],
                  ["Profit already paid", formatCurrency(selectedInvestment.paidProfit) + " " + selectedInvestment.asset],
                  ["Total return so far", formatCurrency(selectedInvestment.totalReturn) + " " + selectedInvestment.asset],
                  ["Investment duration", `${selectedInvestment.durationDays ?? "—"} days`],
                  ["Fixed daily return", formatCurrency(selectedInvestment.fixedReturnAmount) + " " + selectedInvestment.asset],
                  ["Daily earning", formatCurrency(selectedInvestment.dailyReturn) + " " + selectedInvestment.asset],
                  ["Daily ROI", selectedInvestment.roiDisplay]
                ].map(([label,value]) => <article key={label} className="rounded-xl border border-line bg-slate-50 p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p><p className="mt-2 break-words text-lg font-bold text-ink">{value}</p></article>)}
              </div>
              <div className="mt-4 rounded-xl border border-line p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Investment timeline</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2"><div className="flex items-center gap-3"><CalendarDays className="text-brand" size={18}/><div><p className="text-xs text-slate-500">Started</p><p className="text-sm font-semibold text-ink">{selectedInvestment.startsAt}</p></div></div><div className="flex items-center gap-3"><Clock3 className="text-brand" size={18}/><div><p className="text-xs text-slate-500">Maturity</p><p className="text-sm font-semibold text-ink">{selectedInvestment.maturesAt}</p></div></div></div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-line p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Record created</p><p className="mt-2 text-sm font-semibold text-ink">{selectedInvestment.createdAt}</p></div><div className="rounded-xl border border-line p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Investment reference</p><p className="mt-2 break-all text-sm font-semibold text-ink">{selectedInvestment.id}</p></div></div>
            </div>
            <footer className="flex justify-end border-t border-line bg-slate-50 px-5 py-3"><Button variant="secondary" onClick={() => setSelectedInvestment(null)}>Close details</Button></footer>
          </section>
        </div>
      ) : null}

      <DataTable
        rows={filteredRows}
        columns={columns}
        searchPlaceholder="Search investments by user, plan, amount, status"
        rowActions={(row) => <Button variant="secondary" onClick={() => setSelectedInvestment(row)} icon={<Eye size={15} />}>View details</Button>}
        filters={
          <select className="input w-44" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as InvestmentRecord["status"] | "all")}>
            <option value="active">Active</option>
            <option value="matured">Matured</option>
            <option value="cancelled">Cancelled</option>
            <option value="all">All statuses</option>
          </select>
        }
      />
    </div>
  );
}
