# SPEC 093 — Ajustes da auditoria por persona (severidade baixa)

> **Status:** Proposta
> **Autor:** Assistente IA
> **Data:** 2026-12-18
> **Origem:** auditoria de usabilidade por persona. Relatórios em `docs/ux-personas/relatorios/` (`00-backlog-ajustes.md` e `01` a `05`). Esta SPEC cobre os itens de **severidade baixa**, com as decisões do Bruno de 2026-12-18.
> **Depende de:** SPEC 091 (alta), SPEC 092 (média), SPEC 078 (motoclube), SPEC 083 (rolê relâmpago)
> **Altera:** SPEC 092, AM10 e AM11 (o menu central e o Perfil passam a seguir esta SPEC)
> **QA:** IDs **AB1**–**AB9**, um PR por ID

---

## 1. Decisões

| # | Decisão |
|---|---------|
| Q1 | **Líder de clube sempre passa a liderança antes de sair.** Se for o único membro, pode excluir o clube. O código **já faz isso**: `decidirSaida` (`motoclube.ts:419-433`) recusa a saída do líder com mais de 1 membro e arquiva o clube quando ele é o único. Nada a mudar nessa regra |
| Q2 | **O botão central deixa de ser "+" e vira "Atalhos"**: um menu de atalhos do app, não só de coisas a adicionar. Ele é dividido por intenção, e o rolê relâmpago e o Marketplace entram nele |
| Q3 | **Destaque para local e serviço (M5) fica fora.** A ideia futura é um esquema de **campanha**, nos moldes do Facebook Business: anúncio entre stories, feed e outros espaços. Será uma SPEC própria, não um destaque de card |
| Q4 | **D6: só o aviso** "aparece para quem te segue". Sem opção de esconder do feed |
| Q5 | **Motoclube continua só por convite do líder.** A exclusividade é a única diferença entre grupo e clube; "pedir para entrar" tiraria o sentido de ter os dois. O pedido de entrada (D9) está descartado |
| Q7 | **Grupo fica em "Sair de moto"** no menu Atalhos |
| Q9 | **Tela Conquistas própria no Perfil**, no lugar da seção "Minha estrada" inteira. Junta Bandeiras, Onde já rodei, Conquistas e Trechos com Ranking. **Rotas e passeios gravados não entram:** ficam em Agenda › Gravados, para não repetir o que a Agenda já mostra |
| Q8 | **Explorar: os três ajustes de rótulo e tamanho (AB9) entram.** A estrutura continua como está |
| Q6 | Teste no **celular real** (skill `testar-celular`) antes de dar como pronto. Sobe para a main só quando o Bruno pedir |

---

## 2. Recorte

### 2.1 O que entra

| ID | Item do backlog | Resumo |
|----|-----------------|--------|
| AB1 | B17 | Cadastro não abre preenchido com credenciais de outra conta |
| AB2 | B18 | Formulário de oferta: campo obrigatório claro e botão MAPA fora do caminho |
| AB3 | B19 | Convite inválido leva ao cadastro |
| AB4 | B20 | Criador mantém o controle; clube arquivado cancela eventos futuros |
| AB5 | N3, N5 | Botão central "Atalhos", dividido por intenção, com relâmpago e Marketplace |
| AB6 | K10 | Campos obrigatórios marcados antes de salvar |
| AB7 | D6 | Aviso "aparece para quem te segue" |
| AB8 | D7 | Estados vazios que ensinam |
| AB9 | D8 | Rótulos e tamanho dos cards no Explorar |
| AB10 | D9 | Tela Conquistas no Perfil |

### 2.2 O que não entra

| Item | Motivo |
|------|--------|
| M5 Destaque para local e serviço | Q3. Vai virar SPEC de campanhas |
| D9 pedir para entrar no motoclube | Q5 |
| D9 "Minha estrada" completa, com Rotas | Redundante com a Agenda (Q9). Entra só a tela Conquistas (AB10) |
| Opção de esconder inscrição do feed | Q4 |

---

## 3. Detalhe por ID

### AB1 — Cadastro sem credenciais salvas (B17)
**Hoje:** o cadastro abre com e-mail e senha salvos de outra conta ("Salvar senha neste aparelho", `src/lib/credenciais-login.ts`). Quem divide o celular ou cria uma segunda conta precisa apagar os campos, e pode criar a conta nova com a senha antiga.

**Regra:**
1. As credenciais salvas só preenchem a tela de **entrar**. O cadastro e o "definir senha" nunca usam.
2. Campos de senha do cadastro com `autocomplete="new-password"`, para o gerenciador do aparelho não sugerir a antiga.
3. Ao concluir um cadastro novo, apagar as credenciais salvas da conta anterior.

**Arquivos:** `src/lib/credenciais-login.ts`, `useLoginForm.ts`, `FormularioLogin.tsx`, `FormularioDefinirSenha.tsx`, `OpcoesSalvarSenha.tsx`.

### AB2 — Formulário de oferta (B18)
1. O exemplo do campo "Regra" vira placeholder cinza. O rótulo leva asterisco de obrigatório.
2. O erro diz "A regra é obrigatória" (e "até 280 caracteres" só quando passar do limite), junto ao campo.
3. O botão flutuante MAPA não aparece em telas de formulário, para não cobrir "Publicar oferta".

**Arquivos:** `TelaFormularioOferta.tsx`, o componente do botão flutuante do Mapa.

### AB3 — Convite inválido leva ao cadastro (B19)
**Hoje:** `/i/[codigo]` com código inexistente mostra "Este link não existe" e um botão "Conhecer o Rolê Moto" que leva ao `/login` (`TelaAfiliado.tsx:45-52`).

**Regra:** dois botões, **Criar minha conta** (cadastro) e **Já tenho conta** (entrar). A mensagem fica, sem tom de erro: "Este convite não existe, mas você pode entrar mesmo assim."

**Arquivo:** `src/app/(publico)/i/[codigo]/components/TelaAfiliado.tsx`.

### AB4 — Perder o papel e clube arquivado (B20)
**Regra:**
1. **O criador sempre gerencia o evento que criou**, mesmo sem a permissão `criarEvento` hoje. Pode editar, cancelar e ver o painel. Sem a permissão, não cria novos. Hoje `podeGerenciarEvento` exige a permissão no evento sem clube (`permissao-evento.ts:78-92`).
2. **Evento de clube:** quem gerencia é o líder atual (`clube.liderId`). Com a regra de transferir antes de sair (Q1), o evento passa para o novo líder sem ação extra.
3. **Clube arquivado** (o único membro excluiu): hoje `clubeAtivo` devolve nulo e só o admin gerencia os eventos, que ficam órfãos. Ao arquivar, os **eventos futuros do clube são cancelados com aviso aos inscritos**, usando o "Cancelar evento" da SPEC 092 (AM7). Os passados ficam.
4. **Fotógrafo** remove os próprios álbuns mesmo sem o papel (já está na SPEC 091, AP4, item 6).
5. **Evento com mais de 60 dias:** o bloco de álbum mostra "Álbuns podem ser publicados até 60 dias depois do evento" para quem tem o papel, em vez de sumir (`BlocoAlbumEvento.tsx:31-42`).
6. O rótulo "Sou o último membro" no clube deixa claro que sair **exclui o clube**: "Você é o último membro. Sair exclui o clube e cancela os eventos futuros."

**Arquivos:** `functions/src/lib/permissao-evento.ts:78-92`, `eventos.ts:420-423`, `motoclubes.ts:820-835` (arquivar), `BlocoAlbumEvento.tsx`.

### AB5 — Botão central "Atalhos" (N3, N5)
**Hoje:** o botão central é um **+** (rota `/criar-role`, rótulo e `aria-label` "Incluir") que abre uma lista única. A lista mistura criar, gravar e ferramentas de admin. O relâmpago só existe no Mapa. O Marketplace, quando liberado, **troca de lugar com Meus Rolês** no menu inferior (`MenuInferior.tsx`).

**Decisão do Bruno:** o + remete a "adicionar algo novo", mas o menu tem atalhos do app. Por isso o botão deixa de ser um + e o **Marketplace entra nele**, sem tomar o lugar da Agenda.

**Regra:**
1. **Botão central:** ícone de grade (`apps`) no lugar do `add`, rótulo e `aria-label` **Atalhos**. A rota de destaque deixa de ser `/criar-role` (`useItemMenuAtivo.ts`).
2. **Menu inferior fixo:** Início · Explorar · **Atalhos** · Agenda · Perfil, para todo mundo. O Marketplace nunca mais substitui a Agenda, e some a regra "Perfil fica ativo quando Meus Rolês está ativo".
3. O menu de Atalhos tem esta estrutura:

| Bloco | Itens | Quem vê |
|-------|-------|---------|
| *(topo, sem título)* | **Marketplace** (abre `/marketplace`) | Só com o Marketplace liberado |
| **Postar** | Foto · Story · Vender um item | Todos (Vender só com Marketplace liberado) |
| **Sair de moto** | Organizar rolê · Gravar meu rolê · Rolê relâmpago · Grupo | Todos |
| **Publicar** | Publicar álbum · Evento · Encontro semanal · Local · Serviço · Motoclube | Cada item, só com a permissão |
| **Administração** | Conquistas · Métricas · Motoclubes · Fila do Marketplace · Afiliados · Localização ao vivo · Organizadores | Só admin |

4. **Foto:** abre `/perfil/fotos/nova`.
5. **Story:** abre o Início já com a câmera do story, por um parâmetro novo na rota. Hoje só o carrossel do Início cria story (`carrossel.novaFoto`).
6. **Encontro semanal:** abre `/criar-evento` com "Toda semana" já ligado, por um parâmetro novo. Hoje o interruptor fica no meio do formulário.
7. **Relâmpago:** abre `/mapa` com o sheet de criação aberto (`SheetCriarRelampago`). A regra não muda: conta com pelo menos 24 h (`relampago.ts:19`). Conta nova vê o item desabilitado, com o motivo.
8. **Publicar** some inteiro para quem não tem nenhum papel. Quem está pendente vê os itens que pediu desabilitados, com "aguardando aprovação" (SPEC 091, AP5).
9. **Evento** continua aparecendo para o líder de clube, como hoje. **Local** deixa de dizer "Pontos cadastrados" e passa a "Local" (café, posto, restaurante…). **Motoclube** fica em **Publicar**, porque exige `criarMotoclube`.
10. **Grupo** fica em **Sair de moto** (Q7).
11. **Administração:** todos os atalhos de admin ficam só aqui. Saem do Perfil os links repetidos: Afiliados, Localização ao vivo, Motoclubes (admin), Organizadores e Fila do Marketplace (hoje em `VisaoPerfil.tsx`).
12. O nome do botão aparece também nas telas de ajuda, no tour e nos textos do app que dizem "toque em +". Todos passam a dizer "toque em Atalhos".
13. O rótulo ⚡ do Mapa continua ganhando "Relâmpago" (SPEC 092, AM10).

**Arquivos:** `src/components/menu-inferior/itens-menu.ts`, `itens-menu-incluir.ts`, `MenuInferior.tsx`, `BotaoIncluir.tsx`, `MenuIncluir.tsx`, `useItemMenuAtivo.ts`, `SheetCriarRelampago.tsx`, `functions/src/lib/relampago.ts:19`, `VisaoPerfil.tsx`, `CarrosselStories.tsx`, `FormularioCriarEvento.tsx`.

### AB6 — Campos obrigatórios marcados (K10)
- Asterisco nos rótulos obrigatórios dos formulários de **serviço, local e oferta**.
- Erro junto ao campo e rolagem até o primeiro erro ao tocar em Salvar.
- Texto padrão: "Escolha a categoria", "Informe o nome", em vez de erro genérico.
**Arquivos:** `criar-servico/`, `criar-local/`, `TelaFormularioOferta.tsx`.

### AB7 — Aviso "aparece para quem te segue" (D6)
- Ao entrar num rolê ou se inscrever num evento, texto curto na confirmação: "Isso aparece para quem te segue."
- Só o aviso (Q4). Sem opção de esconder.
**Arquivos:** `roles/[id]/participar/constants.ts`, folha "Inscrição confirmada" do evento.

### AB8 — Estados vazios que ensinam (D7)

| Tela | Texto | Botão |
|------|-------|-------|
| Mensagens | "Você ainda não tem conversas." | **Encontrar pilotos** |
| Notificações | "Tudo em dia por aqui." | **Ver rolês** |
| Conquistas | "Suas conquistas aparecem conforme você roda." | **Gravar meu primeiro rolê** |
| Agenda | "Você ainda não tem rolês marcados." | **Ver rolês** (já na SPEC 091, AP9) |

**Arquivos:** `mensagens/components/TelaMensagens.tsx`, a tela de notificações, a de conquistas.

### AB9 — Explorar: rótulos e cards (D8)
O Bruno pediu para manter o Explorar como está (D2 descartado). Estes ajustes **não mudam a estrutura**, só rótulos e tamanho:
1. Aba **Fotos** passa a **Álbuns de eventos**. O link "É fotógrafo? Peça acesso" fica na aba.
2. Chip visível do filtro de data ativo, com **Limpar**, para o piloto saber que a lista foi filtrada em outra aba.
3. Card de rolê mais baixo, para caber 2 ou 3 por tela.
Confirmado pelo Bruno (Q8).
**Arquivos:** `feed/constants.ts:36-72`, `ListaFotos.tsx:47-57`, `RoleCard`, `TelaFeed.tsx`.


### AB10 — Tela Conquistas (D9)
**Hoje:** o piloto acha "o que já rodei" em quatro lugares:
- **Bandeiras** (estados e países): faixa no Perfil (`FaixaBandeiras.tsx`, SPEC 090).
- **Conquistas** (pinos e trechos ganhos): faixa no Perfil, com um botão pequeno **Ranking** (`FaixaConquistas.tsx`).
- **Trechos e ranking:** `/ranking` (lista "Para fazer") e `/ranking/[id]` (placar).
- **Onde já rodei:** placar fixo embaixo no Mapa (`PlacarDesbravado.tsx`): cidades, km e estados.

**Atenção:** a rota `/conquistas` já existe e é **tela de admin** (`GuardaAdmin`, cadastro de conquistas). A tela do piloto **não pode usar esse caminho**.

**Regra:**
1. Rota nova **`/perfil/conquistas`**, tela "Conquistas", aberta por um botão **Ver conquistas** no próprio Perfil, no lugar do botão pequeno "Ranking".
2. A tela tem quatro blocos, nesta ordem:

| Bloco | Conteúdo | Origem |
|-------|----------|--------|
| **Bandeiras** | Estados e países, com a data da 1ª vez, e o convite para gravar quando vazio | `FaixaBandeiras` (SPEC 090) |
| **Onde já rodei** | Cidades, km e estados, com **Ver no mapa** (abre o Mapa já nesse filtro) e Compartilhar | `PlacarDesbravado`, `useDesbravado` |
| **Conquistas** | Pinos e trechos que a pessoa ganhou, com tempo e velocidade | `FaixaConquistas` |
| **Trechos para fazer** | Lista "Para fazer" com acesso ao placar de cada trecho | `/ranking` (`TelaRanking`) |

3. **Ranking continua só entre seguidos**, por decisão da SPEC 092 (Q10). A tela não muda essa regra.
4. O Perfil público (`/perfil/[uid]`) **não muda**: as faixas de Bandeiras e Conquistas continuam lá como prévia. Toque na faixa do próprio perfil leva à tela nova.
5. **Fora da tela:** Rotas e passeios gravados ficam em Agenda › Gravados (Q9).
6. `/ranking` continua existindo e abre pela tela nova. O item do menu inferior que marca "Perfil" como ativo dentro de `/ranking` (`useItemMenuAtivo.ts:42`) passa a valer também para `/perfil/conquistas`.
7. Estados vazios que ensinam (AB8): cada bloco vazio diz como ganhar o primeiro item, com o botão **Gravar meu primeiro rolê**.

**Arquivos:** nova `src/app/(app)/perfil/conquistas/`, `FaixaConquistas.tsx`, `FaixaBandeiras.tsx`, `TelaRanking.tsx`, `PlacarDesbravado.tsx`, `useDesbravado.ts`, `useItemMenuAtivo.ts`, `VisaoPerfil.tsx`.

---


## 4. Ordem de entrega sugerida
1. **Correções pequenas:** AB1, AB2, AB3, AB6, AB7, AB8
2. **Eventos e clube:** AB4 (depende do "Cancelar evento", SPEC 092 AM7)
3. **Menu:** AB5, junto com a Agenda (SPEC 091, AP9) e o Perfil (SPEC 092, AM11), porque o menu inferior e o Perfil mudam para todos ao mesmo tempo
4. **Explorar:** AB9
5. **Perfil:** AB10 (depois do AB8, que traz os estados vazios)

**Relacionada:** SPEC 094 padroniza o compartilhar de rolê, evento, local e serviço.

## 5. Perguntas em aberto

Nenhuma. Todas as perguntas da primeira versão foram respondidas pelo Bruno e estão registradas em Q1 a Q9.
