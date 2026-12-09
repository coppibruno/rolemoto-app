import Capacitor
import Foundation
import UserNotifications

/// SPEC 079 — teste local da sirene (`sirene.caf` no bundle).
@objc(SireneSosPlugin)
public class SireneSosPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SireneSosPlugin"
    public let jsName = "SireneSos"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "criarCanal", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "estado", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "testar", returnType: CAPPluginReturnPromise)
    ]

    private var temSirene: Bool {
        Bundle.main.url(forResource: "sirene", withExtension: "caf") != nil
    }

    /// No iOS não há canal: o som é o arquivo no bundle.
    @objc func criarCanal(_ call: CAPPluginCall) {
        call.resolve(["canalCriado": temSirene])
    }

    @objc func estado(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            let ativas = settings.authorizationStatus == .authorized
                || settings.authorizationStatus == .provisional
            call.resolve([
                "canalCriado": self.temSirene,
                "ignoraNaoPerturbe": false,
                "notificacoesAtivas": ativas
            ])
        }
    }

    @objc func testar(_ call: CAPPluginCall) {
        let content = UNMutableNotificationContent()
        content.title = "Teste de sirene do SOS"
        content.body = "É assim que você será avisado se alguém do rolê pedir ajuda."
        content.sound = UNNotificationSound(named: UNNotificationSoundName("sirene.caf"))
        if #available(iOS 15.0, *) {
            content.interruptionLevel = .timeSensitive
        }
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 1, repeats: false)
        let request = UNNotificationRequest(identifier: "sos-teste", content: content, trigger: trigger)
        UNUserNotificationCenter.current().add(request) { erro in
            if let erro = erro {
                call.reject(erro.localizedDescription)
            } else {
                call.resolve()
            }
        }
    }
}
