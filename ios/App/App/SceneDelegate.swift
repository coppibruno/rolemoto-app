import UIKit
import Capacitor

/// O Capacitor só registra sozinho os plugins do `packageClassList` (pacotes npm).
/// Plugins locais do app precisam ser registrados aqui, senão o JS recebe
/// "não implementado" (ex.: botão Pausar da SPEC 088 nunca aparecia no iOS).
class RolemotoBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(TelemetriaBufferPlugin())
        bridge?.registerPluginInstance(SireneSosPlugin())
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = RolemotoBridgeViewController()

        // Antes de mostrar a janela: o proxy só entrega o link no próximo
        // viewDidAppear. Registrado depois, ele pode perder esse aviso e o link
        // tocado com o app fechado cai na tela inicial.
        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)

        window?.makeKeyAndVisible()
        guardarLinkDeAbertura(connectionOptions)
    }

    /// Garante o link de abertura no `getLaunchUrl` do JS mesmo se o evento se perder.
    /// Link repetido não atrapalha: o JS ignora a navegação para a rota em que já está.
    private func guardarLinkDeAbertura(_ options: UIScene.ConnectionOptions) {
        for contexto in options.urlContexts {
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared, open: contexto.url)
        }
        for atividade in options.userActivities {
            _ = ApplicationDelegateProxy.shared.application(UIApplication.shared,
                                                            continue: atividade,
                                                            restorationHandler: { _ in })
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
