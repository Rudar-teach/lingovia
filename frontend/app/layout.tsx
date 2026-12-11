import type { Metadata } from "next";
import "./globals.css";
import { HelpChat } from "../components/HelpChat";

export const metadata: Metadata = {
  title: "Lingovia · Choose your language",
  description:
    "Choose a language, try an everyday conversation, and build your learning path with Pip.",
  icons: { icon: "/art/pip.webp" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <HelpChat />
      </body>
    </html>
  );
}
