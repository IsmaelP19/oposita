// Runs backup-daily.sh for launchd. macOS gives the permission to read iCloud Drive to an app, not to a
// script, and what this app starts uses its permission. The script is fixed in Info.plist, which is
// signed, so that nobody can use this app to run another one.
import Foundation

guard let script = Bundle.main.object(forInfoDictionaryKey: "OpositaScript") as? String else {
  FileHandle.standardError.write(Data("Falta la ruta de la tarea.\n".utf8))
  exit(1)
}
let task = Process()
task.executableURL = URL(fileURLWithPath: "/bin/sh")
task.arguments = [script]
do {
  try task.run()
} catch {
  FileHandle.standardError.write(Data("\(error.localizedDescription)\n".utf8))
  exit(1)
}
task.waitUntilExit()
exit(task.terminationStatus)
