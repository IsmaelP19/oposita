import Capacitor
import SQLite3

/// The SQLite that comes with iOS. Values travel as JSON: text, numbers and null.
@objc(DatabasePlugin)
class DatabasePlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "DatabasePlugin"
    let jsName = "Database"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "run", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "write", returnType: CAPPluginReturnPromise)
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

    /// Runs all the statements, each one once for every list of values, or none of them.
    @objc func write(_ call: CAPPluginCall) {
        let writes = (call.getArray("writes") ?? []).compactMap { $0 as? [String: Any] }
        queue.async {
            do {
                try self.transaction { database in
                    for write in writes {
                        let lists = write["values"] as? [[Any]] ?? []
                        if lists.isEmpty { continue }
                        let statement = try self.prepare(write["sql"] as? String ?? "", in: database)
                        defer { sqlite3_finalize(statement) }
                        for values in lists {
                            try self.bind(values, to: statement, in: database)
                            while try self.step(statement, in: database) {}
                            sqlite3_reset(statement)
                        }
                    }
                }
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    private func transaction(_ work: (OpaquePointer) throws -> Void) throws {
        let database = try open()
        func execute(_ sql: String) throws {
            guard sqlite3_exec(database, sql, nil, nil, nil) == SQLITE_OK else { throw failure(database) }
        }
        try execute("BEGIN IMMEDIATE")
        do {
            try work(database)
            try execute("COMMIT")
        } catch {
            sqlite3_exec(database, "ROLLBACK", nil, nil, nil)
            throw error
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

    private func failure(_ database: OpaquePointer) -> DatabaseError {
        DatabaseError(errorDescription: String(cString: sqlite3_errmsg(database)))
    }

    private func rows(_ sql: String, _ values: [Any]) throws -> [[String: Any]] {
        let database = try open()
        let statement = try prepare(sql, in: database)
        defer { sqlite3_finalize(statement) }
        try bind(values, to: statement, in: database)
        var rows: [[String: Any]] = []
        while try step(statement, in: database) { rows.append(row(statement)) }
        return rows
    }

    private func prepare(_ sql: String, in database: OpaquePointer) throws -> OpaquePointer? {
        var statement: OpaquePointer?
        guard sqlite3_prepare_v2(database, sql, -1, &statement, nil) == SQLITE_OK else { throw failure(database) }
        return statement
    }

    private func bind(_ values: [Any], to statement: OpaquePointer?, in database: OpaquePointer) throws {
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
            guard status == SQLITE_OK else { throw failure(database) }
        }
    }

    /// True if there is a row, and false at the end.
    private func step(_ statement: OpaquePointer?, in database: OpaquePointer) throws -> Bool {
        switch sqlite3_step(statement) {
        case SQLITE_ROW: return true
        case SQLITE_DONE: return false
        default: throw failure(database)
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
