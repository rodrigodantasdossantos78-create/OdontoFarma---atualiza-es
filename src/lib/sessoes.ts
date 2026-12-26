/**
 * Interpretação amigável do aparelho/navegador a partir do user-agent,
 * para o registro de sessões do Perfil. Sem dependências: só regras
 * sobre as assinaturas mais comuns.
 */

export type TipoAparelho = "computador" | "celular" | "tablet" | "desconhecido";

export interface AparelhoInfo {
  /** Ex.: "Chrome", "Safari", "Edge", "Firefox". */
  navegador: string;
  /** Ex.: "Windows", "macOS", "Android", "iOS", "Linux". */
  sistema: string;
  tipo: TipoAparelho;
  /** Ex.: "Chrome no Windows", "Safari no iPhone", "Chrome no Android". */
  rotulo: string;
}

function detectarNavegador(ua: string): string {
  if (/EdgA?\/|Edge\//i.test(ua)) return "Edge";
  if (/OPR\/|Opera/i.test(ua)) return "Opera";
  if (/SamsungBrowser\//i.test(ua)) return "Samsung Internet";
  if (/CriOS\//i.test(ua)) return "Chrome";
  if (/FxiOS\//i.test(ua)) return "Firefox";
  if (/Firefox\//i.test(ua)) return "Firefox";
  if (/Chrome\//i.test(ua)) return "Chrome";
  if (/Safari\//i.test(ua)) return "Safari";
  return "Navegador";
}

function detectarSistema(ua: string): { sistema: string; tipo: TipoAparelho; onde: string } {
  if (/iPhone/i.test(ua)) return { sistema: "iOS", tipo: "celular", onde: "iPhone" };
  if (/iPad/i.test(ua)) return { sistema: "iOS", tipo: "tablet", onde: "iPad" };
  if (/Android/i.test(ua)) {
    const tablet = !/Mobile/i.test(ua);
    return { sistema: "Android", tipo: tablet ? "tablet" : "celular", onde: "Android" };
  }
  if (/Windows/i.test(ua)) return { sistema: "Windows", tipo: "computador", onde: "Windows" };
  if (/CrOS/i.test(ua)) return { sistema: "ChromeOS", tipo: "computador", onde: "ChromeOS" };
  if (/Macintosh|Mac OS X/i.test(ua))
    return { sistema: "macOS", tipo: "computador", onde: "Mac" };
  if (/Linux/i.test(ua)) return { sistema: "Linux", tipo: "computador", onde: "Linux" };
  return { sistema: "Sistema desconhecido", tipo: "desconhecido", onde: "aparelho desconhecido" };
}

export function interpretarUserAgent(userAgent: string | null | undefined): AparelhoInfo {
  const ua = (userAgent ?? "").trim();
  if (!ua) {
    return {
      navegador: "Navegador",
      sistema: "Sistema desconhecido",
      tipo: "desconhecido",
      rotulo: "Aparelho desconhecido",
    };
  }
  const navegador = detectarNavegador(ua);
  const { sistema, tipo, onde } = detectarSistema(ua);
  return { navegador, sistema, tipo, rotulo: `${navegador} no ${onde}` };
}

/** IP do cliente a partir dos cabeçalhos que a Vercel/proxy colocam. */
export function ipDoCliente(headers: Headers): string | null {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = headers.get("x-forwarded-for")?.trim();
  if (forwarded) return forwarded.split(",")[0]?.trim() || null;
  return null;
}

export interface LocalAproximado {
  cidade: string | null;
  regiao: string | null;
  pais: string | null;
}

function decodificar(valor: string | null): string | null {
  if (!valor) return null;
  try {
    const texto = decodeURIComponent(valor).trim();
    return texto.length > 0 ? texto : null;
  } catch {
    const texto = valor.trim();
    return texto.length > 0 ? texto : null;
  }
}

/**
 * Localização aproximada pelos cabeçalhos de geolocalização da Vercel
 * (cidade/estado/país do IP). Sem permissão do aparelho e sem inventar:
 * fora da Vercel os cabeçalhos não existem e tudo volta null.
 */
export function localAproximado(headers: Headers): LocalAproximado {
  return {
    cidade: decodificar(headers.get("x-vercel-ip-city")),
    regiao: decodificar(headers.get("x-vercel-ip-country-region")),
    pais: decodificar(headers.get("x-vercel-ip-country")),
  };
}

/** "São Paulo · SP · BR" a partir do que houver; null se não houver nada. */
export function rotuloLocal(local: LocalAproximado): string | null {
  const partes = [local.cidade, local.regiao, local.pais].filter(
    (p): p is string => Boolean(p)
  );
  return partes.length > 0 ? partes.join(" · ") : null;
}
