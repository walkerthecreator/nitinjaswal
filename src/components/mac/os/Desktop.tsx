"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BROWSER_WIN, COPY, ICON_X, ICONS, measurer, MENU, menuPositions, SCREEN_W, WIN } from "../screen";
import { AboutView, AlertView, ContactView, ExperienceView, FinderView, MessageView, ProjectView, WelcomeView, workItems, type FinderItem } from "./contents";
import { ArrowCursor, CassetteIcon, FolderIcon, GlobeIcon, TrashIcon, WatchCursor } from "./icons";
import { u, type Metrics } from "./metrics";
import Window, { type WindowFrame } from "./Window";
import Browser from "./Browser";
import TapeDeckView from "./TapeDeckView";
import { AlarmClockView, alarmTime, CalendarView, DEFAULT_ALARM, ringAlarm, type Alarm } from "./accessories";
import { CalculatorView, ControlPanelView, KeyCapsView, NotePadView } from "./desk";
import { PATTERNS, patternUrl } from "./patterns";
import { PowerOffScreen, SafeScreen, ScreenSaver, StartupScreen, type BootStage } from "./power";
import { beep, click, useSettings } from "./system";

type Kind = "welcome" | "work" | "project" | "experience" | "contact" | "message" | "browser" | "tape" | "clock" | "calendar" | "calculator" | "notepad" | "keycaps" | "control" | "about" | "trash" | "alert";
type Win = WindowFrame & { kind: Kind; project?: number; message?: string; view?: "icon" | "list"; restore?: Rect };
type Rect = { x: number; y: number; w: number; h: number };
type IconId = "work" | "experience" | "contact" | "voyager" | "tape" | "trash";
type DeskIcon = { id: IconId; label: string; x: number; y: number };
type MenuItem = { label: string; action?: () => void; disabled?: boolean; checked?: boolean } | { divider: true };

const SIZE: Record<Kind, [number, number]> = {
  welcome: [WIN.w, WIN.h],
  work: [330, 206],
  project: [280, 244],
  experience: [312, 238],
  contact: [272, 150],
  message: [316, 276],
  browser: [BROWSER_WIN.w, BROWSER_WIN.h],
  tape: [232, 192],
  clock: [214, 92],
  calendar: [196, 198],
  calculator: [118, 166],
  notepad: [224, 168],
  keycaps: [332, 152],
  control: [258, 212],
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
  tape: "Tape Deck",
  clock: "Alarm Clock",
  calendar: "Calendar",
  calculator: "Calculator",
  notepad: "Note Pad",
  keycaps: "Key Caps",
  control: "Control Panel",
  about: "About This Portfolio",
  trash: "Trash",
  alert: "",
};

const ACCESSORIES: Kind[] = ["tape", "clock", "calendar", "calculator", "notepad", "keycaps", "control"];

// Power: off, starting up, running, closing its windows, showing "safe to switch off", and
// the picture collapsing as it switches off.
type Phase = "off" | "boot" | "on" | "closing" | "safe" | "powering-off";

const TRASH: FinderItem[] = [
  { id: "v1", label: "Portfolio v1", icon: "document" },
  { id: "v2", label: "Portfolio v2", icon: "document" },
];

// A phone on its side: compact, but with room for the icons beside the windows.
const isWide = (m: Metrics) => m.compact && m.width > m.height;

// Phones: icons sit in an even grid, three across along the bottom in portrait, two across
// down the right on its side. The space they leave is where windows open.
const ICON_ROW = 54;
const ICON_COL = 64;

function workArea(m: Metrics): Rect {
  if (isWide(m)) return { x: 6, y: 26, w: m.width - ICON_COL * 2 - 14, h: m.height - 32 };
  return { x: 6, y: 26, w: m.width - 12, h: m.height - ICON_ROW * 2 - 34 };
}

// Desktop icons, in the same places as on the 3D screen: a column on the right.
function initialIcons(m: Metrics): DeskIcon[] {
  if (m.compact) {
    const wide = isWide(m);
    const across = wide ? 2 : 3;
    const col = wide ? ICON_COL : m.width / 3;
    const row = wide ? Math.min(66, (m.height - 28) / 3) : ICON_ROW;
    const left = wide ? m.width - ICON_COL * 2 - 2 : 0;
    const top = wide ? 30 : m.height - ICON_ROW * 2;
    return ICONS.map((icon, i) => ({
      id: icon.id,
      label: icon.label,
      x: Math.round(left + col * ((i % across) + 0.5)),
      y: Math.round(top + row * Math.floor(i / across)),
    }));
  }
  const x = m.width - (SCREEN_W - ICON_X);
  return ICONS.map((icon) => ({
    id: icon.id,
    label: icon.label,
    x,
    y: icon.kind === "trash" ? Math.min(icon.y, m.height - 44) : icon.y,
  }));
}

function welcomeWindow(m: Metrics): Win {
  const area = workArea(m);
  const frame = m.compact
    ? { x: area.x, y: area.y, w: Math.min(area.w - 8, 250), h: Math.min(area.h - 8, 178) }
    : { x: WIN.x - m.ox, y: WIN.y, w: WIN.w, h: Math.min(WIN.h, m.height - WIN.y - 4) };
  return { id: "welcome", kind: "welcome", title: WIN.title, z: 1, ...frame };
}

function browserWindow(m: Metrics): Win {
  // Phones: low enough (or, on its side, far enough right) to leave the name and role showing
  // on the info window behind.
  const area = workArea(m);
  const dx = isWide(m) ? Math.max(8, Math.min(200, area.w - 210)) : 8;
  const dy = isWide(m) ? 10 : 84;
  const frame = m.compact
    ? { x: area.x + dx, y: area.y + dy, w: area.w - dx, h: area.h - dy }
    : { x: BROWSER_WIN.x - m.ox, y: BROWSER_WIN.y, w: BROWSER_WIN.w, h: Math.min(BROWSER_WIN.h, m.height - BROWSER_WIN.y - 4) };
  return { id: "browser", kind: "browser", title: BROWSER_WIN.title, z: 2, ...frame };
}

// Voyager opens in front with the info window tucked behind it.
function initialWindows(m: Metrics): Win[] {
  return [welcomeWindow(m), browserWindow(m)];
}

function place(kind: Kind, m: Metrics, count: number): Rect {
  const w = Math.min(SIZE[kind][0], m.width - 12);
  const h = Math.min(SIZE[kind][1], m.height - 34);
  const step = (count % 5) * 12;
  if (kind === "alert") return { x: (m.width - w) / 2, y: Math.max(40, (m.height - h) / 2 - 20), w, h };
  // Phones: windows fill the space the icons leave. Desk accessories keep their own small
  // size, even on a phone.
  if (m.compact) {
    const area = workArea(m);
    if (!ACCESSORIES.includes(kind)) return area;
    return { x: Math.max(4, Math.round(area.x + (area.w - w) / 2)), y: area.y, w, h };
  }
  // Cascade down from the top left, clear of the icon column on the right.
  return {
    x: Math.max(4, Math.min(m.width - w - 70, 20 + step * 1.6)),
    y: Math.max(26, Math.min(m.height - h - 6, 30 + step)),
    w,
    h,
  };
}

// Where a window belongs on this screen, from scratch.
function frameFor(kind: Kind, m: Metrics): Rect {
  const { x, y, w, h } = kind === "welcome" ? welcomeWindow(m) : kind === "browser" ? browserWindow(m) : place(kind, m, 0);
  return { x, y, w, h };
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

type DesktopProps = {
  metrics: Metrics;
  active: boolean;
  // Running, or switched off (after which the camera pulls back from the desk).
  onPower: (state: "on" | "off") => void;
};

export default function Desktop({ metrics: m, active, onPower }: DesktopProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const zTop = useRef(2);
  const reducedMotion = useRef(false);

  const [windows, setWindows] = useState<Win[]>(() => initialWindows(m));
  const [icons, setIcons] = useState<DeskIcon[]>(() => initialIcons(m));
  const [iconsMoved, setIconsMoved] = useState(false);
  const [selectedIcon, setSelectedIcon] = useState<IconId | null>(null);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [zoom, setZoom] = useState<{ key: number; from: Rect; to: Rect } | null>(null);
  const [busy, setBusy] = useState(false);
  const [alarm, setAlarm] = useState<Alarm>(DEFAULT_ALARM);
  const [ringing, setRinging] = useState(false);
  const [trash, setTrash] = useState<FinderItem[]>(TRASH);
  const [time, setTime] = useState("");
  const [touch, setTouch] = useState(false);
  const [fineCursor, setFineCursor] = useState(false);
  const [phase, setPhase] = useState<Phase>("off");
  const [bootStage, setBootStage] = useState<BootStage>("icon");
  const [saver, setSaver] = useState(false);
  const settings = useSettings();

  useEffect(() => {
    reducedMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setFineCursor(window.matchMedia("(hover: hover) and (pointer: fine)").matches);
    setTouch(window.matchMedia("(hover: none)").matches);
    setTime(clock());
    const timer = window.setInterval(() => setTime(clock()), 20000);
    return () => window.clearInterval(timer);
  }, []);

  // Keep the layout in step with the viewport. Turning a phone changes the desktop's shape
  // completely, so there everything is laid out again.
  const laidOut = useRef(m);
  useEffect(() => {
    const was = laidOut.current;
    laidOut.current = m;
    if (was.compact !== m.compact || (m.compact && was.width !== m.width)) {
      setIcons(initialIcons(m));
      setIconsMoved(false);
      setWindows((current) => current.map((win) => ({ ...win, restore: undefined, ...frameFor(win.kind, m) })));
      return;
    }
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
    (kind: Kind, options: { project?: number; message?: string; title?: string; from?: HTMLElement | null; under?: HTMLElement | null } = {}) => {
      const id = kind === "project" ? `project-${options.project}` : kind === "alert" ? `alert-${Date.now()}` : kind;
      // Opened from the menu bar: hang just below what was clicked, its right edge in line.
      const anchor = toLocal(options.under ?? null);
      const under = (w: number, h: number): Rect | null =>
        anchor ? { x: Math.round(Math.max(4, Math.min(m.width - w - 4, anchor.x + anchor.w - w))), y: 22, w, h } : null;
      const existing = windows.find((w) => w.id === id);
      if (existing) {
        const moved = under(existing.w, existing.h);
        if (moved) setWindows((current) => current.map((w) => (w.id === id ? { ...w, x: moved.x, y: moved.y } : w)));
        focus(id);
        return;
      }
      zTop.current += 1;
      const placed = place(kind, m, windows.length);
      const rect = under(placed.w, placed.h) ?? placed;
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
      const from = toLocal(options.from ?? options.under ?? null);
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

  // ------------------------------------------------------------ The alarm

  // Remembered between visits.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("mac-alarm") ?? "null") as Alarm | null;
      if (saved && typeof saved.hour === "number" && typeof saved.minute === "number") setAlarm({ ...saved, on: false });
    } catch {
      // Nothing saved, or storage is off.
    }
  }, []);

  const changeAlarm = useCallback((next: Alarm) => {
    setAlarm(next);
    try {
      localStorage.setItem("mac-alarm", JSON.stringify(next));
    } catch {
      // Storage is off: the alarm still works for this visit.
    }
  }, []);

  // Ring once when the minute comes round: the beep, an alert, and the menu bar clock flashes.
  const rang = useRef("");
  useEffect(() => {
    if (!alarm.on) return;
    const timer = window.setInterval(() => {
      const now = new Date();
      if (now.getHours() !== alarm.hour || now.getMinutes() !== alarm.minute) return;
      const key = `${now.toDateString()} ${alarm.hour}:${alarm.minute}`;
      if (rang.current === key) return;
      rang.current = key;
      ringAlarm();
      setRinging(true);
      open("alert", { message: `It’s ${alarmTime(alarm)}. Your alarm is ringing.` });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [alarm, open]);

  // ------------------------------------------------------------ Power

  const timers = useRef<number[]>([]);
  const later = useCallback((ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const onPowerRef = useRef(onPower);
  onPowerRef.current = onPower;

  const reset = useCallback(() => {
    zTop.current = 2;
    setWindows(initialWindows(m));
    setTrash(TRASH);
    setIcons(initialIcons(m));
    setIconsMoved(false);
    setSelectedIcon(null);
    setOpenMenu(null);
  }, [m]);

  // Start up: the grey screen with the computer icon, then "hello" writing itself out with
  // a progress bar under it, then the desktop. After a restart it begins from a dark screen.
  const boot = useCallback(
    (fromDark: boolean) => {
      reset();
      setPhase("boot");
      if (reducedMotion.current) {
        setPhase("on");
        onPowerRef.current("on");
        return;
      }
      const start = fromDark ? 700 : 0;
      setBootStage(fromDark ? "dark" : "icon");
      later(start, () => setBootStage("icon"));
      later(start + 800, () => setBootStage("hello"));
      later(start + 800 + 2900, () => {
        setPhase("on");
        onPowerRef.current("on");
      });
    },
    [reset, later],
  );

  // The machine starts off; arriving at the screen switches it on.
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  useEffect(() => {
    if (active && phaseRef.current === "off") boot(false);
  }, [active, boot]);

  const powerOff = useCallback(() => {
    if (phaseRef.current !== "safe") return;
    setPhase("powering-off");
    later(reducedMotion.current ? 0 : 520, () => {
      setPhase("off");
      reset();
      onPowerRef.current("off");
    });
  }, [later, reset]);

  // Shut Down and Restart: the windows close one by one, front first, then either the
  // "safe to switch off" message or a fresh start.
  const shutDown = (restart: boolean) => {
    if (phase !== "on") return;
    setPhase("closing");
    setOpenMenu(null);
    setSaver(false);
    const order = [...windows].sort((a, b) => b.z - a.z).map((w) => w.id);
    const step = reducedMotion.current ? 0 : 110;
    order.forEach((id, i) => later(i * step, () => close(id)));
    later(order.length * step + 200, () => {
      if (restart) boot(true);
      else {
        setPhase("safe");
        // Nobody switches it off by hand here, so it does it itself after a moment.
        later(3200, powerOff);
      }
    });
  };

  // ------------------------------------------------------------ Screen saver

  const lastActive = useRef(0);
  const wake = useCallback(() => {
    lastActive.current = Date.now();
    setSaver(false);
  }, []);
  useEffect(() => {
    lastActive.current = Date.now();
    const bump = () => (lastActive.current = Date.now());
    window.addEventListener("pointermove", bump, { passive: true });
    window.addEventListener("pointerdown", bump, { passive: true });
    window.addEventListener("keydown", bump);
    window.addEventListener("wheel", bump, { passive: true });
    return () => {
      window.removeEventListener("pointermove", bump);
      window.removeEventListener("pointerdown", bump);
      window.removeEventListener("keydown", bump);
      window.removeEventListener("wheel", bump);
    };
  }, []);
  useEffect(() => {
    if (!active || phase !== "on" || !settings.saver) return;
    lastActive.current = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - lastActive.current > settings.saver * 60000) setSaver(true);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [active, phase, settings.saver]);
  useEffect(() => {
    if (!active) setSaver(false);
  }, [active]);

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
      items: [
        { label: "About This Portfolio…", action: () => open("about") },
        { divider: true },
        { label: "Alarm Clock", action: () => open("clock") },
        { label: "Calculator", action: () => open("calculator") },
        { label: "Calendar", action: () => open("calendar") },
        { label: "Control Panel", action: () => open("control") },
        { label: "Key Caps", action: () => open("keycaps") },
        { label: "Note Pad", action: () => open("notepad") },
        { label: "Tape Deck", action: () => open("tape") },
      ],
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
        { label: "Restart", action: () => shutDown(true) },
        { label: "Shut Down", action: () => shutDown(false) },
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
      case "clock":
        return (
          <Window key={win.id} {...common}>
            <AlarmClockView alarm={alarm} onAlarm={changeAlarm} />
          </Window>
        );
      case "calendar":
        return (
          <Window key={win.id} {...common}>
            <CalendarView />
          </Window>
        );
      case "calculator":
        return (
          <Window key={win.id} {...common}>
            <CalculatorView focused={active && isFront} />
          </Window>
        );
      case "notepad":
        return (
          <Window key={win.id} {...common}>
            <NotePadView />
          </Window>
        );
      case "keycaps":
        return (
          <Window key={win.id} {...common}>
            <KeyCapsView focused={active && isFront} />
          </Window>
        );
      case "control":
        return (
          <Window key={win.id} {...common}>
            <ControlPanelView />
          </Window>
        );
      case "tape":
        return (
          <Window key={win.id} {...common}>
            <TapeDeckView />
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
            <AlertView
              message={win.message ?? ""}
              onOk={() => {
                close(win.id);
                setRinging(false);
              }}
            />
          </Window>
        );
    }
  };

  return (
    <div
      ref={rootRef}
      className={`mac-os${m.compact ? " is-compact" : ""}${isWide(m) ? " is-wide" : ""}${fineCursor && active ? " has-cursor" : ""}`}
      style={{
        ["--px" as string]: `${m.px}px`,
        backgroundImage: patternUrl(PATTERNS[settings.pattern].rows),
        backgroundSize: `${8 * m.px}px ${8 * m.px}px`,
        backgroundPosition: `${-m.ox * m.px}px 0`,
      }}
      onPointerMove={onPointerMove}
      onPointerLeave={() => cursorRef.current && (cursorRef.current.style.opacity = "0")}
      onPointerDownCapture={(event) => {
        // The mouse button's click, on every press.
        if (event.isPrimary && event.button === 0) click();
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
            onPointerDown={() => {
              if (openMenu !== menu.id) click(0.7);
              setOpenMenu(openMenu === menu.id ? null : menu.id);
            }}
            onPointerEnter={() => openMenu && setOpenMenu(menu.id)}
            onKeyDown={(event) => event.key === "Enter" && setOpenMenu(openMenu === menu.id ? null : menu.id)}
          >
            {menu.label}
          </button>
        ))}
        <button
          type="button"
          className={`mac-menubar-clock${ringing ? " is-ringing" : ""}`}
          aria-label={ringing ? "Alarm ringing. Open Alarm Clock" : "Open Alarm Clock"}
          onClick={(event) => {
            setRinging(false);
            open("clock", { under: event.currentTarget });
          }}
        >
          {time}
        </button>
      </nav>

      {menus
        .filter((menu) => menu.id === openMenu)
        .map((menu) => (
          <ul
            key={menu.id}
            className="mac-menu"
            role="menu"
            // On a narrow screen the last menus would run off the right: hang those from the edge.
            style={menu.x + 165 > m.width ? { right: u(3) } : { left: u(menu.x - 5) }}
          >
            {menu.items.map((item, i) =>
              "divider" in item ? (
                <li key={i} className="mac-menu-divider" role="separator" />
              ) : (
                <li key={item.label} role="none">
                  <button
                    type="button"
                    role="menuitem"
                    aria-disabled={item.disabled || undefined}
                    className="mac-menu-item"
                    onClick={() => {
                      // A greyed-out item can't be chosen: the system beeps instead.
                      if (item.disabled) return beep();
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
            ) : icon.id === "tape" ? (
              <CassetteIcon selected={selected} className="mac-icon-art" />
            ) : (
              <FolderIcon selected={selected} className="mac-icon-art" />
            )}
            <span className="mac-icon-label">{icon.label}</span>
          </button>
        );
      })}

      {windows.map(renderWindow)}

      {zoom && <ZoomRects key={zoom.key} from={zoom.from} to={zoom.to} />}

      {phase === "off" && <div className="mac-power is-dark" aria-hidden="true" />}
      {phase === "boot" && <StartupScreen stage={bootStage} />}
      {phase === "closing" && <div className="mac-power-block" aria-hidden="true" />}
      {phase === "safe" && <SafeScreen onRestart={() => boot(true)} onOff={powerOff} />}
      {phase === "powering-off" && <PowerOffScreen />}
      {saver && <ScreenSaver width={m.width} height={m.height} still={reducedMotion.current} onWake={wake} />}

      <div ref={cursorRef} className="mac-cursor" aria-hidden="true">
        {busy || phase === "closing" || (phase === "boot" && bootStage === "hello") ? <WatchCursor /> : <ArrowCursor />}
      </div>
    </div>
  );
}
