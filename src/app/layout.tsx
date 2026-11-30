import type { Metadata } from "next";
import "@fontsource/baskervville/latin-400.css";
import "@fontsource/baskervville/latin-400-italic.css";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "./globals.css";
import { RoleProvider } from "@/components/providers/RoleProvider";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "Visión OptiGold | Óptica y consulta",
  description:
    "Plataforma integral para clínica óptica: catálogo oficial Ray-Ban, Oakley, Persol, Tom Ford, Essilor y ZEISS, agendamiento y expediente clínico.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="optigold flex min-h-screen flex-col antialiased">
        <RoleProvider>
          <Navbar />
          <div className="flex-1">{children}</div>
          <Footer />
        </RoleProvider>
      </body>
    </html>
  );
}
