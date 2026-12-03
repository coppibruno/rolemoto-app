package br.com.rolemoto.app.telemetria;

import android.app.ActivityManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.util.List;
import java.util.Locale;
import org.json.JSONObject;

/**
 * SPEC 074 — notificação da gravação de rolê (Android).
 *
 * O FGS de localização continua sendo o do Capgo (wake lock e envio nativo dos
 * pontos). Esta classe só troca a notificação dele, postando no mesmo id, com
 * canal próprio, texto vivo calculado do buffer e as ações Abrir / Parar.
 * Ver docs/specs/074-auditoria-nt1.md.
 */
final class GravacaoNotificacao {

    static final String CANAL_ID = "rolemoto_gravacao_role";
    private static final String CANAL_NOME = "Gravação de rolê";

    static final String ACAO_PARAR = "br.com.rolemoto.app.telemetria.PARAR";
    static final String ACAO_CONFIRMAR = "br.com.rolemoto.app.telemetria.CONFIRMAR_PARAR";
    static final String ACAO_CONTINUAR = "br.com.rolemoto.app.telemetria.CONTINUAR";

    private static final String SERVICO_CAPGO = "com.capgo.capacitor_background_geolocation.BackgroundGeolocationService";
    private static final String PREFS_CAPGO = "CapgoBackgroundGeolocationWatcher";
    /** Valor de BackgroundGeolocationService.NOTIFICATION_ID na 8.x; lido por reflexão quando possível. */
    private static final int ID_NOTIFICACAO_CAPGO_PADRAO = 28351;

    private static final String URL_ABRIR = "https://www.rolemoto.com.br/gravar-role";

    private static final String PREFS = "rolemoto_gravacao_notificacao";
    private static final String K_ATIVO = "ativo";
    private static final String K_INICIADO_EM = "iniciadoEmMs";
    private static final String K_ROLE_ID = "roleId";
    private static final String K_COMPARTILHANDO = "compartilhando";
    private static final String K_PARADA_PENDENTE = "paradaPendente";
    private static final String K_PARADO_EM = "paradoEmMs";
    private static final String K_ORIGEM = "origem";

    static final long INTERVALO_TEXTO_MS = 30_000L;
    private static final long INTERVALO_ESPERA_SERVICO_MS = 1_000L;
    private static final int TENTATIVAS_ESPERA_SERVICO = 20;
    static final long TIMEOUT_CONFIRMACAO_MS = 15_000L;

    // Filtros alinhados com calcular-metricas.ts (aproximação para o texto da notificação).
    private static final double RAIO_TERRA_M = 6_371_000d;
    private static final double ACCURACY_MAX_M = 100d;
    private static final long DELTA_TEMPO_MIN_MS = 1_000L;
    private static final double VELOCIDADE_TETO_MS = 350d / 3.6d;
    private static final long REDE_COM_GPS_MS = 20_000L;

    private static HandlerThread thread;
    private static Handler handler;
    private static Integer idNotificacao;

    // Estado só tocado dentro do handler.
    private static boolean confirmando;
    private static long ultimoTextoMs;
    private static int tentativasServico;
    private static long offsetBuffer;
    private static double distanciaM;
    private static double ultLat = Double.NaN;
    private static double ultLng = Double.NaN;
    private static long ultT;
    private static long ultGpsT;

    private static final Runnable tick = new Runnable() {
        @Override
        public void run() {
            executarTick();
        }
    };

    private static final Runnable voltarAoNormal = new Runnable() {
        @Override
        public void run() {
            if (!confirmando) {
                return;
            }
            confirmando = false;
            postar(contexto, true);
        }
    };

    private static Context contexto;

    private GravacaoNotificacao() {}

    // ---------------------------------------------------------------- API

    static void iniciar(Context context, long iniciadoEmMs) {
        Context app = context.getApplicationContext();
        prefs(app)
            .edit()
            .putBoolean(K_ATIVO, true)
            .putLong(K_INICIADO_EM, iniciadoEmMs > 0 ? iniciadoEmMs : System.currentTimeMillis())
            .remove(K_ROLE_ID)
            .putBoolean(K_COMPARTILHANDO, false)
            .putBoolean(K_PARADA_PENDENTE, false)
            .remove(K_PARADO_EM)
            .remove(K_ORIGEM)
            .apply();
        criarCanal(app);
        executar(app, () -> {
            zerarDistancia();
            confirmando = false;
            ultimoTextoMs = 0;
            tentativasServico = 0;
            handler.removeCallbacks(tick);
            handler.removeCallbacks(voltarAoNormal);
            handler.post(tick);
        });
    }

    /** Volta a atualizar após o WebView ser recriado (ou o processo reiniciado). */
    static void retomar(Context context) {
        Context app = context.getApplicationContext();
        if (!prefs(app).getBoolean(K_ATIVO, false)) {
            return;
        }
        criarCanal(app);
        executar(app, () -> {
            if (confirmando) {
                return;
            }
            tentativasServico = 0;
            handler.removeCallbacks(tick);
            handler.post(tick);
        });
    }

    static void definirContexto(Context context, String roleId, boolean compartilhando) {
        Context app = context.getApplicationContext();
        SharedPreferences.Editor editor = prefs(app).edit().putBoolean(K_COMPARTILHANDO, compartilhando);
        if (roleId == null || roleId.isEmpty()) {
            editor.remove(K_ROLE_ID);
        } else {
            editor.putString(K_ROLE_ID, roleId);
        }
        editor.apply();
        // Sem post imediato: o próximo tick (≤ 30 s) já usa a variante nova.
    }

    /** Fim normal (pela tela) ou rollback: some a notificação e para os ticks. */
    static void encerrar(Context context) {
        Context app = context.getApplicationContext();
        prefs(app).edit().putBoolean(K_ATIVO, false).apply();
        executar(app, () -> {
            handler.removeCallbacks(tick);
            handler.removeCallbacks(voltarAoNormal);
            confirmando = false;
            cancelar(app);
        });
    }

    static void pedirParada(Context context) {
        Context app = context.getApplicationContext();
        if (!prefs(app).getBoolean(K_ATIVO, false)) {
            return;
        }
        executar(app, () -> {
            confirmando = true;
            postar(app, true);
            handler.removeCallbacks(voltarAoNormal);
            handler.postDelayed(voltarAoNormal, TIMEOUT_CONFIRMACAO_MS);
        });
    }

    static void continuar(Context context) {
        Context app = context.getApplicationContext();
        executar(app, () -> {
            handler.removeCallbacks(voltarAoNormal);
            confirmando = false;
            postar(app, true);
        });
    }

    /**
     * "Sim, parar": funciona sem WebView. Para o listener do buffer (os pontos
     * ficam no disco), marca a parada pendente, encerra o FGS do Capgo e avisa
     * a tela se ela estiver viva. O resumo é montado pelo JS (mesmo caminho do
     * botão Parar) na próxima vez que o app abrir.
     */
    static void confirmarParada(Context context) {
        Context app = context.getApplicationContext();
        SharedPreferences p = prefs(app);
        if (!p.getBoolean(K_ATIVO, false)) {
            cancelar(app);
            return;
        }
        long agora = System.currentTimeMillis();
        TelemetriaBufferStore.parar();
        p
            .edit()
            .putBoolean(K_ATIVO, false)
            .putBoolean(K_PARADA_PENDENTE, true)
            .putLong(K_PARADO_EM, agora)
            .putString(K_ORIGEM, "notificacao")
            .commit();
        executar(app, () -> {
            handler.removeCallbacks(tick);
            handler.removeCallbacks(voltarAoNormal);
            confirmando = false;
        });
        pararServicoLocalizacao(app);
        cancelar(app);
        TelemetriaBufferPlugin.emitirParada(agora, "notificacao");
    }

    static boolean ativo(Context context) {
        return prefs(context.getApplicationContext()).getBoolean(K_ATIVO, false);
    }

    /** null quando não há parada pendente. */
    static JSONObject paradaPendente(Context context) {
        SharedPreferences p = prefs(context.getApplicationContext());
        if (!p.getBoolean(K_PARADA_PENDENTE, false)) {
            return null;
        }
        JSONObject obj = new JSONObject();
        try {
            obj.put("paradoEmMs", p.getLong(K_PARADO_EM, System.currentTimeMillis()));
            obj.put("origem", p.getString(K_ORIGEM, "notificacao"));
        } catch (org.json.JSONException ignore) {
            /* sem dados extras */
        }
        return obj;
    }

    static void limparParadaPendente(Context context) {
        prefs(context.getApplicationContext())
            .edit()
            .putBoolean(K_PARADA_PENDENTE, false)
            .remove(K_PARADO_EM)
            .remove(K_ORIGEM)
            .apply();
    }

    static boolean notificacoesPermitidas(Context context) {
        return NotificationManagerCompat.from(context).areNotificationsEnabled();
    }

    // ---------------------------------------------------------------- interno

    private static SharedPreferences prefs(Context app) {
        return app.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static synchronized void executar(Context app, Runnable acao) {
        contexto = app;
        if (handler == null) {
            thread = new HandlerThread("rolemoto-gravacao-notificacao");
            thread.start();
            handler = new Handler(thread.getLooper());
        }
        handler.post(acao);
    }

    private static void criarCanal(Context app) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return;
        }
        NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) {
            return;
        }
        NotificationChannel canal = new NotificationChannel(CANAL_ID, CANAL_NOME, NotificationManager.IMPORTANCE_LOW);
        canal.setDescription("Mostra que o Rolemoto está gravando o seu rolê, com atalho para abrir ou parar.");
        canal.enableLights(false);
        canal.enableVibration(false);
        canal.setSound(null, null);
        canal.setShowBadge(false);
        nm.createNotificationChannel(canal);
    }

    private static void executarTick() {
        Context app = contexto;
        if (app == null || !prefs(app).getBoolean(K_ATIVO, false)) {
            return;
        }
        if (!servicoCapgoRodando(app)) {
            // O FGS ainda está subindo (start) ou já caiu: espera um pouco sem
            // criar notificação solta, depois volta ao ritmo de 30 s.
            tentativasServico++;
            long espera = tentativasServico <= TENTATIVAS_ESPERA_SERVICO ? INTERVALO_ESPERA_SERVICO_MS : INTERVALO_TEXTO_MS;
            handler.postDelayed(tick, espera);
            return;
        }
        tentativasServico = 0;
        if (!confirmando) {
            postar(app, false);
        }
        long desdeUltimo = System.currentTimeMillis() - ultimoTextoMs;
        long proximo = Math.max(1_000L, INTERVALO_TEXTO_MS - Math.max(0L, desdeUltimo));
        handler.removeCallbacks(tick);
        handler.postDelayed(tick, proximo);
    }

    /**
     * @param forcar troca de estado pedida pelo piloto (confirmar / continuar):
     *               não espera os 30 s.
     */
    private static void postar(Context app, boolean forcar) {
        if (app == null || !prefs(app).getBoolean(K_ATIVO, false)) {
            return;
        }
        long agora = System.currentTimeMillis();
        if (!forcar && ultimoTextoMs > 0 && agora - ultimoTextoMs < INTERVALO_TEXTO_MS) {
            return;
        }
        atualizarDistancia(app);
        Notification n = confirmando ? montarConfirmacao(app) : montarNormal(app, agora);
        try {
            NotificationManagerCompat.from(app).notify(idNotificacao(), n);
            ultimoTextoMs = agora;
        } catch (SecurityException ignore) {
            /* POST_NOTIFICATIONS negada: o FGS segue com a notificação do Capgo */
        }
    }

    private static Notification montarNormal(Context app, long agora) {
        SharedPreferences p = prefs(app);
        long inicio = p.getLong(K_INICIADO_EM, agora);
        String titulo = p.getBoolean(K_COMPARTILHANDO, false) || p.getString(K_ROLE_ID, null) != null
            ? "Gravando rolê · compartilhando com o comboio"
            : "Gravando rolê";
        String texto = textoVivo(distanciaM, agora - inicio);
        return base(app)
            .setContentTitle(titulo)
            .setContentText(texto)
            .setTicker("Gravando rolê · " + texto)
            .addAction(0, "Abrir", intentAbrir(app))
            .addAction(0, "Parar", intentAcao(app, ACAO_PARAR, 11))
            .build();
    }

    private static Notification montarConfirmacao(Context app) {
        return base(app)
            .setContentTitle("Parar a gravação?")
            .setContentText("O que já foi gravado fica salvo.")
            .addAction(0, "Sim, parar", intentAcao(app, ACAO_CONFIRMAR, 12))
            .addAction(0, "Continuar", intentAcao(app, ACAO_CONTINUAR, 13))
            .build();
    }

    private static NotificationCompat.Builder base(Context app) {
        return new NotificationCompat.Builder(app, CANAL_ID)
            .setSmallIcon(iconePequeno(app))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setShowWhen(false)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setContentIntent(intentAbrir(app));
    }

    /** "12,4 km · 00:34" (horas:minutos). */
    static String textoVivo(double metros, long decorridoMs) {
        long minutos = Math.max(0L, decorridoMs) / 60_000L;
        String km = String.format(new Locale("pt", "BR"), "%.1f km", Math.max(0d, metros) / 1000d);
        return km + " · " + String.format(Locale.ROOT, "%02d:%02d", minutos / 60L, minutos % 60L);
    }

    private static int iconePequeno(Context app) {
        @SuppressWarnings("DiscouragedApi")
        int id = app.getResources().getIdentifier("ic_stat_gravacao", "drawable", app.getPackageName());
        return id != 0 ? id : app.getApplicationInfo().icon;
    }

    private static PendingIntent intentAbrir(Context app) {
        Intent abrir = new Intent(Intent.ACTION_VIEW, Uri.parse(URL_ABRIR));
        Intent launch = app.getPackageManager().getLaunchIntentForPackage(app.getPackageName());
        if (launch != null && launch.getComponent() != null) {
            abrir.setComponent(launch.getComponent());
        } else {
            abrir.setPackage(app.getPackageName());
        }
        abrir.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(app, 10, abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent intentAcao(Context app, String acao, int requestCode) {
        Intent intent = new Intent(app, GravacaoNotificacaoReceiver.class).setAction(acao);
        return PendingIntent.getBroadcast(app, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void cancelar(Context app) {
        try {
            NotificationManagerCompat.from(app).cancel(idNotificacao());
        } catch (RuntimeException ignore) {
            /* nada a cancelar */
        }
    }

    /** Mesmo id do FGS do Capgo: o notify() troca a notificação do serviço. */
    private static synchronized int idNotificacao() {
        if (idNotificacao == null) {
            int id = ID_NOTIFICACAO_CAPGO_PADRAO;
            try {
                java.lang.reflect.Field campo = Class.forName(SERVICO_CAPGO).getDeclaredField("NOTIFICATION_ID");
                campo.setAccessible(true);
                id = campo.getInt(null);
            } catch (Exception ignore) {
                /* usa o padrão da 8.x */
            }
            idNotificacao = id;
        }
        return idNotificacao;
    }

    @SuppressWarnings("deprecation")
    private static boolean servicoCapgoRodando(Context app) {
        ActivityManager am = (ActivityManager) app.getSystemService(Context.ACTIVITY_SERVICE);
        if (am == null) {
            return true;
        }
        try {
            List<ActivityManager.RunningServiceInfo> servicos = am.getRunningServices(Integer.MAX_VALUE);
            if (servicos == null) {
                return true;
            }
            for (ActivityManager.RunningServiceInfo info : servicos) {
                if (info.service != null && SERVICO_CAPGO.equals(info.service.getClassName()) && info.foreground) {
                    return true;
                }
            }
            return false;
        } catch (RuntimeException e) {
            return true;
        }
    }

    /**
     * Com WebView viva, encerra pelo próprio plugin (desfaz o bind). Sem ela, o
     * serviço não tem bind e o stopService basta. Os prefs do Capgo são limpos
     * para um restart "sticky" não retomar a gravação.
     */
    private static void pararServicoLocalizacao(Context app) {
        TelemetriaBufferPlugin.pararBackgroundGeolocation();
        try {
            app.stopService(new Intent().setComponent(new ComponentName(app, SERVICO_CAPGO)));
        } catch (RuntimeException ignore) {
            /* serviço já parado */
        }
        app.getSharedPreferences(PREFS_CAPGO, Context.MODE_PRIVATE).edit().clear().apply();
    }

    // ---------------------------------------------------------------- distância

    private static void zerarDistancia() {
        offsetBuffer = 0;
        distanciaM = 0;
        ultLat = Double.NaN;
        ultLng = Double.NaN;
        ultT = 0;
        ultGpsT = 0;
    }

    /** Lê só as linhas novas do buffer e soma por haversine. */
    private static void atualizarDistancia(Context app) {
        long novo = TelemetriaBufferStore.lerDesde(app, offsetBuffer, GravacaoNotificacao::aplicarPonto);
        if (novo < 0) {
            // Arquivo encolheu (compactação ou limpeza): recalcula do zero.
            zerarDistancia();
            novo = TelemetriaBufferStore.lerDesde(app, 0, GravacaoNotificacao::aplicarPonto);
        }
        offsetBuffer = Math.max(0, novo);
    }

    private static void aplicarPonto(JSONObject ponto) {
        double lat = ponto.optDouble("lat", Double.NaN);
        double lng = ponto.optDouble("lng", Double.NaN);
        long t = ponto.optLong("t", 0L);
        if (Double.isNaN(lat) || Double.isNaN(lng) || t <= 0) {
            return;
        }
        if (!ponto.isNull("accuracy") && ponto.optDouble("accuracy", 0d) > ACCURACY_MAX_M) {
            return;
        }
        boolean rede = "network".equals(ponto.optString("provider", ""));
        if (rede && ultGpsT > 0 && t - ultGpsT < REDE_COM_GPS_MS) {
            return;
        }
        if (!rede) {
            ultGpsT = t;
        }
        if (Double.isNaN(ultLat)) {
            ultLat = lat;
            ultLng = lng;
            ultT = t;
            return;
        }
        long dt = t - ultT;
        if (dt < DELTA_TEMPO_MIN_MS) {
            return;
        }
        double d = haversine(ultLat, ultLng, lat, lng);
        if (d / (dt / 1000d) > VELOCIDADE_TETO_MS) {
            return;
        }
        distanciaM += d;
        ultLat = lat;
        ultLng = lng;
        ultT = t;
    }

    static double haversine(double lat1, double lng1, double lat2, double lng2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 2 * RAIO_TERRA_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}
