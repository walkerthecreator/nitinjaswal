"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { Moon, Sun } from "lucide-react";
import { usePathname } from "next/navigation";
import styles from "./Nav.module.css";

const pages = [
  { href: "/", label: "Human" },
  { href: "/agent", label: "Agent" },
  // Opens the list of other versions, and stays lit while one of them is open.
  { href: "/others", label: "Others", within: ["/lab/mac", "/space", "/classic"] },
  { href: "/blogs", label: "Blogs" },
];

export default function Nav() {
  const pathname = usePathname();
  // The page being opened, so the highlight leaves on the tap instead of once the page is ready.
  const [next, setNext] = useState<number | null>(null);
  const [shown, setShown] = useState(pathname);
  if (shown !== pathname) {
    setShown(pathname);
    setNext(null);
  }

  const at = next ?? pages.findIndex(({ href, within }) => pathname === href || within?.includes(pathname));
  // Where the highlight waits while it's hidden, on a page that isn't in the bar.
  const place = Math.max(at, 0);
  // Space is always dark, so the bar follows it and there's no theme to change.
  const isSpace = pathname === "/space";

  const toggleTheme = () => {
    const nextTheme = document.documentElement.classList.contains("dark") ? "light" : "dark";
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
    localStorage.setItem("portfolio-theme", nextTheme);
  };

  return (
    <nav aria-label="Primary navigation" className={isSpace ? `${styles.nav} dark` : styles.nav}>
      <div className={`${styles.glass} ${styles.tabs}`}>
        <span
          className={styles.bubble}
          data-hidden={at < 0 || undefined}
          style={{ "--at": place } as CSSProperties}
          aria-hidden="true"
        />
        {pages.map(({ href, label }, i) => (
          <Link
            key={href}
            href={href}
            onNavigate={() => setNext(i)}
            className={styles.tab}
            data-on={i === at || undefined}
            aria-current={pathname === href ? "page" : i === at || undefined}
          >
            {label}
          </Link>
        ))}
      </div>

      <button
        type="button"
        onClick={toggleTheme}
        disabled={isSpace}
        aria-label={isSpace ? "Space is always dark" : "Toggle color theme"}
        className={`${styles.glass} ${styles.theme}`}
      >
        <Moon className="dark:hidden" aria-hidden="true" />
        <Sun className="hidden dark:block" aria-hidden="true" />
      </button>
    </nav>
  );
}
