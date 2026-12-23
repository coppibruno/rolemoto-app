package br.com.rolemoto.app.telemetria;

import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import com.getcapacitor.Bridge;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginHandle;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.PluginResult;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "TelemetriaBuffer")
public class TelemetriaBufferPlugin extends Plugin {

    private static final String PLUGIN_CAPGO = "BackgroundGeolocation";

    /** Instância viva (WebView aberta), para eventos e para parar o Capgo pelo bridge. */
    private static volatile TelemetriaBufferPlugin instancia;

    @Override
    public void load() {
        super.load();
        instancia = this;
    }

    @Override
    protected void handleOnDestroy() {
        if (instancia == this) {
            instancia = null;
        }
        super.handleOnDestroy();
    }

    @PluginMethod
    public void iniciar(PluginCall call) {
        TelemetriaBufferStore.iniciarNovaSessao(getContext());
        Long iniciadoEmMs = call.getLong("iniciadoEmMs", 0L);
        GravacaoNotificacao.iniciar(getContext(), iniciadoEmMs == null ? 0L : iniciadoEmMs);
        call.resolve();
    }

    @PluginMethod
    public void garantir(PluginCall call) {
        // Parada pela notificação ainda não processada: não volta a gravar.
        if (GravacaoNotificacao.paradaPendente(getContext()) == null) {
            // SPEC 088: pausado, o GPS fica desligado; só volta a notificação.
            if (!GravacaoNotificacao.pausado(getContext())) {
                TelemetriaBufferStore.garantirListener(getContext());
            }
            GravacaoNotificacao.retomar(getContext());
        }
        call.resolve();
    }

    @PluginMethod
    public void parar(PluginCall call) {
        TelemetriaBufferStore.parar();
        GravacaoNotificacao.encerrar(getContext());
        call.resolve();
    }

    // ------------------------------------------------ SPEC 074 (notificação)

    /** Some a notificação antes do BackgroundGeolocation.stop (evita repost solto). */
    @PluginMethod
    public void encerrarNotificacao(PluginCall call) {
        GravacaoNotificacao.encerrar(getContext());
        call.resolve();
    }

    /** SPEC 072: vínculo com rolê / compartilhamento com o comboio. */
    @PluginMethod
    public void definirContextoGravacao(PluginCall call) {
        String roleId = call.getString("roleId", null);
        Boolean compartilhando = call.getBoolean("compartilhando", false);
        GravacaoNotificacao.definirContexto(getContext(), roleId, compartilhando != null && compartilhando);
        call.resolve();
    }

    @PluginMethod
    public void paradaPendente(PluginCall call) {
        JSObject ret = new JSObject();
        JSONObject parada = GravacaoNotificacao.paradaPendente(getContext());
        ret.put("parada", parada != null);
        if (parada != null) {
            ret.put("paradoEmMs", parada.optLong("paradoEmMs"));
            ret.put("origem", parada.optString("origem", "notificacao"));
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void limparParadaPendente(PluginCall call) {
        GravacaoNotificacao.limparParadaPendente(getContext());
        call.resolve();
    }

    // ------------------------------------------------ SPEC 088 (pausa)

    /** Pausa pela tela: o JS já parou o Capgo; aqui para o buffer e troca a notificação. */
    @PluginMethod
    public void pausar(PluginCall call) {
        Long emMs = call.getLong("emMs", 0L);
        Long lembreteMs = call.getLong("lembreteMs", 0L);
        GravacaoNotificacao.pausar(
            getContext(),
            emMs == null ? 0L : emMs,
            lembreteMs == null ? 0L : lembreteMs,
            false
        );
        call.resolve();
    }

    @PluginMethod
    public void retomar(PluginCall call) {
        Long emMs = call.getLong("emMs", 0L);
        GravacaoNotificacao.retomarGravacao(getContext(), emMs == null ? 0L : emMs);
        call.resolve();
    }

    /** Pausa feita pela notificação ainda não aplicada pelo JS. */
    @PluginMethod
    public void pausaPendente(PluginCall call) {
        JSObject ret = new JSObject();
        JSONObject pausa = GravacaoNotificacao.pausaPendente(getContext());
        ret.put("pausa", pausa != null);
        if (pausa != null) {
            ret.put("pausadoEmMs", pausa.optLong("pausadoEmMs"));
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void limparPausaPendente(PluginCall call) {
        GravacaoNotificacao.limparPausaPendente(getContext());
        call.resolve();
    }

    /** Chamado pelo receiver em "Pausar". Retido até a tela ouvir. */
    static void emitirPausa(long pausadoEmMs) {
        TelemetriaBufferPlugin plugin = instancia;
        if (plugin == null) {
            return;
        }
        JSObject data = new JSObject();
        data.put("pausadoEmMs", pausadoEmMs);
        plugin.notifyListeners("telemetriaPausa", data, true);
    }

    @PluginMethod
    public void statusNotificacoes(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("permitidas", GravacaoNotificacao.notificacoesPermitidas(getContext()));
        call.resolve(ret);
    }

    /** Chamado pelo receiver em "Sim, parar". Retido até a tela ouvir. */
    static void emitirParada(long paradoEmMs, String origem) {
        TelemetriaBufferPlugin plugin = instancia;
        if (plugin == null) {
            return;
        }
        JSObject data = new JSObject();
        data.put("origem", origem);
        data.put("paradoEmMs", paradoEmMs);
        plugin.notifyListeners("telemetriaParada", data, true);
    }

    /**
     * Encerra o watcher do Capgo pelo próprio plugin (desfaz o bind com a
     * Activity). Sem WebView não há bind e o stopService do chamador basta.
     */
    static void pararBackgroundGeolocation() {
        TelemetriaBufferPlugin plugin = instancia;
        if (plugin == null || plugin.getBridge() == null) {
            return;
        }
        final Bridge bridge = plugin.getBridge();
        final PluginHandle handle = bridge.getPlugin(PLUGIN_CAPGO);
        if (handle == null) {
            return;
        }
        bridge.execute(() -> {
            try {
                handle.invoke("stop", new ChamadaSilenciosa(PLUGIN_CAPGO, "stop"));
            } catch (Exception ignore) {
                /* o stopService do chamador cobre */
            }
        });
    }

    /** PluginCall sem resposta ao JS (ninguém no WebView está esperando). */
    private static final class ChamadaSilenciosa extends PluginCall {

        ChamadaSilenciosa(String pluginId, String metodo) {
            super(null, pluginId, PluginCall.CALLBACK_ID_DANGLING, metodo, new JSObject());
        }

        @Override
        public void successCallback(PluginResult successResult) {}

        @Override
        public void resolve(JSObject data) {}

        @Override
        public void resolve() {}

        @Override
        public void errorCallback(String msg) {}

        @Override
        public void reject(String msg, String code, Exception ex, JSObject data) {}
    }

    /** Tudo de uma vez. O app usa {@link #listarParte}; fica para o site em cache antigo. */
    @PluginMethod
    public void listar(PluginCall call) {
        JSArray pontos = new JSArray();
        int partes = TelemetriaBufferStore.totalPartes(getContext());
        for (int i = 0; i < partes; i++) {
            converter(TelemetriaBufferStore.listarParte(getContext(), i), pontos);
        }
        JSObject ret = new JSObject();
        ret.put("pontos", pontos);
        call.resolve(ret);
    }

    /** SPEC 095 PF1: até 2.000 pontos por chamada, para não travar a tela ao finalizar. */
    @PluginMethod
    public void listarParte(PluginCall call) {
        Integer parte = call.getInt("parte", 0);
        int indice = parte == null ? 0 : parte;
        // Antes de ler: só parte já encerrada (que não recebe mais pontos) responde "temMais".
        boolean temMais = indice + 1 < TelemetriaBufferStore.totalPartes(getContext());
        JSArray pontos = new JSArray();
        converter(TelemetriaBufferStore.listarParte(getContext(), indice), pontos);
        JSObject ret = new JSObject();
        ret.put("pontos", pontos);
        ret.put("temMais", temMais);
        call.resolve(ret);
    }

    private static void converter(JSONArray bruto, JSArray pontos) {
        for (int i = 0; i < bruto.length(); i++) {
            JSONObject item = bruto.optJSONObject(i);
            if (item == null) {
                continue;
            }
            JSObject ponto = new JSObject();
            ponto.put("lat", item.optDouble("lat"));
            ponto.put("lng", item.optDouble("lng"));
            ponto.put("t", item.optLong("t"));
            if (item.has("speed") && !item.isNull("speed")) {
                ponto.put("speed", item.optDouble("speed"));
            }
            if (item.has("accuracy") && !item.isNull("accuracy")) {
                ponto.put("accuracy", item.optDouble("accuracy"));
            }
            if (item.has("provider") && !item.isNull("provider")) {
                ponto.put("provider", item.optString("provider"));
            }
            pontos.put(ponto);
        }
    }

    @PluginMethod
    public void limpar(PluginCall call) {
        TelemetriaBufferStore.limpar(getContext());
        call.resolve();
    }

    /**
     * Antes do Android 9 não há como ler a política de localização da economia:
     * com ela ligada, assume que corta o GPS.
     */
    @PluginMethod
    public void statusEnergia(PluginCall call) {
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        boolean economiaAtiva = pm != null && pm.isPowerSaveMode();
        boolean afetaGps = economiaAtiva;
        if (economiaAtiva && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            afetaGps = pm.getLocationPowerSaveMode() != PowerManager.LOCATION_MODE_NO_CHANGE;
        }
        JSObject ret = new JSObject();
        ret.put("economiaAtiva", economiaAtiva);
        ret.put("afetaGps", afetaGps);
        call.resolve(ret);
    }

    @PluginMethod
    public void abrirAjustesEconomia(PluginCall call) {
        Context context = getContext();
        try {
            context.startActivity(
                new Intent(Settings.ACTION_BATTERY_SAVER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            );
        } catch (ActivityNotFoundException e) {
            context.startActivity(new Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        call.resolve();
    }
}
