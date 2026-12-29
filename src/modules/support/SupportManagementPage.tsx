"use client";

import { useEffect, useRef, useState } from "react";
import {
  MessageSquareReply,
  Radio,
  SendHorizontal,
  UserRoundPlus,
} from "lucide-react";
import { adminApi } from "@/services/adminApi";
import { Button } from "@/shared/components/Button";
import { DataTable, type Column } from "@/shared/components/DataTable";
import { SectionHeader } from "@/shared/components/SectionHeader";
import { StatusBadge } from "@/shared/components/StatusBadge";
import type { ManagedUser, StatusTone, SupportTicket } from "@/shared/types";
import { useSupportChat } from "@/hooks/useSupportChat";

const priorityTone: Record<SupportTicket["priority"], StatusTone> = {
  low: "neutral",
  medium: "info",
  high: "warning",
  urgent: "danger",
};

export function SupportManagementPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const {
    connected,
    joining,
    error,
    typingUser,
    messages,
    sendMessage,
    setTyping,
  } = useSupportChat(selected?.socketId ?? selected?.id ?? "");

  const chatMessages = [...(selected?.messages ?? []), ...messages].filter(
    (chat, index, all) =>
      all.findIndex((item) => item.id === chat.id) === index,
  );

  useEffect(() => {
    adminApi
      .tickets()
      .then((items) => {
        setTickets(items);
        setSelected(items[0] ?? null);
      })
      .catch((caught) =>
        setLoadError(
          caught instanceof Error ? caught.message : "Unable to load tickets",
        ),
      );
    adminApi
      .users()
      .then((items) => {
        setUsers(items);
        setSelectedUserId((current) => current || items[0]?.id || "");
      })
      .catch((caught) =>
        setLoadError(
          caught instanceof Error ? caught.message : "Unable to load users",
        ),
      );
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chatMessages.length, typingUser, selected?.id]);

  const columns: Column<SupportTicket>[] = [
    { key: "id", header: "Ticket", sortable: true },
    { key: "subject", header: "Subject", sortable: true },
    { key: "user", header: "User", sortable: true },
    {
      key: "priority",
      header: "Priority",
      render: (row) => (
        <StatusBadge tone={priorityTone[row.priority]}>
          {row.priority}
        </StatusBadge>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <StatusBadge tone={row.status === "closed" ? "neutral" : "success"}>
          {row.status}
        </StatusBadge>
      ),
    },
    { key: "lastMessageAt", header: "Last message" },
  ];

  function handleSendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !message.trim()) return;
    sendMessage(message.trim());
    setMessage("");
    setTyping(false);
  }

  async function openUserChat(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedUserId) return;
    try {
      const ticket = await adminApi.openUserChat(selectedUserId);
      setTickets((current) => [
        ticket,
        ...current.filter((item) => item.id !== ticket.id),
      ]);
      setSelected(ticket);
      setLoadError(null);
    } catch (caught) {
      setLoadError(
        caught instanceof Error ? caught.message : "Unable to open user chat",
      );
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Support management"
        title="All user chats and admin replies"
      />

      {loadError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200/80 bg-red-50/90 px-4 py-3 text-sm font-medium text-red-700 shadow-xs"
        >
          {loadError}
        </div>
      ) : null}

      <form
        className="panel flex flex-col gap-3 rounded-2xl border border-line/80 p-4 shadow-xs sm:p-5 md:flex-row md:items-end"
        onSubmit={openUserChat}
      >
        <label className="min-w-0 flex-1">
          <span className="label mb-2 block text-xs font-semibold tracking-wide uppercase">
            Start or open chat with user
          </span>
          <select
            className="input w-full rounded-xl border-line bg-white/90 transition focus:ring-2 focus:ring-brand/20"
            value={selectedUserId}
            onChange={(event) => setSelectedUserId(event.target.value)}
          >
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} — {user.email}
              </option>
            ))}
          </select>
        </label>
        <Button
          type="submit"
          icon={<UserRoundPlus size={17} />}
          disabled={!selectedUserId}
          className="shrink-0 rounded-xl"
        >
          Open user chat
        </Button>
      </form>

      <section className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_430px]">
        <div className="panel min-w-0 overflow-hidden rounded-2xl border border-line/80 shadow-xs">
          <DataTable
            rows={tickets}
            columns={columns}
            searchPlaceholder="Search tickets, users, status, priority"
            rowActions={(row) => {
              const isSelected = selected?.id === row.id;
              return (
                <Button
                  variant={isSelected ? "secondary" : "ghost"}
                  className="size-9 rounded-lg p-0"
                  aria-label="Open live chat"
                  onClick={() => setSelected(row)}
                >
                  <MessageSquareReply size={16} />
                </Button>
              );
            }}
          />
        </div>

        {/* Fixed-height chat shell so messages scroll inside the message list */}
        <aside className="panel flex h-[640px] max-h-[78dvh] min-h-0 flex-col overflow-hidden rounded-2xl border border-line/80 shadow-sm">
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line bg-white/80 px-5 py-4 backdrop-blur-xs">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                <Radio size={12} className={connected ? "text-emerald-500" : "text-amber-500"} />
                <span>Live Socket.IO chat</span>
              </div>
              <h2 className="mt-1 truncate text-base font-semibold tracking-tight text-ink">
                {selected?.subject ?? "No ticket selected"}
              </h2>
              <p className="mt-1 truncate text-xs text-slate-500">
                {selected?.id ? `#${selected.id}` : "No ticket"} ·{" "}
                <span className="font-medium text-slate-600">
                  {joining
                    ? "Joining room..."
                    : connected
                      ? "Connected"
                      : "Disconnected"}
                </span>
              </p>
            </div>
            <StatusBadge tone={connected ? "success" : "warning"}>
              {connected ? "live" : "standby"}
            </StatusBadge>
          </div>

          {/* Scrollable message list */}
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto bg-slate-50/80 px-4 py-4">
            {chatMessages.map((chat) => {
              const mine = chat.senderType === "admin";
              return (
                <div
                  key={chat.id}
                  className={`flex ${mine ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-sm shadow-xs ${
                      mine
                        ? "rounded-br-sm bg-ink text-white"
                        : "rounded-bl-sm border border-line/80 bg-white text-slate-700"
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between gap-3 text-[11px] font-medium ${
                        mine ? "text-white/65" : "text-slate-400"
                      }`}
                    >
                      <span className="truncate font-semibold">
                        {chat.senderName}
                      </span>
                      <span className="shrink-0">{chat.createdAt}</span>
                    </div>
                    <p className="mt-1 leading-relaxed break-words whitespace-pre-wrap">
                      {chat.message}
                    </p>
                  </div>
                </div>
              );
            })}

            {selected && chatMessages.length === 0 ? (
              <div className="flex h-full items-center justify-center px-6 text-center">
                <p className="max-w-xs text-sm text-slate-500">
                  No messages yet. Send the first admin reply to start the conversation.
                </p>
              </div>
            ) : null}

            {!selected ? (
              <div className="flex h-full items-center justify-center px-6 text-center">
                <p className="max-w-xs text-sm text-slate-500">
                  Select a ticket from the table or open a user chat to begin.
                </p>
              </div>
            ) : null}

            {typingUser ? (
              <div className="flex items-center gap-2 px-1 text-xs font-medium text-brand">
                <span className="inline-block size-2 animate-pulse rounded-full bg-brand" />
                <span>{typingUser}</span>
              </div>
            ) : null}

            {error ? (
              <div
                role="alert"
                className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800"
              >
                {error}
              </div>
            ) : null}

            <div ref={messagesEndRef} />
          </div>

          <form
            onSubmit={handleSendMessage}
            className="flex shrink-0 items-end gap-2 border-t border-line bg-white px-4 py-3"
          >
            <textarea
              rows={2}
              className="input min-h-10 max-h-32 min-w-0 flex-1 resize-y rounded-xl border-line bg-slate-50/70 px-3.5 py-2 text-sm leading-6 transition focus:bg-white focus:ring-2 focus:ring-brand/20"
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                setTyping(Boolean(event.target.value));
              }}
              onBlur={() => setTyping(false)}
              onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder={
                selected ? "Write a reply. Use a new line for paragraphs." : "Select a chat first"
              }
              disabled={!selected}
            />
            <Button
              type="submit"
              className="h-10 shrink-0 rounded-xl px-3.5"
              aria-label="Send live support message"
              disabled={!selected || !message.trim()}
            >
              <SendHorizontal size={16} />
            </Button>
          </form>
        </aside>
      </section>
    </div>
  );
}