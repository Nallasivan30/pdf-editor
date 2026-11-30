"use client";

import * as React from "react";
import Link from "next/link";
import { Search, ArrowRight, Wrench } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Footer } from "@/components/layout/footer";
import { PDF_TOOLS, TOOL_CATEGORIES, type ToolCategory } from "@/constants/tools";
import { cn } from "@/lib/utils";

export default function ToolsDirectoryPage() {
  const [query, setQuery] = React.useState("");
  const [activeCategory, setActiveCategory] = React.useState<ToolCategory | "all">("all");

  const filteredTools = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return PDF_TOOLS.filter((tool) => {
      const catOk = activeCategory === "all" || tool.category === activeCategory;
      const textOk =
        !q ||
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [query, activeCategory]);

  return (
    <div className="flex min-h-screen flex-col">
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-8 md:flex-row md:items-end">
          <div>
            <Badge variant="accent" className="mb-2 gap-1">
              <Wrench className="h-3 w-3" />
              Complete PDF Suite
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight">PDF Tools Directory</h1>
            <p className="mt-1.5 text-sm text-[var(--muted-foreground)]">
              Every tool routes to a dedicated, working processor—no placeholders.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--muted-foreground)]" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tools (e.g. merge, OCR, redact)…"
              className="pl-9"
              aria-label="Search PDF tools"
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveCategory("all")}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
              activeCategory === "all"
                ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                : "border-[var(--border)] bg-[var(--surface-elevated)] hover:bg-[var(--muted)]"
            )}
          >
            All Tools ({PDF_TOOLS.length})
          </button>
          {TOOL_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                activeCategory === cat.id
                  ? "border-[var(--primary)] bg-[var(--primary)] text-white"
                  : "border-[var(--border)] bg-[var(--surface-elevated)] hover:bg-[var(--muted)]"
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Grouped Sections */}
        <div className="mt-8 space-y-12">
          {TOOL_CATEGORIES.filter(
            (cat) => activeCategory === "all" || activeCategory === cat.id
          ).map((cat) => {
            const tools = filteredTools.filter((t) => t.category === cat.id);
            if (tools.length === 0) return null;

            return (
              <section key={cat.id}>
                <div className="mb-4">
                  <h2 className="text-xl font-semibold tracking-tight">{cat.label}</h2>
                  <p className="text-xs text-[var(--muted-foreground)]">{cat.description}</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {tools.map((tool) => (
                    <Link key={tool.id} href={tool.href} className="group">
                      <Card className="flex h-full flex-col justify-between transition-all group-hover:-translate-y-0.5 group-hover:border-[var(--primary)]/50 group-hover:shadow-md">
                        <CardHeader>
                          <div className="flex items-center justify-between gap-2">
                            <CardTitle className="group-hover:text-[var(--primary)]">
                              {tool.name}
                            </CardTitle>
                            {tool.badge && <Badge variant="accent">{tool.badge}</Badge>}
                          </div>
                          <CardDescription className="pt-1 text-xs leading-relaxed">
                            {tool.description}
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="pt-0">
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--primary)]">
                            Launch tool
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </CardContent>
                      </Card>
                    </Link>
                  ))}
                </div>
              </section>
            );
          })}

          {filteredTools.length === 0 && (
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
              <p className="text-sm font-medium">No PDF tools match &ldquo;{query}&rdquo;.</p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                Try clearing your filter or searching for &ldquo;merge&rdquo;, &ldquo;OCR&rdquo;, or &ldquo;Word&rdquo;.
              </p>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
