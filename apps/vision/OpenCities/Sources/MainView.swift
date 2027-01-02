import OpenCitiesKit
import SwiftUI

struct MainView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.openWindow) private var openWindow
    @Environment(\.openImmersiveSpace) private var openImmersiveSpace

    var body: some View {
        TabView {
            Tab("Places", systemImage: "map") { PlacesView() }
            Tab("Settings", systemImage: "gearshape") { SettingsView() }
            Tab("Credits", systemImage: "info.circle") { AboutView() }
        }
        .task {
            #if targetEnvironment(simulator)
            let args = ProcessInfo.processInfo.arguments
            CityTrace.mark("main task, didLaunch=\(model.didLaunch)")
            if !model.didLaunch && (args.contains("--immersive") || args.contains("--flight")) {
                // Let the immersive scene show the pointer fetch, including an unreachable server.
                model.didLaunch = true
                CityTrace.mark("request immersive")
                let result = await openImmersiveSpace(id: SceneID.immersive)
                CityTrace.mark("open immersive: \(result), cancelled=\(Task.isCancelled)")
                return
            }
            #endif
            await model.load()
            guard !model.didLaunch, model.place != nil else { return }
            model.didLaunch = true
            #if targetEnvironment(simulator)
            if args.contains("--district") || args.contains("--card") { model.zoom(by: 32) }
            if args.contains("--card") { model.selection = "w33808671" }
            if args.contains("--tabletop") || args.contains("--district") || args.contains("--card") {
                openWindow(id: SceneID.tabletop, value: "sf")
            }
            #endif
        }
    }
}

struct MapLoadFailure: View {
    let message: String
    let retry: () -> Void

    var body: some View {
        VStack(spacing: 12) {
            Text(message).multilineTextAlignment(.center).frame(maxWidth: 420)
            Button("Retry", systemImage: "arrow.clockwise", action: retry)
                .labelStyle(.titleAndIcon).buttonStyle(.borderedProminent).controlSize(.large)
        }
    }
}

private struct PlacesView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.openWindow) private var openWindow
    @State private var place: String? = "sf"

    var body: some View {
        NavigationSplitView {
            List(selection: $place) {
                Label("San Francisco", systemImage: "building.2").tag("sf")
            }
            .navigationTitle("OpenCities")
        } detail: {
            VStack(alignment: .leading, spacing: 24) {
                HStack {
                    Button("Open tabletop", systemImage: "cube") {
                        openWindow(id: SceneID.tabletop, value: "sf")
                    }
                    .buttonStyle(.borderedProminent)
                    ImmersiveButton()
                }
                .disabled(model.place == nil)
                if let id = model.selection {
                    VStack(alignment: .leading, spacing: 12) {
                        Label(model.place?.names[id] ?? "Selected building", systemImage: "building.2.crop.circle").font(.headline)
                        Text(id).font(.largeTitle.monospaced())
                        Button("Clear selection", systemImage: "xmark") { model.selection = nil }
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                } else {
                    VStack(alignment: .leading, spacing: 16) {
                        Label("Pinch and drag to pan the table. Use two hands to zoom or turn.", systemImage: "hand.draw")
                        Label("Look at a building and pinch to see its map ID.", systemImage: "building.2")
                        Label("At street level, pinch the city and pull down to rise. Pull it toward you to move forward.",
                              systemImage: "paperplane")
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                }

                if let error = model.loadError { MapLoadFailure(message: error, retry: model.retry) }
                if let credit = model.place?.manifest.credit { Text(credit).font(.footnote).foregroundStyle(.secondary) }
            }
            .padding(32)
            .navigationTitle("San Francisco")
        }
    }
}

struct BuildingCard: View {
    @Environment(AppModel.self) private var model
    let id: String

    var body: some View {
        HStack(spacing: 18) {
            Image(systemName: "building.2.fill").font(.title).foregroundStyle(.cyan)
            VStack(alignment: .leading, spacing: 3) {
                Text(model.place?.names[id] ?? "Building").font(.headline).lineLimit(2).frame(maxWidth: 290, alignment: .leading)
                Text("OpenStreetMap · \(id)").font(.callout.monospacedDigit()).foregroundStyle(.secondary)
            }
            Button { model.selection = nil } label: {
                Label("Close building card", systemImage: "xmark")
                    .labelStyle(.iconOnly).frame(minWidth: 60, minHeight: 60)
            }
            .hoverEffect()
        }
        .fixedSize()
        .padding(20)
        .glassBackgroundEffect(in: .rect(cornerRadius: 28))
    }
}

struct MapCredit: View {
    var body: some View {
        Text("OpenCities · © OpenStreetMap contributors")
            .foregroundStyle(.primary)
            .accessibilityHint("Full sources in Credits under Places")
    }
}

private struct SettingsView: View {
    @Environment(AppModel.self) private var model
    @State private var server = ""

    var body: some View {
        @Bindable var model = model
        NavigationStack {
            Form {
                Section("Display") {
                    ImmersionPicker()
                    Toggle("Dim peripheral vision during flight", isOn: $model.vignette)
                    Toggle("Debug: performance overlay", isOn: $model.overlay)
                }
                Section("Tile server") {
                    HStack {
                        TextField("Server URL", text: $server)
                            .keyboardType(.URL)
                            .autocorrectionDisabled()
                            .textInputAutocapitalization(.never)
                        Button("Apply") {
                            guard let url = URL(string: server), let scheme = url.scheme,
                                  ["http", "https"].contains(scheme), url.host != nil else {
                                model.loadError = "Enter an HTTP or HTTPS address."
                                return
                            }
                            model.server = url
                        }
                    }
                    if let error = model.loadError { Text(error).foregroundStyle(.orange) }
                }
            }
            .navigationTitle("Settings")
            .onAppear { server = model.server?.absoluteString ?? "" }
        }
    }
}

struct ImmersionPicker: View {
    @Environment(AppModel.self) private var model
    var body: some View {
        @Bindable var model = model
        Picker("Immersion", selection: $model.immersion) {
            ForEach(Immersion.allCases) { Text($0.rawValue).tag($0) }
        }
    }
}

private struct AboutView: View {
    @Environment(AppModel.self) private var model

    var body: some View {
        NavigationStack {
            List {
                if let manifest = model.place?.manifest {
                    Section("Credits") { Text(manifest.credit) }
                    if let notice = model.place?.notice {
                        Section("Source notice") { Text(verbatim: notice).font(.footnote).textSelection(.enabled) }
                    }
                    Section("Data") {
                        LabeledContent("Place", value: manifest.place)
                        LabeledContent("Version", value: String(manifest.version))
                    }
                    Section("Sources") {
                        ForEach(manifest.sources.indices, id: \.self) { i in
                            let source = manifest.sources[i]
                            if let url = URL(string: source.url) {
                                Link("\(source.name) · \(source.license)", destination: url)
                            }
                        }
                    }
                }
            }
            .navigationTitle("Credits")
        }
        .task { await model.load() }
    }
}

struct ImmersiveButton: View {
    @Environment(AppModel.self) private var model
    @Environment(\.openImmersiveSpace) private var openImmersiveSpace
    @Environment(\.dismissImmersiveSpace) private var dismissImmersiveSpace
    @State private var busy = false

    var body: some View {
        Button(model.isImmersed ? "Leave street level" : "Stand at street level",
               systemImage: model.isImmersed ? "arrow.down.right.and.arrow.up.left" : "figure.stand") {
            busy = true
            Task {
                if model.isImmersed {
                    await dismissImmersiveSpace()
                } else {
                    let result = await openImmersiveSpace(id: SceneID.immersive)
                    CityTrace.mark("manual open immersive: \(result)")
                }
                busy = false
            }
        }
        .disabled(busy)
    }
}
