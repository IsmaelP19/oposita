import SwiftUI
import Capacitor

/// Adds the plugins that live in the app itself.
class ViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(FolderPlugin())
        bridge?.registerPluginInstance(DatabasePlugin())
        bridge?.registerPluginInstance(ThemePlugin())
    }

    /// The colour of the pages, seen while they load and when scrolling past the end.
    override func viewDidLoad() {
        super.viewDidLoad()
        let background = UIColor(named: "Background")
        view.backgroundColor = background
        webView?.isOpaque = false
        webView?.backgroundColor = background
        webView?.scrollView.backgroundColor = background
        webView?.underPageBackgroundColor = background
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        ViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
