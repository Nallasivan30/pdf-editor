"use client";

import * as React from "react";
import Link from "next/link";
import { Download, History, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Footer } from "@/components/layout/footer";
import { formatBytes } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

interface VersionItem {
  id: string;
  versionNumber: number;
  operation: string;
  fileSize: number;
  createdAt: string;
  downloadUrl: string;
}

interface DocItem {
  id: string;
  originalName: string;
  pageCount: number;
  createdAt: string;
  versions: VersionItem[];
}

export default function DocumentHistoryPage() {
  const { pushToast } = useToast();
  const [docs, setDocs] = React.useState<DocItem[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/documents")
      .then((r) => r.json())
      .then((data: { documents?: DocItem[] }) => setDocs(data.documents ?? []))
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/pdf/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setDocs((prev) => prev.filter((d) => d.id !== id));
      pushToast({ title: "Document & versions deleted", variant: "success" });
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-10 sm:px-6">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-5">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
              <History className="h-6 w-6 text-[var(--primary)]" />
              Document Version History
            </h1>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              Original files are preserved alongside every saved edit version.
            </p>
          </div>
          <Link href="/dashboard">
            <Button variant="outline" size="sm">
              Back to Dashboard
            </Button>
          </Link>
        </div>

        {loading ? (
          <Card className="p-8 text-center text-sm text-[var(--muted-foreground)]">Loading history…</Card>
        ) : docs.length === 0 ? (
          <Card className="p-8 text-center text-sm text-[var(--muted-foreground)]">
            No document history available yet.
          </Card>
        ) : (
          <div className="space-y-4">
            {docs.map((doc) => (
              <Card key={doc.id} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                  <div>
                    <h2 className="font-semibold">{doc.originalName}</h2>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {doc.pageCount} page(s) • Created {new Date(doc.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleDelete(doc.id)}
                    className="text-red-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete All
                  </Button>
                </div>

                <div className="mt-3 space-y-2">
                  {doc.versions.map((ver) => (
                    <div
                      key={ver.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface)] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Badge variant={ver.versionNumber === 1 ? "default" : "accent"}>
                          v{ver.versionNumber}
                        </Badge>
                        <span className="font-medium">{ver.operation}</span>
                        <span className="text-[var(--muted-foreground)]">
                          ({formatBytes(ver.fileSize)}) • {new Date(ver.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <a href={ver.downloadUrl}>
                        <Button variant="outline" size="sm">
                          <Download className="h-3.5 w-3.5" />
                          Download v{ver.versionNumber}
                        </Button>
                      </a>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
