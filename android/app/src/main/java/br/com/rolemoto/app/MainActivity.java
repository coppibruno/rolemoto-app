package br.com.rolemoto.app;

import android.os.Bundle;
import android.os.SystemClock;
import android.webkit.WebView;
import androidx.core.content.ContextCompat;
import androidx.core.splashscreen.SplashScreen;
import br.com.rolemoto.app.compartilhar.CompartilharImagemPlugin;
import br.com.rolemoto.app.sirene.SireneSosPlugin;
import br.com.rolemoto.app.telemetria.TelemetriaBufferPlugin;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    /** Sem rede a página não chega: depois disso a splash sai de qualquer jeito. */
    private static final long LIMITE_SPLASH_MS = 4000;

    /** O WebView muda de altura logo após o primeiro quadro (barras do sistema): espera assentar. */
    private static final long ACOMODAR_PAGINA_MS = 200;

    private boolean paginaVisivel = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        SplashScreen splash = SplashScreen.installSplashScreen(this);
        long inicio = SystemClock.uptimeMillis();
        splash.setKeepOnScreenCondition(
            () -> !paginaVisivel && SystemClock.uptimeMillis() - inicio < LIMITE_SPLASH_MS
        );
        bridgeBuilder.addWebViewListener(
            new WebViewListener() {
                @Override
                public void onPageCommitVisible(WebView view, String url) {
                    view.postDelayed(() -> paginaVisivel = true, ACOMODAR_PAGINA_MS);
                }

                @Override
                public void onPageLoaded(WebView webView) {
                    webView.postDelayed(() -> paginaVisivel = true, ACOMODAR_PAGINA_MS);
                }

                @Override
                public void onReceivedError(WebView webView) {
                    paginaVisivel = true;
                }
            }
        );
        registerPlugin(TelemetriaBufferPlugin.class);
        registerPlugin(CompartilharImagemPlugin.class);
        registerPlugin(SireneSosPlugin.class);
        super.onCreate(savedInstanceState);
        // Mesmo fundo da splash (segue o claro/escuro do aparelho): sem clarão até a página pintar.
        if (bridge != null) {
            bridge.getWebView().setBackgroundColor(ContextCompat.getColor(this, R.color.splash_fundo));
        }
    }
}
