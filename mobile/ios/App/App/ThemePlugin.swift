import Capacitor
import UIKit

/// The status bar, the keyboard and the pickers follow the theme chosen in the app.
@objc(ThemePlugin)
class ThemePlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "ThemePlugin"
    let jsName = "Theme"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "set", returnType: CAPPluginReturnPromise)
    ]

    @objc func set(_ call: CAPPluginCall) {
        let style: UIUserInterfaceStyle = switch call.getString("theme") {
        case "light": .light
        case "dark": .dark
        default: .unspecified
        }
        DispatchQueue.main.async {
            self.bridge?.viewController?.view.window?.overrideUserInterfaceStyle = style
            call.resolve()
        }
    }
}
