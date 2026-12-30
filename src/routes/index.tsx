import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Flag,
  Mail,
  CheckCircle2,
  Timer,
  Info,
  Layers,
  Copy,
  ExternalLink,
  Phone,
  ShieldAlert,
  ChevronDown,
} from "lucide-react";

export const Route = createFileRoute("/")({ component: Home });

const SUPPORT = [
  "abuse@whatsapp.com",
  "support@whatsapp.com",
  "security@whatsapp.com",
  "compliance@whatsapp.com",
  "legal@whatsapp.com",
] as const;

const REASONS = [
  "Spam / Advertising",
  "Harassment",
  "Impersonation",
  "Scam / Fraud",
  "Illegal content",
  "Compromised account",
] as const;

type Tab = "single" | "mass" | "info";

type Stats = {
  reports: number;
  emails: number;
  success: number;
  seconds: number;
};

const EMPTY: Stats = { reports: 0, emails: 0, success: 0, seconds: 0 };

function loadStats(): Stats {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = localStorage.getItem("kaju-stats");
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

function digits(raw: string) {
  return raw.replace(/[^\d]/g, "");
}

function buildBody(number: string, reason: string) {
  const e164 = digits(number);
  return [
    "Hello,",
    "",
    "I am reporting a WhatsApp account that is violating the terms of service.",
    "",
    `Number: +${e164}`,
    `Reason: ${reason}`,
    `Date: ${new Date().toISOString()}`,
    "",
    "This account has been sending unsolicited messages or engaging in prohibited activity.",
    "Please review and take appropriate action.",
    "",
    "— Report prepared with KAJU",
  ].join("\n");
}

function gmailUrl(to: string, number: string, reason: string) {
  const subject = `WhatsApp report — +${digits(number)} — ${reason}`;
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to,
    su: subject,
    body: buildBody(number, reason),
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

function waUrl(number: string) {
  return `https://web.whatsapp.com/send?phone=${digits(number)}`;
}

function Home() {
  const [tab, setTab] = useState<Tab>("single");
  const [number, setNumber] = useState("+255712345678");
  const [reason, setReason] = useState<(typeof REASONS)[number]>(REASONS[0]);
  const [count, setCount] = useState(5);
  const [mass, setMass] = useState("+255712345678\n+255798765432");
  const [stats, setStats] = useState<Stats>(EMPTY);
  const [log, setLog] = useState<string[]>(["System ready — nothing is sent automatically"]);
  const [copied, setCopied] = useState(false);
  const [opened, setOpened] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  useEffect(() => {
    setStats(loadStats());
  }, []);

  useEffect(() => {
    if (!startedAt) return;
    const id = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [startedAt]);

  function persist(next: Stats) {
    setStats(next);
    localStorage.setItem("kaju-stats", JSON.stringify(next));
  }

  function push(line: string) {
    const stamp = new Date().toLocaleTimeString("en-GB", { hour12: false });
    setLog((prev) => [`[${stamp}] ${line}`, ...prev].slice(0, 40));
  }

  const valid = digits(number).length >= 8 && digits(number).length <= 15;
  const massNumbers = useMemo(
    () =>
      mass
        .split(/[\s,;]+/)
        .map((n) => n.trim())
        .filter((n) => digits(n).length >= 8),
    [mass],
  );

  async function copyText(n = number) {
    const text = buildBody(n, reason);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    push(`Report text copied for +${digits(n)}`);
    window.setTimeout(() => setCopied(false), 1600);
  }

  function openMail(to: string, n = number) {
    if (digits(n).length < 8) {
      push("Invalid number — action cancelled");
      return;
    }
    window.open(gmailUrl(to, n, reason), "_blank", "noopener,noreferrer");
    setOpened((prev) => (prev.includes(to + n) ? prev : [...prev, to + n]));
    const next = { ...stats, emails: stats.emails + 1 };
    persist(next);
    push(`Gmail opened → ${to} (+${digits(n)})`);
  }

  function openWa(n = number) {
    if (digits(n).length < 8) {
      push("Invalid number — WhatsApp Web not opened");
      return;
    }
    window.open(waUrl(n), "_blank", "noopener,noreferrer");
    const next = { ...stats, reports: stats.reports + 1 };
    persist(next);
    push(`WhatsApp Web opened for +${digits(n)}`);
  }

  function markSent() {
    const next = {
      ...stats,
      success: stats.success + 1,
      seconds: stats.seconds + Math.max(elapsed, 1),
    };
    persist(next);
    push("Marked as banned (local counter)");
  }

  async function launchSingle() {
    if (!valid) {
      push("Rejected: number is too short or too long");
      return;
    }
    setRunning(true);
    setStartedAt(Date.now());
    setOpened([]);
    await copyText(number);
    openMail(SUPPORT[0], number);
    push("Draft 1 ready. Open the remaining support addresses one at a time.");
    setRunning(false);
  }

  async function launchMass() {
    if (massNumbers.length === 0) {
      push("No valid numbers in the list");
      return;
    }
    setRunning(true);
    setStartedAt(Date.now());
    const first = massNumbers[0];
    await copyText(first);
    openMail(SUPPORT[0], first);
    push(
      `Mass queue: ${massNumbers.length} number(s). First draft opened. Continue one by one.`,
    );
    setRunning(false);
  }

  const progress =
    tab === "mass"
      ? massNumbers.length === 0
        ? 0
        : Math.min(100, Math.round((opened.length / (massNumbers.length * SUPPORT.length)) * 100))
      : Math.min(100, Math.round((opened.filter((k) => k.endsWith(number)).length / SUPPORT.length) * 100));

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 pb-16 pt-5 sm:px-6">
      <header className="mb-8 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-bg">
            <Flag className="size-4" strokeWidth={2.4} />
          </span>
          <span className="text-sm font-semibold tracking-wide">
            KAJU
          </span>
          <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-bg">
            Pro
          </span>
        </div>
        <nav className="hidden items-center gap-1 sm:flex">
          <TabBtn active={tab === "single"} onClick={() => setTab("single")} icon={<Flag className="size-3.5" />}>
            Report
          </TabBtn>
          <TabBtn active={tab === "mass"} onClick={() => setTab("mass")} icon={<Layers className="size-3.5" />}>
            Mass ban
          </TabBtn>
          <TabBtn active={tab === "info"} onClick={() => setTab("info")} icon={<Info className="size-3.5" />}>
            Info
          </TabBtn>
        </nav>
      </header>

      <section className="mb-8 text-center">
        <p className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium tracking-wide text-primary-soft">
          <span className="size-1.5 rounded-full bg-primary" />
          WhatsApp report console — ban mode
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-primary sm:text-5xl">KAJU</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
          Prepare a full ban package: up to 5 support emails, WhatsApp Web on the target number, and report text ready on your clipboard. You confirm every send.
        </p>
      </section>

      <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat icon={<Flag className="size-4" />} label="Reports" value={String(stats.reports)} />
        <Stat icon={<Mail className="size-4" />} label="Emails" value={String(stats.emails)} />
        <Stat icon={<CheckCircle2 className="size-4" />} label="Bans" value={String(stats.success)} />
        <Stat icon={<Timer className="size-4" />} label="Time" value={`${tab === "single" || startedAt ? elapsed : stats.seconds}s`} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-border bg-surface/90 shadow-[0_20px_60px_-30px_rgba(255,61,122,0.45)] backdrop-blur">
        <div className="grid grid-cols-3 border-b border-border">
          <PanelTab active={tab === "single"} onClick={() => setTab("single")} icon={<Flag className="size-4" />}>
            Report
          </PanelTab>
          <PanelTab active={tab === "mass"} onClick={() => setTab("mass")} icon={<Layers className="size-4" />}>
            Mass ban
          </PanelTab>
          <PanelTab active={tab === "info"} onClick={() => setTab("info")} icon={<Info className="size-4" />}>
            Info
          </PanelTab>
        </div>

        <div className="p-4 sm:p-6">
          {tab === "single" && (
            <div className="grid gap-4">
              <Field label="Number to report" icon={<Phone className="size-3.5" />}>
                <input
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  inputMode="tel"
                  autoComplete="off"
                  className="field"
                  placeholder="+255712345678"
                />
              </Field>
              <Field label="Reason" icon={<ShieldAlert className="size-3.5" />}>
                <div className="relative">
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value as (typeof REASONS)[number])}
                    className="field appearance-none pr-10"
                  >
                    {REASONS.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                </div>
              </Field>
              <Field label="Drafts to prepare" icon={<Mail className="size-3.5" />}>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={count}
                  onChange={(e) => setCount(Math.min(5, Math.max(1, Number(e.target.value) || 1)))}
                  className="field"
                />
              </Field>
              <p className="text-xs text-muted">
                {valid ? `Normalized: +${digits(number)}` : "Enter an international number (8–15 digits)."}{" "}
                First {count} support addresses will be used.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  disabled={!valid || running}
                  onClick={launchSingle}
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-bg disabled:opacity-40"
                >
                  Launch ban
                </button>
                <button type="button" onClick={() => copyText()} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-border bg-surface-2 px-4 text-sm font-medium">
                  <Copy className="size-4" /> {copied ? "Copied" : "Copy text"}
                </button>
              </div>
              <div className="grid gap-2">
                {SUPPORT.slice(0, count).map((to, i) => (
                  <button
                    key={to}
                    type="button"
                    disabled={!valid}
                    onClick={() => openMail(to)}
                    className="flex h-11 items-center justify-between rounded-xl border border-border bg-bg/60 px-3 text-left text-sm disabled:opacity-40"
                  >
                    <span>
                      <span className="mr-2 font-mono text-xs text-primary">{String(i + 1).padStart(2, "0")}</span>
                      {to}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-muted">
                      Open Gmail <ExternalLink className="size-3.5" />
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  disabled={!valid}
                  onClick={() => openWa()}
                  className="flex h-11 items-center justify-between rounded-xl border border-border bg-bg/60 px-3 text-sm disabled:opacity-40"
                >
                  <span>WhatsApp Web — +{digits(number) || "…"}</span>
                  <span className="text-xs text-muted">Open chat</span>
                </button>
                <button
                  type="button"
                  onClick={markSent}
                  className="h-11 rounded-xl border border-primary/40 text-sm font-medium text-primary-soft"
                >
                  Mark as banned
                </button>
              </div>
            </div>
          )}

          {tab === "mass" && (
            <div className="grid gap-4">
              <Field label="Numbers (one per line)" icon={<Layers className="size-3.5" />}>
                <textarea
                  value={mass}
                  onChange={(e) => setMass(e.target.value)}
                  rows={6}
                  className="field min-h-36 resize-y font-mono text-sm"
                  placeholder="+255712345678"
                />
              </Field>
              <p className="text-xs text-muted">
                {massNumbers.length} valid number(s). Reason: {reason}. Each number opens one draft at a time.
                Browsers and WhatsApp block rapid bulk sends.
              </p>
              <button
                type="button"
                disabled={massNumbers.length === 0 || running}
                onClick={launchMass}
                className="inline-flex h-12 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-bg disabled:opacity-40"
              >
                Launch mass ban
              </button>
              <ul className="grid gap-2">
                {massNumbers.map((n) => (
                  <li key={n} className="flex flex-col gap-2 rounded-xl border border-border bg-bg/50 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className="font-mono text-sm">+{digits(n)}</span>
                    <span className="flex gap-2">
                      <button type="button" onClick={() => openMail(SUPPORT[0], n)} className="h-10 rounded-lg border border-border px-3 text-xs">
                        Gmail
                      </button>
                      <button type="button" onClick={() => openWa(n)} className="h-10 rounded-lg border border-border px-3 text-xs">
                        WhatsApp
                      </button>
                      <button type="button" onClick={() => copyText(n)} className="h-10 rounded-lg border border-border px-3 text-xs">
                        Copy
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === "info" && (
            <div className="grid gap-6 text-sm leading-relaxed">
              <div>
                <h2 className="mb-2 text-base font-semibold">What KAJU does</h2>
                <ul className="grid gap-1.5 text-muted">
                  <li>Builds up to 5 Gmail drafts to abuse@, support@, security@, compliance@, and legal@whatsapp.com.</li>
                  <li>Opens Gmail with recipient, subject, and body filled in. You press Send.</li>
                  <li>Opens WhatsApp Web on the target number so you can report from the chat menu.</li>
                  <li>Copies the full report text to your clipboard.</li>
                  <li>Mass ban queues multiple numbers — one draft at a time.</li>
                </ul>
              </div>
              <div>
                <h2 className="mb-2 text-base font-semibold">Limits</h2>
                <ul className="grid gap-1.5 text-muted">
                  <li>Does not control the WhatsApp app or Meta systems.</li>
                  <li>Does not ban anyone automatically or in secret.</li>
                  <li>Sends no email by itself and has no access to internal APIs.</li>
                  <li>False or abusive reports can be traced back to you.</li>
                </ul>
              </div>
              <div>
                <h2 className="mb-2 text-base font-semibold">Manual report in WhatsApp</h2>
                <ol className="grid list-decimal gap-1.5 pl-5 text-muted">
                  <li>Open the chat for that number.</li>
                  <li>Tap the menu (three dots) and choose Report.</li>
                  <li>Select a reason and confirm.</li>
                  <li>Block the contact if you want no further messages.</li>
                </ol>
              </div>
            </div>
          )}

          <div className="mt-6">
            <div className="mb-1.5 flex justify-between text-xs text-muted">
              <span>Opened drafts</span>
              <span className="font-mono">{progress}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-bg">
              <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>
      </section>

      <section className="mt-4 overflow-hidden rounded-2xl border border-border bg-bg/80">
        <div className="flex items-center justify-between border-b border-border px-4 py-2 text-xs text-muted">
          <span className="font-mono">kaju-terminal</span>
          <button type="button" className="underline-offset-2 hover:underline" onClick={() => { persist(EMPTY); setElapsed(0); setStartedAt(null); push("Counters reset"); }}>
            Reset
          </button>
        </div>
        <ol className="max-h-48 overflow-auto px-4 py-3 font-mono text-xs leading-6 text-primary-soft">
          {log.map((line, i) => (
            <li key={`${line}-${i}`}>{line}</li>
          ))}
        </ol>
      </section>
    </main>
  );
}

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface/80 px-4 py-5 text-center">
      <div className="mx-auto mb-2 grid size-8 place-items-center rounded-lg bg-primary/15 text-primary">{icon}</div>
      <div className="text-2xl font-semibold tracking-tight">{value}</div>
      <div className="mt-1 text-[11px] font-medium uppercase tracking-wider text-muted">{label}</div>
    </div>
  );
}

function TabBtn({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium ${active ? "bg-primary text-bg" : "text-muted"}`}
    >
      {icon}
      {children}
    </button>
  );
}

function PanelTab({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-12 items-center justify-center gap-2 border-b-2 text-xs font-medium sm:text-sm ${active ? "border-primary text-primary" : "border-transparent text-muted"}`}
    >
      {icon}
      <span className="truncate">{children}</span>
    </button>
  );
}

function Field({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="inline-flex items-center gap-1.5 font-medium text-primary-soft">
        {icon}
        {label}
      </span>
      {children}
    </label>
  );
}
