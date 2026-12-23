# SPEC 095 — Performance sem migrar a infraestrutura

> **Status:** Código pronto para PF1–PF8 e PF10; PF9 só com a medição; nada publicado (ver seção 9)
> **Autor:** Assistente IA
> **Data:** 2026-12-23
> **Origem:** o Bruno relatou imagens que aparecem de cima para baixo, navegação lenta e demora para gerar imagens de compartilhar. Um amigo relatou trava na gravação após 8 h, com trechos sem internet.
> **Depende de:** SPEC 088 (pausar e retomar), SPEC 094 (compartilhar)
> **Fora daqui:** mudança de região do banco e da API, em [Migração para São Paulo](../migracao-sao-paulo.md)
> **QA:** IDs **PF1**–**PF10**, um PR por ID

---

## 1. Decisões do Bruno

| # | Decisão |
|---|---------|
| Q1 | Prioridade para telemetria, comboio e imagens de rolê, evento e "Onde já rodei" |
| Q2 | Reduzir fotos no envio, criar versões menores (inclusive das antigas) e guardar em cache por 1 ano. Originais intactos |
| Q3 | Servir **só os ícones usados**; ícone novo entra na lista |
| Q4 | Abrir o app com o perfil salvo no celular fica para depois da migração, se ainda for preciso |
| Q5 | Comboio **continua em 12 s**, por causa da bateria |
| Q6 | Reduzir os envios da gravação de 2 s para 12 s, para poupar bateria |
| Q7 | Medir antes e depois de cada entrega |
| Q8 | **Nada nas lojas no fim de 2026** |

## 2. O que foi medido

| Sintoma | Causa | Evidência |
|---|---|---|
| Foto aparece de cima para baixo | Arquivo original em toda tela, sem cache | Capa de rolê até 7,6 MB; telemetria com mediana de 3,8 MB; 827 de 829 arquivos sem cache definido; 37 de 40 fotos da amostra no formato que carrega linha a linha |
| Ícones demoram | Fonte completa de 4 MB, invisível até baixar | `src/app/globals.css` |
| Abertura lenta | O app espera o `/perfil`, que consulta o banco em fila | 275 ms (mediana) e 661 ms (p95), só no servidor |
| Navegação lenta | Checagem extra do navegador (CORS) quase nunca reaproveitada | 396 de 1.000 requisições |
| Imagem de rolê e evento demora | Baixa a capa original, sem cache, só depois do toque | `src/lib/canvas-share.ts` |
| "Onde já rodei" demora | Provável: mapa das cidades e trajetos | Desenhar leva só 0,2 a 0,35 s com processador 6x mais lento; o mapa tem 790 KB comprimido |
| Gravação trava após horas | Arquivo de pontos relido inteiro a cada ponto | Seção 3 |

**Limites:** medições no computador e nos registros do servidor. A trava foi reproduzida em simulação, **ainda não num celular**.

## 3. A trava da gravação longa

O celular guarda um ponto a cada 2 s. Quando o arquivo passa de 1,5 MB, cada ponto novo faz o app reler tudo.

| Tempo gravando | Custo por ponto, no computador |
|---|---|
| Até 6 h | menos de 0,1 ms |
| Após 6h30 | 40 a 50 ms |
| 9 h | 68 ms, regravando o arquivo todo |

- **Android:** a releitura acontece na mesma linha de execução que desenha a tela. Isso explica a trava.
- **iPhone:** os mesmos limites, mas em segundo plano. Espera-se gasto de bateria e perda de pontos, não necessariamente trava.
- **Perda:** acima de 15.000 pontos (8h20 no ritmo máximo), os mais antigos são apagados. Na simulação de 9 h, sumiram os primeiros 40 minutos. Se o app ficou aberto o tempo todo, a cópia em memória pode compensar.

## 4. Detalhe por ID

### PF1 — Arquivo de pontos sem limite que trava (loja)
1. Dividir a gravação em arquivos de até 2.000 pontos. Gravar um ponto nunca relê os anteriores.
2. Nenhum ponto é descartado até o passeio ser salvo ou descartado.
3. No Android, gravar fora da linha de execução da tela, mantendo a ordem.
4. Entregar os pontos ao app em partes ao finalizar.
5. Gravação iniciada na versão antiga continua legível após atualizar.
6. Mesma regra no iPhone.

**Arquivos:** `android/app/src/main/java/br/com/rolemoto/app/telemetria/TelemetriaBufferStore.java`, `android/app/src/main/java/br/com/rolemoto/app/telemetria/TelemetriaBufferPlugin.java`, `ios/App/App/TelemetriaBufferPlugin.swift`, `src/lib/telemetria/telemetria-buffer.ts`

**Aceite:** com 15.000 e 30.000 pontos num Android real, o custo por ponto é o mesmo do início, nenhum ponto some e a tela responde ao toque.

### PF2 — Finalizar nunca fica preso (web)
1. Tempo máximo de 5 s para cada consulta ao servidor ao pausar ou finalizar. Hoje não há limite.
2. Sem resposta, o passeio fecha com os dados do celular.
3. Resposta `503` recebe o mesmo tratamento de falta de rede: "Salvo no celular".
4. A tela mostra que está finalizando.

**Arquivos:** `src/lib/telemetria/telemetria-gps.native.ts`, `src/lib/telemetria/falha-rede.ts`

**Aceite:** com sinal que conecta e não responde, o resumo aparece em até 15 s, com o trajeto completo.

### PF3 — Menos envios e menos bateria
1. **Web:** intervalo de envio de 2 s para 12 s (`minIntervalMs`). O arquivo do celular continua com um ponto a cada 2 s.
2. No Android, esse valor também muda o ritmo do leitor de GPS do plugin. Conferir distância, velocidade máxima, medalhas e comboio antes de publicar.
3. **Loja:** limitar a fila sem internet. Para o comboio só interessa a posição mais recente; o trajeto já está no celular.
4. **Loja, a avaliar:** usar um leitor de GPS no lugar dos dois atuais, só se a medição mostrar ganho e nenhum ponto a menos.

**Arquivos:** `src/lib/telemetria/telemetria-gps.native.ts`, plugin `@capgo/background-geolocation`

**Aceite:** de cerca de 30 para 5 envios por minuto; diferença de distância abaixo de 1% no mesmo trajeto; bateria comparada em 1 h, com a tela apagada, antes e depois.

### PF4 — Fotos menores e com cache (web e servidor)
1. **No envio:** reduzir para no máximo 1.600 px, com a orientação correta, em todas as telas que hoje sobem o original (capas, fachadas, avaliações, telemetria, posts e stories).
2. **Versões:** pequena (320 px, para miniaturas e avatares) e média (960 px, para cards e capas).
3. **Uso:** cada tela pede o tamanho certo. A original só abre no zoom.
4. **Sem a versão menor:** usar a original. Nunca deixar espaço vazio.
5. **Cache:** 1 ano, com nome de arquivo que nunca se repete. O avatar usa hoje um nome fixo e precisa mudar a cada troca.
6. **Antigas:** rotina única que cria as versões dos arquivos existentes, sem alterar os originais, com simulação antes.
7. **Exclusão:** apagar foto ou conta apaga também as versões.
8. **Acesso:** as versões seguem as mesmas regras da original.
9. **Local:** fotos novas e versões num espaço em São Paulo. É um serviço pago e só é criado com autorização.

**Arquivos:** `src/lib/storage.ts`, `src/lib/preparar-foto-perfil.ts`, `src/lib/marketplace/fotos.ts`, `storage.rules`, `cors.json`, nova função de versões

**Aceite:** miniatura até 40 KB e card até 150 KB na maioria das fotos; segunda visita sem baixar de novo; excluir conta não deixa versões.

### PF5 — Foto aparece inteira (web)
1. Um componente único de foto, com espaço reservado e fundo neutro. A imagem surge pronta, com transição curta.
2. Fotos fora da tela só carregam ao se aproximar; a capa do topo tem prioridade.
3. Sem movimento para quem pede menos animação no aparelho.

**Aceite:** nenhuma foto desenhada em partes no 4G; a tela não pula quando a foto chega.

### PF6 — Só os ícones usados (web)
1. Uma lista única dos ícones do app gera uma fonte própria, servida pelo site.
2. Uma checagem **falha** se o código usar um ícone fora da lista.
3. Ícones cujo nome vem de dados, como categorias e medalhas, entram na lista de forma explícita.
4. Sem mudança visual: mesmas formas, pesos, preenchimentos e cores da marca.
5. Os textos (Barlow Condensed e Plus Jakarta Sans) também passam a vir do site.

**Arquivos:** `src/app/globals.css`, nova lista em `src/lib/`, checagem nos testes

**Aceite:** fonte de ícones abaixo de 150 KB; comparação visual nos temas claro e escuro, sem nome de ícone aparecendo como texto.

### PF7 — API com menos espera (servidor)
1. `/perfil`: consultas independentes ao mesmo tempo, com a mesma resposta de hoje.
2. CORS: permitir reaproveitar a checagem por 2 h.
3. Investigar `/eventos` (587 ms) e `/usuarios/sugestoes` (591 ms) e registrar a causa antes de mudar.
4. Comboio: consultas independentes ao mesmo tempo, **sem mudar os 12 s**.

**Arquivos:** `functions/src/routes/perfil.ts`, `functions/src/index.ts`, `functions/src/lib/comboio-servico.ts`

**Aceite:** `/perfil` abaixo de 150 ms na mediana; checagens de CORS abaixo de 15% das requisições; testes de contrato sem mudança.

### PF8 — Imagem de rolê e evento pronta antes (web)
1. Usar a versão média da capa (PF4), com cache.
2. Preparar ao abrir a folha de compartilhar, sem esperar o toque em "Imagem para story".
3. Reaproveitar a imagem pronta enquanto os dados não mudarem.
4. Se a preparação falhar, tentar de novo no toque, com mensagem clara.

**Arquivos:** `src/components/compartilhar/useCompartilhar.ts`, `src/lib/canvas-share.ts`, `src/lib/evento/gerar-imagem-share.ts`

**Aceite:** prévia em até 1 s no 4G; um toque até a prévia e outro para enviar.

### PF9 — "Onde já rodei" mais rápido (web)
1. Medir no celular cada etapa: mapa, trajetos, desenho e envio. **Só depois** mudar.
2. Guardar o mapa das cidades no celular, com versão no nome do arquivo.
3. Avaliar carregar primeiro só os estados necessários.
4. Preparar a imagem quando os dados terminarem de carregar.

**Arquivos:** `src/lib/desbravado/dados.ts`, `src/lib/desbravado/gerar-imagem-share.ts`, `src/app/(app)/mapa/hooks/useDesbravado.ts`

**Aceite:** com o mapa já aberto, prévia em até 1 s; na segunda visita, o mapa não é baixado de novo.

### PF10 — Medir no celular (sem mudança para o usuário)
1. Registrar tempo de abertura, troca de tela, prévia de compartilhar e finalizar passeio.
2. Sem localização, nome, e-mail ou conteúdo.
3. Mesmo roteiro, mesmo aparelho e 4G, antes e depois de cada entrega.

**Meta geral:** tela já visitada na hora; tela nova em até 1 s; prévia em até 1 s.

## 5. Ordem de entrega

| Etapa | IDs | Precisa de loja? |
|---|---|---|
| 1 | PF10, PF2 e PF3 (item 1) | Não |
| 2 | PF7 | Não |
| 3 | PF4 e PF5 | Não |
| 4 | PF6 | Não |
| 5 | PF8 e PF9 | Não |
| 6, em 2027 | **PF1** e PF3 (itens 3 e 4) | **Sim** |

O PF1 é o mais grave, mas depende das lojas. O código e os testes podem ficar prontos antes. A versão do iPhone deve levar junto a correção pendente do push silencioso.

A etapa 2 deve ir ao ar pelo menos uma semana antes da migração, para separar o ganho de cada mudança.

## 6. Testes obrigatórios

- Android real: iniciar, pausar, retomar e finalizar, com tela apagada, modo avião e sinal fraco
- Arquivo preparado com 15.000 e 30.000 pontos
- Atualizar o app **durante** uma gravação iniciada na versão antiga
- iPhone real para PF1 e PF3
- Temas claro e escuro em toda tela alterada
- Envio, troca e exclusão de foto, e exclusão de conta

## 7. Não entra

- Mudar o ritmo do comboio
- Abrir o app com o perfil salvo no celular
- Apagar ou substituir fotos originais
- Mudar banco ou API de região

## 8. Pergunta em aberto

**P1 — Proteção provisória até a versão das lojas?** O site poderia retirar os pontos do arquivo do celular em partes, antes de ele chegar a 1,5 MB, e guardá-los em outro lugar do aparelho. Evitaria a trava sem loja.

- **Risco:** um erro nessa troca pode perder pontos, e ela talvez não rode com a tela apagada, que é o caso mais comum.
- **Recomendação:** testar no Android real e publicar só se nenhum ponto se perder. Até lá, orientar quem fizer passeio com mais de 6 h a finalizar e iniciar outra gravação. **Pausar não resolve**, porque o arquivo continua o mesmo.

## 9. Registro da implementação (2026-12-23)

Nada foi publicado: falta colocar no ar o servidor, as versões das fotos antigas e o site.

| ID | Situação |
|---|---|
| PF1 | Código e testes prontos (Android e iPhone). Só entra com a versão das lojas em 2027. O iPhone ainda não foi compilado |
| PF2 | Pronto. O envio do passeio ao servidor ficou **sem** limite de tempo: ele não reconhece repetição, e desistir no meio poderia duplicar o passeio |
| PF3 | Item 1 pronto (12 s). App antigo, sem o arquivo de pontos, continua em 2 s para não perder distância. Itens 3 e 4 não feitos: a fila sem internet fica dentro do plugin de GPS de terceiros |
| PF4 | Pronto. Ficam de fora as fotos de conversa do marketplace e de relâmpago, privadas e de vida curta |
| PF5 | Pronto (`src/components/fotos/Foto.tsx`) |
| PF6 | Pronto: 247 ícones, fonte de 4 MB para 80 KB. O tamanho padrão de 24 px, que vinha no CSS do Google, fica em `globals.css`. Ícone novo: acrescentar em `src/lib/icones/lista.ts` e rodar `npm run fontes` |
| PF7 | Itens 1, 2 e 4 prontos. Item 3 abaixo |
| PF8 | Pronto. No S23, a prévia levava mais de 9 s: `canvas.toBlob` espera um tempo ocioso que não chega no WebView. Trocado por `src/lib/canvas-para-blob.ts` nos cinco pontos que gravam imagem |
| PF9 | Só o item 1 (medição de mapa, trajetos, desenho e envio). No S23, com um trajeto de 437 km: mapa 0,1 s, trajetos 0,1 s, desenho 0,3 s, imagem na tela em 0,7 s. A demora era o `toBlob` (PF8). Itens 2 a 4 não parecem necessários; falta medir uma conta com muitos trajetos em produção |
| PF10 | Pronto: medidas `rolemoto.*` no Sentry, sem dado pessoal |

### Teste no celular (23/12/2026, S23, Android 17, app de teste com servidor local)

| Situação | Resultado |
|---|---|
| Imagem para story | de mais de 9 s para 0,46 s |
| Encerrar com 30.000 pontos (8h22), depois de o app morrer | 1,7 s; 436,56 km na tela, 436,59 km nos pontos |
| Encerrar com servidor que não responde | 11,4 s (aceite: até 15 s) |
| Encerrar sem internet, salvar quando volta | 1,2 s; enviado ao voltar |
| Pausar e retomar | 0,4 s cada |
| Tela apagada por 55 s | serviço de GPS seguiu ativo; celular parado, sem ponto novo para conferir |

Não testado: andar de moto, bateria, permissão "o tempo todo", atualizar o app durante uma gravação e iPhone.

### PF7 (3): por que `/eventos` e `/usuarios/sugestoes` demoram

- **`/eventos`** (`responderFeed`, em `functions/src/routes/eventos.ts`): cerca de oito consultas ao banco uma depois da outra (futuros e bloqueios, impulsionados, inscrições, avaliados, ao vivo, recorrência, sigilo, cupons). Além disso, faz consultas **por evento** para contar e destacar participantes, com até 200 eventos.
- **`/usuarios/sugestoes`** (`functions/src/lib/carregar-sugestoes.ts`): os amigos em comum são buscados uma pessoa por vez, até dez. Só depois começa a parte de proximidade, e nela os locais esperam os eventos.

Causa lida no código, ainda sem medir quanto cada etapa pesa em produção.

### Ordem para publicar

1. Servidor e regras de acesso às fotos.
2. Versões das fotos antigas: `functions/src/scripts/criar-versoes-fotos.ts` (sem `--aplicar`, só simula).
3. Site. Se for antes, cada foto antiga faz um pedido a mais até a versão existir.
