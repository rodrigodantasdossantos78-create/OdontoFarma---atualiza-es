import crypto from "node:crypto";
import { getServiceSupabase } from "./supabase-admin";
import { interpretarUserAgent, ipDoCliente, localAproximado } from "./sessoes";
import type { SessionUser } from "./session";

export const TABELA_SESSOES = "sessoes_acesso";

/** Tabela ainda não criada no Supabase (migração pendente). */
export function tabelaSessoesFaltando(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  return error.code === "PGRST205" || /could not find the table/i.test(error.message ?? "");
}

/**
 * Identificador da sessão atual. Logins novos trazem `sid` no token;
 * tokens antigos (sem sid) usam um resumo do próprio token, estável
 * enquanto o cookie for o mesmo.
 */
export function idDaSessao(user: SessionUser, token: string | undefined | null): string {
  if (user.sid) return user.sid;
  return crypto
    .createHash("sha256")
    .update(token ?? user.id)
    .digest("hex")
    .slice(0, 32);
}

export type Aplicativo = "navegador" | "pwa";

/**
 * Registra (ou atualiza) o acesso da sessão atual: aparelho, navegador,
 * sistema, IP e localização aproximada do IP. Nunca lança: registrar
 * sessão não pode quebrar login nem navegação. Retorna false quando a
 * tabela ainda não existe ou o Supabase não está configurado.
 */
export async function registrarSessao(params: {
  user: SessionUser;
  sessaoId: string;
  headers: Headers;
  aplicativo?: Aplicativo;
}): Promise<boolean> {
  const supabase = getServiceSupabase();
  if (!supabase) return false;

  const userAgent = params.headers.get("user-agent") ?? "";
  const aparelho = interpretarUserAgent(userAgent);
  const local = localAproximado(params.headers);
  const agora = new Date().toISOString();

  const linha: Record<string, unknown> = {
    user_id: params.user.id,
    sessao_id: params.sessaoId,
    aplicativo: params.aplicativo ?? "navegador",
    navegador: aparelho.navegador,
    sistema: aparelho.sistema,
    tipo_aparelho: aparelho.tipo,
    rotulo: aparelho.rotulo,
    user_agent: userAgent.slice(0, 500),
    ip: ipDoCliente(params.headers),
    cidade: local.cidade,
    regiao: local.regiao,
    pais: local.pais,
    ultimo_acesso_em: agora,
  };

  try {
    // Não sobrescreve "pwa" com "navegador": o login (callback) não sabe
    // se é aplicativo instalado; quem sabe é o cliente, ao abrir o app.
    if ((params.aplicativo ?? "navegador") === "navegador") {
      const { data: existente } = await supabase
        .from(TABELA_SESSOES)
        .select("aplicativo")
        .eq("user_id", params.user.id)
        .eq("sessao_id", params.sessaoId)
        .maybeSingle();
      if (existente?.aplicativo === "pwa") linha.aplicativo = "pwa";
    }

    const { error } = await supabase
      .from(TABELA_SESSOES)
      .upsert(linha, { onConflict: "user_id,sessao_id" });
    if (error) return false;

    // Retenção: apaga registros parados há mais de 180 dias.
    const limite = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString();
    await supabase
      .from(TABELA_SESSOES)
      .delete()
      .eq("user_id", params.user.id)
      .lt("ultimo_acesso_em", limite);

    return true;
  } catch {
    return false;
  }
}
