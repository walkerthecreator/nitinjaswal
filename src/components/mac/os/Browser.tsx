"use client";

import { useEffect, useRef, useState } from "react";

// Voyager: a tiny browser that shows the space portfolio. The page is this site's own, so
// it always embeds, and being same-origin lets the desktop reach into it: hide the site's
// floating nav, give it one-bit scroll bars and keep the desktop's pixel cursor alive over it.

export const HOME = "/space";
const HOST = "nitinjaswal.space";
// The page is laid out at least this wide, then scaled down to fit: a whole page in
// miniature, rather than a zoomed-in corner of one. On a phone the window is too narrow for
// a shrunken desktop layout to be readable, so there the page gets its own phone layout.
const PAGE_WIDTH = 960;
const PHONE_PAGE_WIDTH = 390;
const pageWidth = (view: number) => (view < 520 ? Math.max(view, PHONE_PAGE_WIDTH) : Math.max(view, PAGE_WIDTH));

const EMBED_CSS = `
  nav[aria-label="Primary navigation"] { display: none !important; }
  html { scrollbar-color: #e9ece8 #141615; }
  ::-webkit-scrollbar { width: 20px; height: 20px; background: #141615; }
  ::-webkit-scrollbar-thumb { background: #e9ece8; border: 4px solid #141615; }
`;

type Props = {
  live: boolean; // the desktop is in front: only then is the page loaded and running
  hideCursor: boolean;
  onFocus: () => void;
  onBusy: (busy: boolean) => void;
  onCursor: (clientX: number, clientY: number) => void;
};

export default function Browser({ live, hideCursor, onFocus, onBusy, onCursor }: Props) {
  const viewRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [path, setPath] = useState(HOME);
  const [loading, setLoading] = useState(true);
  // Voyager keeps its own history. The page shares the real browser's history, so going
  // back with that could take the whole portfolio back a page; instead every move here
  // replaces the page in place and these arrows walk this list.
  const [trail, setTrail] = useState({ stack: [HOME], index: 0 });
  const trailRef = useRef(trail);
  trailRef.current = trail;
  // The address the frame starts on. Changing an iframe's src adds a history entry, so it
  // only changes while the frame is unloaded.
  const [src, setSrc] = useState(HOME);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(view);
    return () => observer.disconnect();
  }, []);

  // The page only runs while the desktop is in front. Leaving unloads it; coming back loads
  // it again where it was.
  useEffect(() => {
    if (live) setLoading(true);
    else setSrc(trailRef.current.stack[trailRef.current.index]);
  }, [live]);

  // The watch cursor while the page loads, as on the old system.
  useEffect(() => {
    onBusy(live && loading);
    return () => onBusy(false);
  }, [live, loading, onBusy]);

  const where = (win: Window) => win.location.pathname + win.location.search + win.location.hash;

  // A page the visitor reached some other way (a script, an in-page navigation): add it.
  const record = (url: string) => {
    const t = trailRef.current;
    if (url === t.stack[t.index]) return;
    const stack = [...t.stack.slice(0, t.index + 1), url];
    const next = { stack, index: stack.length - 1 };
    trailRef.current = next;
    setTrail(next);
  };

  // Client-side navigations inside the page don't fire load events, so follow its address.
  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => {
      try {
        const win = frameRef.current?.contentWindow;
        if (!win || !win.location.pathname) return;
        setPath(where(win));
        record(where(win));
      } catch {
        // A page from another origin: leave the address as it was.
      }
    }, 800);
    return () => window.clearInterval(timer);
  }, [live]);

  // Show a page without adding to the real browser's history.
  const show = (url: string) => {
    const win = frameRef.current?.contentWindow;
    setPath(url);
    if (!win) return;
    const target = new URL(url, win.location.href);
    // Jumping within the same page has no load event to wait for.
    if (target.pathname !== win.location.pathname || target.search !== win.location.search) setLoading(true);
    win.location.replace(target.href);
  };

  const visit = (url: string) => {
    record(url);
    show(url);
  };

  const step = (by: -1 | 1) => {
    const t = trailRef.current;
    const index = t.index + by;
    if (index < 0 || index >= t.stack.length) return;
    const next = { stack: t.stack, index };
    trailRef.current = next;
    setTrail(next);
    show(t.stack[index]);
  };

  const reload = () => {
    const win = frameRef.current?.contentWindow;
    if (!win) return;
    setLoading(true);
    win.location.reload();
  };

  // Keep the props and helpers the frame's listeners use current without re-binding them.
  const handlers = useRef({ onFocus, onCursor, visit });
  handlers.current = { onFocus, onCursor, visit };

  const scale = size.w ? size.w / pageWidth(size.w) : 1;

  const onLoad = () => {
    setLoading(false);
    const frame = frameRef.current;
    const win = frame?.contentWindow;
    if (!frame || !win) return;
    try {
      const doc = win.document;
      setPath(where(win));
      record(where(win));
      const style = doc.createElement("style");
      style.textContent = EMBED_CSS + (hideCursor ? "* { cursor: none !important; }" : "");
      doc.head.appendChild(style);
      // Pointer events inside the page never reach the desktop: pass them out, mapped from
      // the page's (scaled) coordinates to the desktop's.
      win.addEventListener("pointermove", (event) => {
        if (event.pointerType !== "mouse") return;
        const box = frame.getBoundingClientRect();
        const k = box.width / frame.offsetWidth;
        handlers.current.onCursor(box.left + event.clientX * k, box.top + event.clientY * k);
      });
      win.addEventListener("pointerdown", () => handlers.current.onFocus());
      // Links: pages on this site open in Voyager through its own history; other sites open
      // in a real tab. Caught before the page's own router sees the click.
      doc.addEventListener(
        "click",
        (event) => {
          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
          if (!anchor || anchor.hasAttribute("download")) return;
          const url = new URL(anchor.href, win.location.href);
          event.preventDefault();
          event.stopPropagation();
          if (url.origin !== win.location.origin || (anchor.target && anchor.target !== "_self")) {
            window.open(url.href, "_blank", "noopener,noreferrer");
          } else {
            handlers.current.visit(url.pathname + url.search + url.hash);
          }
        },
        true,
      );
    } catch {
      // Another origin: it still works, just without the pixel cursor over it.
    }
  };

  return (
    <div className="mac-browser">
      <div className="mac-browser-bar">
        <button type="button" className="mac-tool" aria-label="Back" disabled={trail.index === 0} onClick={() => step(-1)}>
          <svg viewBox="0 0 9 9" aria-hidden="true">
            <path d="M6 1v7L2 4.5z" />
          </svg>
        </button>
        <button type="button" className="mac-tool" aria-label="Forward" disabled={trail.index >= trail.stack.length - 1} onClick={() => step(1)}>
          <svg viewBox="0 0 9 9" aria-hidden="true">
            <path d="M3 1v7l4-3.5z" />
          </svg>
        </button>
        <button type="button" className="mac-tool" aria-label="Reload" onClick={reload}>
          <svg viewBox="0 0 9 9" aria-hidden="true">
            <path d="M7.4 5A3 3 0 1 1 4.5 1.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
            <path d="M4 0 6.4 1.6 4 3.2z" />
          </svg>
        </button>
        <button type="button" className="mac-tool" aria-label="Home" onClick={() => visit(HOME)}>
          <svg viewBox="0 0 9 9" aria-hidden="true">
            <path d="M4.5.8 8.4 4.4H7.2V8H5.4V5.8H3.6V8H1.8V4.4H.6z" />
          </svg>
        </button>
        <div className="mac-browser-url" title={`http://${HOST}${path}`}>
          http://{HOST}
          {path}
        </div>
      </div>

      <div ref={viewRef} className="mac-browser-view">
        {live && size.w > 0 && (
          <iframe
            ref={frameRef}
            src={src}
            title="Space portfolio"
            onLoad={onLoad}
            style={{ width: size.w / scale, height: size.h / scale, transform: `scale(${scale})` }}
          />
        )}
        {(loading || !live) && (
          <div className="mac-browser-loading" aria-live="polite">
            <span>Connecting to {HOST}…</span>
            <span className="mac-browser-progress" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="mac-browser-status">
        <span>{loading ? "Loading…" : "Document: Done."}</span>
        {/* On the live site these pages only open in here: a new tab would land on the Mac again. */}
        {process.env.NODE_ENV !== "production" && (
          <a href={path} target="_blank" rel="noopener noreferrer">
            Open in new tab
          </a>
        )}
      </div>
    </div>
  );
}
