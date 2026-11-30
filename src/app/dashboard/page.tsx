"use client";

import * as React from "react";
import Link from "next/link";
import {
  Download,
  FilePenLine,
  FileText,
  History,
  LogOut,
  Settings,
  Trash2,
  BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Footer } from "@/components/layout/footer";
import { PdfDropzone } from "@/components/upload/pdf-dropzone";
import { useToast } from "@/components/ui/toast";
import { formatBytes } from "@/lib/utils";

interface DocItem {
  id: string;
  originalName: string;
  fileSize: number;
  pageCount: number;
  status: string;
  createdAt: string;
  downloadUrl: string;
  versions: { id: string; versionNumber: number; operation: string; fileSize: number; downloadUrl: string }[];
}

export default function DashboardPage() {
  const { pushToast } = useToast();
  const [docs, setDocs] = React.useState<DocItem[]>([]);
  const [authenticated, setAuthenticated] = React.useState(false);
  const [usage, setUsage] = React.useState<{
    documentsUploaded: number;
    pagesProcessed: number;
    bytesProcessed: number;
  } | null>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    try {
      const res = await fetch("/api/documents");
      if (res.ok) {
        const json = (await res.json()) as {
          authenticated: boolean;
          documents: DocItem[];
          usage: typeof usage;
        };
        setAuthenticated(json.authenticated);
        setDocs(json.documents ?? []);
        setUsage(json.usage ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    let active = true;
    fetch("/api/documents")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            authenticated: boolean;
            documents: DocItem[];
            usage: typeof usage;
          } | null
        ) => {
          if (!active || !json) return;
          setAuthenticated(json.authenticated);
          setDocs(json.documents ?? []);
          setUsage(json.usage ?? null);
        }
      )
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/pdf/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setDocs((prev) => prev.filter((d) => d.id !== id));
      pushToast({ title: "Document deleted", variant: "success" });
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthenticated(false);
    void load();
    pushToast({ title: "Signed out", variant: "info" });
  };

  return (
    <div className="flex min-h-screen flex-col">
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-6">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-bold tracking-tight">Document Dashboard</h1>
              <Badge variant={authenticated ? "success" : "default"}>
                {authenticated ? "Signed In" : "Guest Session"}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              Manage recent uploads, open documents in the editor, and download previous versions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/history">
              <Button variant="outline" size="sm">
                <History className="h-4 w-4" />
                History
              </Button>
            </Link>
            <Link href="/settings">
              <Button variant="outline" size="sm">
                <Settings className="h-4 w-4" />
                Settings
              </Button>
            </Link>
            {authenticated ? (
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
            ) : (
              <Link href="/login">
                <Button size="sm">Sign In</Button>
              </Link>
            )}
          </div>
        </div>

        {/* Usage Stats */}
        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                <FileText className="h-4 w-4 text-[var(--primary)]" />
                Active Documents
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">{docs.length}</CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                <BarChart3 className="h-4 w-4 text-emerald-500" />
                Pages Processed
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {usage?.pagesProcessed ?? docs.reduce((acc, d) => acc + d.pageCount, 0)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                <History className="h-4 w-4 text-amber-500" />
                Storage Used
              </CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">
              {formatBytes(usage?.bytesProcessed ?? docs.reduce((acc, d) => acc + d.fileSize, 0))}
            </CardContent>
          </Card>
        </div>

        {/* Quick Upload */}
        <PdfDropzone compact />

        {/* Recent Documents */}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Recent Documents</h2>

          {loading ? (
            <Card className="p-8 text-center text-sm text-[var(--muted-foreground)]">
              Loading your workspace…
            </Card>
          ) : docs.length === 0 ? (
            <Card className="p-8 text-center text-sm text-[var(--muted-foreground)]">
              No uploaded documents in this session yet. Drop a PDF above to begin.
            </Card>
          ) : (
            <div className="space-y-2.5">
              {docs.map((doc) => (
                <Card
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-semibold">{doc.originalName}</p>
                      <Badge variant="default">{doc.pageCount} pg</Badge>
                      <Badge variant="accent">v{doc.versions[0]?.versionNumber ?? 1}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                      {formatBytes(doc.fileSize)} • Uploaded {new Date(doc.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link href={`/editor/${encodeURIComponent(doc.id)}`}>
                      <Button size="sm">
                        <FilePenLine className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    </Link>
                    <a href={doc.downloadUrl}>
                      <Button variant="outline" size="sm">
                        <Download className="h-3.5 w-3.5" />
                        Download
                      </Button>
                    </a>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${doc.originalName}`}
                      onClick={() => void handleDelete(doc.id)}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
