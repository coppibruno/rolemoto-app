# SPEC 081 — checagens da API (emulador)

Todas passaram.

| # | Checagem | Esperado | Obtido | OK | Obs |
|---|---|---|---|---|---|
| A1 | Ana cria rolê aberto | 201 | 201 | ✅ |  |
| A2 | Ana cria rolê fechado | 201 | 201 | ✅ |  |
| A3 | Ana cria rolê que será cancelado | 201 | 201 | ✅ |  |
| A4 | Ana cria evento aberto | 201 | 201 | ✅ |  |
| A5 | Ana cria evento restrito (fechado) | 201 | 201 | ✅ |  |
| A6 | Ana grava um traçado público | 201 | 201 | ✅ |  |
| A7 | Ana publica uma foto | 201 | 201 | ✅ |  |
| S1 | Beto compartilha o rolê da Ana no story → 201 | 201 | 201 | ✅ |  |
| S2 | De novo (já está no story) → 200 e mesmo storyId | 200 | 200 | ✅ |  |
| S2a | storyId igual ao da primeira vez | verdadeiro | true | ✅ |  |
| S3 | Beto compartilha o evento → 201 | 201 | 201 | ✅ |  |
| S4 | Beto compartilha o traçado → 201 | 201 | 201 | ✅ |  |
| S5 | Rolê inexistente → 404 | 404 | 404 | ✅ | Conteúdo não encontrado |
| S6 | Tipo inválido → 400 | 400 | 400 | ✅ | Conteúdo não encontrado |
| S7 | Foto: POST /posts/:id/story (Beto) → 201 | 201 | 201 | ✅ |  |
| S8 | 5º story do dia (rolê fechado) → 201 | 201 | 201 | ✅ |  |
| S9 | 6º story no dia → 429 | 429 | 429 | ✅ | Você já postou 5 stories no seu perfil hoje |
| S9a | Mensagem do teto | verdadeiro | true | ✅ | Você já postou 5 stories no seu perfil hoje |
| V1 | Caio vê 5 stories do Beto (4 cards + 1 foto) | verdadeiro | true | ✅ | 5 |
| V2 | Rolê fechado: Caio (sem acesso) vê saidaOculta=true e sem o nome do posto | verdadeiro | true | ✅ | {"tipo":"role","id":"Z3poFKNSgdATpIU8mUlL","titulo":"Rolê fechado da Ana","fotoCapaUrl":"http://127.0.0.1:9219/v0/b/rolemoto-bc47f.firebasestorage.app/o/roles%2Fcapas%2FqMBTT77S7rOgkaGUWOuTIaUp2qbn%2Fcapa-rttp.jpg?alt=media&token=c05c1c2d-3252-43ec-bb23-5cfea4b1cc05","dataHora":"2026-12-11T15:00:00.000Z","saidaNome":"Local revelado após a aprovação","destinoNome":"Morretes","saidaOculta":true,"encerrado":false} |
| V3 | Rolê aberto: Caio vê a saída completa | verdadeiro | true | ✅ | {"tipo":"role","id":"mXFSOQBynPoz9kGfwCQ9","titulo":"Serra da Graciosa","fotoCapaUrl":"http://127.0.0.1:9219/v0/b/rolemoto-bc47f.firebasestorage.app/o/roles%2Fcapas%2FqMBTT77S7rOgkaGUWOuTIaUp2qbn%2Fcapa-rttp.jpg?alt=media&token=c05c1c2d-3252-43ec-bb23-5cfea4b1cc05","dataHora":"2026-12-11T11:00:00.000Z","saidaNome":"Posto Graal Barigui","destinoNome":"Morretes","saidaOculta":false,"encerrado":false} |
| V4 | Foto de outra pessoa traz publicacao (Ver publicação) | verdadeiro | true | ✅ |  |
| N1 | Ana recebeu 5 avisos 'compartilhou seu …' (rolê aberto, evento, traçado, foto, rolê fechado) e nenhum duplicado | verdadeiro | true | ✅ | beto_story_rttp compartilhou seu rolê no story | beto_story_rttp compartilhou seu foto no story | beto_story_rttp compartilhou seu traçado no story | beto_story_rttp compartilhou seu evento no story | beto_story_rttp compartilhou seu rolê no story |
| N2 | Texto do aviso do rolê | verdadeiro | true | ✅ |  |
| N3 | O aviso abre o story do Beto | verdadeiro | true | ✅ | /perfil/iObR31v8G3SBqtJHlYqOZQWbRFET?stories=1 |
| N4 | Ana compartilha o próprio rolê → 201 | 201 | 201 | ✅ |  |
| N5 | Autor compartilhando o próprio item não gera aviso | verdadeiro | true | ✅ | 7 → 7 |
| X1 | Beto não tem mais vaga (teto) — Ana publica o rolê que vai cair no story dela | 201 | 201 | ✅ |  |
| X2 | Caio vê 2 stories da Ana antes de cancelar | verdadeiro | true | ✅ | 2 |
| X3 | Ana cancela o rolê | 204 | 204 | ✅ |  |
| X4 | Depois de cancelar a story do rolê é pulada (resta 1) | verdadeiro | true | ✅ | 1 |
| X5 | Resumo (anel verde) conta só as válidas | verdadeiro | true | ✅ | {"storiesAtivas":1} |
