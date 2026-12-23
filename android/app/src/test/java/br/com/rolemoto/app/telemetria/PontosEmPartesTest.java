package br.com.rolemoto.app.telemetria;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

/** SPEC 095 PF1. */
public class PontosEmPartesTest {

    private static final String BASE = "buffer";

    @Rule
    public TemporaryFolder pasta = new TemporaryFolder();

    private PontosEmPartes pontos;

    @Before
    public void preparar() {
        pontos = novo();
    }

    /** Como o processo voltando depois de morrer. */
    private PontosEmPartes novo() {
        return new PontosEmPartes(pasta.getRoot(), BASE);
    }

    private void gravar(PontosEmPartes destino, int de, int ate) throws IOException {
        for (int i = de; i < ate; i++) {
            destino.acrescentar("p" + i);
        }
    }

    private List<String> tudo(PontosEmPartes origem) {
        List<String> linhas = new ArrayList<>();
        for (int parte : origem.partes()) {
            origem.lerParte(parte, linhas::add);
        }
        return linhas;
    }

    private void conferir(List<String> linhas, int total) {
        assertEquals(total, linhas.size());
        for (int i = 0; i < total; i++) {
            assertEquals("p" + i, linhas.get(i));
        }
    }

    private void escreverCru(String nome, String texto) throws IOException {
        try (FileOutputStream fos = new FileOutputStream(new File(pasta.getRoot(), nome), true)) {
            fos.write(texto.getBytes(StandardCharsets.UTF_8));
        }
    }

    @Test
    public void trintaMilPontosSemPerderNenhumEEmPartesDeDoisMil() throws IOException {
        gravar(pontos, 0, 30_000);
        assertEquals(15, pontos.partes().size());
        for (int parte : pontos.partes()) {
            List<String> linhas = new ArrayList<>();
            pontos.lerParte(parte, linhas::add);
            assertTrue(linhas.size() <= PontosEmPartes.PONTOS_POR_PARTE);
        }
        conferir(tudo(pontos), 30_000);
    }

    @Test
    public void gravacaoIniciadaNaVersaoAntigaContinuaLegivel() throws IOException {
        StringBuilder antigo = new StringBuilder();
        for (int i = 0; i < 5_000; i++) {
            antigo.append("p").append(i).append('\n');
        }
        escreverCru(BASE + ".jsonl", antigo.toString());
        long tamanhoAntigo = new File(pasta.getRoot(), BASE + ".jsonl").length();
        gravar(pontos, 5_000, 7_500);
        conferir(tudo(pontos), 7_500);
        assertEquals(tamanhoAntigo, new File(pasta.getRoot(), BASE + ".jsonl").length());
    }

    @Test
    public void processoQueMorreContinuaDeOndeParou() throws IOException {
        gravar(pontos, 0, 3_999);
        PontosEmPartes depois = novo();
        gravar(depois, 3_999, 4_001);
        assertEquals(3, depois.partes().size());
        conferir(tudo(depois), 4_001);
    }

    @Test
    public void linhaCortadaNaoEstragaOPontoSeguinte() throws IOException {
        gravar(pontos, 0, 3);
        escreverCru(BASE + "-1.jsonl", "p3-cort");
        PontosEmPartes depois = novo();
        gravar(depois, 3, 5);
        conferir(tudo(depois), 5);
    }

    @Test
    public void cursorLeSoOsPontosNovosMesmoTrocandoDeParte() throws IOException {
        List<String> lidos = new ArrayList<>();
        long cursor = pontos.lerDesde(0, lidos::add);
        assertEquals(0, cursor);
        gravar(pontos, 0, 1_999);
        cursor = pontos.lerDesde(cursor, lidos::add);
        gravar(pontos, 1_999, 6_100);
        cursor = pontos.lerDesde(cursor, lidos::add);
        long parado = pontos.lerDesde(cursor, lidos::add);
        assertEquals(cursor, parado);
        conferir(lidos, 6_100);
    }

    @Test
    public void limparApagaTudoEOCursorAntigoAvisa() throws IOException {
        escreverCru(BASE + ".jsonl", "x\n");
        gravar(pontos, 0, 4_500);
        long cursor = pontos.lerDesde(0, (linha) -> {});
        pontos.limpar();
        assertTrue(pontos.partes().isEmpty());
        assertEquals(-1, pontos.lerDesde(cursor, (linha) -> {}));
        gravar(pontos, 0, 2);
        conferir(tudo(pontos), 2);
    }

    /** O custo não cresce: os últimos 2.000 pontos custam o mesmo que os primeiros. */
    @Test
    public void custoPorPontoNaoCresce() throws IOException {
        gravar(pontos, 0, 2_000); // aquece
        long inicio = medir(2_000);
        gravar(pontos, 0, 26_000);
        long fim = medir(2_000);
        assertTrue("início " + inicio + " ns, fim " + fim + " ns", fim < inicio * 4);
    }

    private long medir(int quantos) throws IOException {
        long t = System.nanoTime();
        gravar(pontos, 0, quantos);
        return System.nanoTime() - t;
    }
}
