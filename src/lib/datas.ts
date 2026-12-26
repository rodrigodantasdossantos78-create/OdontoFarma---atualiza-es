// Datas salvas no servidor são ISO (UTC). A exibição é sempre no fuso
// do aparelho de quem lê, com hora — nunca formatada no servidor, onde
// o fuso (UTC na Vercel) mostraria o dia seguinte à noite no Brasil.

const LEGADO_BR = /^(\d{2})\/(\d{2})\/(\d{4})$/;

/**
 * Formata um instante ISO como "26/12/2026 às 21:30" no fuso local
 * (ou no `timeZone` informado, usado nos testes). Valores legados já
 * formatados como dd/mm/aaaa voltam como estão; vazio/inválido vira "".
 */
export function formatarDataHoraLocal(
  valor: string | null | undefined,
  timeZone?: string
): string {
  if (!valor) return "";
  if (LEGADO_BR.test(valor.trim())) return valor.trim();
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return "";
  const dia = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(timeZone ? { timeZone } : {}),
  }).format(data);
  const hora = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    ...(timeZone ? { timeZone } : {}),
  }).format(data);
  return `${dia} às ${hora}`;
}

/**
 * Dia local (aaaa-mm-dd) de um instante ISO, para o filtro por data do
 * histórico comparar com o <input type="date"> no fuso do aparelho.
 * Legado dd/mm/aaaa é convertido; inválido vira "".
 */
export function diaLocalISO(
  valor: string | null | undefined,
  timeZone?: string
): string {
  if (!valor) return "";
  const legado = LEGADO_BR.exec(valor.trim());
  if (legado) return `${legado[3]}-${legado[2]}-${legado[1]}`;
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return "";
  // en-CA formata como aaaa-mm-dd.
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    ...(timeZone ? { timeZone } : {}),
  }).format(data);
}
