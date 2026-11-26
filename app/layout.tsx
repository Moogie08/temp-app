import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PCC AI Data Assistant",
  description: "Explore Polynesian Cultural Center visitor, sales, and marketing insights",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
