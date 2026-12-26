import { NextRequest, NextResponse } from "next/server";
import { getUserFromRequest, unauthorized } from "@/lib/supabase-admin";
import {
  ANVISA_CSV_URL,
  ANVISA_FONTE,
  buscarNoCsvAnvisa,
} from "@/lib/anvisa";

/**
 * Busca de produtos registrados nos Dados Abertos oficiais da ANVISA.
 * A ANVISA não disponibiliza API pública; a fonte é o arquivo mensal
 * DADOS_ABERTOS_MEDICAMENTOS.csv (dados.anvisa.gov.br), baixado no
 * servidor e mantido em cache em memória por 12 h. Sem fonte de
 * terceiros e sem semear/salvar produto automaticamente.
 */
export const maxDuration = 60;

let cache: { csv: string; baixadoEm: number } | null = null;
const CACHE_MS = 12 * 60 * 60 * 1000;

async function baixarCsv(): Promise<string> {
  if (cache && Date.now() - cache.baixadoEm < CACHE_MS) return cache.csv;
  const resposta = await fetch(ANVISA_CSV_URL, {
    signal: AbortSignal.timeout(60_000),
    headers: { accept: "text/csv" },
  });
  if (!resposta.ok) {
    throw new Error(`ANVISA respondeu ${resposta.status}`);
  }
  const bytes = await resposta.arrayBuffer();
  // O arquivo oficial é publicado em Windows-1252 (ANSI), separador ";".
  const csv = new TextDecoder("windows-1252").decode(bytes);
  cache = { csv, baixadoEm: Date.now() };
  return csv;
}

export async function GET(req: NextRequest) {
  const user = getUserFromRequest(req);
  if (!user) return unauthorized();

  const termo = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (termo.length < 3) {
    return NextResponse.json(
      { error: "Digite pelo menos 3 letras para buscar na ANVISA." },
      { status: 400 }
    );
  }
  const somenteRelevantes =
    req.nextUrl.searchParams.get("relevantes") !== "0";
  const offsetBruto = Number(req.nextUrl.searchParams.get("offset") ?? "0");
  const limiteBruto = Number(req.nextUrl.searchParams.get("limite") ?? "30");
  const offset = Number.isFinite(offsetBruto)
    ? Math.max(0, Math.floor(offsetBruto))
    : 0;
  const limite = Number.isFinite(limiteBruto)
    ? Math.min(100, Math.max(1, Math.floor(limiteBruto)))
    : 30;

  try {
    const csv = await baixarCsv();
    const busca = buscarNoCsvAnvisa(csv, termo, {
      somenteRelevantes,
      limite,
      offset,
    });
    return NextResponse.json({
      fonte: ANVISA_FONTE,
      fonteUrl: ANVISA_CSV_URL,
      consultadoEm: new Date().toISOString(),
      arquivoBaixadoEm: cache ? new Date(cache.baixadoEm).toISOString() : null,
      ...busca,
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "Não foi possível consultar os dados abertos da ANVISA agora. Tente de novo em alguns minutos ou busque direto no Bulário Eletrônico.",
      },
      { status: 502 }
    );
  }
}
