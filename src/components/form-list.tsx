"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CopyLink } from "@/components/copy-link";
import { publicFormPath, type FormDefinition } from "@/lib/form";

const controlClassName =
  "w-full rounded-lg border border-line bg-white px-3 py-2.5 text-base text-foreground outline-none transition placeholder:text-muted/80 focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/20";

export function FormList({ forms }: { forms: FormDefinition[] }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return forms;
    return forms.filter((form) =>
      [form.title, form.slug, form.description, form.published ? "published" : "draft"]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
  }, [forms, query]);

  return (
    <div className="mt-10">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-navy">Search forms</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by title, link, or status"
          className={controlClassName}
        />
      </label>

      {filtered.length === 0 ? (
        <p className="mt-6 text-sm leading-6 text-muted">No forms match that search.</p>
      ) : (
        <ul className="mt-6 grid gap-4">
          {filtered.map((form) => (
            <li key={form.id} className="rounded-xl border border-line bg-card p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight text-navy">{form.title}</h2>
                  <p className="mt-1 text-sm text-muted">
                    {form.fields.length === 1 ? "1 field" : `${form.fields.length} fields`}
                    {" · "}
                    {form.published ? "Published" : "Draft"}
                  </p>
                </div>
                <Link
                  href={`/formbuilder/${form.id}`}
                  className="inline-flex h-10 items-center justify-center rounded-lg bg-blue px-4 text-sm font-medium text-white transition hover:bg-navy"
                >
                  Edit
                </Link>
              </div>
              {form.published ? (
                <div className="mt-4">
                  <CopyLink path={publicFormPath(form.slug)} />
                </div>
              ) : (
                <p className="mt-4 text-sm text-muted">This form stays private until you publish it.</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
