import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Daham Danuma AI · Study room",
  description: "A Dhamma School study companion for curious students.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
