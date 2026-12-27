import type { Metadata } from "next";
import localFont from "next/font/local";

import Navbar from "@/components/Navbar";
import { AuthProvider } from "@/lib/auth-context";

import "./globals.css";

const geist = localFont({ src: "./fonts/Geist-Variable.woff2", variable: "--font-geist", weight: "100 900" });

export const metadata: Metadata = {
  title: { default: "Finance Dashboard", template: "%s | Finance Dashboard" },
  description: "Shared finance records for a team, where each role sees and changes only what it should.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={geist.variable}>
      <body>
        <AuthProvider>
          <Navbar />
          <main className="mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
