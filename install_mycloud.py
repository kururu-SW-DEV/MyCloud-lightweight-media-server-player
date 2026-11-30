#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MyCloud Media Player - One-Click Installer / Updater for WD My Cloud (Gen 1)

Uploads the entire local `webplayer/` directory (including js/, jassub/, icons/,
PWA assets, api.php, fmp4_muxer.php, stream_sub.py), configures Apache
(/etc/apache2/conf.d/webplayer.conf), validates PHP/Python/Apache syntax,
restarts Apache, and verifies the live endpoint.

Usage:
  Interactive:
    python install_mycloud.py

  Non-interactive:
    python install_mycloud.py --host 192.168.0.10 --user root --password welc0me
    python install_mycloud.py --host 192.168.0.10 --user root --password welc0me --auth-user admin --auth-pass secret
    python install_mycloud.py --host 192.168.0.10 --user root --password welc0me --no-auth
"""

import argparse
import getpass
import ipaddress
import os
import posixpath
import sys
import urllib.error
import urllib.request
from pathlib import Path

try:
    import paramiko
except ImportError:
    print("Error: paramiko is required. Install it with: pip install paramiko")
    sys.exit(1)

SCRIPT_DIR = Path(__file__).resolve().parent
LOCAL_WEBPLAYER_DIR = SCRIPT_DIR / "webplayer"
REMOTE_WEBPLAYER_DIR = "/shares/webplayer"
REMOTE_APACHE_CONF = "/etc/apache2/conf.d/webplayer.conf"
REMOTE_HTPASSWD = "/etc/apache2/.htpasswd-webplayer"

SKIP_NAMES = {"watch_progress.json", "watch_progress.json.lock", ".DS_Store", "Thumbs.db"}


def infer_lan_cidr(host: str) -> str:
    try:
        ip = ipaddress.ip_address(host.strip())
        if isinstance(ip, ipaddress.IPv4Address):
            net = ipaddress.ip_network(f"{ip}/24", strict=False)
            return str(net)
    except ValueError:
        pass
    return "192.168.0.0/24"


def build_apache_conf(lan_cidr: str, use_auth: bool) -> str:
    if use_auth:
        access_block = f"""    AuthType Basic
    AuthName "MyCloud Player"
    AuthUserFile {REMOTE_HTPASSWD}
    <RequireAny>
        Require ip {lan_cidr}
        Require ip 127.0.0.1
        Require valid-user
    </RequireAny>"""
    else:
        access_block = """    Require all granted"""

    return f"""# Managed by MyCloud Media Player installer (install_mycloud.py)
# Restrict WD My Cloud admin dashboard to LAN only
<Directory "/var/www/htdocs">
    Require ip {lan_cidr}
    Require ip 127.0.0.1
</Directory>

Alias /player {REMOTE_WEBPLAYER_DIR}
<Directory {REMOTE_WEBPLAYER_DIR}>
    Options -Indexes +FollowSymLinks
    AllowOverride All
{access_block}
    DirectoryIndex index.html index.php

    <IfModule mod_deflate.c>
        AddOutputFilterByType DEFLATE text/html text/plain text/xml text/css application/javascript application/json application/manifest+json
    </IfModule>

    <IfModule mod_headers.c>
        <FilesMatch "\\.(css|js)$">
            Header set Cache-Control "max-age=604800, public"
        </FilesMatch>
    </IfModule>

    AddType application/wasm .wasm
    AddType application/manifest+json .webmanifest
</Directory>

Alias /media /shares/Public
<Directory /shares/Public>
    Options -Indexes +FollowSymLinks
    AllowOverride None
{access_block}

    <IfModule mod_headers.c>
        Header set Accept-Ranges bytes
        Header set Access-Control-Allow-Origin "*"
    </IfModule>

    AddType video/mp4 .mp4
    AddType video/webm .webm
    AddType video/x-matroska .mkv
    AddType video/ogg .ogv
    AddType text/vtt .vtt
    AddType text/plain;charset=utf-8 .smi .sami .srt .ass .ssa
</Directory>
"""


def run_ssh(client: paramiko.SSHClient, cmd: str, check: bool = True) -> str:
    _, stdout, stderr = client.exec_command(cmd)
    exit_code = stdout.channel.recv_exit_status()
    out = stdout.read().decode("utf-8", errors="replace").strip()
    err = stderr.read().decode("utf-8", errors="replace").strip()
    if check and exit_code != 0:
        raise RuntimeError(f"Remote command failed ({exit_code}): {cmd}\nSTDOUT: {out}\nSTDERR: {err}")
    return out


def ensure_remote_dir(sftp: paramiko.SFTPClient, remote_dir: str) -> None:
    parts = remote_dir.strip("/").split("/")
    cur = ""
    for part in parts:
        cur += "/" + part
        try:
            sftp.stat(cur)
        except IOError:
            sftp.mkdir(cur)


def upload_directory(sftp: paramiko.SFTPClient, local_root: Path, remote_root: str) -> int:
    count = 0
    ensure_remote_dir(sftp, remote_root)
    for dirpath, dirnames, filenames in os.walk(local_root):
        dirnames[:] = [d for d in dirnames if not d.startswith(".") and d != "__pycache__"]
        rel_dir = Path(dirpath).relative_to(local_root)
        remote_dir = remote_root if str(rel_dir) == "." else posixpath.join(remote_root, *rel_dir.parts)
        ensure_remote_dir(sftp, remote_dir)
        for fname in filenames:
            if fname in SKIP_NAMES or fname.endswith(".tmp") or fname.endswith(".bak"):
                continue
            local_file = Path(dirpath) / fname
            remote_file = posixpath.join(remote_dir, fname)
            sftp.put(str(local_file), remote_file)
            count += 1
    return count


def main() -> None:
    parser = argparse.ArgumentParser(description="Install or update MyCloud Media Player on a WD My Cloud NAS.")
    parser.add_argument("--host", help="Target WD My Cloud IP or hostname (e.g. 192.168.0.7)")
    parser.add_argument("--port", type=int, default=22, help="SSH port (default: 22)")
    parser.add_argument("--user", default="root", help="SSH username (default: root)")
    parser.add_argument("--password", help="SSH password (prompted if omitted)")
    parser.add_argument("--lan-cidr", help="LAN CIDR allowed without login (default: inferred /24 from --host)")
    parser.add_argument("--no-auth", action="store_true", help="Disable Basic Auth (open LAN access)")
    parser.add_argument("--auth-user", help="Basic Auth username for external access")
    parser.add_argument("--auth-pass", help="Basic Auth password for external access")
    parser.add_argument("--files-only", action="store_true", help="Upload webplayer files only; keep existing Apache config")
    args = parser.parse_args()

    if not LOCAL_WEBPLAYER_DIR.is_dir():
        print(f"Error: local webplayer directory not found: {LOCAL_WEBPLAYER_DIR}")
        sys.exit(1)

    host = args.host or input("Target My Cloud IP (e.g. 192.168.0.7): ").strip()
    if not host:
        print("Error: host is required.")
        sys.exit(1)

    ssh_user = args.user
    ssh_pass = args.password if args.password is not None else getpass.getpass(f"SSH password for {ssh_user}@{host}: ")
    lan_cidr = args.lan_cidr or infer_lan_cidr(host)

    use_auth = not args.no_auth
    auth_user = args.auth_user
    auth_pass = args.auth_pass
    if not args.files_only and use_auth and not auth_user:
        ans = input("Enable Basic Auth for external access? (LAN stays passwordless) [y/N]: ").strip().lower()
        if ans == "y":
            auth_user = input("Basic Auth username [player]: ").strip() or "player"
            auth_pass = getpass.getpass(f"Basic Auth password for {auth_user}: ")
        else:
            use_auth = False

    print(f"\n[1/5] Connecting to {ssh_user}@{host}:{args.port} ...")
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(hostname=host, port=args.port, username=ssh_user, password=ssh_pass, timeout=15)

    try:
        print(f"[2/5] Uploading webplayer/ -> {REMOTE_WEBPLAYER_DIR} ...")
        sftp = client.open_sftp()
        uploaded = upload_directory(sftp, LOCAL_WEBPLAYER_DIR, REMOTE_WEBPLAYER_DIR)
        print(f"      Uploaded {uploaded} files.")

        # Remove legacy monolith app.js if upgrading from older versions
        run_ssh(client, f"rm -f {REMOTE_WEBPLAYER_DIR}/app.js", check=False)

        # Ensure executable bit on stream_sub.py and writable dir for watch_progress.json
        run_ssh(
            client,
            f"chmod 755 {REMOTE_WEBPLAYER_DIR}/stream_sub.py && "
            f"chmod 775 {REMOTE_WEBPLAYER_DIR} && "
            f"chown -R www-data:www-data {REMOTE_WEBPLAYER_DIR} 2>/dev/null || chmod 777 {REMOTE_WEBPLAYER_DIR}",
            check=False,
        )

        if not args.files_only:
            print(f"[3/5] Configuring Apache ({REMOTE_APACHE_CONF}) ...")
            if use_auth and auth_user and auth_pass:
                # Create or update .htpasswd-webplayer safely via htpasswd
                safe_user = auth_user.replace("'", "'\"'\"'")
                safe_pass = auth_pass.replace("'", "'\"'\"'")
                run_ssh(client, f"htpasswd -cb {REMOTE_HTPASSWD} '{safe_user}' '{safe_pass}'")
                run_ssh(client, f"chmod 640 {REMOTE_HTPASSWD} && chgrp www-data {REMOTE_HTPASSWD} 2>/dev/null || true", check=False)

            run_ssh(client, f"[ -f {REMOTE_APACHE_CONF} ] && cp {REMOTE_APACHE_CONF} {REMOTE_APACHE_CONF}.bak || true", check=False)
            conf_text = build_apache_conf(lan_cidr, use_auth)
            with sftp.open(REMOTE_APACHE_CONF, "w") as fp:
                fp.write(conf_text)
        else:
            print("[3/5] Skipping Apache config (--files-only).")

        sftp.close()

        print("[4/5] Validating PHP, Python, and Apache syntax & restarting Apache ...")
        run_ssh(client, f"php -l {REMOTE_WEBPLAYER_DIR}/api.php")
        run_ssh(client, f"php -l {REMOTE_WEBPLAYER_DIR}/fmp4_muxer.php")
        run_ssh(client, f"python -m py_compile {REMOTE_WEBPLAYER_DIR}/stream_sub.py")
        run_ssh(client, ". /etc/apache2/envvars && apache2 -t && /etc/init.d/apache2 restart")

        print("[5/5] Verifying live HTTP endpoint ...")
        url = f"http://{host}/player/"
        try:
            with urllib.request.urlopen(url, timeout=10) as resp:
                code = resp.status
        except urllib.error.HTTPError as he:
            code = he.code
        except Exception as exc:
            code = f"ERR ({exc})"

        print(f"\nInstallation complete! HTTP status: {code}")
        print(f"Open in browser: {url}")
    finally:
        client.close()


if __name__ == "__main__":
    main()
