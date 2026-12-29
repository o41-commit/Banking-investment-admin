"use client";

import { useRef, useState } from "react";
import { BellRing, ImagePlus, Loader2, Mail, Megaphone, SendHorizontal, Smartphone, X } from "lucide-react";
import { adminApi } from "@/services/adminApi";
import { Button } from "@/shared/components/Button";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatusBadge } from "@/shared/components/StatusBadge";

export function NotificationCenterPage() {
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [delivery, setDelivery] = useState<{ audience: string; delivered: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  function chooseImage(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("The image must be 5 MB or smaller.");
      return;
    }
    setImage(file);
    setPreview(URL.createObjectURL(file));
    setError(null);
  }

  function clearImage() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview("");
    setImage(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function broadcast(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const channel = String(form.get("channel") ?? "in_app");
    setSending(true);
    setSent(false);
    setDelivery(null);
    setError(null);
    try {
      const result = await adminApi.broadcast({
        audience: String(form.get("audience") ?? "all"),
        channels: channel === "all" ? ["in_app", "email"] : [channel],
        title: String(form.get("title") ?? ""),
        message: String(form.get("message") ?? ""),
        image
      });
      setDelivery({ audience: result.audience, delivered: result.delivered });
      setSent(true);
      formElement.reset();
      clearImage();
    } catch (caught) {
      setSent(false);
      setError(caught instanceof Error ? caught.message : "Unable to broadcast message");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="min-w-0 space-y-6">
      <SectionHeader eyebrow="Notification system" title="Email, in-app, push, and broadcast messaging" />
      <section className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <form className="panel min-w-0 space-y-4 p-4 sm:p-6" onSubmit={broadcast}>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="min-w-0">
              <span className="label mb-2 block">Audience</span>
              <select className="input w-full" name="audience" defaultValue="all">
                <option value="all">All users</option>
                <option value="active">Active users</option>
                <option value="pending">Pending users</option>
                <option value="pending-kyc">Pending KYC users</option>
              </select>
            </label>
            <label className="min-w-0">
              <span className="label mb-2 block">Delivery channels</span>
              <select className="input w-full" name="channel" defaultValue="all">
                <option value="all">Email and in-app</option>
                <option value="email">Email only</option>
                <option value="in_app">In-app only</option>
              </select>
            </label>
          </div>
          <label className="block">
            <span className="label mb-2 block">Subject</span>
            <input className="input w-full" name="title" required maxLength={160} placeholder="Maintenance update, payout announcement..." />
          </label>
          <label className="block">
            <span className="label mb-2 block">Message</span>
            <textarea className="input min-h-44 w-full resize-y py-3 leading-7" name="message" required maxLength={5000} placeholder={"Write your announcement.\n\nUse a blank line to start a new paragraph."} />
            <span className="mt-1 block text-xs text-slate-500">Paragraph breaks are preserved in the user's notification history.</span>
          </label>

          <div>
            <span className="label mb-2 block">Image attachment <span className="font-normal text-slate-500">(optional · JPG, PNG, WebP · max 5 MB)</span></span>
            {preview ? (
              <div className="relative max-w-md overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <img src={preview} alt="Broadcast image preview" className="max-h-64 w-full object-contain" />
                <button type="button" onClick={clearImage} aria-label="Remove attached image" className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-slate-950/80 text-white shadow-lg"><X size={17} /></button>
              </div>
            ) : (
              <button type="button" onClick={() => fileRef.current?.click()} className="flex min-h-28 w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-center transition hover:border-cyan-500 hover:bg-cyan-50">
                <ImagePlus size={23} className="text-slate-500" />
                <span className="text-sm font-semibold text-slate-700">Choose an image to attach</span>
                <span className="text-xs text-slate-500">The image will appear with the announcement in the user dashboard.</span>
              </button>
            )}
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => chooseImage(event.target.files?.[0])} />
          </div>

          {error ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
          {sent ? <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">Broadcast submitted successfully for {delivery?.audience} users.</p> : null}
          <Button type="submit" className="w-full sm:w-auto" disabled={sending} icon={sending ? <Loader2 size={17} className="animate-spin" /> : <SendHorizontal size={17} />}>
            {sending ? "Sending..." : "Broadcast message"}
          </Button>
        </form>
        <aside className="space-y-3">
          {[
            { icon: Mail, label: "Email notifications", value: "Resend configured", tone: "success" as const },
            { icon: Smartphone, label: "Push announcements", value: "Not configured", tone: "neutral" as const },
            { icon: BellRing, label: "Realtime events", value: "Socket.IO", tone: "success" as const },
            { icon: Megaphone, label: "Broadcast queue", value: "BullMQ", tone: "warning" as const }
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="panel flex items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-md bg-ink text-white"><Icon size={17} /></div>
                  <div className="min-w-0"><p className="text-sm font-semibold text-ink">{item.label}</p><p className="text-xs text-slate-500">{item.value}</p></div>
                </div>
                <StatusBadge tone={item.tone}>ready</StatusBadge>
              </div>
            );
          })}
        </aside>
      </section>
    </div>
  );
}
