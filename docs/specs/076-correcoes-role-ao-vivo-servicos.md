# SPEC 076 — Correções de 070–075 (rolê ao vivo, localização, serviços, mochilinha)

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-02
> **Origem:** teste local das SPECs 070–075, antes do deploy. Feedback do Bruno.
> **Altera:** SPEC 070 (mochilinha), 071 (rolê ao vivo), 072 (comboio), 073 (SOS), 074 (telemetria em segundo plano), 075 (serviços)
> **Padrões:** Next.js 15 App Router — skill `nextjs-patterns`; visual — skill `desenvolvimento-design`
> **Backend:** Cloud Function `api` — `rolesRouter`, `comboioRouter`, `sosRouter`, `servicosRouter`, `feedRouter`, `meusRolesRouter`, rota admin nova
> **QA:** IDs **CR1**–**CR8**

As SPECs 070–075 ainda não foram para produção. Esta SPEC corrige o comportamento delas antes do primeiro deploy, então não há dado legado para migrar.

---

## 1. Objetivo

| ID | Entrega | Camada |
|----|---------|--------|
| **CR1** | Serviços como 4ª aba do Explorar (Rolês · Eventos · Locais · Serviços) | Front + Back |
| **CR2** | Remover a sugestão de serviço por usuário (só o admin cadastra) | Front + Back |
| **CR3** | Gerenciar a mochilinha também dentro de **Editar perfil** | Front |
| **CR4** | Remover "Previsão de término" do cadastro do rolê | Front + Back |
| **CR5** | Rolê só fica "ao vivo" quando o líder inicia (ou, sem isso, no horário da saída) | Front + Back |
| **CR6** | Rolê com **localização ao vivo** só para criadores verificados pela operação | Front + Back |
| **CR7** | Consentimento ao entrar e início automático da localização + gravação quando o rolê começa | Front + Nativo |
| **CR8** | Banner global do rolê em andamento, em todas as telas | Front + Back |

Ordem sugerida: **CR4 + CR5** juntos (mexem no mesmo cálculo de status) → **CR6** → **CR7** e **CR8**. **CR1**, **CR2** e **CR3** são independentes e podem correr em paralelo.

---

## 2. Decisões já tomadas

| Tema | Decisão |
|------|---------|
| Início do rolê | O líder toca **Iniciar rolê**. Se não tocar, o rolê começa sozinho no horário exato da saída. Acabam os 30 min de antecedência. |
| Fim do rolê | Quando o líder encerra ou 12 h depois do início, o que vier primeiro. Sem campo de previsão. |
| Quem cria rolê com localização | Usuário com marca **verificado para localização ao vivo** no perfil, ligada e desligada pelo admin. |
| Primeiros liberados | Bruno (`brunocoppi130@gmail.com`), Kevin (`@kistnerkevin`) e Nelsinho (**identificação pendente**, ver §11). |
| SOS, comboio e mapa | Aparecem **só** em rolê com localização ao vivo. Rolê comum continua tendo status ao vivo, central e botão de encerrar, mas sem SOS nem mapa. |
| O que liga junto | Um único "compartilhar". Ele grava a rota (telemetria vinculada ao rolê) e envia a posição para o comboio. |
| Flags globais | `config/comboio.ativo` e `config/sos.ativo` continuam como chave geral de emergência. Valem as duas condições: flag global **e** rolê marcado. |

---

## 3. CR1 — Serviços como aba do Explorar

**Hoje:** Serviços é uma tela solta (`/servicos`). Chega-se a ela por um atalho dentro da aba Locais (`AtalhoServicos`), e ela tem layout próprio (cabeçalho, filtros e mapa).

**Passa a ser:** 4ª aba do Explorar, com a mesma estrutura das outras.

- `ABAS_FEED` ganha `servicos`. `AbaFeed` e `isAbaFeed` (em `useAbaFeed`) aceitam o novo valor. O rótulo da contagem fica "1 serviço" / "n serviços".
- Usa o mesmo painel de localização, a mesma busca e o mesmo raio do feed.
- No lugar dos chips de data e ritmo, entram os **chips de categoria de serviço**: Todos, Oficina, Peças, Pneus, Lava-rápido, Guincho, Vestuário/capacete, Elétrica/injeção.
- A lista usa o **mesmo card da aba Locais**, com o ícone da categoria e o selo "Parceiro", e os mesmos estados de carregando, vazio, erro e sem localização.
- `GET /feed/contagens` passa a devolver `servicos` (mesmos filtros de ponto, raio e busca). `ContagensFeed` ganha o campo.
- O hook `useListaServicos` segue o padrão de `useListaLocais` (só busca com a aba ativa).
- O estado salvo do feed (`useEstadoRetorno`) guarda a aba e a categoria de serviço.
- **4 abas em 375 px:** os rótulos e as contagens precisam caber. Se não couberem, a contagem vai para uma segunda linha menor ou a faixa de abas rola na horizontal. Validar na skill de design.

**Sai:**
- O `AtalhoServicos` da aba Locais.
- A tela de lista `/servicos`: `TelaServicos`, `CabecalhoServicos`, `FiltrosServicos` e `MapaServicos`. O Explorar não tem mapa nas outras abas, então Serviços também não. `/servicos` redireciona para `/explorar` com a aba Serviços selecionada.
- No menu inferior, `useItemMenuAtivo` mantém `/servicos` dentro de Explorar, por causa do detalhe.

**Fica:** o detalhe `/servicos/[id]` (avaliar, mapas, ofertas e balcão do dono), o cadastro admin `/criar-servico` e o item "Serviço" no menu de incluir, só para admin.

---

## 4. CR2 — Remover sugestão de serviço

Serviço entra só por cadastro do admin ("boca a boca").

- **Back:** remover `POST /servicos/sugestoes`. Em `GET /sugestoes-locais`, o filtro `?tipo=servico` deixa de existir e a fila volta a ser só de locais. O campo `tipo` da sugestão pode continuar no tipo, sem uso.
- **Front:** remover `/servicos/sugerir` e os links "Sugerir serviço" (cabeçalho e estado vazio), além das abas Locais/Serviços em `TelaSugestoesLocais`.
- **Estado vazio da aba Serviços:** "Ainda não tem serviço cadastrado por aqui." Sem CTA para usuário comum. Para admin, o CTA é "Cadastrar serviço" → `/criar-servico`.
- **Testes:** sai o cenário SV4 da integração 075.

---

## 5. CR3 — Mochilinha dentro de Editar perfil

**Hoje:** a gestão do vínculo fica só em `/perfil/mochilinha`, que se abre pelo `LinkMochilinha` da visão do perfil. Na tela de **editar** perfil só dá para trocar o tipo de conta (piloto ↔ mochilinha). Não há como ver ou alterar o vínculo.

**Passa a ser:** o `FormularioPerfil` ganha a seção **"Mochilinha"**, logo abaixo da garagem / tipo de conta.

| Quem | O que a seção mostra |
|------|----------------------|
| Piloto | Mochilinhas vinculadas (ativo), pedidos pendentes com Aceitar/Recusar, proposta de troca de relação pendente com Aceitar/Recusar, Desvincular |
| Mochilinha | Piloto vinculado (ou pedido pendente), trocar relação, desvincular e, sem vínculo, "Escolher piloto" |

- Reaproveita `CardVinculo`, `SeletorRelacao`, `EscolherPiloto` e `useVinculosMochilinha`, sem duplicar lógica.
- As ações do vínculo valem **na hora** (chamam a API própria) e **não** dependem do botão "Salvar" do formulário. A seção precisa deixar isso claro (por exemplo, toast "Vínculo atualizado").
- Se o usuário trocar o tipo de conta no formulário e ainda não salvou, a seção mostra a mensagem "Salve o perfil para gerenciar a mochilinha".
- `/perfil/mochilinha` continua existindo, porque é o destino do push e da inbox de vínculo.

---

## 6. CR4 — Remover previsão de término

- **Front:** sai o `CampoFimPrevisto` do criar e do editar rolê, e sai `dataHoraFimPrevisto` do `useFormularioCriarRole`.
- **Back:** `POST` e `PUT /roles` passam a **ignorar** `dataHoraFimPrevisto` (não validam e não gravam). Saem `parseFimPrevisto` e `ERRO_FIM_ANTES_DA_SAIDA`.
- **Fim do rolê** = `encerradoEm`, ou `início efetivo + 12 h` (`duracaoPadraoHoras`), o que vier primeiro. O início efetivo está definido no CR5.
- `config/roleAoVivo.duracaoMaximaDias` deixa de ser usado.

---

## 7. CR5 — Status "ao vivo" só depois do início

**Problema:** o card do print mostrava "AO VIVO" com o botão "ENTRAR" às 20:55, para um rolê das 21:10. Isso vem da regra `inicio = saída − 30 min` da SPEC 071. Para quem vê a lista, "ao vivo" parece "está acontecendo agora", e não estava.

**Regra nova** (lib pura `status-role.ts`):

```
inicioEfetivo = iniciadoEm ?? dataHoraSaida
fim           = min(inicioEfetivo + duracaoPadraoHoras, encerradoEm ?? ∞)

encerrado  se agora ≥ fim
ao_vivo    se iniciadoEm existe, ou agora ≥ dataHoraSaida
agendado   nos demais casos
```

- Campo novo no rolê: `iniciadoEm: string | null` (ISO) e `iniciadoPor: uid`.
- Sai `antecedenciaMin`.
- **`POST /roles/:id/iniciar`**, só para o líder:
  - `409` se o rolê não está `agendado`.
  - `409 cedo_demais` se faltar mais de `inicioAntecipadoMaxMin` (padrão **60 min**, em `config/roleAoVivo`) para a saída. Isso evita iniciar por engano um rolê da semana que vem.
  - Grava `iniciadoEm` e dispara os passos de início (push "O rolê começou" para os aceitos, ver CR7). É idempotente.
- **Início automático:** a tarefa de Cloud Tasks que hoje roda em `saída − 30 min` passa a rodar **na saída**. Se `iniciadoEm` já existir, ela não faz nada. Se não existir, dispara os mesmos passos de início, sem gravar `iniciadoEm`, porque o status já sai pelo horário.
- **Front:**
  - No detalhe do rolê e no banner (CR8), o líder vê **"Iniciar rolê"** a partir de 60 min antes da saída, com confirmação.
  - O selo "Ao vivo" (`SeloAoVivo`) só aparece com status `ao_vivo` real.
  - Antes disso, o card mostra o horário normal ("Hoje · 21:10"), como qualquer rolê agendado.
- **Entrar em rolê ao vivo:** continua permitido. Quem chega atrasado ainda entra.

---

## 8. CR6 — Rolê com localização ao vivo (criadores verificados)

### 8.1 Verificação do usuário

- Campo novo em `users`: `verificadoLocalizacaoAoVivo: boolean` (padrão `false`), com `verificadoLocalizacaoAoVivoEm` e `verificadoLocalizacaoAoVivoPor` (uid do admin).
- Igual ao `admin`, **não** pode ser alterado pelo `PUT /perfil` e **não** aparece no DTO público. Vai no `GET /perfil` do próprio usuário, para o front saber se mostra a opção.
- **`PUT /admin/usuarios/:uid/localizacao-ao-vivo`** `{ativo: boolean}`, só admin. Grava log de moderação.
- **Tela admin** em Moderação: "Localização ao vivo — pilotos verificados". Tem a lista dos verificados, uma busca por apelido ou e-mail e um botão para ligar/desligar.
- **Script** `scripts/liberar-localizacao-ao-vivo.ts` (dry-run por padrão, `--aplicar`) recebe `--email` ou `--apelido` e liga a marca. Os 3 primeiros entram por ele.

### 8.2 Marca no rolê

- Campo novo no rolê: `localizacaoAoVivo: boolean` (padrão `false`).
- **Criar/editar rolê:** o toggle **"Localização em tempo real"** aparece **só** se o criador for verificado. Texto de apoio: "Quem entrar pode compartilhar a posição durante o rolê. Liga mapa do grupo e SOS."
- **API:** `localizacaoAoVivo: true` vindo de quem não é verificado → `403 nao_verificado`.
  - Só dá para alterar enquanto o rolê está `agendado` (depois, `409`).
  - Se o admin tirar a verificação de alguém, os rolês já marcados continuam marcados. A trava vale para criar e editar.
- **Card e detail:** chip **"Localização ao vivo"**, para o participante saber antes de entrar.

### 8.3 Onde a marca vale

| Recurso | Condição para aparecer/funcionar |
|---------|----------------------------------|
| Comboio (mapa, compartilhar, posição) | `config/comboio.ativo` **e** `role.localizacaoAoVivo` |
| SOS | `config/sos.ativo` **e** `role.localizacaoAoVivo` |
| Central `/roles/:id/ao-vivo` | Todo rolê ao vivo. `flags.comboio` e `flags.sos` respeitam as condições acima |
| Encerrar rolê, status ao vivo, banner (CR8) | Todo rolê |

- As rotas de comboio e SOS devolvem `404` (mesmo contrato da flag desligada) quando o rolê não tem a marca.

---

## 9. CR7 — Consentimento e início automático

### 9.1 Pergunta ao entrar

Ao entrar em rolê com `localizacaoAoVivo`, o app mostra uma folha:

> **Esse rolê tem localização em tempo real**
> Quando o rolê começar, o app grava sua rota e mostra sua posição para o grupo, para o líder saber se alguém ficou para trás. Para tudo quando o rolê acabar.
> [ **Compartilhar quando começar** ] [ Agora não ]

- **Rolê aberto:** a folha aparece no "Entrar".
- **Rolê com aprovação:** aparece no pedido e vale quando o líder aceitar.
- **Líder:** a folha aparece ao criar o rolê marcado (ou no "Iniciar rolê").
- **Gravação:** no participante (`rolesparticipante`), `compartilharLocalizacao: boolean` e `compartilharLocalizacaoEm`. Novo `PUT /roles/:id/participacao/localizacao` `{ativo}`. Dá para mudar a qualquer momento no detalhe, na central e no banner.
- **Permissão:** ao tocar "Compartilhar quando começar", o app **já pede a permissão de localização** naquele momento. No Android, inclui o "permitir o tempo todo" do segundo plano, com explicação antes. Assim, quando o rolê começar, não aparece pedido de permissão no meio da estrada.
- **"Agora não":** a pessoa entra no rolê normalmente. Ela continua vendo a central e pode ligar depois.

### 9.2 Quando o rolê começa

O servidor não liga o GPS de ninguém. O app liga sozinho quando estiver aberto ou for aberto. Regra no app:

> Se existe rolê meu com status `ao_vivo`, `localizacaoAoVivo`, eu aceito e `compartilharLocalizacao = true`, e não está gravando → **inicia sozinho**.

Esse início faz três coisas:

1. Abre a sessão de telemetria com `roleId` (SPEC 072 CB1).
2. Liga `comboio/compartilhar {ativo:true}` e começa o envio de posição.
3. No **app nativo**, sobe a notificação fixa da SPEC 074: "Rolê <título> — compartilhando localização" com o botão **Parar**. Ela continua com o app em segundo plano e a tela apagada (plugin `background-geolocation` + `TelaBufferPlugin`).

O app verifica essa regra em quatro momentos:

- quando o app abre ou volta para o primeiro plano;
- quando o usuário toca no push "O rolê começou";
- no polling do banner (CR8), que detecta a troca de `agendado` para `ao_vivo` com o app aberto;
- quando o líder toca em "Iniciar rolê", no aparelho do próprio líder.

O push "O rolê começou" vai para os aceitos. O texto muda conforme o consentimento:

- **Com consentimento:** "Toque para começar a compartilhar sua localização".
- **Sem consentimento:** "Acompanhe pelo app".

**Quem confirmou e não apareceu:** 1 min depois do início, o servidor avisa quem confirmou, não silenciou o rolê e ainda não está no mapa: "Você ainda não está no mapa". O push silencioso que liga o GPS com a tela apagada não é garantido no iPhone (pode atrasar, e não chega com o app encerrado à mão).

**Web/PWA:** não há segundo plano. Liga sozinho do mesmo jeito, mas só envia enquanto a página está aberta. O banner avisa "Mantenha o app aberto ou instale o app para compartilhar com a tela apagada".

**Parar:**
- **Manual:** pelo Parar da notificação, do banner ou da central. Isso desliga o compartilhamento e a gravação, finaliza a sessão de telemetria e **não religa sozinho nesse rolê** (grava `compartilharLocalizacao = false`).
- **Automático:** quando o rolê encerra, o app vê `encerrado` e para tudo. As presenças já são apagadas no servidor (SPEC 072 CB7).

**iOS:** a localização em segundo plano exige a permissão "Sempre" e o modo `location` em background. Validar no aparelho antes de anunciar para iOS.

### 9.3 Indicação para o usuário

- Banner (CR8) com o ponto pulsante e "Compartilhando localização".
- O `AvisoSessaoTelemetria` atual **se funde** com o banner quando a gravação é de um rolê, para não aparecerem dois avisos.

---

## 10. CR8 — Banner global do rolê em andamento

- Componente `BannerRoleEmAndamento` no `(app)/layout.tsx`, acima do `MenuInferior`. Aparece em todas as telas do app, menos dentro de `/roles/:id/ao-vivo/*` (onde já se está no rolê).
- **Quando aparece:**
  - O usuário é líder ou participante aceito de um rolê `ao_vivo`.
  - Para o **líder**, também aparece de 60 min antes da saída até o início, com o CTA **Iniciar rolê**.
- **Conteúdo:**
  - Selo "Ao vivo" e título do rolê.
  - Com localização: "n compartilhando" e o meu estado (Compartilhando · Pausado · Toque para compartilhar).
  - Toque no banner → `/roles/:id/ao-vivo`.
  - O líder tem o atalho **Ver mapa** → `/roles/:id/ao-vivo/comboio`.
- **Recolher:** o usuário pode recolher o banner para um chip pequeno. Ele volta a abrir se o estado mudar, por exemplo um SOS aberto ou o rolê começar.
- **SOS aberto no rolê:** o banner fica vermelho com "SOS aberto — ver".
- **Dados:** `GET /meus-roles/em-andamento` → `{role: {id, titulo, status, saida, souLider, localizacaoAoVivo, compartilhando, nCompartilhando, sosAbertos} | null}`. É uma chamada leve.
  - Polling de 60 s com o app em primeiro plano, mais o foco da janela.
  - Um contexto compartilhado alimenta o banner e a regra de início automático do CR7.
  - Se houver mais de um rolê ao mesmo tempo (raro), mostra o de saída mais próxima.

---

## 11. Pendências antes de implementar

1. **Nelsinho:** precisamos do e-mail ou do apelido da conta dele para o script do CR6.
2. **Kevin:** confirmar que o apelido no app é `kistnerkevin`.
3. **iOS:** confirmar se a primeira versão com localização em segundo plano sai só no Android, com iOS depois.

---

## 12. Testes

**Unitários:**
- `status-role` cobre a nova regra: sem `iniciadoEm` antes e depois da saída, iniciado cedo, encerrado manual e 12 h.
- Validação de `localizacaoAoVivo` × verificado.
- Contagem de serviços.

**Integração** (`npm run test:integracao`):

| Arquivo | Mudança |
|---------|---------|
| 071 | Sai o caso de fim antes da saída. Entram `iniciar`: só líder, `cedo_demais` com mais de 60 min, idempotente e status `ao_vivo` só depois. |
| 072 | Comboio dá `404` em rolê sem a marca e `200` com a marca. |
| 073 | SOS dá `404` em rolê sem a marca. |
| 075 | Sai o cenário SV4. `/feed/contagens` traz `servicos`. |
| Novo 076 | Admin liga e desliga a verificação. Não verificado recebe `403` ao marcar. `PUT participacao/localizacao`. `GET /meus-roles/em-andamento`. |

**Manual no aparelho (Android):**
1. Entrar no rolê marcado e aceitar compartilhar: a permissão é pedida na hora.
2. O líder toca em "Iniciar rolê": os outros recebem o push.
3. Abrir o push liga sozinho a gravação e a posição, com a notificação fixa.
4. Com a tela apagada por 10 min, as posições continuam chegando no mapa do líder.
5. O líder encerra: todos param sozinhos.
6. O banner aparece em Feed, Perfil e Explorar e leva à central.

---

## 13. Fora desta SPEC

- Verificação automática ou pedido de verificação pelo próprio usuário. Por enquanto, só a operação libera.
- Mapa na aba Serviços.
- Iniciar o GPS do aparelho remotamente, sem o app ter sido aberto depois do início. O sistema operacional não permite. O push é o gatilho.
