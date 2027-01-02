import OpenCitiesKit
import RealityKit
import SwiftUI

/// RealityKit update cadence, not compositor or GPU time. Only the formatted
/// sample is observed: a frame must not invalidate the SwiftUI hierarchy.
@MainActor @Observable
final class Performance {
    private(set) var summary = "Measuring…"
    @ObservationIgnored private var subscription: EventSubscription?
    @ObservationIgnored private var frames: [(time: Double, ms: Double)] = []
    @ObservationIgnored private var lastSample = 0.0
    @ObservationIgnored private var lastUpdate = 0.0
    @ObservationIgnored private var firstInstall = 0.0
    @ObservationIgnored var loading = 0
    @ObservationIgnored var buildMS = 0
    @ObservationIgnored var overview = 0
    @ObservationIgnored var detail = 0
    @ObservationIgnored var movers = 0
    @ObservationIgnored var moverCount = 0
    @ObservationIgnored var entities = 0
    @ObservationIgnored var tier = "overview"
    @ObservationIgnored var focus = SIMD2<Float>.zero
    @ObservationIgnored var zoom: Float = 1

    func start(_ content: RealityViewContent, immersive: Bool) {
        subscription?.cancel()
        subscription = content.subscribe(to: SceneEvents.Update.self) { [weak self] _ in
            self?.update(immersive)
        }
    }

    func stop() {
        subscription?.cancel()
        subscription = nil
        frames.removeAll()
        lastUpdate = 0
    }

    /// Soft 3 ms budget for GPU copies and attachment. A single upload is
    /// indivisible. Don't deadlock if RealityKit pauses updates during startup.
    func beforeInstall() async throws {
        while true {
            let now = ProcessInfo.processInfo.systemUptime
            if firstInstall == 0 || now - firstInstall >= 0.025 { firstInstall = now }
            if now - firstInstall < 0.003 { return }
            try await Task.sleep(for: .milliseconds(1))
        }
    }

    private func update(_ immersive: Bool) {
        firstInstall = 0
        let now = ProcessInfo.processInfo.systemUptime
        defer { lastUpdate = now }
        guard lastUpdate > 0 else { return }
        frames.append((now, (now - lastUpdate) * 1000))
        guard now - lastSample >= 1 else { return }
        lastSample = now
        frames.removeAll { now - $0.time > 5 }
        let sorted = frames.map(\.ms).sorted()
        let median = ((sorted[(sorted.count - 1) / 2] + sorted[sorted.count / 2]) * 5).rounded() / 10
        let worst = (sorted.last! * 10).rounded() / 10
        let memory = CityTrace.footprint()
        let thermal: String
        switch ProcessInfo.processInfo.thermalState {
        case .nominal: thermal = "nominal"
        case .fair: thermal = "fair"
        case .serious: thermal = "serious"
        case .critical: thermal = "critical"
        @unknown default: thermal = "unknown"
        }
        let mode = immersive ? "street" : "table"
        #if targetEnvironment(simulator)
        let p95 = sorted[(sorted.count * 95 - 1) / 100]
        NSLog("OpenCities %@ update median/p95/max %.1f/%.1f/%.1f ms, movers %d tris", mode, median, p95, worst, movers)
        #endif
        let map = "overview \(overview)" + (detail > 0 ? " · \(tier) \(detail)" : "") +
            (immersive ? " · movers \(movers)" : "")
        summary = """
        \(median) ms median · \(worst) ms worst (5s)
        \(map) tris · \(entities + moverCount) entities
        \(loading) loading · mesh \(buildMS) ms
        \(memory) MiB · \(thermal)
        """
        let row = "\(Date.now.ISO8601Format()),\(mode),\(zoom),\(focus.x),\(focus.y),\(median),\(worst),\(overview),\(tier),\(detail + movers),\(entities + moverCount),\(loading),\(buildMS),\(memory),\(thermal)\n"
        Task { await PerformanceLog.shared.append(row) }
    }
}

private actor PerformanceLog {
    static let shared = PerformanceLog()
    private let url = URL.documentsDirectory.appending(path: "performance.csv")

    func append(_ row: String) {
        do {
            if !FileManager.default.fileExists(atPath: url.path) {
                let header = "utc,mode,zoom,x,z,median_ms,worst_ms,overview_tris,tier,detail_tris,entities,loading,mesh_ms,footprint_mib,thermal\n"
                try Data(header.utf8).write(to: url)
            }
            let file = try FileHandle(forWritingTo: url)
            defer { try? file.close() }
            try file.seekToEnd()
            try file.write(contentsOf: Data(row.utf8))
        } catch {
            NSLog("OpenCities performance log: %@", error.localizedDescription)
        }
    }
}

struct PerformanceOverlay: View {
    let metrics: Performance
    var body: some View {
        Text(metrics.summary)
            .font(.system(.caption, design: .monospaced))
            .fixedSize()
            .padding()
            .glassBackgroundEffect(in: .rect(cornerRadius: 20))
            .allowsHitTesting(false)
    }
}
