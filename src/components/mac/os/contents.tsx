"use client";

import { useRef, useState } from "react";
import { profile, projects, workExperiences } from "@/data/portfolio";
import { COPY } from "../screen";
import DitherImage from "../DitherImage";
import { AlertIcon, DocumentIcon, FolderIcon, ProjectIcon } from "./icons";
import { MESSAGE_LIMITS, sendMessage } from "./message";

function external(href: string) {
  return href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {};
}

// ---------------------------------------------------------------- Welcome

export function WelcomeView({ hint }: { hint: string }) {
  return (
    <div className="mac-welcome">
      <p className="mac-welcome-name">{COPY.name}</p>
      <p className="mac-welcome-role">{COPY.role}</p>
      <hr className="mac-welcome-rule" />
      <p className="mac-welcome-copy">
        {COPY.lines.map((line) => (
          <span key={line}>{line} </span>
        ))}
      </p>
      <p className="mac-welcome-hint">
        {hint}
        <span className="mac-caret" aria-hidden="true" />
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- Finder

export type FinderItem = { id: string; label: string; icon: "project" | "document" | "folder"; columns?: string[] };

const ITEM_ICONS = { project: ProjectIcon, document: DocumentIcon, folder: FolderIcon };

export function FinderView({
  items,
  view,
  columns,
  touch,
  onOpen,
}: {
  items: FinderItem[];
  view: "icon" | "list";
  columns?: string[];
  touch: boolean;
  onOpen: (item: FinderItem, element: HTMLElement) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);

  if (items.length === 0) return <p className="mac-empty">This folder is empty.</p>;

  const props = (item: FinderItem) => ({
    type: "button" as const,
    "aria-pressed": selected === item.id,
    onClick: (event: React.MouseEvent<HTMLElement>) => {
      setSelected(item.id);
      if (touch) onOpen(item, event.currentTarget);
    },
    onDoubleClick: (event: React.MouseEvent<HTMLElement>) => onOpen(item, event.currentTarget),
    onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.key === "Enter") onOpen(item, event.currentTarget);
    },
  });

  if (view === "list") {
    return (
      <div className="mac-list" role="table">
        <div className="mac-list-head" role="row">
          <span role="columnheader">Name</span>
          {columns?.map((column) => (
            <span key={column} role="columnheader">
              {column}
            </span>
          ))}
        </div>
        {items.map((item) => {
          const Icon = ITEM_ICONS[item.icon];
          return (
            <button key={item.id} className="mac-list-row" role="row" {...props(item)}>
              <span className="mac-list-name">
                <Icon className="mac-list-icon" />
                <span>{item.label}</span>
              </span>
              {item.columns?.map((value, i) => (
                <span key={i}>{value}</span>
              ))}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="mac-grid">
      {items.map((item) => {
        const Icon = ITEM_ICONS[item.icon];
        return (
          <button key={item.id} className="mac-icon" {...props(item)}>
            <Icon selected={selected === item.id} className="mac-icon-art" />
            <span className="mac-icon-label">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export const workItems: FinderItem[] = projects.map((project, index) => ({
  id: `project-${index}`,
  label: project.title,
  icon: "project",
  columns: [project.tech.slice(0, 2).join(", "), project.live ? "Live" : "In progress"],
}));

// ---------------------------------------------------------------- Documents

export function ProjectView({ index, px }: { index: number; px: number }) {
  const project = projects[index];
  return (
    <article className="mac-doc">
      <div className="mac-doc-shot">
        <DitherImage src={project.photo} alt={`${project.title} screenshot`} cell={Math.max(1, px)} />
      </div>
      <h3 className="mac-doc-title">{project.title}</h3>
      <p>{project.description}</p>
      <p className="mac-doc-meta">{project.tech.join(" · ")}</p>
      <div className="mac-doc-actions">
        {project.live ? (
          <a href={project.live} {...external(project.live)} className="mac-btn mac-btn-default">
            Visit site
          </a>
        ) : (
          <span className="mac-btn is-disabled">In progress</span>
        )}
      </div>
    </article>
  );
}

export function ExperienceView() {
  return (
    <div className="mac-doc">
      {workExperiences.map((work) => (
        <section key={`${work.title}-${work.date}`} className="mac-role">
          <h3 className="mac-doc-title">{work.title}</h3>
          <p className="mac-doc-meta">{[work.company, work.date].filter(Boolean).join(" · ")}</p>
          {work.points && (
            <ul>
              {work.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

export function ContactView({ onMessage }: { onMessage: () => void }) {
  return (
    <div className="mac-doc">
      <p className="mac-doc-title">Have something interesting in mind?</p>
      <p>{profile.availability}</p>
      <div className="mac-doc-actions">
        <button type="button" className="mac-btn mac-btn-default" onClick={onMessage}>
          Leave a message
        </button>
        <a href={profile.links.email} className="mac-btn">
          Email
        </a>
        <a href={profile.links.calendar} {...external(profile.links.calendar)} className="mac-btn">
          Book a call
        </a>
        <a href={profile.links.github} {...external(profile.links.github)} className="mac-btn">
          GitHub
        </a>
        <a href={profile.links.x} {...external(profile.links.x)} className="mac-btn">
          X
        </a>
      </div>
    </div>
  );
}

export function AboutView() {
  return (
    <div className="mac-doc mac-about">
      <p className="mac-doc-title">Portfolio System 1.0</p>
      <p>{profile.name}, {profile.role.toLowerCase()}. Built with Next.js, three.js and a great many one-bit pixels.</p>
      <div className="mac-memory">
        <span>Total memory</span>
        <span>512K</span>
        <span>Largest unused block</span>
        <span>386K</span>
      </div>
      <div className="mac-memory-bar" aria-hidden="true">
        <span style={{ width: "25%" }} />
      </div>
    </div>
  );
}

export function AlertView({ message, onOk }: { message: string; onOk: () => void }) {
  return (
    <div className="mac-alert" role="alertdialog" aria-label={message}>
      <AlertIcon />
      <p>{message}</p>
      <button type="button" className="mac-btn mac-btn-default" onClick={onOk} autoFocus>
        OK
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Leave a message

const firstName = (name: string) => name.trim().split(/\s+/)[0];

function sentAt(date: Date) {
  return date.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
}

type MessageProps = {
  onCancel: () => void;
  onBusy: (busy: boolean) => void;
  onTitle: (title: string) => void;
};

// A small mail window: write a note with your name, press Send, and it turns into the sent
// mail, headers and all.
export function MessageView({ onCancel, onBusy, onTitle }: MessageProps) {
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"draft" | "sending" | "sent" | "failed">("draft");
  const [sent, setSent] = useState<Date | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const ready = name.trim().length > 0 && message.trim().length > 0 && state !== "sending";

  const send = async () => {
    if (!ready) return;
    setState("sending");
    onBusy(true);
    try {
      await sendMessage({ name: name.trim(), message: message.trim() });
      setSent(new Date());
      setState("sent");
      onTitle("Message Sent");
    } catch {
      setState("failed");
    } finally {
      onBusy(false);
    }
  };

  const reset = () => {
    setName("");
    setMessage("");
    setSent(null);
    setState("draft");
    onTitle("New Message");
    requestAnimationFrame(() => nameRef.current?.focus());
  };

  if (state === "sent" && sent) {
    return (
      <article className="mac-mail">
        <dl className="mac-mail-head">
          <dt>From:</dt>
          <dd>{name.trim()}</dd>
          <dt>To:</dt>
          <dd>{profile.name}</dd>
          <dt>Date:</dt>
          <dd>{sentAt(sent)}</dd>
          <dt>Subject:</dt>
          <dd>A message from {firstName(name)}</dd>
        </dl>
        <p className="mac-mail-body">{message.trim()}</p>
        <p className="mac-mail-status" role="status">
          <span className="mac-mail-check" aria-hidden="true" />
          Sent. Thanks, {firstName(name)}, I’ll get back to you soon.
        </p>
        <div className="mac-mail-actions">
          <button type="button" className="mac-btn" onClick={reset}>
            New Message
          </button>
          <button type="button" className="mac-btn mac-btn-default" onClick={onCancel} autoFocus>
            Done
          </button>
        </div>
      </article>
    );
  }

  return (
    <form
      className="mac-mail"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <div className="mac-mail-head">
        <span>To:</span>
        <span>{profile.name}</span>
        <label htmlFor="mac-mail-name">From:</label>
        <input
          id="mac-mail-name"
          ref={nameRef}
          className="mac-field"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Your name"
          maxLength={MESSAGE_LIMITS.name}
          autoComplete="name"
          autoFocus
          disabled={state === "sending"}
        />
      </div>
      <textarea
        aria-label="Message"
        className="mac-field mac-mail-text"
        value={message}
        onChange={(event) => setMessage(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            send();
          }
        }}
        placeholder="Write your message…"
        maxLength={MESSAGE_LIMITS.message}
        disabled={state === "sending"}
      />
      {state === "failed" && (
        <p className="mac-mail-status" role="alert">
          The message couldn’t be sent. Please try again.
        </p>
      )}
      <div className="mac-mail-actions">
        <span className="mac-mail-count">
          {message.length} / {MESSAGE_LIMITS.message}
        </span>
        <button type="button" className="mac-btn" onClick={onCancel} disabled={state === "sending"}>
          Cancel
        </button>
        <button type="submit" className="mac-btn mac-btn-default" disabled={!ready}>
          {state === "sending" ? "Sending…" : "Send"}
        </button>
      </div>
    </form>
  );
}
