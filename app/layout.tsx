import type { Metadata } from "next";


export const metadata: Metadata = {
  title: "wawabusiness",
  description: "Loja, suporte e painel administrativo wawabusiness",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt">
      <body>{children}</body>
    </html>
  );
}
