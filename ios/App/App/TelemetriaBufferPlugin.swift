import Capacitor
import CoreLocation
import Foundation

private let baseArquivo = "rolemoto-telemetria-buffer"
private let pontosPorParte = 2_000

final class TelemetriaBufferStore: NSObject, CLLocationManagerDelegate {
    static let shared = TelemetriaBufferStore()

    /// Criado na main: CLLocationManager fora da main não entrega didUpdateLocations.
    private var manager: CLLocationManager?
    private let fila = DispatchQueue(label: "br.com.rolemoto.telemetria-buffer")
    private var gravando = false

    /// SPEC 095 PF1 — só tocados dentro de `fila`. Parte 0 é o arquivo único das versões
    /// antigas (só leitura); pontos novos vão da parte 1 em diante. 0 = ainda não olhou o disco.
    private var parteAtual = 0
    private var pontosNaParte = 0

    func iniciarNovaSessao() {
        limpar()
        DispatchQueue.main.async {
            self.gravando = true
            self.ligarNoMain()
        }
    }

    func garantirListener() {
        DispatchQueue.main.async {
            self.gravando = true
            self.ligarNoMain()
        }
    }

    func parar() {
        DispatchQueue.main.async {
            self.gravando = false
            self.manager?.stopUpdatingLocation()
        }
    }

    private func obterManager() -> CLLocationManager {
        if let manager {
            return manager
        }
        let criado = CLLocationManager()
        criado.delegate = self
        criado.desiredAccuracy = kCLLocationAccuracyBestForNavigation
        criado.distanceFilter = 5
        criado.activityType = .automotiveNavigation
        criado.pausesLocationUpdatesAutomatically = false
        manager = criado
        return criado
    }

    private func ligarNoMain() {
        guard gravando else { return }
        let manager = obterManager()
        switch manager.authorizationStatus {
        case .authorizedAlways:
            manager.allowsBackgroundLocationUpdates = true
            manager.showsBackgroundLocationIndicator = true
            manager.startUpdatingLocation()
        case .authorizedWhenInUse:
            manager.startUpdatingLocation()
        case .notDetermined:
            manager.requestAlwaysAuthorization()
        default:
            break
        }
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        ligarNoMain()
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        for location in locations where location.horizontalAccuracy >= 0 {
            append(location)
        }
    }

    func listar() -> [[String: Any]] {
        fila.sync { partes().flatMap { lerParte($0) } }
    }

    /// Até 2.000 pontos. `temMais` só vem em parte encerrada, que não recebe mais pontos.
    func listarParte(_ indice: Int) -> (pontos: [[String: Any]], temMais: Bool) {
        fila.sync {
            let numeros = partes()
            guard indice >= 0, indice < numeros.count else { return ([], false) }
            return (lerParte(numeros[indice]), indice + 1 < numeros.count)
        }
    }

    func limpar() {
        fila.sync {
            for numero in partes() {
                try? FileManager.default.removeItem(at: urlParte(numero))
            }
            parteAtual = 0
            pontosNaParte = 0
        }
    }

    private func append(_ location: CLLocation) {
        var obj: [String: Any] = [
            "lat": location.coordinate.latitude,
            "lng": location.coordinate.longitude,
            "t": Int(location.timestamp.timeIntervalSince1970 * 1000),
            "accuracy": location.horizontalAccuracy
        ]
        if location.speed >= 0 {
            obj["speed"] = location.speed
        }
        fila.async {
            guard var bytes = try? JSONSerialization.data(withJSONObject: obj) else { return }
            bytes.append(0x0A)
            self.gravar(bytes)
        }
    }

    /// Acrescenta no fim da parte atual, sem reler o que já foi gravado.
    private func gravar(_ bytes: Data) {
        prepararEscrita()
        if pontosNaParte >= pontosPorParte {
            parteAtual += 1
            pontosNaParte = 0
        }
        let url = urlParte(parteAtual)
        do {
            if FileManager.default.fileExists(atPath: url.path) {
                let handle = try FileHandle(forWritingTo: url)
                defer { try? handle.close() }
                try handle.seekToEnd()
                try handle.write(contentsOf: bytes)
            } else {
                try bytes.write(to: url)
            }
            pontosNaParte += 1
        } catch {
            // Disco cheio: o JS ainda agrega com a tela ligada.
        }
    }

    /// Uma vez por processo: continua na última parte, que tem no máximo 2.000 linhas.
    private func prepararEscrita() {
        guard parteAtual == 0 else { return }
        guard let ultima = partes().last, ultima > 0 else {
            parteAtual = 1
            pontosNaParte = 0
            return
        }
        let bytes = (try? Data(contentsOf: urlParte(ultima))) ?? Data()
        // Processo morto no meio de uma linha: não emenda o ponto novo nela.
        let cortada = !bytes.isEmpty && bytes.last != 0x0A
        parteAtual = cortada ? ultima + 1 : ultima
        pontosNaParte = cortada ? 0 : bytes.reduce(0) { $1 == 0x0A ? $0 + 1 : $0 }
    }

    private func lerParte(_ numero: Int) -> [[String: Any]] {
        guard let bytes = try? Data(contentsOf: urlParte(numero)) else { return [] }
        return bytes.split(separator: 0x0A).compactMap { linha in
            (try? JSONSerialization.jsonObject(with: Data(linha))) as? [String: Any]
        }
    }

    /// Números das partes existentes, em ordem.
    private func partes() -> [Int] {
        let nomes = (try? FileManager.default.contentsOfDirectory(atPath: pasta().path)) ?? []
        return nomes.compactMap { nome -> Int? in
            if nome == "\(baseArquivo).jsonl" { return 0 }
            guard nome.hasPrefix("\(baseArquivo)-"), nome.hasSuffix(".jsonl") else { return nil }
            guard let numero = Int(nome.dropFirst(baseArquivo.count + 1).dropLast(6)), numero > 0 else { return nil }
            return numero
        }.sorted()
    }

    private func urlParte(_ numero: Int) -> URL {
        pasta().appendingPathComponent(numero == 0 ? "\(baseArquivo).jsonl" : "\(baseArquivo)-\(numero).jsonl")
    }

    private func pasta() -> URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
    }
}

@objc(TelemetriaBufferPlugin)
public class TelemetriaBufferPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TelemetriaBufferPlugin"
    public let jsName = "TelemetriaBuffer"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "iniciar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "garantir", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "parar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "listar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "listarParte", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "limpar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pausar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "retomar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pausaPendente", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "limparPausaPendente", returnType: CAPPluginReturnPromise)
    ]

    /// SPEC 088: pausado, o GPS fica desligado (some a barra azul) até retomar.
    private static let chavePausado = "rolemoto.telemetria.pausado"

    @objc func iniciar(_ call: CAPPluginCall) {
        UserDefaults.standard.removeObject(forKey: Self.chavePausado)
        TelemetriaBufferStore.shared.iniciarNovaSessao()
        call.resolve()
    }

    @objc func garantir(_ call: CAPPluginCall) {
        if !UserDefaults.standard.bool(forKey: Self.chavePausado) {
            TelemetriaBufferStore.shared.garantirListener()
        }
        call.resolve()
    }

    @objc func pausar(_ call: CAPPluginCall) {
        UserDefaults.standard.set(true, forKey: Self.chavePausado)
        TelemetriaBufferStore.shared.parar()
        call.resolve()
    }

    @objc func retomar(_ call: CAPPluginCall) {
        UserDefaults.standard.removeObject(forKey: Self.chavePausado)
        TelemetriaBufferStore.shared.garantirListener()
        call.resolve()
    }

    /// No iOS não há notificação com ação: nunca existe pausa pendente. O método
    /// existe para o JS detectar que este build suporta a pausa (SPEC 088).
    @objc func pausaPendente(_ call: CAPPluginCall) {
        call.resolve(["pausa": false])
    }

    @objc func limparPausaPendente(_ call: CAPPluginCall) {
        call.resolve()
    }

    @objc func parar(_ call: CAPPluginCall) {
        UserDefaults.standard.removeObject(forKey: Self.chavePausado)
        TelemetriaBufferStore.shared.parar()
        call.resolve()
    }

    @objc func listar(_ call: CAPPluginCall) {
        call.resolve(["pontos": TelemetriaBufferStore.shared.listar()])
    }

    @objc func listarParte(_ call: CAPPluginCall) {
        let parte = TelemetriaBufferStore.shared.listarParte(call.getInt("parte") ?? 0)
        call.resolve(["pontos": parte.pontos, "temMais": parte.temMais])
    }

    @objc func limpar(_ call: CAPPluginCall) {
        TelemetriaBufferStore.shared.limpar()
        call.resolve()
    }
}
