import { NextRequest, NextResponse } from "next/server";
import {
  getServiceSupabase,
  getUserFromRequest,
  notConfigured,
  unauthorized,
} from "@/lib/supabase-admin";
import { sessionCookieName } from "@/lib/session";
import {
  TABELA_SESSOES,
  idDaSessao,
  registrarSessao,
  tabelaSessoesFaltando,
  type Aplicativo,
} from "@/lib/sessoes-server";
import { rotuloLocal } from "@/lib/sessoes";

interface SessaoRow {
  sessao_id: string;
  aplicativo: string | null;
  navegador: string | null;
  sistema: string | null;
  tipo_aparelho: string | null;
  rotulo: string | null;
  ip: string | null;
  cidade: string | null;
  regiao: string | null;
  pais: string | null;
  created_at: string | null;
  ultimo_acesso_em: string | null;
}

/** Lista as sessões recentes do usuário logado (só as dele). */
export async function GET(req: NextRequest) {
  const user = getUserFromRequest(req);
  if (!user) return unauthorized();
  const supabase = getServiceSupabase();
  if (!supabase) return notConfigured();

  const atual = idDaSessao(user, req.cookies.get(sessionCookieName)?.value);
  const { data, error } = await supabase
    .from(TABELA_SESSOES)
    .select(
      "sessao_id, aplicativo, navegador, sistema, tipo_aparelho, rotulo, ip, cidade, regiao, pais, created_at, ultimo_acesso_em"
    )
    .eq("user_id", user.id)
    .order("ultimo_acesso_em", { ascending: false })
    .limit(20);

  if (error) {
    if (tabelaSessoesFaltando(error)) {
      // Migração ainda não aplicada: a tela mostra o estado vazio.
      return NextResponse.json({ sessoes: [], indisponivel: true });
    }
    return NextResponse.json(
      { error: "Não foi possível carregar o registro de sessões." },
      { status: 500 }
    );
  }

  const sessoes = ((data ?? []) as SessaoRow[]).map((row) => ({
    atual: row.sessao_id === atual,
    aplicativo: row.aplicativo === "pwa" ? "pwa" : "navegador",
    navegador: row.navegador ?? "Navegador",
    sistema: row.sistema ?? "",
    tipoAparelho: row.tipo_aparelho ?? "desconhecido",
    rotulo: row.rotulo ?? "Aparelho desconhecido",
    ip: row.ip,
    local: rotuloLocal({ cidade: row.cidade, regiao: row.regiao, pais: row.pais }),
    primeiroAcessoEm: row.created_at,
    ultimoAcessoEm: row.ultimo_acesso_em,
  }));

  return NextResponse.json(
    { sessoes },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/**
 * Registra o acesso atual (chamado ao abrir o app logado).
 * O cliente informa se está no aplicativo instalado (PWA); aparelho,
 * IP e localização aproximada vêm dos cabeçalhos, no servidor.
 */
export async function POST(req: NextRequest) {
  const user = getUserFromRequest(req);
  if (!user) return unauthorized();

  let aplicativo: Aplicativo = "navegador";
  try {
    const body = (await req.json()) as { aplicativo?: unknown };
    if (body?.aplicativo === "pwa") aplicativo = "pwa";
  } catch {
    // corpo opcional
  }

  const ok = await registrarSessao({
    user,
    sessaoId: idDaSessao(user, req.cookies.get(sessionCookieName)?.value),
    headers: req.headers,
    aplicativo,
  });
  return NextResponse.json({ ok, indisponivel: !ok });
}
