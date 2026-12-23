package br.com.rolemoto.app.telemetria;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * SPEC 095 PF1 — os pontos da gravação, uma linha por ponto, em arquivos de até
 * {@link #PONTOS_POR_PARTE}. Gravar nunca relê o que já foi gravado e nada é
 * descartado até {@link #limpar()}.
 *
 * A parte 0 é o arquivo único das versões antigas: só é lida, para uma gravação
 * que começou antes de atualizar o app. Pontos novos vão da parte 1 em diante.
 */
final class PontosEmPartes {

    static final int PONTOS_POR_PARTE = 2_000;
    private static final int BITS_OFFSET = 32;

    interface ConsumidorLinha {
        void aceitar(String linha);
    }

    private final File pasta;
    private final String base;

    /** Parte que recebe os pontos; 0 = ainda não olhou o disco. */
    private int parteAtual;
    private int pontosNaParte;

    PontosEmPartes(File pasta, String base) {
        this.pasta = pasta;
        this.base = base;
    }

    synchronized void acrescentar(String linha) throws IOException {
        prepararEscrita();
        if (pontosNaParte >= PONTOS_POR_PARTE) {
            parteAtual++;
            pontosNaParte = 0;
        }
        try (FileOutputStream fos = new FileOutputStream(arquivo(parteAtual), true)) {
            fos.write((linha + "\n").getBytes(StandardCharsets.UTF_8));
        }
        pontosNaParte++;
    }

    /** Números das partes existentes, em ordem. */
    synchronized List<Integer> partes() {
        List<Integer> numeros = new ArrayList<>();
        File[] arquivos = pasta.listFiles();
        if (arquivos != null) {
            for (File f : arquivos) {
                int numero = numeroDe(f.getName());
                if (numero >= 0) {
                    numeros.add(numero);
                }
            }
        }
        Collections.sort(numeros);
        return numeros;
    }

    synchronized void lerParte(int parte, ConsumidorLinha consumidor) {
        lerArquivo(parte, 0, consumidor);
    }

    /**
     * Lê as linhas completas depois de {@code cursor} (parte + byte) e devolve o
     * novo cursor, ou -1 se aquele trecho não existe mais (gravação descartada).
     */
    synchronized long lerDesde(long cursor, ConsumidorLinha consumidor) {
        int parte = (int) (cursor >>> BITS_OFFSET);
        long offset = cursor & 0xFFFFFFFFL;
        List<Integer> existentes = partes();
        if (cursor > 0 && !existentes.contains(parte)) {
            return -1;
        }
        long atual = cursor;
        for (int numero : existentes) {
            if (numero < parte) {
                continue;
            }
            long lido = lerArquivo(numero, numero == parte ? offset : 0, consumidor);
            if (lido < 0) {
                return -1;
            }
            atual = ((long) numero << BITS_OFFSET) | lido;
        }
        return atual;
    }

    synchronized void limpar() {
        for (int numero : partes()) {
            //noinspection ResultOfMethodCallIgnored
            arquivo(numero).delete();
        }
        parteAtual = 0;
        pontosNaParte = 0;
    }

    /** Uma vez por processo: continua na última parte, que tem no máximo 2.000 linhas. */
    private void prepararEscrita() throws IOException {
        if (parteAtual > 0) {
            return;
        }
        List<Integer> existentes = partes();
        int ultima = existentes.isEmpty() ? 0 : existentes.get(existentes.size() - 1);
        if (ultima == 0) {
            parteAtual = 1;
            pontosNaParte = 0;
            return;
        }
        byte[] bytes = ler(arquivo(ultima), 0);
        int linhas = 0;
        for (byte b : bytes) {
            if (b == '\n') {
                linhas++;
            }
        }
        boolean cortada = bytes.length > 0 && bytes[bytes.length - 1] != '\n';
        // Processo morto no meio de uma linha: não emenda o ponto novo nela.
        parteAtual = cortada ? ultima + 1 : ultima;
        pontosNaParte = cortada ? 0 : linhas;
    }

    /** Devolve o byte depois da última linha completa, ou -1 se o arquivo encolheu. */
    private long lerArquivo(int parte, long offset, ConsumidorLinha consumidor) {
        File arquivo = arquivo(parte);
        long tamanho = arquivo.length();
        if (tamanho < offset) {
            return -1;
        }
        if (tamanho == offset) {
            return offset;
        }
        byte[] bytes;
        try {
            bytes = ler(arquivo, offset);
        } catch (IOException e) {
            return offset;
        }
        int inicio = 0;
        for (int i = 0; i < bytes.length; i++) {
            if (bytes[i] != '\n') {
                continue;
            }
            String linha = new String(bytes, inicio, i - inicio, StandardCharsets.UTF_8).trim();
            inicio = i + 1;
            if (!linha.isEmpty()) {
                consumidor.aceitar(linha);
            }
        }
        return offset + inicio;
    }

    private static byte[] ler(File arquivo, long offset) throws IOException {
        try (RandomAccessFile raf = new RandomAccessFile(arquivo, "r")) {
            raf.seek(offset);
            ByteArrayOutputStream saida = new ByteArrayOutputStream((int) Math.max(0, raf.length() - offset));
            byte[] pedaco = new byte[64 * 1024];
            int n;
            while ((n = raf.read(pedaco)) > 0) {
                saida.write(pedaco, 0, n);
            }
            return saida.toByteArray();
        }
    }

    private File arquivo(int parte) {
        return new File(pasta, parte == 0 ? base + ".jsonl" : base + "-" + parte + ".jsonl");
    }

    private int numeroDe(String nome) {
        if (nome.equals(base + ".jsonl")) {
            return 0;
        }
        if (!nome.startsWith(base + "-") || !nome.endsWith(".jsonl")) {
            return -1;
        }
        try {
            int numero = Integer.parseInt(nome.substring(base.length() + 1, nome.length() - 6));
            return numero > 0 ? numero : -1;
        } catch (NumberFormatException e) {
            return -1;
        }
    }
}
