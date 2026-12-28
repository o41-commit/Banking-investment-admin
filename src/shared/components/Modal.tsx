"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Button } from "./Button";

type ModalProps = {
  open: boolean;
  title: string;
  children: React.ReactNode;
  className?: string;
  onClose: () => void;
};

export function Modal({ open, title, children, className, onClose }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const previousOverflow = document.body.style.overflow;
    if (!dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return <dialog
    ref={ref}
    aria-labelledby={titleId}
    className={cn(
      "admin-modal fixed inset-0 m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%_-_1rem)] max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-ink shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%_-_2rem)] sm:rounded-3xl",
      className
    )}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
  >
    {open && <>
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6 sm:py-4">
        <h2 id={titleId} className="min-w-0 break-words text-lg font-semibold text-ink sm:text-xl">{title}</h2>
        <Button variant="ghost" className="size-9 shrink-0 p-0" onClick={onClose} aria-label="Close modal">
          <X size={18} />
        </Button>
      </div>
      <div className="p-4 sm:p-6">{children}</div>
    </>}
  </dialog>;
}
