import { readFile } from "node:fs/promises";
import path from "node:path";

// O cartaz final do TCC (90×120 cm, versão do app atual) fica guardado em
// base64 em public/cartaz-tcc.pdf.b64 e é servido nesta rota, no endereço
// /cartaz-tcc.pdf usado pela alternância TCC × Cartaz da aba TCC.
export async function GET() {
  const base64 = await readFile(
    path.join(process.cwd(), "public", "cartaz-tcc.pdf.b64"),
    "utf-8",
  );
  const pdf = Buffer.from(base64.replace(/\s/g, ""), "base64");
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'inline; filename="Cartaz_TCC_OdontoFarma.pdf"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
