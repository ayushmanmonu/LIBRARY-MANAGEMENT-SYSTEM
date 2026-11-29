#!/usr/bin/env python3
"""
Local web server + persistent SQLite database for RABINDRANATH TAGORE LIBRARY.
Run:
    python3 server.py
"""

import http.server
import json
import os
import random
import socketserver
import sqlite3
import sys
import threading
import urllib.parse
import webbrowser
from datetime import datetime, timezone

DEFAULT_PORT = 8080
DIRECTORY = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get("LIBRARY_DB_PATH", os.path.join(DIRECTORY, "library.db"))
DB_LOCK = threading.Lock()
ACTIVE_PORT = int(os.environ.get("PORT", DEFAULT_PORT))

DEFAULT_ADMIN = {
    "username": "admin",
    "password": "admin123",
    "name": "Tagore Library Admin",
    "role": "Super Admin",
    "email": "admin@tagorelibrary.com",
    "phone": "",
    "libraryName": "RABINDRANATH TAGORE LIBRARY",
    "libraryCode": "1001",
    "workspaceOwner": "admin",
    "createdAt": "2026-01-01T00:00:00.000Z",
}


def is_admin_role(role):
    return str(role or "").strip() in ("Library Administrator", "Super Admin")


def generate_unique_library_code(conn):
    used = {
        row["library_code"]
        for row in conn.execute("SELECT library_code FROM accounts WHERE library_code != ''").fetchall()
    }
    for _ in range(200):
        code = str(random.randint(1000, 9999))
        if code not in used:
            return code
    return str(random.randint(1000, 9999))


def get_db_connection():
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with DB_LOCK:
        conn = get_db_connection()
        try:
            conn.execute("PRAGMA journal_mode=WAL;")
            conn.execute("PRAGMA synchronous=NORMAL;")
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS accounts (
                    username TEXT PRIMARY KEY,
                    display_username TEXT NOT NULL,
                    password TEXT NOT NULL,
                    name TEXT NOT NULL,
                    role TEXT NOT NULL,
                    email TEXT DEFAULT '',
                    phone TEXT DEFAULT '',
                    library_name TEXT DEFAULT '',
                    library_code TEXT DEFAULT '',
                    workspace_owner TEXT DEFAULT '',
                    assigned_shift_id TEXT DEFAULT '',
                    assigned_shift_name TEXT DEFAULT '',
                    created_at TEXT NOT NULL
                )
                """
            )
            for col_sql in (
                "ALTER TABLE accounts ADD COLUMN library_code TEXT DEFAULT ''",
                "ALTER TABLE accounts ADD COLUMN workspace_owner TEXT DEFAULT ''",
                "ALTER TABLE accounts ADD COLUMN assigned_shift_id TEXT DEFAULT ''",
                "ALTER TABLE accounts ADD COLUMN assigned_shift_name TEXT DEFAULT ''",
            ):
                try:
                    conn.execute(col_sql)
                except sqlite3.OperationalError:
                    pass
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS workspace_data (
                    username TEXT NOT NULL,
                    data_key TEXT NOT NULL,
                    data_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    PRIMARY KEY (username, data_key)
                )
                """
            )
            cur = conn.execute("SELECT COUNT(*) AS cnt FROM accounts")
            if cur.fetchone()["cnt"] == 0:
                conn.execute(
                    """
                    INSERT INTO accounts (
                        username, display_username, password, name, role,
                        email, phone, library_name, library_code, workspace_owner, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        DEFAULT_ADMIN["username"].lower(),
                        DEFAULT_ADMIN["username"],
                        DEFAULT_ADMIN["password"],
                        DEFAULT_ADMIN["name"],
                        DEFAULT_ADMIN["role"],
                        DEFAULT_ADMIN["email"],
                        DEFAULT_ADMIN["phone"],
                        DEFAULT_ADMIN["libraryName"],
                        DEFAULT_ADMIN["libraryCode"],
                        DEFAULT_ADMIN["workspaceOwner"],
                        DEFAULT_ADMIN["createdAt"],
                    ),
                )
            # Backfill 4-digit library codes for existing admin accounts
            admins_missing = conn.execute(
                "SELECT username, role FROM accounts WHERE library_code IS NULL OR library_code = ''"
            ).fetchall()
            for row in admins_missing:
                if is_admin_role(row["role"]):
                    code = "1001" if row["username"] == "admin" else generate_unique_library_code(conn)
                    conn.execute(
                        "UPDATE accounts SET library_code = ?, workspace_owner = ? WHERE username = ?",
                        (code, row["username"], row["username"]),
                    )
            conn.commit()
        finally:
            conn.close()


def parse_shift_ids(raw_val):
    text = str(raw_val or "").strip()
    if not text:
        return []
    if text.startswith("["):
        try:
            parsed = json.loads(text)
            if isinstance(parsed, list):
                return [str(x).strip() for x in parsed if str(x).strip()]
        except Exception:
            pass
    return [s.strip() for s in text.split(",") if s.strip()]


def row_to_account(row):
    shift_ids = parse_shift_ids(row["assigned_shift_id"] if "assigned_shift_id" in row.keys() else "")
    return {
        "username": row["display_username"],
        "password": row["password"],
        "name": row["name"],
        "role": row["role"],
        "email": row["email"] or "",
        "phone": row["phone"] or "",
        "libraryName": row["library_name"] or "",
        "libraryCode": row["library_code"] or "",
        "workspaceOwner": row["workspace_owner"] or (row["username"] or "admin"),
        "assignedShiftIds": shift_ids,
        "assignedShiftId": shift_ids[0] if shift_ids else "",
        "assignedShiftName": row["assigned_shift_name"] or "",
        "createdAt": row["created_at"] or "",
    }


def digits_only(value):
    return "".join(ch for ch in str(value or "") if ch.isdigit())


class LibraryHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def log_message(self, format, *args):
        sys.stderr.write(f"[{self.log_date_time_string()}] {self.address_string()} - {format % args}\n")

    def _send_json(self, status_code, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def _read_json_body(self):
        length = int(self.headers.get("Content-Length", 0) or 0)
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/health":
            self._send_json(200, {"ok": True, "db": os.path.basename(DB_PATH)})
            return

        if parsed.path == "/api/server-info":
            lan_ip = get_local_ip()
            host_header = self.headers.get("Host", "")
            port = ACTIVE_PORT
            if ":" in host_header:
                try:
                    port = int(host_header.split(":")[-1])
                except ValueError:
                    pass
            self._send_json(200, {
                "localIp": lan_ip,
                "port": port,
                "lanUrl": f"http://{lan_ip}:{port}",
            })
            return

        if parsed.path == "/api/accounts":
            with DB_LOCK:
                conn = get_db_connection()
                try:
                    rows = conn.execute("SELECT * FROM accounts ORDER BY created_at ASC").fetchall()
                    self._send_json(200, {"accounts": [row_to_account(r) for r in rows]})
                finally:
                    conn.close()
            return

        if parsed.path == "/api/workspace":
            qs = urllib.parse.parse_qs(parsed.query)
            username = (qs.get("username", ["admin"])[0] or "admin").strip().lower()
            with DB_LOCK:
                conn = get_db_connection()
                try:
                    rows = conn.execute(
                        "SELECT data_key, data_json FROM workspace_data WHERE username = ?",
                        (username,),
                    ).fetchall()
                    data = {r["data_key"]: r["data_json"] for r in rows}
                    self._send_json(200, {"username": username, "data": data})
                finally:
                    conn.close()
            return

        if parsed.path == "/api/workspace/shifts-by-code":
            qs = urllib.parse.parse_qs(parsed.query)
            code = (qs.get("code", [""])[0] or "").strip()
            if len(code) != 4 or not code.isdigit():
                self._send_json(400, {"success": False, "message": "Invalid 4-digit code."})
                return
            with DB_LOCK:
                conn = get_db_connection()
                try:
                    rows = conn.execute("SELECT * FROM accounts WHERE library_code = ?", (code,)).fetchall()
                    admin_row = next((r for r in rows if is_admin_role(r["role"])), None)
                    if not admin_row:
                        self._send_json(404, {"success": False, "message": "Library code not found."})
                        return
                    ws_row = conn.execute(
                        "SELECT data_json FROM workspace_data WHERE username = ? AND data_key = 'apex_shifts_v3'",
                        (admin_row["username"],),
                    ).fetchone()
                    shifts = json.loads(ws_row["data_json"]) if ws_row and ws_row["data_json"] else []
                    self._send_json(200, {
                        "success": True,
                        "libraryName": admin_row["library_name"] or "",
                        "shifts": shifts,
                    })
                finally:
                    conn.close()
            return

        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        try:
            body = self._read_json_body()
        except Exception as exc:
            self._send_json(400, {"success": False, "message": f"Invalid JSON: {exc}"})
            return

        if parsed.path == "/api/accounts/register":
            name = str(body.get("name", "")).strip()
            username = str(body.get("username", "")).strip()
            email = str(body.get("email", "")).strip()
            phone = str(body.get("phone", "")).strip()
            library_name = str(body.get("libraryName", "")).strip()
            role = str(body.get("role", "Library Administrator")).strip() or "Library Administrator"
            password = str(body.get("password", "")).strip()

            if not name or not username or not password:
                self._send_json(400, {"success": False, "message": "Please fill in all required fields (Name, Username, Password)."})
                return
            if len(username) < 3:
                self._send_json(400, {"success": False, "message": "Username must be at least 3 characters long."})
                return
            if len(password) < 4:
                self._send_json(400, {"success": False, "message": "Password must be at least 4 characters long."})
                return

            clean_user = username.lower()
            clean_email = email.lower()
            clean_phone_digits = digits_only(phone)
            final_email = email or f"{clean_user}@tagorelibrary.com"
            final_library = library_name or f"{name}'s Library"
            raw_code = str(body.get("libraryCode", "")).strip()
            created_at = str(body.get("createdAt") or datetime.now(timezone.utc).isoformat())

            with DB_LOCK:
                conn = get_db_connection()
                try:
                    existing = conn.execute("SELECT * FROM accounts").fetchall()
                    for row in existing:
                        if row["username"] == clean_user:
                            self._send_json(409, {"success": False, "message": f'Username "{username}" already exists. Please choose a different username.'})
                            return
                        if clean_email and (row["email"] or "").lower() == clean_email:
                            self._send_json(409, {"success": False, "message": f'Email "{email}" is already registered to another account.'})
                            return
                        if len(clean_phone_digits) >= 6 and digits_only(row["phone"]) == clean_phone_digits:
                            self._send_json(409, {"success": False, "message": f'Phone "{phone}" is already registered to another account.'})
                            return

                    raw_shift_ids = body.get("assignedShiftIds")
                    if isinstance(raw_shift_ids, list):
                        shift_ids_list = [str(x).strip() for x in raw_shift_ids if str(x).strip()]
                    else:
                        single_id = str(body.get("assignedShiftId", "")).strip()
                        shift_ids_list = [single_id] if single_id else []
                    assigned_shift_id = json.dumps(shift_ids_list) if shift_ids_list else ""
                    assigned_shift_name = str(body.get("assignedShiftName", "")).strip()

                    if is_admin_role(role):
                        final_code = generate_unique_library_code(conn)
                        workspace_owner = clean_user
                        assigned_shift_id = ""
                        assigned_shift_name = ""
                        shift_ids_list = []
                    else:
                        if len(raw_code) != 4 or not raw_code.isdigit():
                            self._send_json(400, {"success": False, "message": "Please enter the 4-digit Library Connect Code from your Library Administrator."})
                            return
                        admin_match = next(
                            (r for r in existing if (r["library_code"] or "") == raw_code and is_admin_role(r["role"])),
                            None,
                        )
                        if not admin_match:
                            self._send_json(400, {"success": False, "message": f'Invalid 4-digit Library Connect Code "{raw_code}". Please check with your Library Administrator.'})
                            return
                        final_code = raw_code
                        workspace_owner = admin_match["username"]
                        final_library = admin_match["library_name"] or final_library

                    conn.execute(
                        """
                        INSERT INTO accounts (
                            username, display_username, password, name, role,
                            email, phone, library_name, library_code, workspace_owner,
                            assigned_shift_id, assigned_shift_name, created_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            clean_user,
                            username,
                            password,
                            name,
                            role,
                            final_email,
                            phone,
                            final_library,
                            final_code,
                            workspace_owner,
                            assigned_shift_id,
                            assigned_shift_name,
                            created_at,
                        ),
                    )
                    conn.commit()
                    account = {
                        "username": username,
                        "password": password,
                        "name": name,
                        "role": role,
                        "email": final_email,
                        "phone": phone,
                        "libraryName": final_library,
                        "libraryCode": final_code,
                        "workspaceOwner": workspace_owner,
                        "assignedShiftIds": shift_ids_list,
                        "assignedShiftId": shift_ids_list[0] if shift_ids_list else "",
                        "assignedShiftName": assigned_shift_name,
                        "createdAt": created_at,
                    }
                    self._send_json(200, {"success": True, "account": account})
                finally:
                    conn.close()
            return

        if parsed.path == "/api/accounts/update-shifts":
            clean_user = str(body.get("username", "")).strip().lower()
            raw_shift_ids = body.get("assignedShiftIds") or []
            if not isinstance(raw_shift_ids, list) or len(raw_shift_ids) == 0:
                self._send_json(400, {"success": False, "message": "Please select at least one shift."})
                return
            shift_ids_list = [str(x).strip() for x in raw_shift_ids if str(x).strip()]
            assigned_shift_name = str(body.get("assignedShiftName", "")).strip()
            with DB_LOCK:
                conn = get_db_connection()
                try:
                    row = conn.execute("SELECT * FROM accounts WHERE username = ?", (clean_user,)).fetchone()
                    if not row:
                        self._send_json(404, {"success": False, "message": "Account not found."})
                        return
                    conn.execute(
                        "UPDATE accounts SET assigned_shift_id = ?, assigned_shift_name = ? WHERE username = ?",
                        (json.dumps(shift_ids_list), assigned_shift_name, clean_user),
                    )
                    conn.commit()
                    self._send_json(200, {
                        "success": True,
                        "assignedShiftIds": shift_ids_list,
                        "assignedShiftName": assigned_shift_name,
                    })
                finally:
                    conn.close()
            return

        if parsed.path == "/api/accounts/regenerate-code":
            clean_user = str(body.get("username", "")).strip().lower()
            if not clean_user:
                self._send_json(400, {"success": False, "message": "Missing username."})
                return
            with DB_LOCK:
                conn = get_db_connection()
                try:
                    row = conn.execute("SELECT * FROM accounts WHERE username = ?", (clean_user,)).fetchone()
                    if not row or not is_admin_role(row["role"]):
                        self._send_json(403, {"success": False, "message": "Only Library Administrators can regenerate the 4-digit library code."})
                        return
                    new_code = generate_unique_library_code(conn)
                    conn.execute(
                        "UPDATE accounts SET library_code = ? WHERE username = ? OR workspace_owner = ?",
                        (new_code, clean_user, clean_user),
                    )
                    conn.commit()
                    self._send_json(200, {"success": True, "libraryCode": new_code})
                finally:
                    conn.close()
            return

        if parsed.path == "/api/accounts/login":
            raw_id = str(body.get("identifier", "")).strip()
            clean_id = raw_id.lower()
            clean_digits = digits_only(raw_id)
            clean_pass = str(body.get("password", "")).strip()

            if not clean_id or not clean_pass:
                self._send_json(400, {"success": False, "message": "Please enter your username/email/phone and password."})
                return

            with DB_LOCK:
                conn = get_db_connection()
                try:
                    rows = conn.execute("SELECT * FROM accounts").fetchall()
                    matched = None
                    for row in rows:
                        if row["password"] != clean_pass:
                            continue
                        row_user = (row["display_username"] or "").lower()
                        row_email = (row["email"] or "").lower()
                        row_phone = (row["phone"] or "").strip()
                        row_digits = digits_only(row_phone)
                        if (
                            row_user == clean_id
                            or (row_email and row_email == clean_id)
                            or (row_phone and (row_phone == raw_id or (len(clean_digits) >= 6 and row_digits == clean_digits)))
                        ):
                            matched = row_to_account(row)
                            break

                    if not matched:
                        self._send_json(401, {
                            "success": False,
                            "message": "Invalid credentials! Check your username, email, or phone & password, or use demo 'admin' / 'admin123'.",
                        })
                        return

                    self._send_json(200, {"success": True, "account": matched})
                finally:
                    conn.close()
            return

        if parsed.path == "/api/workspace/set":
            username = str(body.get("username", "admin")).strip().lower() or "admin"
            data_key = str(body.get("key", "")).strip()
            data_json = str(body.get("value", ""))
            if not data_key:
                self._send_json(400, {"success": False, "message": "Missing key."})
                return
            now = datetime.now(timezone.utc).isoformat()
            with DB_LOCK:
                conn = get_db_connection()
                try:
                    conn.execute(
                        """
                        INSERT OR REPLACE INTO workspace_data (username, data_key, data_json, updated_at)
                        VALUES (?, ?, ?, ?)
                        """,
                        (username, data_key, data_json, now),
                    )
                    conn.commit()
                finally:
                    conn.close()
            self._send_json(200, {"success": True})
            return

        if parsed.path == "/api/workspace/bulk":
            username = str(body.get("username", "admin")).strip().lower() or "admin"
            entries = body.get("entries", {})
            if not isinstance(entries, dict):
                self._send_json(400, {"success": False, "message": "Invalid entries."})
                return
            now = datetime.now(timezone.utc).isoformat()
            with DB_LOCK:
                conn = get_db_connection()
                try:
                    for data_key, data_json in entries.items():
                        conn.execute(
                            """
                            INSERT OR REPLACE INTO workspace_data (username, data_key, data_json, updated_at)
                            VALUES (?, ?, ?, ?)
                            """,
                            (username, str(data_key), str(data_json), now),
                        )
                    conn.commit()
                finally:
                    conn.close()
            self._send_json(200, {"success": True})
            return

        self._send_json(404, {"success": False, "message": "Unknown API endpoint."})

    def do_DELETE(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/workspace":
            qs = urllib.parse.parse_qs(parsed.query)
            username = (qs.get("username", ["admin"])[0] or "admin").strip().lower()
            data_key = (qs.get("key", [""])[0] or "").strip()
            with DB_LOCK:
                conn = get_db_connection()
                try:
                    if data_key:
                        conn.execute(
                            "DELETE FROM workspace_data WHERE username = ? AND data_key = ?",
                            (username, data_key),
                        )
                    else:
                        conn.execute("DELETE FROM workspace_data WHERE username = ?", (username,))
                    conn.commit()
                finally:
                    conn.close()
            self._send_json(200, {"success": True})
            return
        self._send_json(404, {"success": False, "message": "Unknown API endpoint."})


def get_local_ip():
    import socket
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            return s.getsockname()[0]
    except Exception:
        return "127.0.0.1"


def find_available_port(start_port=DEFAULT_PORT):
    import socket
    port = start_port
    while port < start_port + 50:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(("127.0.0.1", port)) != 0:
                return port
        port += 1
    return DEFAULT_PORT


def main():
    global ACTIVE_PORT
    os.chdir(DIRECTORY)
    init_db()
    env_port = os.environ.get("PORT")
    port = int(env_port) if env_port else find_available_port()
    ACTIVE_PORT = port
    url = f"http://localhost:{port}"
    lan_ip = get_local_ip()
    lan_url = f"http://{lan_ip}:{port}"

    print("=" * 64)
    print(" 📚 RABINDRANATH TAGORE LIBRARY — Web Server + SQLite DB")
    print("=" * 64)
    print(f" Directory              : {DIRECTORY}")
    print(f" Database               : {DB_PATH}")
    print(f" Local URL (Device 1)   : {url}")
    print(f" Network URL (Device 2) : {lan_url}")
    print("=" * 64)
    print(" Open the Network URL on your 2nd device (same Wi-Fi) to share")
    print(" the same accounts & database. Press Ctrl+C to stop server.\n")

    if not env_port:
        try:
            webbrowser.open(url)
        except Exception:
            pass

    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("", port), LibraryHTTPRequestHandler) as httpd:
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nShutting down server. Goodbye!")
            httpd.shutdown()


if __name__ == "__main__":
    main()
