import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/layout/theme-provider";
import { Navbar } from "@/components/layout/navbar";

export const metadata: Metadata = {
  title: "FolioPDF — Online PDF Editor, Converter, OCR & Page Organizer",
  description:
    "Edit, convert, organize, sign, compress, OCR, and manage your PDF documents online. Simple, powerful, and secure.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-[var(--background)] text-[var(--foreground)] antialiased">
        <Providers>
          <Navbar />
          {children}
        </Providers>
      </body>
    </html>
  );
}
