"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { COPY, ICON_X, ICONS, measurer, MENU, menuPositions, SCREEN_W, WIN } from "../screen";
import { AboutView, AlertView, ContactView, ExperienceView, FinderView, MessageView, ProjectView, WelcomeView, workItems, type FinderItem } from "./contents";
import { ArrowCursor, FolderIcon, GlobeIcon, TrashIcon, WatchCursor } from "./icons";
import { u, type Metrics } from "./metrics";
import Window, { type WindowFrame } from "./Window";
import Browser from "./Browser";

type Kind = "welcome" | "work" | "project" | "experience" | "contact" | "message" | "browser" | "about" | "trash" | "alert";
type Win = WindowFrame & { kind: Kind; project?: number; message?: string; view?: "icon" | "list"; restore?: Rect };
type Rect = { x: number; y: number; w: number; h: number };
type IconId = "work" | "experience" | "contact" | "voyager" | "trash";
type DeskIcon = { id: IconId; label: string; x: number; y: number };
type MenuItem = { label: string; action?: () => void; disabled?: boolean; checked?: boolean } | { divider: true };

const SIZE: Record<Kind, [number, number]> = {
  welcome: [WIN.w, WIN.h],
  work: [330, 206],
  project: [280, 244],
  experience: [312, 238],
  contact: [272, 150],
  message: [316, 276],
  browser: [372, 270],
  about: [262, 140],
  trash: [236, 150],
  alert: [252, 100],
};

const TITLES: Partial<Record<Kind, string>> = {
  work: "Work",
  experience: "Experience",
  contact: "Contact",
  message: "New Message",
  browser: "Voyager",
  about: "About This Portfolio",
  trash: "Trash",
  alert: "",
};

const TRASH: FinderItem[] = [
  { id: "v1", label: "Portfolio v1", icon: "document" },
  { id: "v2", label: "Portfolio v2", icon: "document" },
];

// Desktop icons, in the same places as on the 3D screen: a column on the right in landscape,
// a row along the bottom on phones.
function initialIcons(m: Metrics): DeskIcon[] {
  if (m.compact) {
    const y = m.height - 70;
    return [
      { id: "work", label: "Work", x: 28, y },
      { id: "experience", label: "Experience", x: 86, y },
      { id: "contact", label: "Contact", x: 144, y },
      { id: "voyager", label: "Voyager", x: m.width - 30, y },
      { id: "trash", label: "Trash", x: m.width - 30, y: y - 58 },
    ];
  }
  const x = m.width - (SCREEN_W - ICON_X);
  return ICONS.map((icon) => ({
    id: icon.label.toLowerCase() as IconId,
    label: icon.label,
    x,
    y: icon.kind === "trash" ? Math.min(icon.y, m.height - 44) : icon.y,
  }));
}

function welcomeWindow(m: Metrics): Win {
  const frame = m.compact
    ? { x: 6, y: 30, w: m.width - 12, h: 250 }
    : { x: WIN.x - m.ox, y: WIN.y, w: WIN.w, h: Math.min(WIN.h, m.height - WIN.y - 4) };
  return { id: "welcome", kind: "welcome", title: WIN.title, z: 1, ...frame };
}

function place(kind: Kind, m: Metrics, count: number): Rect {
  const w = Math.min(SIZE[kind][0], m.width - 12);
  const h = Math.min(SIZE[kind][1], m.height - 34);
  const step = (count % 5) * 12;
  if (kind === "alert") return { x: (m.width - w) / 2, y: Math.max(40, (m.height - h) / 2 - 20), w, h };
  // Phones: windows take the full width and the tall space above the icon row.
  if (m.compact) return { x: 6, y: 28 + step / 2, w: m.width - 12, h: Math.min(380, m.height - 116) };
  // Cascade down from the top left, clear of the icon column on the right.
  return {
    x: Math.max(4, Math.min(m.width - w - 70, 20 + step * 1.6)),
    y: Math.max(26, Math.min(m.height - h - 6, 30 + step)),
    w,
    h,
  };
}

function clock() {
  return new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

// The expanding outlines the Finder drew between an icon and the window it opened.
function ZoomRects({ from, to }: { from: Rect; to: Rect }) {
  const steps = 7;
  return (
    <>
      {Array.from({ length: steps }, (_, i) => {
        const k = (i + 1) / steps;
        const lerp = (a: number, b: number) => a + (b - a) * k;
        return (
          <div
            key={i}
            className="mac-zoom"
            style={{
              left: u(lerp(from.x, to.x)),
              top: u(lerp(from.y, to.y)),
              width: u(lerp(from.w, to.w)),
              height: u(lerp(from.h, to.h)),
              animationDelay: `${i * 30}ms`,
            }}
          />
        );
      })}
    </>
  );
}

export default function Desktop({ metrics: m, active, onShutDown }: { metrics: Metrics; active: boolean; onShutDown: () => void }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const zTop = useRef(1);
  const reducedMotion = useRef(false);

  const [windows, setWindows] = useState<Win[]>(() => [welcomeWindow(m)]);
  const [icons, setIcons] = useState<DeskIcon[]>(() => initialIcons(m));
  const [iconsMoved, setIconsMoved] = useState(false);
  const [selectedIcon, setSelectedIcon] = useState<IconId | null>(null);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [zoom, setZoom] = useState<{ key: number; from: Rect; to: Rect } | null>(null);
  const [busy, setBusy] = useState(false);
  const [trash, setTrash] = useState<FinderItem[]>(TRASH);
  const [time, setTime] = useState("");
  const [touch, setTouch] = useState(false);
  const [fineCursor, setFineCursor] = useState(false);

  useEffect(() => {
    reducedMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setFineCursor(window.matchMedia("(hover: hover) and (pointer: fine)").matches);
    setTouch(window.matchMedia("(hover: none)").matches);
    setTime(clock());
    const timer = window.setInterval(() => setTime(clock()), 20000);
    return () => window.clearInterval(timer);
  }, []);

  // Keep the layout in step with the viewport.
  useEffect(() => {
    if (!iconsMoved) setIcons(initialIcons(m));
    setWindows((current) => current.map((win) => ({ ...win, x: Math.min(win.x, m.width - 40), y: Math.min(win.y, m.height - 20) })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m]);

  const front = useMemo(() => windows.reduce<Win | null>((top, win) => (!top || win.z > top.z ? win : top), null), [windows]);

  const focus = useCallback((id: string) => {
    setWindows((current) => {
      const win = current.find((w) => w.id === id);
      if (!win || win.z === zTop.current) return current;
      zTop.current += 1;
      return current.map((w) => (w.id === id ? { ...w, z: zTop.current } : w));
    });
  }, []);

  const close = useCallback((id: string) => setWindows((current) => current.filter((w) => w.id !== id)), []);

  const toLocal = useCallback(
    (element: HTMLElement | null): Rect | null => {
      const root = rootRef.current;
      if (!element || !root) return null;
      const r = element.getBoundingClientRect();
      const base = root.getBoundingClientRect();
      return { x: (r.left - base.left) / m.px, y: (r.top - base.top) / m.px, w: r.width / m.px, h: r.height / m.px };
    },
    [m.px],
  );

  const open = useCallback(
    (kind: Kind, options: { project?: number; message?: string; title?: string; from?: HTMLElement | null } = {}) => {
      const id = kind === "project" ? `project-${options.project}` : kind === "alert" ? `alert-${Date.now()}` : kind;
      if (windows.some((w) => w.id === id)) {
        focus(id);
        return;
      }
      zTop.current += 1;
      const rect = place(kind, m, windows.length);
      const win: Win = {
        id,
        kind,
        title: options.title ?? TITLES[kind] ?? "",
        project: options.project,
        message: options.message,
        view: "icon",
        z: zTop.current,
        ...rect,
      };
      const from = toLocal(options.from ?? null);
      if (!from || reducedMotion.current) {
        setWindows((current) => [...current, win]);
        return;
      }
      setBusy(true);
      setZoom({ key: Date.now(), from, to: rect });
      window.setTimeout(() => {
        setWindows((current) => [...current, win]);
        setZoom(null);
        setBusy(false);
      }, 270);
    },
    [windows, m, focus, toLocal],
  );

  const openIcon = (id: IconId, element: HTMLElement | null) => {
    setSelectedIcon(id);
    if (id === "trash") open("trash", { from: element });
    else if (id === "voyager") open("browser", { from: element });
    else open(id, { from: element });
  };

  // ------------------------------------------------------------ Menus

  const frontIsFinder = front?.kind === "work" || front?.kind === "trash";
  const setView = (view: "icon" | "list") => {
    if (!front) return;
    setWindows((current) => current.map((w) => (w.id === front.id ? { ...w, view } : w)));
  };

  // Measured in the system font, exactly as the drawing on the 3D screen does.
  const menuX = useMemo(() => menuPositions(measurer(MENU.size)), []);
  const menus: { id: string; label: React.ReactNode; name: string; x: number; items: MenuItem[] }[] = [
    {
      id: "system",
      name: "System",
      label: <span className="mac-diamond" />,
      x: 9,
      items: [{ label: "About This Portfolio…", action: () => open("about") }],
    },
    {
      id: "file",
      name: "File",
      label: "File",
      x: menuX[0],
      items: [
        { label: "Open Work", action: () => open("work") },
        { label: "Open Experience", action: () => open("experience") },
        { label: "Open Contact", action: () => open("contact") },
        { label: "New Message", action: () => open("message") },
        { label: "Open Voyager", action: () => open("browser") },
        { divider: true },
        { label: "Close Window", action: () => front && close(front.id), disabled: !front },
      ],
    },
    {
      id: "edit",
      name: "Edit",
      label: "Edit",
      x: menuX[1],
      items: ["Undo", "Cut", "Copy", "Paste", "Clear"].map((label) => ({ label, disabled: true })),
    },
    {
      id: "view",
      name: "View",
      label: "View",
      x: menuX[2],
      items: [
        { label: "by Icon", action: () => setView("icon"), disabled: !frontIsFinder, checked: frontIsFinder && front?.view === "icon" },
        { label: "by Name", action: () => setView("list"), disabled: !frontIsFinder, checked: frontIsFinder && front?.view === "list" },
      ],
    },
    {
      id: "special",
      name: "Special",
      label: "Special",
      x: menuX[3],
      items: [
        {
          label: "Clean Up Desktop",
          action: () => {
            setIcons(initialIcons(m));
            setIconsMoved(false);
          },
        },
        { label: "Empty Trash", action: () => setTrash([]), disabled: trash.length === 0 },
        { divider: true },
        {
          label: "Restart",
          action: () => {
            zTop.current = 1;
            setWindows([welcomeWindow(m)]);
            setTrash(TRASH);
            setIcons(initialIcons(m));
            setIconsMoved(false);
          },
        },
        { label: "Shut Down", action: onShutDown },
      ],
    },
  ];

  useEffect(() => {
    if (!openMenu) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpenMenu(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openMenu]);

  // ------------------------------------------------------------ Desktop icons

  const iconDrag = useRef<{ id: IconId; startX: number; startY: number; x: number; y: number; moved: boolean } | null>(null);

  const onIconDown = (event: React.PointerEvent<HTMLButtonElement>, icon: DeskIcon) => {
    if (event.button !== 0) return;
    setSelectedIcon(icon.id);
    if (event.pointerType !== "mouse") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    iconDrag.current = { id: icon.id, startX: event.clientX, startY: event.clientY, x: icon.x, y: icon.y, moved: false };
  };
  const onIconMove = (event: React.PointerEvent) => {
    const d = iconDrag.current;
    if (!d) return;
    const dx = (event.clientX - d.startX) / m.px;
    const dy = (event.clientY - d.startY) / m.px;
    if (!d.moved && Math.hypot(dx, dy) < 2) return;
    d.moved = true;
    const x = Math.min(m.width - 20, Math.max(20, d.x + dx));
    const y = Math.min(m.height - 40, Math.max(24, d.y + dy));
    setIcons((current) => current.map((i) => (i.id === d.id ? { ...i, x, y } : i)));
    setIconsMoved(true);
  };
  const onIconUp = () => {
    iconDrag.current = null;
  };

  // ------------------------------------------------------------ Cursor

  const moveCursor = useCallback((clientX: number, clientY: number) => {
    const cursor = cursorRef.current;
    const root = rootRef.current;
    if (!cursor || !root) return;
    // The root may be scaled while it rides the screen in; map viewport pixels into it.
    const base = root.getBoundingClientRect();
    const k = root.offsetWidth / base.width;
    cursor.style.transform = `translate3d(${(clientX - base.left) * k}px, ${(clientY - base.top) * k}px, 0)`;
    cursor.style.opacity = "1";
  }, []);

  const onPointerMove = (event: React.PointerEvent) => {
    if (event.pointerType === "mouse") moveCursor(event.clientX, event.clientY);
  };

  // Zoom box: fill the screen below the menu bar, or go back to where the window was.
  const toggleZoom = (id: string) =>
    setWindows((current) =>
      current.map((w) => {
        if (w.id !== id) return w;
        if (w.restore) return { ...w, ...w.restore, restore: undefined };
        return { ...w, restore: { x: w.x, y: w.y, w: w.w, h: w.h }, x: 2, y: 22, w: m.width - 4, h: m.height - 24 };
      }),
    );

  const hint = !active ? COPY.hint : touch ? "Tap a folder to open it" : "Double-click a folder";

  const renderWindow = (win: Win) => {
    const isFront = front?.id === win.id;
    const common = {
      frame: win,
      active: isFront,
      scale: m.px,
      bounds: { width: m.width, height: m.height },
      onFocus: () => focus(win.id),
      onClose: () => close(win.id),
      onMove: (x: number, y: number) => setWindows((current) => current.map((w) => (w.id === win.id ? { ...w, x, y } : w))),
    };

    switch (win.kind) {
      case "welcome":
        return (
          <Window key={win.id} {...common}>
            <WelcomeView hint={hint} />
          </Window>
        );
      case "work":
        return (
          <Window
            key={win.id}
            {...common}
            info={
              <>
                <span>{workItems.length} items</span>
                <span>{workItems.filter((item) => item.columns?.[1] === "Live").length} live</span>
              </>
            }
          >
            <FinderView
              items={workItems}
              view={win.view ?? "icon"}
              columns={["Stack", "Status"]}
              touch={touch}
              onOpen={(item, element) => open("project", { project: Number(item.id.split("-")[1]), title: item.label, from: element })}
            />
          </Window>
        );
      case "trash":
        return (
          <Window key={win.id} {...common} info={<span>{trash.length} items</span>}>
            <FinderView
              items={trash}
              view={win.view ?? "icon"}
              touch={touch}
              onOpen={(item) => open("alert", { message: `“${item.label}” can’t be opened, because it is in the Trash.` })}
            />
          </Window>
        );
      case "project":
        return (
          <Window key={win.id} {...common}>
            <ProjectView index={win.project ?? 0} px={m.px} />
          </Window>
        );
      case "experience":
        return (
          <Window key={win.id} {...common}>
            <ExperienceView />
          </Window>
        );
      case "contact":
        return (
          <Window key={win.id} {...common}>
            <ContactView onMessage={() => open("message")} />
          </Window>
        );
      case "message":
        return (
          <Window key={win.id} {...common}>
            <MessageView
              onCancel={() => close(win.id)}
              onBusy={setBusy}
              onTitle={(title) => setWindows((current) => current.map((w) => (w.id === win.id ? { ...w, title } : w)))}
            />
          </Window>
        );
      case "browser":
        return (
          <Window key={win.id} {...common} onZoom={() => toggleZoom(win.id)}>
            <Browser
              live={active}
              hideCursor={fineCursor}
              onFocus={() => {
                focus(win.id);
                setOpenMenu(null);
              }}
              onBusy={setBusy}
              onCursor={moveCursor}
            />
          </Window>
        );
      case "about":
        return (
          <Window key={win.id} {...common}>
            <AboutView />
          </Window>
        );
      case "alert":
        return (
          <Window key={win.id} {...common}>
            <AlertView message={win.message ?? ""} onOk={() => close(win.id)} />
          </Window>
        );
    }
  };

  return (
    <div
      ref={rootRef}
      className={`mac-os${m.compact ? " is-compact" : ""}${fineCursor && active ? " has-cursor" : ""}`}
      style={{ ["--px" as string]: `${m.px}px`, backgroundPosition: `${-m.ox * m.px}px 0` }}
      onPointerMove={onPointerMove}
      onPointerLeave={() => cursorRef.current && (cursorRef.current.style.opacity = "0")}
      onPointerDownCapture={(event) => {
        const isTouch = event.pointerType !== "mouse";
        if (isTouch !== touch) setTouch(isTouch);
        if (openMenu && !(event.target as HTMLElement).closest(".mac-menubar, .mac-menu")) setOpenMenu(null);
      }}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) setSelectedIcon(null);
      }}
    >
      <nav className="mac-menubar" aria-label="Menu bar">
        {menus.map((menu) => (
          <button
            key={menu.id}
            type="button"
            aria-label={menu.name}
            aria-expanded={openMenu === menu.id}
            className={`mac-menubar-item${openMenu === menu.id ? " is-open" : ""}`}
            style={{ left: u(menu.x - 5) }}
            onPointerDown={() => setOpenMenu(openMenu === menu.id ? null : menu.id)}
            onPointerEnter={() => openMenu && setOpenMenu(menu.id)}
            onKeyDown={(event) => event.key === "Enter" && setOpenMenu(openMenu === menu.id ? null : menu.id)}
          >
            {menu.label}
          </button>
        ))}
        <span className="mac-menubar-clock">{time}</span>
      </nav>

      {menus
        .filter((menu) => menu.id === openMenu)
        .map((menu) => (
          <ul key={menu.id} className="mac-menu" role="menu" style={{ left: u(menu.x - 5) }}>
            {menu.items.map((item, i) =>
              "divider" in item ? (
                <li key={i} className="mac-menu-divider" role="separator" />
              ) : (
                <li key={item.label} role="none">
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    className="mac-menu-item"
                    onClick={() => {
                      setOpenMenu(null);
                      item.action?.();
                    }}
                  >
                    <span className="mac-menu-check">{item.checked ? "✓" : ""}</span>
                    {item.label}
                  </button>
                </li>
              ),
            )}
          </ul>
        ))}

      {icons.map((icon) => {
        const selected = selectedIcon === icon.id;
        const isOpen = windows.some((w) => w.kind === (icon.id === "voyager" ? "browser" : icon.id));
        return (
          <button
            key={icon.id}
            type="button"
            className={`mac-desk-icon${selected ? " is-selected" : ""}${isOpen ? " is-open" : ""}`}
            style={{ left: u(icon.x - 32), top: u(icon.y - 3) }}
            aria-label={`Open ${icon.label}`}
            onPointerDown={(event) => onIconDown(event, icon)}
            onPointerMove={onIconMove}
            onPointerUp={onIconUp}
            onClick={(event) => touch && openIcon(icon.id, event.currentTarget)}
            onDoubleClick={(event) => openIcon(icon.id, event.currentTarget)}
            onKeyDown={(event) => event.key === "Enter" && openIcon(icon.id, event.currentTarget)}
          >
            {icon.id === "trash" ? (
              <TrashIcon selected={selected} full={trash.length > 0} className="mac-icon-art" />
            ) : icon.id === "voyager" ? (
              <GlobeIcon selected={selected} className="mac-icon-art" />
            ) : (
              <FolderIcon selected={selected} className="mac-icon-art" />
            )}
            <span className="mac-icon-label">{icon.label}</span>
          </button>
        );
      })}

      {windows.map(renderWindow)}

      {zoom && <ZoomRects key={zoom.key} from={zoom.from} to={zoom.to} />}

      <div ref={cursorRef} className="mac-cursor" aria-hidden="true">
        {busy ? <WatchCursor /> : <ArrowCursor />}
      </div>
    </div>
  );
}
