# SPEC 082 — Mapa (rolês, eventos, locais, serviços) e "Onde já rodei"

> **Status:** Proposta
> **Nota (2026-12-15):** a liberação parcial (lista de apelidos, `config/mapa`, `mapaLiberado`) foi substituída pela SPEC 085: o Mapa agora é para todos, aberto por um botão flutuante.
> **Autor:** Assistente IA
> **Data:** 2026-12-14
> **Origem:** as 4 vertentes (Rolês, Eventos, Locais, Serviços) são listas de rolagem infinita, e a pessoa vê um item por tela. O Mapa mostra tudo o que está ao redor de uma vez só e cria um motivo para voltar ao app: pintar o mapa por onde já se rodou ("desbravar o mapa").
> **Backend:** Cloud Function `api`. Rotas novas `GET /mapa`, `GET /mapa/item/:tipo/:id`, `GET /desbravado` (entrega 2). Processamento do traçado ao salvar telemetria (entrega 2)
> **Coleções:** leitura de `roles`, `eventos`, `seriesEvento`, `locais`, `rolesrota`, `rolestelemetria`. Novas (entrega 2): `usuariosdesbravado/{uid}`, `config/municipiosSul` (ou asset estático)
> **Depende de:** SPEC 019/051 (maps), SPEC 060 (mapa de viagem), rota em cache (`GET /roles/:id/rota`), sigilo de saída (`lib/sigilo-saida.ts`), sigilo de evento (`lib/sigilo-evento.ts`), visibilidade de motoclube (`roleVisivelPara`), gerador de imagem de story (`lib/canvas-share.ts`)

## 0. Entregas

| Entrega | Escopo |
|---------|--------|
| **E1 — Mapa** | Aba Mapa, 4 tipos de pino, filtros (raio + tipo), card de prévia → detalhe, trajeto do rolê, agrupamento, busca de cidade |
| **E2 — Onde já rodei** | Camada pessoal com os traçados gravados, municípios desbravados por estado, imagem 9:16 para compartilhar |

E2 não bloqueia E1.

## 1. Decisões

| # | Decisão |
|---|---------|
| Q1 | **Aba própria "Mapa"** na barra inferior. As listas continuam. Cada vertente do Explorar ganha o atalho **"Ver no mapa"**, que abre o Mapa filtrado naquele tipo |
| Q2 | O raio conta da **localização atual (GPS)**. A cidade do perfil **não** é usada (campo opcional e sem validação). Ao arrastar o mapa para longe, aparece **"Buscar nesta área"**, e o raio passa a contar do centro da tela |
| Q3 | Raio em valores fixos: **25 / 50 / 100 / 250 / 500 km**. Padrão **50 km** |
| Q4 | Rolês e eventos aparecem quando **ainda não terminaram** e **começam em até 10 dias**. Rolê ou evento em andamento ganha o selo **AO VIVO** |
| Q5 | Visibilidade igual à de hoje. Rolê de motoclube `soMembros` some para quem não é membro. Rolê `fechado` e evento restrito seguem o sigilo atual: sem ponto de saída/horário para quem não foi aceito. Nunca existe pino "privado" vazio |
| Q6 | Pinos próximos se **agrupam** numa bolinha com a contagem, na cor do tipo que mais aparece. Um toque aproxima o zoom |
| Q7 | 1º toque no pino abre o **card de prévia** embaixo. Toque no card leva ao **detalhe**. Toque em outro pino troca o card. Toque no mapa vazio fecha o card |
| Q8 | Afastado, o rolê é um pino no **ponto de saída**. O trajeto é desenhado quando o rolê é **selecionado**, ou com zoom bem próximo (≥ 12). O destino ganha um marcador menor de **bandeira quadriculada** |
| Q9 | "Onde já rodei" usa só o que o app **já grava** ("Gravar meu rolê", ligado a rolê ou solo). Importar GPX fica para depois. A camada é **pessoal**: só a pessoa vê, e só sai do celular se ela compartilhar |
| Q10 | Formato: **linhas dos traçados + municípios desbravados**, com placar por estado ("37 cidades · 4.820 km · 3 estados"). Conquistas e selos ficam para depois |
| Q11 | Compartilhar gera uma **imagem 9:16** com o mapa pintado, os números, a marca e o link de convite `/i/...`. Para não revelar onde a pessoa mora, os primeiros e os últimos **500 m** de cada traçado ficam fora da imagem |
| Q12 | Duas entregas (seção 0) |
| Q13 | Sem permissão de GPS, o mapa abre **centralizado no Sul** com o aviso "Ative a localização ou escolha um ponto", que reaproveita o seletor de endereço do Explorar (`useLocalizacaoFeed`). A tela nunca fica bloqueada |
| Q14 | **Google Maps.** No app, SDK nativo via `@capacitor/google-maps` (carregamento de mapa nativo sem custo por uso). Na web, Google JS com a cota atual (`POST /mapas/carga`) e troca automática para OSM/Leaflet quando estoura. Fica assim por qualidade e pelos termos do Google (resultados de Routes/Places só podem aparecer sobre mapa Google). **Antes de construir a tela, fazer uma prova do plugin no celular real** (seção 9) |
| Q15 | Um endpoint, **`GET /mapa`**, devolve pinos leves. O conteúdo do card vem sob demanda. A distância é calculada em memória (haversine, como no feed), **sem índice geográfico** por enquanto |
| Q16 | Com zoom próximo, desenha **só trajetos já em cache** (`rolesrota`). Ao **selecionar** um rolê sem cache, calcula na hora via `GET /roles/:id/rota`. Para quem não foi aceito num rolê fechado, usa a variante `_sem_saida` |
| Q17 | No trajeto selecionado, as paradas aparecem como **bolinhas numeradas** discretas |
| Q18 | Ícone e cor por tipo: Rolê 🏍️ **laranja** (marca) · Evento 📅 **roxo** · Local 📍 **azul** · Serviço 🔧 **verde**. A categoria aparece só no card. Filtro por categoria (ex.: guincho) fica para a fase 2 |
| Q19 | Evento semanal mostra **um pino por série**, com a próxima ocorrência dentro da janela e o selo **"toda {dia}"** |
| Q20 | Itens no mesmo ponto: com zoom máximo, o toque no grupo abre uma **lista** (bottom sheet), e cada item abre o próprio card |
| Q21 | Raio vazio: "Nada por aqui nos próximos 10 dias", com os botões **Ampliar raio** e **Criar rolê** |
| Q22 | Raio e tipos ficam **salvos no aparelho** (Preferences / localStorage). Raio e período persistem; os tipos não: o Mapa abre sempre só em **Eventos**, e escolher outro tipo troca o anterior (seleção única). Padrões: 50 km e 60 dias (janela de 10/20/30/60 dias) |
| Q23 | Uma **cidade é desbravada** quando algum traçado gravado da pessoa passa dentro do polígono do município (malha IBGE). O cálculo roda no servidor ao salvar a telemetria, e um script processa o que já foi gravado. % do estado = municípios desbravados ÷ total do estado. Contam **todos** os traçados da pessoa, inclusive os privados |
| Q24 | Caixa **"Ir para…"** busca **municípios** numa lista local do IBGE (instantânea, offline, sem custo). Endereço de rua fica de fora do mapa |
| Q25 | A imagem do "Onde já rodei" é um **pôster**: fundo escuro com o contorno dos estados, municípios desbravados pintados e traçados por cima, sem base de ruas. Usa o gerador em canvas que já existe |

## 2. Navegação (E1)

- `src/components/menu-inferior/itens-menu.ts`: nova aba **Mapa** (`/mapa`) entre Explorar e o botão Incluir. Também é preciso ampliar o tipo união de `href`.
  - ⚠️ A barra passa a ter 5 itens + o botão Incluir. Validar no celular pequeno (360 px). Se não couber, o **Mapa substitui o Explorar na barra**, e o Explorar vira o botão "Lista" dentro do Mapa. Decidir na prova do plugin (seção 9).
- Nova rota `src/app/(app)/mapa/page.tsx`. Aceita `?tipos=roles,eventos&lat=&lng=&raio=`, que o atalho "Ver no mapa" do Explorar usa.
- Destinos do toque no card:
  - Rolê → `/r/[id]` (detalhe e compartilhar, igual ao Explorar; `/roles/[id]/participar` é o fluxo de entrar e cria o pedido de vaga ao abrir)
  - Evento → `/eventos/[id]` (com `?data=` da ocorrência, se for série)
  - Local → `/locais/[id]`
  - Serviço → `/servicos/[id]`

## 3. Tela (E1)

```
┌────────────────────────────────┐
│ [🔍 Ir para…]          [⚙ 100km]│  ← topo (HTML sobre o mapa)
│ (Rolês)(Eventos)(Locais)(Serviços)│  ← chips de tipo, multi-seleção
│                                │
│         mapa nativo            │
│   🏍️    ⓷       📅            │
│      ━━━━━━━━🏁                 │
│                 [Buscar nesta área]
│                          [◎]   │  ← recentralizar no GPS
│ ┌────────────────────────────┐ │
│ │ card de prévia             │ │  ← bottom sheet
│ └────────────────────────────┘ │
└────────────────────────────────┘
```

- **Topo:** caixa "Ir para…" (Q24) e botão de raio, que abre um seletor 25/50/100/250/500.
- **Chips de tipo:** os 4 ligados por padrão. Precisa ficar pelo menos um.
- **Botão ◎:** volta para o GPS e refaz a busca.
- **"Buscar nesta área":** aparece quando o centro da tela se afasta mais de 30% do raio do último centro buscado.
- **Círculo do raio:** desenhado de leve ao trocar o raio, some em 2 s.
- **Agrupamento:** `enableClustering` do plugin. Ícone de grupo com a contagem e a cor do tipo predominante (Q6).

### Card de prévia (Q7)

| Tipo | Conteúdo |
|------|----------|
| Rolê | nome · data e hora · saída → destino · distância e duração estimadas · organizador ou motoclube · confirmados/vagas · selo **Participando** / **AO VIVO** |
| Evento | nome · data (ou "toda {dia}") · local · confirmados · selo **AO VIVO** · grátis/ingresso |
| Local | nome · categoria · nota média · aberto agora / 24h · distância de você |
| Serviço | nome · categoria · nota média · aberto agora / 24h · distância de você |

Sigilo: horário ou saída ocultos aparecem como hoje no feed ("Saída revelada aos confirmados").

### Pinos

- Imagens PNG/SVG por tipo (o SDK nativo não aceita HTML), com 2 densidades (@2x, @3x) em `public/mapa/`.
- Variante **AO VIVO**: anel pulsante não dá no nativo, então usa um ícone com ponto vermelho.
- Pino selecionado: versão maior do mesmo ícone.

## 4. Backend (E1)

### `GET /mapa`

Query: `lat`, `lng`, `raioKm` ∈ {25, 50, 100, 250, 500}, `tipos` = lista de `role|evento|local|servico`.

```ts
type PinoMapa = {
  id: string;
  tipo: "role" | "evento" | "local" | "servico";
  lat: number; lng: number;          // rolê: saída (ou 1ª parada/destino se a saída estiver oculta)
  titulo: string;
  categoria?: string;                // local/serviço/tipo de evento
  inicio?: string;                   // ISO, rolê/evento
  aoVivo?: boolean;
  serieDia?: string;                 // "quinta" para série semanal
  destino?: { lat: number; lng: number };  // rolê
  rotaPolyline?: string;             // rolê, só se já houver em rolesrota (Q16)
  saidaOculta?: boolean;
};
type RespostaMapa = { pinos: PinoMapa[]; geradoEm: string };
```

Regras:

- **Rolês:** reaproveitar a consulta do feed (`firestore-role.repository.ts`), com status `agendado` ou `ao_vivo` e `dataHoraSaida` ≤ agora + 10 dias. Aplicar `roleVisivelPara` e `sigilo-saida`. A distância conta da posição publicada.
- **Eventos:** `dataHoraEncerramento` (ou abertura + duração padrão, se nula) ≥ agora, e `dataHoraAbertura` ≤ agora + 10 dias. Não pode estar `cancelada`. Aplicar `sigilo-evento` e participação de motoclube. Séries: um pino por `serieId`, com a próxima ocorrência (Q19).
- **Locais/Serviços:** `locais` filtrado por `tipo`, sem janela de tempo.
- Distância por haversine (`lib/geo.ts`) ≤ `raioKm`.
- Limites:
  - Hoje o feed lê até 200 rolês e 200 eventos. No mapa, manter os 200, mas **ordenar por data** antes de cortar e logar um aviso quando bater no teto.
  - Se `pinos` passar de **1.500**, cortar os mais distantes e devolver `truncado: true`.
- **Cache:** resposta em memória por `(tipos, raio, lat/lng arredondados a 0,05°)` por 60 s. Rolê privado entra no cache por usuário: só a parte pública é compartilhada, e os itens privados do usuário são somados depois.

### `GET /mapa/item/:tipo/:id`

Devolve o DTO do card (seção 3), reaproveitando os mapeadores do feed (`RoleFeedItem`, evento, local). Respeita os mesmos sigilos. Para rolê, inclui `paradas` (Q17), que não vêm no feed.

### Trajeto

O front chama o `GET /roles/:id/rota` que já existe quando o rolê é selecionado e não tem `rotaPolyline`. Sem rota (falha), desenha linhas retas saída → paradas → destino, como hoje.

## 5. Front (E1) — arquivos novos

```
src/app/(app)/mapa/page.tsx
src/app/(app)/mapa/components/TelaMapa.tsx
src/app/(app)/mapa/components/MapaNativo.tsx          // @capacitor/google-maps
src/app/(app)/mapa/components/MapaWeb.tsx             // Google JS c/ cota → fallback Leaflet
src/app/(app)/mapa/components/BarraFiltrosMapa.tsx
src/app/(app)/mapa/components/BuscaMunicipio.tsx
src/app/(app)/mapa/components/CardPreviaMapa.tsx
src/app/(app)/mapa/components/ListaItensPonto.tsx     // Q20
src/app/(app)/mapa/components/EstadoVazioMapa.tsx
src/app/(app)/mapa/hooks/usePinosMapa.ts
src/app/(app)/mapa/hooks/useFiltrosMapa.ts            // persistência (Q22)
src/lib/mapa/municipios-sul.ts                        // lista IBGE p/ busca (Q24)
public/mapa/pino-{role,evento,local,servico}[-aovivo][@2x|@3x].png
```

- `MapaNativo` e `MapaWeb` expõem a mesma interface: `pinos`, `selecionado`, `onSelecionar`, `onMoverCentro`, `desenharRota(polyline, paradas)`. A `TelaMapa` não sabe qual está em uso.
- **Plugin nativo:**
  - O mapa fica **atrás** do WebView. O `body` / container da rota precisa de fundo transparente só na `/mapa`. Ao sair da rota, chamar `map.destroy()` e restaurar o fundo.
  - O card e o topo são HTML por cima. Atualizar o padding do mapa (`setPadding`) para o card não esconder o pino selecionado.
  - Safe-area: reaproveitar as variáveis que já existem.
  - Estilo escuro: `styles` JSON / `mapId`, coerente com o tema.
- **Atalho "Ver no mapa"** em cada aba do Explorar (`TelaFeed`), passando os filtros atuais por query.

## 6. Onde já rodei (E2)

### Botão e camada

- O botão **"Onde já rodei"** no Mapa liga a camada. Enquanto ela está ligada, os pinos e os filtros de tipo ficam ocultos, e o mapa enquadra tudo o que a pessoa já rodou.
- Traçados em **uma cor só** (laranja), por cima dos **municípios desbravados** pintados em transparência.
- Placar fixo embaixo: `{n} cidades · {km} km · {e} estados` e a % por estado (SC/PR/RS), com o botão **Compartilhar**.
- Sem login ou sem nenhum traçado: "Grave seu primeiro rolê para começar a pintar o mapa", com o botão para `/gravar-role`.

### Dados

`usuariosdesbravado/{uid}`:

```ts
{
  municipios: string[];               // códigos IBGE
  porEstado: { [uf: string]: number };// contagem
  kmTotal: number;
  totalTracados: number;
  atualizadoEm: Timestamp;
}
```

- **Malha de municípios:** IBGE, só SC/PR/RS (≈ 1.191 municípios), simplificada para cerca de 1–2 MB. Fica nas functions (para o cálculo) e como asset do front (para desenhar e para a busca da Q24). Os totais por UF vêm da mesma malha.
- **Ao salvar um `rolestelemetria`:** decodificar o `tracado`, testar ponto-em-polígono (com bbox antes) e somar os municípios e os km ao doc em transação. Também ao **apagar** um traçado: recalcular o doc a partir dos traçados que restam.
- **Script de backfill:** `scripts/backfill-desbravado.mjs` roda sobre todos os `rolestelemetria` que já existem.

### `GET /desbravado`

Só o próprio usuário pode chamar. Devolve o doc acima mais os traçados (`tracado` polyline de cada `rolestelemetria` dele).

- Para o desenho, simplificar cada traçado para no máximo 300 vértices.
- Paginar se passar de 200 traçados.

### Imagem 9:16 (Q11 + Q25)

- Novo `src/lib/desbravado/gerar-imagem-share.ts` sobre `canvas-share.ts`, no padrão 1080×1920:
  - Fundo escuro com o contorno de SC/PR/RS, municípios desbravados pintados e traçados por cima.
  - Números grandes, marca Rolemoto e link `/i/{codigo}` do convite da pessoa.
- **Privacidade:** cortar os **500 m iniciais e finais** de cada traçado antes de desenhar.
- Compartilhamento via `ModalCompartilharImagem` + `CompartilharImagem` nativo, com fallback `navigator.share`.

## 7. Fora do escopo

- Importar GPX (Strava, Google Timeline).
- Filtro por categoria de local/serviço.
- Conquistas, selos e ranking de desbravamento.
- Busca de endereço de rua no mapa.
- Índice geográfico (geohash) no Firestore.
- Mapa offline na aba Mapa (o offline continua só no mapa de viagem do rolê, SPEC 060).

## 8. Riscos

| Risco | Mitigação |
|-------|-----------|
| Plugin nativo atrás do WebView (fundo transparente, toques, teclado, rotação) | Prova antes da tela inteira (seção 9). Testar com a skill `testar-celular` |
| Barra inferior com 6 posições | Validar em 360 px. Plano B: o Mapa substitui o Explorar na barra |
| Custo da Google Routes ao selecionar muitos rolês sem cache | Cálculo só na seleção, cache em `rolesrota` e marcação de falha por 1 h, que já existem |
| Web acima da cota do Google | Troca para OSM/Leaflet (padrão atual). Na web os trajetos aparecem como linhas retas, por causa dos termos do Google |
| Teto de 200 rolês/eventos em leitura | Log de aviso. Partir para geohash quando bater |
| Privacidade da casa no "Onde já rodei" | A camada é pessoal, e a imagem corta 500 m nas pontas |
| Ponto-em-polígono pesado no backfill | Bbox antes, malha simplificada e processamento em lote via Cloud Tasks |

## 9. Plano de execução

1. **Prova do plugin (½ dia):** `@capacitor/google-maps` numa rota de teste com 50 pinos fake, agrupamento, um polyline e um card HTML por cima, rodando no Android real. Validar o fundo transparente, os toques no card, a rotação, a safe-area e o caber da barra inferior. **Go/no-go.**
2. `GET /mapa` + `GET /mapa/item` com testes de sigilo (rolê fechado, `soMembros`, evento restrito) e de janela (em andamento, +10 dias, série).
3. `TelaMapa` com `MapaNativo` + `MapaWeb`, filtros, card, trajeto e lista do mesmo ponto.
4. Aba na barra inferior e atalho "Ver no mapa" no Explorar.
5. Teste no celular real (`testar-celular`) e release (E1).
6. E2: malha IBGE, cálculo ao salvar, backfill, `GET /desbravado`, camada, imagem e teste no celular.

### 9.1 Resultado da prova (2026-12-14) — **GO**

Rota descartável `src/app/mapa-prova/page.tsx`, `@capacitor/google-maps@8.0.1`, build debug em Galaxy S23 (Android, 411 dp de largura).

| Item | Resultado |
|------|-----------|
| Mapa nativo atrás do WebView, HTML por cima (busca, chips, card, barra) | ✅ |
| 63 pinos por tipo (PNG), AO VIVO com ponto vermelho | ✅ |
| Agrupamento com contagem; toque no grupo aproxima | ✅ |
| Filtro por tipo (remover/adicionar pinos) | ✅ |
| Toque no pino → card; toque no card; toque no mapa fecha | ✅ |
| Trajeto + bandeira no destino + `setPadding` para o card | ✅ |
| `onCameraIdle` → "Buscar nesta área" | ✅ |
| Abertura a frio, segundo plano 10 s | ✅ |
| Barra com 6 posições em 411 dp | ✅ cabe (falta conferir em 360 dp) |

**Aprendizados que entram na implementação:**

- **Chave Android:** o mapa só abre com o **Maps SDK for Android** liberado na chave Android do Firebase (`@string/google_api_key`, meta-data `com.google.android.geo.API_KEY` no `AndroidManifest.xml`). A chave precisa ter os SHA-1 de debug, de upload e de **assinatura da Play** (senão o mapa fica vazio na versão da loja).
- **Ícones:** o SDK nativo **não aceita SVG**. Os pinos são PNG @3x lidos de `assets/public/` do APK. Ícone novo ou alterado exige nova versão do app, ou URL `https:`.
- **Não passar `title` no marcador:** senão aparece o balão nativo do Google por cima do card.
- **Esconder os POIs do Google** pelo `styles` do mapa (comércios, atrações): eles poluem e competem com os nossos Locais.
- **"Buscar nesta área" só para movimento do usuário:** ignorar o `onCameraIdle` que vem de `fitBounds` e `setCamera` do próprio app.
- **`fitBounds` do trajeto:** usar padding lateral maior. Na prova, o pino de saída ficou colado na borda.
- **Recarregar a página vaza o mapa nativo:** `location.reload()` não roda o cleanup, e o mapa antigo continua atrás com os pinos velhos. Na tela final:
  - navegar só pelo client-side, para o `destroy()` rodar no unmount;
  - antes do `create`, destruir qualquer mapa com o mesmo `id`;
  - não usar reload no "puxar para atualizar" da aba Mapa.
- **Fundo transparente** em `html`/`body` só enquanto a rota `/mapa` está montada, restaurado no unmount (feito na prova com estilo inline).
- Logo depois de liberar a chave, a primeira abertura mostrou o mapa vazio até recarregar. Não se repetiu na abertura a frio seguinte. Observar no teste da tela final.

## 10. Critérios de aceite (E1)

- [ ] Com GPS, o mapa abre centrado na pessoa com 100 km e os 4 tipos. Sem GPS, abre no Sul com o aviso, sem travar.
- [ ] Só aparecem rolês e eventos não terminados que começam em até 10 dias. Os em andamento mostram AO VIVO.
- [ ] Rolê `soMembros` não aparece para quem não é membro. Rolê fechado não revela o ponto de saída para quem não foi aceito, nem no pino nem no trajeto.
- [ ] Série semanal mostra um único pino com "toda {dia}".
- [ ] Toque no pino abre o card. Toque no card abre o detalhe certo de cada tipo.
- [ ] Rolê selecionado mostra o trajeto, as paradas numeradas e a bandeira no destino.
- [ ] Trocar raio ou tipo refaz a busca, e as escolhas persistem após fechar o app.
- [ ] "Buscar nesta área" e "Ir para…" (município) reposicionam e refazem a busca.
- [ ] Pinos no mesmo ponto abrem a lista. Raio vazio mostra o estado vazio com Ampliar raio / Criar rolê.
- [ ] Na web, acima da cota, o mapa cai para OSM sem erro.

## 11. Critérios de aceite (E2)

- [ ] Gravar um rolê que cruza 2 municípios novos atualiza o placar (+2 cidades, +km) ao salvar.
- [ ] Apagar esse traçado devolve o placar ao valor anterior.
- [ ] Traçados privados aparecem na camada da própria pessoa e em nenhum outro lugar.
- [ ] A imagem 9:16 mostra os municípios pintados, os traçados sem os 500 m das pontas, os números e o link de convite. Compartilha pelo menu nativo.
- [ ] O backfill processa todos os `rolestelemetria` existentes sem duplicar a contagem.

## 12. iOS (E1 e E2)

- **Hoje no iPhone o Mapa usa o mapa web (Leaflet/OSM)** dentro do WKWebView: funciona igual ao navegador e não depende de chave nem de build nativo novo. A tela escolhe o mapa em `src/lib/mapa/plataforma.ts`.
- **Google Maps nativo no iPhone** (plugin `@capacitor/google-maps`, já suportado no iOS) fica desligado até ser testado num iPhone. Para ligar:
  1. Na Mac: `npx cap sync ios` (o Capacitor inclui o plugin em `ios/App/CapApp-SPM/Package.swift`) e build no Xcode.
  2. Criar a chave do **Maps SDK for iOS** no Google Cloud, restrita ao bundle id do app, e pôr em `NEXT_PUBLIC_GOOGLE_MAPS_IOS_API_KEY` (a chave web tem restrição de site e não serve).
  3. Pôr `NEXT_PUBLIC_MAPA_NATIVO_IOS=1` e publicar o front.
  4. Conferir no aparelho: HTML (busca, chips, card) por cima do mapa nativo, toque no card, agrupamento, trajeto, `setPadding` e os ícones dos pinos (`UIImage(named: "public/mapa/pino-*.png")`).
- Se o SDK nativo não abrir (Android ou iOS), a tela cai sozinha no mapa web, sem ficar vazia.

## 13. Rota Biker (filtro e cadastro)

- Os monumentos da Rota Biker (lista oficial em monumentobikers.com.br, 47 números) são **locais comuns marcados** (`rotaBiker: true`, `rotaBikerNumero`), com `categoria = bar_moto_point` e id `rota-biker-NN`.
- Filtros do Mapa: o chip **Rota Biker** mostra só eles (pino âmbar, bandeira); o chip **Locais** mostra todos os locais, inclusive os Rota Biker (cada um com o seu pino). Serviço nunca é Rota Biker.
- Dados em `scripts/dados/rota-biker.json`; `scripts/validar-rota-biker.mjs` confere as coordenadas contra a cidade; `scripts/cadastrar-rota-biker.mjs` cadastra (dry-run por padrão, `--executar --criador <uid>`, idempotente).
- Só entram os `status: "ok"`. Ficam de fora: nº 2 (em atualização, sem dados), nº 13 (sem coordenada confiável), nº 30 (Paraguai) e os em construção (39–42, 45–47).
- O ícone do pino do Rota Biker é carregado por URL no mapa nativo (não exige APK novo).

