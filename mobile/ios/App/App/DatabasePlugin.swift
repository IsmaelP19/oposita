import Capacitor
import SQLite3

/// The SQLite that comes with iOS. Values travel as JSON: text, numbers and null.
@objc(DatabasePlugin)
class DatabasePlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "DatabasePlugin"
    let jsName = "Database"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "run", returnType: CAPPluginReturnPromise)
    ]

    private let queue = DispatchQueue(label: "com.getincouch.Oposita.database")
    private var connection: OpaquePointer?

    struct DatabaseError: LocalizedError {
        let errorDescription: String?
    }

    /// Runs one statement and returns its rows.
    @objc func run(_ call: CAPPluginCall) {
        let sql = call.getString("sql") ?? ""
        let values = call.getArray("values") ?? []
        queue.async {
            do {
                call.resolve(["rows": try self.rows(sql, values)])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    private func open() throws -> OpaquePointer {
        if let connection { return connection }
        let folder = try FileManager.default.url(
            for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        var opened: OpaquePointer?
        guard sqlite3_open(folder.appendingPathComponent("oposita.sqlite").path, &opened) == SQLITE_OK,
              let opened else {
            sqlite3_close(opened)
            throw DatabaseError(errorDescription: "No se pueden abrir los datos guardados.")
        }
        sqlite3_exec(opened, "PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON", nil, nil, nil)
        connection = opened
        return opened
    }

    private func rows(_ sql: String, _ values: [Any]) throws -> [[String: Any]] {
        let database = try open()
        func failure() -> DatabaseError {
            DatabaseError(errorDescription: String(cString: sqlite3_errmsg(database)))
        }
        var statement: OpaquePointer?
        guard sqlite3_prepare_v2(database, sql, -1, &statement, nil) == SQLITE_OK else { throw failure() }
        defer { sqlite3_finalize(statement) }

        let copied = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
        for (index, value) in values.enumerated() {
            let position = Int32(index + 1)
            let status = switch value {
            case let text as String: sqlite3_bind_text(statement, position, text, -1, copied)
            case let number as NSNumber where CFNumberIsFloatType(number):
                sqlite3_bind_double(statement, position, number.doubleValue)
            case let number as NSNumber: sqlite3_bind_int64(statement, position, number.int64Value)
            default: sqlite3_bind_null(statement, position)
            }
            guard status == SQLITE_OK else { throw failure() }
        }

        var rows: [[String: Any]] = []
        while true {
            switch sqlite3_step(statement) {
            case SQLITE_DONE: return rows
            case SQLITE_ROW: rows.append(row(statement))
            default: throw failure()
            }
        }
    }

    private func row(_ statement: OpaquePointer?) -> [String: Any] {
        var row: [String: Any] = [:]
        for column in 0..<sqlite3_column_count(statement) {
            let name = String(cString: sqlite3_column_name(statement, column))
            row[name] = switch sqlite3_column_type(statement, column) {
            case SQLITE_INTEGER: sqlite3_column_int64(statement, column)
            case SQLITE_FLOAT: sqlite3_column_double(statement, column)
            case SQLITE_TEXT: String(cString: sqlite3_column_text(statement, column))
            default: NSNull()
            }
        }
        return row
    }
}
