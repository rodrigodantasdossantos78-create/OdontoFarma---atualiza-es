import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabase, getUserFromRequest, notConfigured, unauthorized } from "@/lib/supabase-admin";

/**
 * Exportação "meus dados": tudo que o OdontoFarma guarda do usuário
 * logado, em JSON. Tabela ainda não criada entra como indisponível,
 * nunca como lista vazia fingida.
 */
const TABELAS = [
  "profiles",
  "pacientes",
  "calculos",
  "catalogo_salvos",
  "catalogo_meta",
  "onboarding_respostas",
  "aceites",
  "sessoes_acesso",
  "aprender_progresso",
] as const;

function tabelaFaltando(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "PGRST205" || /could not find the table/i.test(error.message ?? "");
}

export async function GET(req: NextRequest) {
  const user = getUserFromRequest(req);
  if (!user) return unauthorized();
  const supabase = getServiceSupabase();
  if (!supabase) return notConfigured();

  const dados: Record<string, unknown> = {
    conta: { id: user.id, email: user.email, nome: user.name },
  };
  for (const tabela of TABELAS) {
    const { data, error } = await supabase.from(tabela).select("*").eq("user_id", user.id);
    if (error) {
      dados[tabela] = tabelaFaltando(error)
        ? { indisponivel: true, motivo: "tabela ainda não criada" }
        : { indisponivel: true, motivo: "não foi possível ler agora" };
    } else {
      dados[tabela] = data ?? [];
    }
  }
  return NextResponse.json(
    { dados },
    { headers: { "Cache-Control": "no-store" } }
  );
}
