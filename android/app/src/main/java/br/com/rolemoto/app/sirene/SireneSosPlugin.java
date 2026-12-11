package br.com.rolemoto.app.sirene;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.net.Uri;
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

    static final String CANAL_ID = "sos_alerta_v2";
    private static final int ID_TESTE = 79001;

    private Uri uriSirene(Context ctx) {
        return Uri.parse(
            ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + ctx.getPackageName() + "/raw/sirene"
        );
    }

    private NotificationManager gerente() {
        return (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
    }

    /** Idempotente. Antes do Android 8 não há canais: o som sai do próprio push. */
    private boolean garantirCanal() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return true;
        }
        NotificationManager nm = gerente();
        if (nm == null) {
            return false;
        }
        // v1 foi criado em build sem o raw/sirene (removido pelo shrinker): sem som próprio.
        if (nm.getNotificationChannel("sos_alerta") != null) {
            nm.deleteNotificationChannel("sos_alerta");
        }
        if (nm.getNotificationChannel(CANAL_ID) != null) {
            return true;
        }
        NotificationChannel canal = new NotificationChannel(
            CANAL_ID,
            "Sirene do SOS",
            NotificationManager.IMPORTANCE_HIGH
        );
        canal.setDescription("Sirene quando alguém do seu rolê pede ajuda");
        canal.setSound(
            uriSirene(getContext()),
            new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
        );
        canal.enableVibration(true);
        canal.setVibrationPattern(new long[] { 0, 800, 300, 800, 300, 800, 300, 800 });
        canal.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(canal);
        return true;
    }

    @PluginMethod
    public void criarCanal(PluginCall call) {
        boolean ok = garantirCanal();
        JSObject res = new JSObject();
        res.put("canalCriado", ok);
        call.resolve(res);
    }

    @PluginMethod
    public void abrirAjustesCanal(PluginCall call) {
        garantirCanal();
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
        garantirCanal();
        Context ctx = getContext();
        // notify() não lança erro quando o app está bloqueado: falha em silêncio.
        if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) {
            call.reject("Notificações desativadas");
            return;
        }
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CANAL_ID)
            .setSmallIcon(ctx.getApplicationInfo().icon)
            .setContentTitle("Teste de sirene do SOS")
            .setContentText("É assim que você será avisado se alguém do rolê pedir ajuda.")
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            b.setSound(uriSirene(ctx), android.media.AudioManager.STREAM_ALARM);
        }
        try {
            NotificationManagerCompat.from(ctx).notify(ID_TESTE, b.build());
            call.resolve();
        } catch (SecurityException e) {
            call.reject("Notificações desativadas");
        }
    }
}
