package br.com.rolemoto.app.telemetria;

import android.content.Context;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.HandlerThread;
import androidx.annotation.NonNull;
import java.io.IOException;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Buffer de pontos GPS fora do WebView. O FGS do Capgo mantém o processo vivo
 * com a tela off; este listener nativo continua gravando no disco.
 */
final class TelemetriaBufferStore {

    private static final String BASE_ARQUIVO = "rolemoto-telemetria-buffer";
    private static final long INTERVALO_MS = 2000L;
    private static final float FILTRO_M = 5f;

    private static LocationManager manager;
    private static Context appContext;
    private static boolean ouvindo;
    private static PontosEmPartes pontos;
    /** SPEC 095 PF1: os pontos chegam e são gravados aqui, fora da linha da tela e em ordem. */
    private static HandlerThread linhaGravacao;

    private static final LocationListener listener = new LocationListener() {
        @Override
        public void onLocationChanged(@NonNull Location location) {
            if (appContext != null) {
                append(appContext, location);
            }
        }
    };

    private TelemetriaBufferStore() {}

    static synchronized void iniciarNovaSessao(Context context) {
        Context app = context.getApplicationContext();
        limpar(app);
        garantirListener(app);
    }

    static synchronized void garantirListener(Context context) {
        appContext = context.getApplicationContext();
        if (ouvindo) {
            return;
        }
        manager = (LocationManager) appContext.getSystemService(Context.LOCATION_SERVICE);
        if (manager == null) {
            return;
        }
        if (linhaGravacao == null) {
            linhaGravacao = new HandlerThread("rolemoto-telemetria-buffer");
            linhaGravacao.start();
        }
        try {
            manager.requestLocationUpdates(
                LocationManager.GPS_PROVIDER,
                INTERVALO_MS,
                FILTRO_M,
                listener,
                linhaGravacao.getLooper()
            );
            if (manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                manager.requestLocationUpdates(
                    LocationManager.NETWORK_PROVIDER,
                    INTERVALO_MS,
                    FILTRO_M,
                    listener,
                    linhaGravacao.getLooper()
                );
            }
            ouvindo = true;
        } catch (SecurityException ignore) {
            ouvindo = false;
        }
    }

    static synchronized void parar() {
        if (manager != null && ouvindo) {
            try {
                manager.removeUpdates(listener);
            } catch (SecurityException ignore) {
                /* já sem permissão */
            }
        }
        ouvindo = false;
    }

    private static void append(Context context, Location location) {
        JSONObject obj = new JSONObject();
        try {
            obj.put("lat", location.getLatitude());
            obj.put("lng", location.getLongitude());
            obj.put("t", location.getTime() > 0 ? location.getTime() : System.currentTimeMillis());
            if (location.hasSpeed()) {
                obj.put("speed", location.getSpeed());
            } else {
                obj.put("speed", JSONObject.NULL);
            }
            if (location.hasAccuracy()) {
                obj.put("accuracy", location.getAccuracy());
            } else {
                obj.put("accuracy", JSONObject.NULL);
            }
            obj.put("provider", location.getProvider() != null ? location.getProvider() : JSONObject.NULL);
        } catch (JSONException ignore) {
            return;
        }
        try {
            pontos(context).acrescentar(obj.toString());
        } catch (IOException ignore) {
            /* disco cheio / permissão — o JS ainda agrega com a tela ligada */
        }
    }

    /** Uma parte da gravação (até 2.000 pontos). {@code indice} conta a partir de 0. */
    static JSONArray listarParte(Context context, int indice) {
        JSONArray lidos = new JSONArray();
        PontosEmPartes arquivos = pontos(context);
        List<Integer> partes = arquivos.partes();
        if (indice >= 0 && indice < partes.size()) {
            arquivos.lerParte(partes.get(indice), (linha) -> acrescentarJson(lidos, linha));
        }
        return lidos;
    }

    static int totalPartes(Context context) {
        return pontos(context).partes().size();
    }

    interface ConsumidorPonto {
        void aceitar(JSONObject ponto);
    }

    /**
     * Lê os pontos gravados depois de {@code cursor} (0 = do início). Devolve o novo
     * cursor, ou -1 se a gravação foi limpa.
     */
    static long lerDesde(Context context, long cursor, ConsumidorPonto consumidor) {
        return pontos(context).lerDesde(cursor, (linha) -> {
            try {
                consumidor.aceitar(new JSONObject(linha));
            } catch (JSONException ignore) {
                /* linha corrompida */
            }
        });
    }

    static void limpar(Context context) {
        pontos(context).limpar();
    }

    private static void acrescentarJson(JSONArray destino, String linha) {
        try {
            destino.put(new JSONObject(linha));
        } catch (JSONException ignore) {
            /* linha corrompida */
        }
    }

    private static synchronized PontosEmPartes pontos(Context context) {
        if (pontos == null) {
            pontos = new PontosEmPartes(context.getApplicationContext().getFilesDir(), BASE_ARQUIVO);
        }
        return pontos;
    }
}
