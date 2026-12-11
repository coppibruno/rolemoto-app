package br.com.rolemoto.app.sirene;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** SPEC 079 — canal `sos_alerta` com a sirene no volume de alarme. */
@CapacitorPlugin(name = "SireneSos")
public class SireneSosPlugin extends Plugin {

    static final String CANAL_ID = SireneSos.CANAL_ID;
    private static final int ID_TESTE = 79001;

    private NotificationManager gerente() {
        return (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
    }

    @PluginMethod
    public void criarCanal(PluginCall call) {
        boolean ok = SireneSos.garantirCanal(getContext());
        JSObject res = new JSObject();
        res.put("canalCriado", ok);
        // Este build tem o SosMessagingService: o SOS pode ir só com dados e tocar como alarme.
        res.put("receptorNativo", true);
        call.resolve(res);
    }

    @PluginMethod
    public void abrirAjustesCanal(PluginCall call) {
        SireneSos.garantirCanal(getContext());
        Intent intent;
        // Com as notificações do app bloqueadas o Android não abre a tela do canal: vai para a do app.
        boolean notificacoesAtivas = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        if (notificacoesAtivas && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName())
                .putExtra(Settings.EXTRA_CHANNEL_ID, CANAL_ID);
        } else {
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, getContext().getPackageName());
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Não foi possível abrir os ajustes do canal");
        }
    }

    @PluginMethod
    public void estado(PluginCall call) {
        JSObject res = new JSObject();
        boolean criado = false;
        boolean ignora = false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = gerente();
            NotificationChannel canal = nm == null ? null : nm.getNotificationChannel(CANAL_ID);
            criado = canal != null;
            ignora = canal != null && canal.canBypassDnd();
        }
        res.put("canalCriado", criado);
        res.put("ignoraNaoPerturbe", ignora);
        res.put("notificacoesAtivas", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        call.resolve(res);
    }

    @PluginMethod
    public void testar(PluginCall call) {
        Context ctx = getContext();
        SireneSos.garantirCanal(ctx);
        // notify() não lança erro quando o app está bloqueado: falha em silêncio.
        if (!SireneSos.notificacoesAtivas(ctx)) {
            call.reject("Notificações desativadas");
            return;
        }
        NotificationCompat.Builder b = SireneSos.montar(
            ctx,
            "Teste de sirene do SOS",
            "É assim que você será avisado se alguém do rolê pedir ajuda.",
            null
        );
        try {
            NotificationManagerCompat.from(ctx).notify(ID_TESTE, b.build());
            call.resolve();
        } catch (SecurityException e) {
            call.reject("Notificações desativadas");
        }
    }
}
