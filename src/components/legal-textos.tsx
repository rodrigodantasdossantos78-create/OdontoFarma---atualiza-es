// Textos legais em um lugar só: as páginas /privacidade e /termos e o
// modal de aceite mostram exatamente o mesmo conteúdo, rolável, antes
// de a pessoa aceitar — sem precisar abrir outra aba.

export function PrivacidadeTexto() {
  return (
    <div className="flex flex-col gap-6 text-sm leading-relaxed text-foreground">
    <section>
      <h2 className="text-base font-semibold">1. O que coletamos</h2>
      <p className="mt-2">
        Ao entrar com o Google, guardamos apenas o identificador da conta, o e-mail, o nome e
        a foto, para manter sua sessão aberta. Os dados que você salva no app — perfil
        profissional, pacientes, cálculos, catálogo, respostas do onboarding e o progresso
        no Aprender — ficam no Supabase, vinculados à sua conta. Cada usuário só acessa os próprios dados. Para sua
        segurança, também registramos cada acesso à conta — data e hora, aparelho,
        navegador ou aplicativo instalado, endereço IP e localização aproximada pelo IP —
        visível para você na página Perfil, em Registro de sessões.
      </p>
    </section>
    <section>
      <h2 className="text-base font-semibold">2. Para que usamos</h2>
      <p className="mt-2">
        Usamos esses dados somente para você entrar no app e usar os recursos salvos na sua
        conta. Não vendemos dados e não usamos as informações para anúncios.
      </p>
    </section>
    <section>
      <h2 className="text-base font-semibold">3. Cookies e armazenamento local</h2>
      <p className="mt-2">
        Usamos um cookie de sessão para manter o login e guardamos no aparelho o tema, o
        tutorial já visto e o registro de aceite desta política e dos Termos de Uso.
      </p>
    </section>
    <section>
      <h2 className="text-base font-semibold">4. Por quanto tempo</h2>
      <p className="mt-2">
        Seus dados ficam salvos enquanto sua conta existir no app; o registro de sessões
        apaga acessos parados há mais de 180 dias. Você pode excluir tudo a
        qualquer momento na página Perfil, botão Excluir minha conta para sempre.
      </p>
    </section>
    <section>
      <h2 className="text-base font-semibold">5. Exclusão da conta</h2>
      <p className="mt-2">
        A exclusão apaga para sempre, do Supabase, seu perfil profissional, pacientes,
        cálculos, catálogo salvo, respostas do onboarding, progresso no Aprender, registros
        de aceite e o registro de sessões, e encerra
        sua sessão neste aparelho. Ela não apaga sua conta do Google: para isso, acesse as
        configurações da sua Conta Google. Depois de excluir, não há como recuperar.
      </p>
    </section>
    <section>
      <h2 className="text-base font-semibold">6. Seus direitos</h2>
      <p className="mt-2">
        Você pode acessar, corrigir e excluir seus dados no app, ou pedir informações pelo
        canal de suporte da instituição responsável pelo projeto.
      </p>
    </section>
    </div>
  );
}

export function TermosTexto() {
  return (
    <div className="flex flex-col gap-6 text-sm leading-relaxed text-foreground">
    <section>
      <h2 className="text-base font-semibold">1. Finalidade</h2>
      <p className="mt-2">
        O OdontoFarma é uma ferramenta de apoio ao estudo e ao cálculo farmacológico em
        odontopediatria. Os dados exibidos são de referência educacional.
      </p>
    </section>
    <section>
      <h2 className="text-base font-semibold">2. Responsabilidade do usuário</h2>
      <p className="mt-2">
        Antes de prescrever, valide doses, apresentações e limites em fontes oficiais, como
        bulas e literatura vigente. Não utilize doses não validadas em prescrições reais. A
        decisão clínica é sempre do profissional responsável.
      </p>
    </section>
    <section>
      <h2 className="text-base font-semibold">3. Sua conta</h2>
      <p className="mt-2">
        Você entra com a sua conta Google e responde pelos dados salvos nela. Mantenha seu
        acesso seguro e não compartilhe sua sessão.
      </p>
    </section>
    <section>
      <h2 className="text-base font-semibold">4. Exclusão da conta</h2>
      <p className="mt-2">
        Você pode excluir sua conta e todos os dados do app a qualquer momento na página
        Perfil. A exclusão é definitiva e irreversível.
      </p>
    </section>
    <section>
      <h2 className="text-base font-semibold">5. Mudanças nestes termos</h2>
      <p className="mt-2">
        Se estes termos mudarem, a tela de aceite aparece de novo ao abrir o app e o novo
        aceite fica registrado na sua conta, com a nova versão e a data.
      </p>
    </section>
    </div>
  );
}
