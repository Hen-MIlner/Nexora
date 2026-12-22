import type { Metadata } from "next";
import "./globals.css";
import "./nexora-theme.css";
export const metadata: Metadata = { title: "Nexora | Your learning, connected", description: "An AI-powered learning workspace for students." };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
