# SPEC 090 — Bandeiras de estados e países no perfil

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-17
> **Origem:** o piloto quer mostrar por onde já rodou. O perfil ganha as **bandeiras dos estados e países** onde a pessoa passou com a telemetria ligada. O cálculo usa o **mundo todo**, com foco na América Latina.
> **Padrões:** Next.js 15 App Router (skill `nextjs-patterns`); visual pela skill `desenvolvimento-design`
> **Backend:** Cloud Function `api`: `telemetriaRouter` (`POST /telemetria`, apagar telemetria) e `usuariosRouter` (`GET /usuarios/:uid`, `GET /desbravado`)
> **Coleções:** `usuariosdesbravado` (campos novos `estados` e `paises`). `rolestelemetria` só é lida.
> **Depende de:** SPEC 082 E2 ("Onde já rodei": `recalcularDesbravado`, backfill), SPEC 056 (carimbos no perfil), SPEC 088 (traçado em segmentos quando há pausa)
> **QA:** IDs **BD1**–**BD6**, um PR por ID

---

## 1. Decisões

| # | Decisão |
|---|---------|
| Q1 | **Reaproveita o pipeline do "Onde já rodei".** As bandeiras são calculadas dentro de `recalcularDesbravado`, que já roda ao salvar e ao apagar uma telemetria e recalcula tudo do zero. O doc `usuariosdesbravado/{uid}` ganha `estados` e `paises`. Apagar um rolê pode tirar uma bandeira, e o backfill nunca duplica. |
| Q2 | **Fonte geográfica: Natural Earth** (domínio público), com países (admin-0) e estados/províncias/departamentos (admin-1) do **mundo todo**, simplificados. O arquivo fica só nas functions. Toda subdivisão de 1º nível conta como "estado" (províncias da Argentina, regiões do Chile, departamentos do Uruguai e do Paraguai etc.). |
| Q3 | **Fronteiras disputadas** seguem a versão do Natural Earth com o **ponto de vista do Brasil** (POV `BRA`). Exemplo: as Malvinas aparecem como Argentina. |
| Q4 | **Para ganhar a bandeira, é preciso pelo menos 1 km de traçado** dentro do estado ou país, **somando todos os rolês**. Pulo de GPS na divisa não conta. Pontos fora de qualquer polígono (mar, balsa) são ignorados. |
| Q5 | **Só a telemetria conta.** A cidade do cadastro não dá bandeira. Quem gravou rolês só na própria cidade já ganha o seu estado. |
| Q6 | **Imagens:** países com SVG do `flag-icons` (MIT); as **27 UFs do Brasil** com a bandeira real em SVG (domínio público), em `public/bandeiras/br/`; estados de outros países como **selo**, com a bandeira do país e o nome da província. As bandeiras reais desses estados podem entrar aos poucos (§6.3). |
| Q7 | **Perfil público:** outras pessoas veem as bandeiras. Contam **todos** os traçados, inclusive os privados. No nível de estado ou país isso não expõe rota nenhuma. |
| Q8 | **Bandeira nova:** ao salvar a gravação, se apareceu um estado ou país novo, a tela de finalização mostra "🎉 Nova bandeira: Santa Catarina!". Sem push e sem post no feed. |
| Q9 | **O Brasil conta como país:** quem grava no Brasil já tem 🇧🇷 em "Países". |
| Q10 | **Lugar no perfil:** seção **"Bandeiras"** logo abaixo dos carimbos, com duas linhas de rolagem horizontal: **Estados (N)** e **Países (N)**. Miniaturas com cantos arredondados. |
| Q11 | **Ao tocar** numa bandeira abre um balão com o nome em português e "desde mar/2026" (data do primeiro rolê gravado ali). Os km não aparecem. |
| Q12 | **Sem nenhuma bandeira:** no próprio perfil aparece "Grave um rolê para ganhar sua primeira bandeira" com um botão para **Gravar rolê**. No perfil de outra pessoa, a seção não aparece. |
| Q13 | **Ordem:** pela data da primeira vez, da mais antiga para a mais recente. |
| Q14 | **Fora desta entrega:** ranking de bandeiras, post no feed, push, pintar estados no mapa do "Onde já rodei" e imagem para o story. |

## 2. Recorte

### 2.1 O que entra
- Malha mundial de países e estados nas functions, e a lib pura que descobre os km de cada estado e país num traçado.
- Campos `estados` e `paises` em `usuariosdesbravado`, calculados em `recalcularDesbravado`.
- `bandeirasNovas` na resposta do `POST /telemetria`.
- `bandeiras` no `GET /usuarios/:uid` (perfil público e próprio perfil).
- Seção "Bandeiras" no perfil, o balão ao tocar e o estado vazio.
- Aviso de bandeira nova na tela Gravar rolê, depois de salvar.
- Backfill rodando de novo o `scripts/backfill-desbravado.mjs`.

### 2.2 O que não entra
- Tudo da Q14.
- Bandeira pelo endereço ou cidade do cadastro (Q5).
- Bandeira de estado por check-in, post ou evento sem telemetria.
- Município fora do Sul: o "Onde já rodei" continua com a malha `municipios-sul.json`, sem mudança.

## 3. Dados

### 3.1 Malha mundial (`functions/data/regioes-mundo.json`)

Gerada por um script novo, `scripts/gerar-malha-mundo.mjs`, a partir do Natural Earth 10m:
- `ne_10m_admin_0_countries_bra` (POV Brasil) e `ne_10m_admin_1_states_provinces` (recortado pelo POV `BRA` quando houver conflito).
- Simplificação (Douglas-Peucker, tolerância de cerca de 0,01°, ~1 km) e coordenadas com 4 casas.
- Meta: **≤ 6 MB** no arquivo. Se passar disso, a tolerância sobe fora da América Latina.

Mesmo formato compacto da malha da SPEC 082, um registro por estado:

```ts
type EstadoMalha = [
  codigo: string,   // ISO 3166-2 do Natural Earth (`iso_3166_2`), ex. "BR-SC", "AR-B", "UY-MO"
  pais: string,     // ISO 3166-1 alfa-2, ex. "BR"
  minLng: number, minLat: number, maxLng: number, maxLat: number,
  poligonos: Poligono[],
];
type MalhaMundo = {
  estados: EstadoMalha[];
  nomes: Record<string, string>; // código → nome pt-BR (`name_pt`; se faltar, `name`)
};
```

Cada estado aponta para o seu país, então **o país não precisa de malha própria**: os km do país são a soma dos km dos seus estados. Território de país sem admin-1 no Natural Earth (microestados) entra como um "estado" com o próprio código do país, com `codigo === pais`, e só gera bandeira de país.

Carregamento **preguiçoso**: só na primeira chamada de `recalcularDesbravado` da instância, guardado em memória como já é feito com `carregarMalha()`. Sem impacto no cold start das outras rotas.

Pontos a resolver na geração:
- **Índice de grade** de 1° × 1° (célula → índices dos estados cujo bbox a cruza), gerado junto e gravado no arquivo, para não varrer cerca de 4.500 estados por ponto.
- Dar o mesmo código a estados que o Natural Earth separa em partes com `iso_3166_2` repetido (ilhas).

### 3.2 `usuariosdesbravado/{uid}` (campos novos)

```ts
type Bandeira = {
  codigo: string;        // "BR-SC" (estado) ou "BR" (país)
  km: number;            // km somados ali, 1 casa decimal
  primeiraVezEm: string; // ISO: `iniciadoEm` do rolê mais antigo que passou ali
};

type Desbravado = {
  // ...campos da SPEC 082
  estados: Bandeira[]; // só os com km ≥ 1, ordenados por primeiraVezEm
  paises: Bandeira[];  // idem
};
```

`primeiraVezEm` usa o `iniciadoEm` do rolê. Para isso, `lerTracadosDoUsuario` passa a pedir também `iniciadoEm` e `tracados`.

Docs antigos sem esses campos são lidos como `estados: []` e `paises: []` até o backfill passar.

## 4. Lib pura (BD1, `functions/src/lib/bandeiras.ts`)

```ts
kmPorEstadoDoTracado(segmentos: PontoLatLng[][], malha?: MalhaMundo): Map<string, number>
calcularBandeiras(
  rolês: Array<{segmentos: PontoLatLng[][]; iniciadoEm: string}>,
  malha?: MalhaMundo,
): {estados: Bandeira[]; paises: Bandeira[]}
diferencaBandeiras(antes: Desbravado, depois: Desbravado): BandeiraNova[]
```

- **Segmentos:** se o rolê tem `tracados` (SPEC 088, pausa), cada pedaço é um segmento e os pedaços **nunca são ligados**. Sem `tracados`, o `tracado` inteiro é um segmento só.
- Cada aresta do segmento é adensada como no `adensar()` da SPEC 082 (passo ≤ 1 km). O comprimento de cada sub-aresta vai para o estado onde fica o seu **ponto médio**. Ponto médio fora de qualquer polígono: a sub-aresta é ignorada (Q4, mar).
- Cache do último estado achado, como em `municipiosDoTracado`: pontos seguidos quase sempre caem no mesmo estado.
- `calcularBandeiras` soma os km por estado de todos os rolês e guarda o menor `iniciadoEm` de cada estado. O país recebe a soma dos seus estados e o menor `iniciadoEm` entre eles. Fica só quem tem `km ≥ 1` (Q4).
- Tudo determinístico: rodar duas vezes dá o mesmo resultado.

## 5. API

### 5.1 `recalcularDesbravado` (BD2, `desbravado-servico.ts`)
- Calcula `estados` e `paises` junto com os municípios e grava tudo no mesmo `set`.
- Passa a **devolver também o doc anterior** (lido antes do `set`), para o `POST /telemetria` calcular a diferença. `atualizarDesbravadoSilencioso` continua sem lançar erro e devolve `{antes, depois} | null`.

### 5.2 `POST /telemetria` (BD2)
- Depois de `atualizarDesbravadoSilencioso`, calcula `diferencaBandeiras(antes, depois)` e responde:

```ts
bandeirasNovas: Array<{tipo: "estado" | "pais"; codigo: string; nome: string; pais: string}>
```

- Se o recálculo falhar, `bandeirasNovas: []`. A gravação nunca falha por causa das bandeiras.
- App antigo ignora o campo novo.

### 5.3 Apagar telemetria (BD2)
Já chama o recálculo. As bandeiras que ficarem abaixo de 1 km somem sozinhas. Não há aviso.

### 5.4 `GET /usuarios/:uid` (BD3)
Ganha o campo:

```ts
bandeiras: {
  estados: Array<{codigo: string; nome: string; pais: string; primeiraVezEm: string}>;
  paises: Array<{codigo: string; nome: string; primeiraVezEm: string}>;
}
```

- Os `km` **não saem** na API (Q11).
- Visível para qualquer usuário autenticado que já pode ver o perfil. Perfil bloqueado ou privado segue a mesma regra que já vale para o resto do perfil.
- Doc ausente: `{estados: [], paises: []}`. O cálculo **não** roda na hora aqui, ao contrário do `GET /desbravado`, para não pesar o perfil.
- `GET /desbravado` também passa a devolver `estados` e `paises`, para uso futuro (Q14).

## 6. Front

### 6.1 Seção "Bandeiras" (BD4)
- Componente novo `src/app/(app)/perfil/[uid]/components/FaixaBandeiras.tsx`, abaixo de `FaixaSelos` no `CartaoPiloto`. No próprio perfil, entra no mesmo ponto equivalente, abaixo dos carimbos.
- Duas linhas com rolagem horizontal: **Estados (N)** e **Países (N)**. A linha vazia some. Se as duas estão vazias, vale a Q12.
- Miniatura em 4:3, cerca de 40 × 30 px, com cantos arredondados e borda sutil para bandeiras brancas.
- Ordem pela `primeiraVezEm`, da mais antiga para a mais recente (Q13).
- Ao tocar abre um balão (popover) com o nome e "desde mar/2026" (`Intl`, pt-BR, mês curto + ano). Um toque fora fecha.
- O mesmo componente serve para o próprio perfil e para o de outra pessoa. Só o estado vazio muda (Q12).

### 6.2 Imagens (BD4)
- `src/lib/bandeiras/imagem.ts`: `urlBandeira(codigo)`.
  - País: SVG do `flag-icons` copiado para `public/bandeiras/paises/{xx}.svg`, sem a dependência em tempo de execução, para funcionar offline no app.
  - Estado do Brasil: `public/bandeiras/br/{uf}.svg` (27 arquivos).
  - Outro estado: `null`. O componente desenha um **selo** com a bandeira do país e a sigla ou nome curto da província por cima.
- Créditos e licenças em `public/bandeiras/LICENCAS.md`.

### 6.3 Bandeiras de estados de outros países (futuro)
Basta soltar `public/bandeiras/{pais}/{codigo}.svg` e registrar no mapa de `imagem.ts`. Começar por Argentina, Uruguai, Paraguai e Chile quando houver usuário rodando lá.

### 6.4 Aviso de bandeira nova (BD5)
- Na tela Gravar rolê (`TelaGravarRole.tsx`), depois do salvar: se `bandeirasNovas.length > 0`, mostra um aviso no padrão do `ToastConquista`, com a bandeira e "🎉 Nova bandeira: Santa Catarina!".
- Várias de uma vez: um aviso com até 3 bandeiras lado a lado e o texto "🎉 3 bandeiras novas: Santa Catarina, Paraná e Uruguai". O país novo vem por último no texto.
- Aparece **depois** do aviso de conquista/carimbo, se houver os dois, sem sobrepor.

## 7. Backfill (BD6)
- `scripts/backfill-desbravado.mjs` já recalcula todo mundo do zero. A única mudança é o log mostrar `N estados, M países`.
- Ordem: deploy das functions → dry-run em produção (confere os números de 2 ou 3 usuários conhecidos) → `--executar`.
- Rodar outra vez é seguro (idempotente).
- O backfill não dispara aviso de bandeira nova para ninguém.

## 8. Critérios de aceite

### BD1 — lib
- [ ] Traçado Florianópolis → Curitiba dá `BR-SC` e `BR-PR`, cada um com km aproximados aos reais (±5%), e `BR` como país.
- [ ] Traçado que entra só 300 m em outro estado não dá bandeira dele. Dois rolês de 600 m no mesmo estado dão (soma ≥ 1 km).
- [ ] Dois segmentos de um rolê pausado (SPEC 088) separados por mar não somam km no trecho entre eles.
- [ ] Traçado em Montevidéu dá `UY-MO` e `UY`. Em Buenos Aires dá `AR-C`/`AR-B` e `AR`.
- [ ] Ponto nas Malvinas cai em `AR` (POV Brasil).
- [ ] `primeiraVezEm` é o `iniciadoEm` do rolê mais antigo que passou ali.
- [ ] Calcular duas vezes dá o mesmo resultado.
- [ ] 50 rolês de 300 km cada são calculados em menos de 3 s na função (sem contar a carga da malha).

### BD2 — API de gravação
- [ ] Primeiro rolê numa UF nova: `bandeirasNovas` traz o estado. Se for também o primeiro no país, traz o país.
- [ ] Segundo rolê no mesmo estado: `bandeirasNovas: []`.
- [ ] Apagar o único rolê de um estado tira a bandeira dele.
- [ ] Falha forçada no recálculo: a telemetria salva com 201 e `bandeirasNovas: []`.

### BD3 — perfil na API
- [ ] `GET /usuarios/:uid` traz `bandeiras` sem `km`, na ordem da Q13.
- [ ] Usuário sem doc em `usuariosdesbravado` recebe listas vazias, sem erro.

### BD4 — seção no perfil
- [ ] Perfil com bandeiras mostra as duas linhas com a contagem certa.
- [ ] Tocar abre o nome e "desde mês/ano". Tocar fora fecha.
- [ ] Estado de outro país aparece como selo com a bandeira do país.
- [ ] Próprio perfil sem bandeiras mostra o convite com o botão Gravar rolê. Perfil de outra pessoa sem bandeiras não mostra a seção.
- [ ] Visual conferido no modo escuro e com fonte grande.

### BD5 — aviso de bandeira nova
- [ ] Salvar um rolê com estado novo mostra o aviso. Sem estado novo, não mostra.
- [ ] Com conquista e bandeira no mesmo rolê, os dois avisos aparecem em sequência, sem sobrepor.

### BD6 — backfill
- [ ] Dry-run lista estados e países por usuário sem gravar nada.
- [ ] `--executar` preenche `estados` e `paises` de todos que têm telemetria. Rodar de novo não muda nada.

## 9. Testes e deploy
- Testes unitários da lib (BD1) com traçados reais curtos em fixtures, e testes de rota (BD2, BD3) no padrão de `telemetria.test.ts` e `usuarios.test.ts`.
- **Celular real** (skill `testar-celular`) antes de dizer que está pronto: gravar um rolê curto, salvar e ver o aviso. Depois abrir o próprio perfil e o de outra pessoa.
- Deploy pela skill `subir-main` (functions + front). O front chega sem versão nova na loja (o app carrega pelo `server.url`).
- Rodar o backfill (§7) logo depois do deploy das functions.

## 10. Riscos

| Risco | Mitigação |
|-------|-----------|
| Malha mundial grande deixa o recálculo lento ou estoura memória | Carga preguiçosa, índice de grade, simplificação ≤ 6 MB. Se precisar, subir a memória da função `api` |
| Recalcular todos os rolês a cada salvamento fica caro para quem grava muito | Já acontece com os municípios. Se passar de cerca de 3 s, guardar os km por estado de cada rolê em `rolestelemetria` e só somar |
| Bandeira "falsa" por GPS ruim na divisa | Regra do 1 km somado (Q4) |
| Nomes em pt-BR faltando no Natural Earth | Usar `name` como reserva e ter uma tabela de correções em `gerar-malha-mundo.mjs` |
| Tema sensível de fronteira (Malvinas, Essequibo etc.) | POV Brasil (Q3), documentado no script |

## 11. Pontos a confirmar na implementação
- Tamanho final da malha depois da simplificação e o tempo da carga a frio na função.
- Se o `flag-icons` tem SVG de todos os códigos que aparecerem no admin-0 POV Brasil. Os que faltarem ficam com um selo genérico.
- Onde fica exatamente a faixa de carimbos no próprio perfil (`VisaoPerfil`), para pôr a seção logo abaixo.
