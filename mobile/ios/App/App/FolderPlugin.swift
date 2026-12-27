import Capacitor
import UIKit
import UniformTypeIdentifiers

/// Reads and writes files in a folder chosen by the user, such as one in iCloud Drive.
/// Works without the iCloud entitlement, which a free Apple ID cannot sign.
@objc(FolderPlugin)
class FolderPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    let identifier = "FolderPlugin"
    let jsName = "Folder"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "device", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pick", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "read", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise)
    ]

    private static let bookmarkKey = "folderBookmark"
    private var pending: CAPPluginCall?

    enum FolderError: LocalizedError {
        case notChosen, noAccess, invalidName

        var errorDescription: String? {
            switch self {
            case .notChosen: "Todavía no has elegido una carpeta."
            case .noAccess: "No se puede acceder a la carpeta. Elígela otra vez."
            case .invalidName: "El nombre del archivo no es válido."
            }
        }
    }

    /// Names the files, so that an iPhone and an iPad do not write the same ones.
    @objc func device(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["name": UIDevice.current.userInterfaceIdiom == .pad ? "ipad" : "iphone"])
        }
    }

    @objc func pick(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.pending == nil else { return call.reject("Ya hay un selector abierto.") }
            self.pending = call
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.folder])
            picker.delegate = self
            self.bridge?.viewController?.present(picker, animated: true)
        }
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        pending?.reject("No has elegido ninguna carpeta.", "CANCELED")
        pending = nil
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let call = pending, let url = urls.first else { return }
        pending = nil
        let access = url.startAccessingSecurityScopedResource()
        defer { if access { url.stopAccessingSecurityScopedResource() } }
        do {
            let bookmark = try url.bookmarkData(options: .minimalBookmark)
            UserDefaults.standard.set(bookmark, forKey: Self.bookmarkKey)
            call.resolve(["name": url.lastPathComponent])
        } catch {
            call.reject(error.localizedDescription)
        }
    }

    @objc func status(_ call: CAPPluginCall) {
        guard UserDefaults.standard.data(forKey: Self.bookmarkKey) != nil else {
            return call.resolve(["name": NSNull()])
        }
        inFolder(call) { ["name": $0.lastPathComponent] }
    }

    @objc func read(_ call: CAPPluginCall) {
        let name = call.getString("name") ?? ""
        inFolder(call) { folder in
            let file = try Self.file(name, in: folder)
            var failure: NSError?
            var result = Result<String, Error>.failure(FolderError.noAccess)
            // Coordinating also downloads the file if it is only in iCloud.
            NSFileCoordinator().coordinate(readingItemAt: file, error: &failure) { url in
                result = Result { try String(contentsOf: url, encoding: .utf8) }
            }
            do {
                if let failure { throw failure }
                return ["text": try result.get()]
            } catch CocoaError.fileReadNoSuchFile, CocoaError.fileNoSuchFile {
                return ["text": NSNull()]
            }
        }
    }

    @objc func write(_ call: CAPPluginCall) {
        let name = call.getString("name") ?? ""
        let text = call.getString("text") ?? ""
        inFolder(call) { folder in
            let file = try Self.file(name, in: folder)
            var failure: NSError?
            var result = Result<Void, Error>.failure(FolderError.noAccess)
            NSFileCoordinator().coordinate(writingItemAt: file, options: .forReplacing, error: &failure) { url in
                result = Result { try Data(text.utf8).write(to: url, options: .atomic) }
            }
            if let failure { throw failure }
            try result.get()
            return [:]
        }
    }

    private static func file(_ name: String, in folder: URL) throws -> URL {
        guard !name.isEmpty, !name.contains("/"), !name.hasPrefix(".") else { throw FolderError.invalidName }
        return folder.appendingPathComponent(name)
    }

    /// Away from the main thread, because iCloud may take a while to download.
    private func inFolder(_ call: CAPPluginCall, _ work: @escaping (URL) throws -> [String: Any]) {
        DispatchQueue.global(qos: .userInitiated).async {
            do {
                guard let bookmark = UserDefaults.standard.data(forKey: Self.bookmarkKey) else {
                    throw FolderError.notChosen
                }
                var isStale = false
                let folder = try URL(
                    resolvingBookmarkData: bookmark, options: .withoutUI, bookmarkDataIsStale: &isStale)
                guard folder.startAccessingSecurityScopedResource() else { throw FolderError.noAccess }
                defer { folder.stopAccessingSecurityScopedResource() }
                if isStale {
                    let renewed = try folder.bookmarkData(options: .minimalBookmark)
                    UserDefaults.standard.set(renewed, forKey: Self.bookmarkKey)
                }
                call.resolve(try work(folder))
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }
}
