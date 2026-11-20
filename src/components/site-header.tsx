import Link from "next/link";

export function SiteHeader({ current }: { current: "form" | "queue" }) {
  const linkClass = (active: boolean) =>
    active ? "text-foreground" : "text-muted hover:text-foreground";

  return (
    <header className="flex items-center justify-between gap-4">
      <Link href="/" className="font-serif text-xl tracking-tight">
        Brasa
      </Link>
      <nav className="flex items-center gap-5 text-sm">
        <Link href="/" className={linkClass(current === "form")}>
          Form
        </Link>
        <Link href="/queue" className={linkClass(current === "queue")}>
          Queue
        </Link>
      </nav>
    </header>
  );
}
