import type { Metadata } from "next";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "Seattle Harbor Bank — Premium Online Banking",
  description:
    "Seattle Harbor Bank: premium personal and business banking, secure online and mobile banking, cards, transfers, and 24/7 support.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div role="note" className="bg-gold-50 px-4 py-2 text-center text-xs font-semibold text-navy-900 sm:text-sm">
          Demonstration platform — not a bank. Balances and money movement are simulated; no real funds or financial services are provided.
        </div>
        <Navbar />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
