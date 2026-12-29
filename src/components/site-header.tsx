import Image from "next/image";
import Link from "next/link";

export function SiteHeader({
  current,
}: {
  current:
    | "home"
    | "form"
    | "form2"
    | "queue"
    | "formbuilder"
    | "handoff"
    | "sales"
    | "email"
    | "public";
}) {
  const linkClass = (active: boolean) =>
    active ? "font-medium text-navy" : "text-muted hover:text-navy";

  return (
    <header className="flex items-center justify-between gap-6">
      <Link href="/" className="flex items-center gap-3">
        <Image
          src="/brand/logo-primary.png"
          alt=""
          width={531}
          height={590}
          priority
          className="h-10 w-auto"
        />
        <span className="flex flex-col leading-none">
          <span className="text-[1.2rem] font-semibold tracking-tight text-navy">FAS</span>
          <span className="mt-1 text-[10px] font-medium tracking-[0.14em] text-muted uppercase">
            Digital Marketing
          </span>
        </span>
      </Link>
      <nav className="flex flex-wrap items-center justify-end gap-x-5 gap-y-2 text-sm">
        <Link href="/form" className={linkClass(current === "form")}>
          Form
        </Link>
        <Link href="/form2" className={linkClass(current === "form2")}>
          Form 2
        </Link>
        <Link href="/queue" className={linkClass(current === "queue")}>
          Queue
        </Link>
        <Link href="/email" className={linkClass(current === "email")}>
          Email
        </Link>
        <Link href="/handoff" className={linkClass(current === "handoff")}>
          Handoff
        </Link>
        <Link href="/sales" className={linkClass(current === "sales")}>
          Sales
        </Link>
        <Link href="/formbuilder" className={linkClass(current === "formbuilder")}>
          Form builder
        </Link>
      </nav>
    </header>
  );
}
