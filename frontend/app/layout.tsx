import type { Metadata } from "next";
import "@fontsource-variable/nunito";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lingovia · Learn Italian",
  description:
    "Travel through Italy one lesson at a time with Pip, your language guide.",
  icons: { icon: "/art/pip.png" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
