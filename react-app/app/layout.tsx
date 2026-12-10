import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MIN Marketing Intelligence — Snowflake Demo",
  description: "PI funding runway and research portfolio powered by Snowflake Dynamic Tables, Cortex Search and Cortex Agent (synthetic data)",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
