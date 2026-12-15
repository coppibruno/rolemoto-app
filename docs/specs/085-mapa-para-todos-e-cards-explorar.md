# SPEC 085 — Mapa para todos (botão flutuante) e cards do Explorar no layout do Rolê

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-15
> **Origem:** o Mapa (SPEC 082) ficou restrito a uma lista de apelidos e ocupava o lugar do Explorar no menu de quem tinha acesso. Agora o Mapa vai para todos, aberto por um botão flutuante presente no app inteiro, e o Explorar volta fixo ao menu. Além disso, Eventos, Locais e Serviços passam a usar o mesmo card dos Rolês (foto grande com o título por cima).
> **Substitui:** a liberação parcial da SPEC 082 (lista `APELIDOS_MAPA_PADRAO`, `config/mapa`, `mapaLiberado`).
> **Backend:** Cloud Function `api`. Remove o middleware `exigirMapaLiberado` das rotas `/mapa`, `/desbravado` e `/relampagos`.
> **App nativo:** não precisa de versão nova. O Capacitor carrega o front remoto (`server.url`).

## 1. Decisões

| # | Decisão |
|---|---------|
| Q1 | **Mapa liberado para todos.** Sai a trava inteira da SPEC 082: `lib/mapa-acesso.ts`, `middleware/mapa-liberado.ts`, lista de apelidos e leitura de `config/mapa` |
| Q2 | **Relâmpago e Desbravado também liberados para todos**, porque estão dentro do Mapa. O `AvisoRelampago` do perfil aparece para todos |
| Q3 | **Menu inferior:** "Explorar" fixo como 2º item para todos. O item "Mapa" (`ITEM_MENU_MAPA`) sai do menu |
| Q4 | **Botão flutuante do Mapa** em todas as telas logadas do grupo `(app)`, **exceto:** `/mapa`, telas de criação e edição (`/criar-role`, `/criar-evento`, `/criar-local`, `/criar-servico` e `.../editar`), `/gravar-role`, `/telemetria`, conversa aberta (`/mensagens/[id]` e o chat do marketplace), stories em tela cheia (`/stories`, `?stories=1`). As páginas públicas `(publico)` ficam de fora |
| Q5 | **Visual:** botão redondo de 56 px, ícone `map`, no canto inferior direito, logo acima do menu inferior e respeitando a safe-area. O "X" de fechar fica num círculo pequeno (24 px, área de toque mínima de 44 px) no canto superior direito do botão. Quando há banner fixo embaixo (rolê em andamento, ao vivo perto, atualizar app, instalar app), o botão sobe para ficar acima dele |
| Q6 | **Fechar** esconde o botão **até a pessoa abrir o app de novo** (`sessionStorage`) |
| Q7 | **Contexto:** no Explorar, o botão abre `/mapa?tipos=<aba>&raio=<raio>` com a aba e o raio atuais. O link "Ver no mapa" do Explorar sai, porque ficaria repetido. Nas demais telas, o mapa abre com os filtros padrão |
| Q8 | **Sair do mapa:** o botão "Lista" do mapa vira **"Fechar" (X)**. Ele volta para a tela anterior (`router.back()`) e, sem histórico, vai para `/explorar` |
| Q9 | **Card de Evento** no layout do Rolê (seção 3.2) |
| Q10 | **Card de Local** no layout do Rolê (seção 3.3) |
| Q11 | **Card de Serviço** no layout do Rolê (seção 3.4). O `ServicoCard` é um só, usado no Explorar e em `/servicos` |
| Q12 | **Capa comum:** extrair a capa do `CapaRole` para um componente `CapaCard` (mesma altura, degradê e tipografia), usado pelos 4 cards |
| Q13 | **Página `/locais`** também passa a usar o card novo de Local. Todas as listagens de evento, local e serviço ficam no mesmo padrão |
| Q14 | Esta SPEC fica em `085`, e a SPEC 082 recebe uma nota de que a liberação parcial foi substituída aqui |
| Q15 | Teste no **celular real** (skill `testar-celular`) antes de dar como pronto. Sobe para a main só quando o Bruno pedir |

## 2. Mapa para todos

### 2.1 Backend (`functions/`)

- Remover `exigirMapaLiberado` de `routes/mapa.ts`, `routes/desbravado.ts` e `routes/relampagos.ts` (incluindo `relampagoFotoRouter`). A autenticação continua exigida como nas demais rotas.
- Apagar `middleware/mapa-liberado.ts`, `lib/mapa-acesso.ts` e `lib/mapa-acesso.test.ts`.
- `routes/perfil.ts`: **continuar devolvendo `mapaLiberado: true`** por um tempo, para compatibilidade com front em cache (PWA antigo). O tipo fica marcado como `@deprecated` em `types/usuario.ts`. Pode sair numa limpeza futura.
- O doc `config/mapa` no Firestore deixa de ser lido. Não precisa apagar.

### 2.2 Front

- `types/user.ts`: `mapaLiberado` marcado como `@deprecated` e sem uso no código.
- `MenuInferior.tsx`: remove a troca Explorar ↔ Mapa. O 2º item é sempre `explorar`. Remove `ITEM_MENU_MAPA` de `itens-menu.ts` e `/mapa` do tipo `href`/`icone` se não sobrar uso.
- `useItemMenuAtivo`: `/mapa` não acende nenhum item do menu (o mapa é uma sobreposição).
- `TelaMapa.tsx`: remove o `bloqueado`/redirect. O botão "Lista" vira "Fechar" (X): `router.back()` se houver histórico no app, senão `router.replace("/explorar")`. Rótulo acessível: "Fechar mapa".
- `TelaFeed.tsx`: remove o link "Ver no mapa".
- `VisaoPerfil.tsx`: `AvisoRelampago` sem condição.

### 2.3 Botão flutuante (`components/botao-mapa/BotaoMapaFlutuante.tsx`)

- Montado no `app/(app)/layout.tsx`, ao lado do `MenuInferior`.
- Visibilidade: função pura `mostrarBotaoMapa(pathname, searchParams)` com a lista de exceções da Q4, testada em unit test.
- Fechado: `sessionStorage["rolemoto:botaoMapaFechado"] = "1"`. Hook `useBotaoMapaFechado()` lê na montagem (sem piscar no SSR: começa escondido até ler).
- Destino: no `/explorar`, lê a aba e o raio do estado do feed (via contexto leve ou query compartilhada pelo `TelaFeed`) e monta `/mapa?tipos=<aba>&raio=<raio>`. Fora do Explorar, `/mapa`.
- Posição: `position: fixed; right: 16px; bottom: calc(<altura menu> + 16px + env(safe-area-inset-bottom) + var(--altura-banners-inferiores, 0px))`. Os banners inferiores existentes publicam a altura deles na variável CSS `--altura-banners-inferiores` no `:root`, ou o botão observa os banners com `ResizeObserver`; escolher o mais simples na implementação.
- `z-index` acima do conteúdo e abaixo de modais, sheets e toasts.
- Acessibilidade: botão principal `aria-label="Abrir mapa"`, X `aria-label="Esconder botão do mapa"`.

## 3. Cards no layout do Rolê

### 3.1 `CapaCard` (componente comum)

Extraído do `CapaRole`. Props:

```ts
type CapaCardProps = {
  fotoUrl: string | null;
  iconePlaceholder: string;      // material symbol quando não há foto
  titulo: string;
  subtitulo?: React.ReactNode;    // linha sob o título (horário, período…)
  seloSobreTitulo?: React.ReactNode; // ex.: "Ao vivo"
  badgeEsquerda?: React.ReactNode;
  badgeDireita?: React.ReactNode;
  rodapeFoto?: React.ReactNode;   // ex.: CreditoFoto
};
```

O `CapaRole` passa a ser uma fina camada sobre o `CapaCard` (ritmo à esquerda, km à direita, horário de saída como subtítulo). O visual do card de Rolê **não muda**.

Os estilos da capa (`.capa`, `.capaImg`, `.capaScrim`, `.capaTitulos`, `.badge*`) saem de `feed.module.css` para `components/card/capa-card.module.css`.

### 3.2 Evento (`feed/components/EventoCard.tsx`)

| Área | Conteúdo |
|------|----------|
| Capa | `fotoCapaUrl`. Sem foto: ícone `local_activity` |
| Selo esquerda | Acesso (Gratuito/Pago). Se restrito: cadeado + rótulo de participação + sigla do clube |
| Selo direita | Distância em km (`distanciaKm`) |
| Sobre a foto | Selo "Ao vivo" (link para os stories, como hoje), título, período (`formatarPeriodoEvento`, com hora oculta quando for o caso) |
| Corpo | Endereço, recorrência, média de avaliações, linha de ações: Inscrever, Compartilhar, Convidar (se aceitar convite), Avaliar/Ver avaliação |
| Encerrado | Card esmaecido, como `cardEncerrado` |

### 3.3 Local (`feed/components/LocalCard.tsx` e `locais/components/LocalCard.tsx`)

| Área | Conteúdo |
|------|----------|
| Capa | `fotoFachadaUrl`. Sem foto: ícone da categoria |
| Selo esquerda | Categoria + selo "Parceiro" se houver oferta |
| Selo direita | Distância em km |
| Sobre a foto | Nome e horário de hoje (ou "Aberto 24H" com raio) |
| Corpo | Endereço, até 3 chips de facilidades, `FaixaOferta`, linha de ações: Maps, Criar rolê, Avaliar (botões) + Favoritar e Compartilhar (ícones) |

Unificar num único `LocalCard` usado pelo Explorar e por `/locais`, se os tipos (`LocalFeedItem` × `Local`) permitirem. Se não, os dois compõem o `CapaCard` com as mesmas áreas. `/locais` não tem distância quando não houver ponto: nesse caso, o selo da direita fica oculto.

### 3.4 Serviço (`servicos/components/ServicoCard.tsx`)

| Área | Conteúdo |
|------|----------|
| Capa | `fotoFachadaUrl`. Sem foto: ícone da categoria. `CreditoFoto` mantido no rodapé da foto |
| Selo esquerda | Categoria + "Parceiro" se houver oferta |
| Selo direita | Distância (`textoDistancia`, oculto quando `null`) |
| Sobre a foto | Nome e horário (`formatarHorarioLocal`) |
| Corpo | Endereço, `FaixaOferta`, botão Maps |

O mesmo componente atende o Explorar e `/servicos`.

### 3.5 Regras comuns

- O link de detalhe cobrindo o card inteiro (`cardDetalheLink`) continua. Ações internas continuam com `cardDetalheAcao` para não disparar a navegação.
- Imagens com `loading="lazy"` e `alt=""` (decorativas, já que o título está no texto).
- Títulos longos: no máximo 2 linhas sobre a foto, com reticências.
- Modo escuro e fonte grande conferidos.

## 4. Testes

- **Unit (functions):** rotas `/mapa`, `/desbravado` e `/relampagos` respondem 200 para usuário comum (antes era 403). Remover os testes de `mapa-acesso`.
- **Unit (front):** `mostrarBotaoMapa` cobre cada exceção da Q4 e telas comuns; `useBotaoMapaFechado` respeita o `sessionStorage`; destino do botão no Explorar inclui aba e raio.
- **Componentes:** `CapaCard` com e sem foto; cards de Evento, Local e Serviço renderizam título, selos e ações.
- **E2E (Playwright):** usuário comum vê Explorar no menu, toca no botão flutuante, o mapa abre e "Fechar" volta para a tela anterior; fechar o botão o esconde até recarregar a sessão.
- **Celular real (skill `testar-celular`):** botão acima do menu e dos banners, safe-area, X, abrir/fechar o mapa, voltar do mapa, os 4 tipos de card no Explorar, `/locais`, `/servicos`, modo escuro e fonte grande.

## 5. Fora do escopo

- Mudar o conteúdo ou os filtros do próprio Mapa.
- Lembrar o "fechar" do botão entre sessões ou criar opção no perfil.
- Remover `mapaLiberado` da resposta de `/perfil` (limpeza futura).
