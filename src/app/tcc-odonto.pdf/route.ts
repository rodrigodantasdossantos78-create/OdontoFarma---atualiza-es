import { readFile } from "node:fs/promises";
import path from "node:path";

// O PDF final do TCC (26 páginas, versão do app atual) fica guardado em
// base64 em public/tcc-odonto.pdf.b64 e é servido nesta rota, no mesmo
// endereço /tcc-odonto.pdf usado pela aba TCC.
export async function GET() {
  const base64 = await readFile(
    path.join(process.cwd(), "public", "tcc-odonto.pdf.b64"),
    "utf-8",
  );
  const pdf = Buffer.from(base64.replace(/\s/g, ""), "base64");
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="TCC_Odontopediatria_OdontoFarma.pdf"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
