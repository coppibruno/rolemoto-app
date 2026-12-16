package br.com.rolemoto.app.telemetria;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Ações da notificação de gravação (SPEC 074 NT4/NT5, SPEC 088 pausa). Não exportado. */
public class GravacaoNotificacaoReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) {
            return;
        }
        switch (intent.getAction()) {
            case GravacaoNotificacao.ACAO_PARAR:
                GravacaoNotificacao.pedirParada(context);
                break;
            case GravacaoNotificacao.ACAO_CONFIRMAR:
                GravacaoNotificacao.confirmarParada(context);
                break;
            case GravacaoNotificacao.ACAO_CONTINUAR:
                GravacaoNotificacao.continuar(context);
                break;
            case GravacaoNotificacao.ACAO_PAUSAR:
                GravacaoNotificacao.pausar(context, System.currentTimeMillis(), 0L, true);
                break;
            case GravacaoNotificacao.ACAO_LEMBRETE:
                GravacaoNotificacao.lembrarPausa(context);
                break;
            default:
                break;
        }
    }
}
