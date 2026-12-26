import { NextRequest, NextResponse } from "next/server";
import { getServiceSupabase, getUserFromRequest, notConfigured, unauthorized } from "@/lib/supabase-admin";
import { normalizarProgresso } from "@/lib/trilha";

/** Tabela ainda não criada no Supabase: o cliente usa a reserva do aparelho. */
function tabelaFaltando(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "PGRST205" || /could not find the table/i.test(error.message ?? "");
}

/** Progresso do Aprender salvo na conta (uma linha por usuário). */
export async function GET(req: NextRequest) {
  const user = getUserFromRequest(req);
  if (!user) return unauthorized();
  const supabase = getServiceSupabase();
  if (!supabase) return notConfigured();

  const { data, error } = await supabase
    .from("aprender_progresso")
    .select("progresso, updated_at")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) {
    if (tabelaFaltando(error)) {
      return NextResponse.json({ progresso: null, indisponivel: true });
    }
    return NextResponse.json({ error: "Não foi possível carregar o progresso." }, { status: 500 });
  }
  if (!data) return NextResponse.json({ progresso: null });

  return NextResponse.json({
    progresso: normalizarProgresso(data.progresso),
    updatedAt: data.updated_at ?? null,
  });
}

export async function PUT(req: NextRequest) {
  const user = getUserFromRequest(req);
  if (!user) return unauthorized();
  const supabase = getServiceSupabase();
  if (!supabase) return notConfigured();

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  // Só progresso válido da trilha atual entra no banco.
  const progresso = normalizarProgresso(body.progresso);
  const { error } = await supabase.from("aprender_progresso").upsert(
    {
      user_id: user.id,
      progresso,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );
  if (error) {
    return NextResponse.json(
      tabelaFaltando(error)
        ? { error: "Progresso salvo só neste aparelho por enquanto.", indisponivel: true }
        : { error: "Não foi possível salvar o progresso." },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
