package br.com.rolemoto.app.sirene;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

/** SPEC 079 — canal `sos_alerta_v2` e a notificação de alarme, compartilhados pelo plugin e pelo serviço de push. */
final class SireneSos {

    static final String CANAL_ID = "sos_alerta_v2";

    private SireneSos() {}

    static Uri uriSirene(Context ctx) {
        return Uri.parse(
            ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + ctx.getPackageName() + "/raw/sirene"
        );
    }

    /** Idempotente. Antes do Android 8 não há canais: o som sai da própria notificação. */
    static boolean garantirCanal(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return true;
        }
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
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
            uriSirene(ctx),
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

    static boolean notificacoesAtivas(Context ctx) {
        return NotificationManagerCompat.from(ctx).areNotificationsEnabled();
    }

    /** Notificação de alarme (categoria ALARM, prioridade máxima) — a que toca no volume de alarme. */
    static NotificationCompat.Builder montar(Context ctx, String titulo, String texto, PendingIntent toque) {
        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CANAL_ID)
            .setSmallIcon(ctx.getApplicationInfo().icon)
            .setContentTitle(titulo)
            .setContentText(texto)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(texto))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true);
        if (toque != null) {
            b.setContentIntent(toque);
        }
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            b.setSound(uriSirene(ctx), android.media.AudioManager.STREAM_ALARM);
        }
        return b;
    }

    static PendingIntent intentDeToque(Context ctx, java.util.Map<String, String> dados, String idMensagem, int codigo) {
        Intent intent = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        if (intent == null) {
            return null;
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        // Mesmo formato do push do FCM: o plugin de push lê `google.message_id` + o restante como `data`.
        for (java.util.Map.Entry<String, String> e : dados.entrySet()) {
            intent.putExtra(e.getKey(), e.getValue());
        }
        intent.putExtra("google.message_id", idMensagem == null ? ("sos-" + codigo) : idMensagem);
        return PendingIntent.getActivity(
            ctx,
            codigo,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
    }
}
