package br.com.rolemoto.app.sirene;

import android.content.Context;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationManagerCompat;
import com.capacitorjs.plugins.pushnotifications.MessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/**
 * SPEC 079 — o push `sos` chega só com dados (`alertaNativo=1`) e a notificação é montada aqui,
 * como alarme. Assim a sirene toca no volume de alarme e também com o app aberto, onde o
 * FCM não desenharia nada. O restante (push comum, token, evento para o JS) é do plugin.
 */
public class SosMessagingService extends MessagingService {

    private static final String TAG = "SosMessagingService";

    @Override
    public void onMessageReceived(@NonNull RemoteMessage remoteMessage) {
        Map<String, String> dados = remoteMessage.getData();
        if ("sos".equals(dados.get("tipo")) && "1".equals(dados.get("alertaNativo"))) {
            try {
                exibirAlarme(getApplicationContext(), remoteMessage, dados);
            } catch (Exception e) {
                Log.e(TAG, "Falha ao exibir o alarme do SOS", e);
            }
        }
        super.onMessageReceived(remoteMessage);
    }

    private void exibirAlarme(Context ctx, RemoteMessage msg, Map<String, String> dados) {
        if (!SireneSos.notificacoesAtivas(ctx)) {
            return;
        }
        SireneSos.garantirCanal(ctx);
        String titulo = dados.get("title") == null ? "SOS no rolê" : dados.get("title");
        String texto = dados.get("body") == null ? "Toque para ver onde e ajudar." : dados.get("body");
        int id = (int) (System.currentTimeMillis() & 0x7fffffff);
        android.app.PendingIntent toque = SireneSos.intentDeToque(ctx, dados, msg.getMessageId(), id);
        NotificationManagerCompat.from(ctx).notify("sos", id, SireneSos.montar(ctx, titulo, texto, toque).build());
    }
}
