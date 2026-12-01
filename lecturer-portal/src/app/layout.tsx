import "@fontsource-variable/inter";
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "ClassCheck — university attendance, verified",
    template: "%s · ClassCheck",
  },
  description:
    "ClassCheck helps lecturers take verifiable class attendance with a short-lived QR code and a one-time location check.",
  applicationName: "ClassCheck",
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#0A1226",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
