"use client";

/**
 * Limpa os dados locais ligados à conta (progresso do Aprender, lição em
 * andamento, aceite, onboarding, tour) ao sair da conta ou excluí-la,
 * para a próxima pessoa neste aparelho não herdar nada da conta anterior.
 * O tema é preferência do aparelho e só sai na exclusão completa.
 */
export function limparDadosLocaisDaConta(opcoes?: { incluirTema?: boolean }) {
  try {
    const chaves: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const chave = window.localStorage.key(i);
      if (!chave || !chave.startsWith("odontofarma:")) continue;
      if (chave === "odontofarma:theme" && !opcoes?.incluirTema) continue;
      chaves.push(chave);
    }
    for (const chave of chaves) window.localStorage.removeItem(chave);
  } catch {
    // armazenamento indisponível: nada a limpar
  }
  try {
    const chaves: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const chave = window.sessionStorage.key(i);
      if (chave?.startsWith("odontofarma:")) chaves.push(chave);
    }
    for (const chave of chaves) window.sessionStorage.removeItem(chave);
  } catch {
    // idem
  }
}
