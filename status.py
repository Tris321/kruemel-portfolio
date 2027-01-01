#!/usr/bin/env python3
"""Fragt den Minecraft-Proxy nach der Spielerzahl und die Dienste fürs Wiki nach
online/offline und schreibt beides nach status.json.
Aufruf: python3 status.py /srv/kruemellab/status.json [host] [port]

Die Adressen der Dienste stehen nur auf dem Server in ~/.config/kruemel-wiki/ziele.json,
Form: {"jellyfin": ["adresse", 1234]}. Veröffentlicht wird pro Dienst nur wahr oder falsch."""
import json, os, socket, struct, sys, time
from concurrent.futures import ThreadPoolExecutor

ZIELE = os.path.expanduser("~/.config/kruemel-wiki/ziele.json")


def varint(n):
    out = b""
    while True:
        byte, n = n & 0x7F, n >> 7
        out += bytes([byte | (0x80 if n else 0)])
        if not n:
            return out


def read_varint(stream):
    n = 0
    for shift in range(0, 35, 7):
        byte = stream.read(1)
        if not byte:
            raise ConnectionError("Verbindung beendet")
        n |= (byte[0] & 0x7F) << shift
        if not byte[0] & 0x80:
            return n
    raise ValueError("VarInt zu lang")


def players_online(host, port):
    with socket.create_connection((host, port), timeout=5) as sock:
        name = host.encode()
        handshake = b"\x00" + varint(767) + varint(len(name)) + name + struct.pack(">H", port) + b"\x01"
        sock.sendall(varint(len(handshake)) + handshake + b"\x01\x00")
        stream = sock.makefile("rb")
        read_varint(stream)  # Paketlänge
        read_varint(stream)  # Paket-ID
        data = stream.read(read_varint(stream))
    return int(json.loads(data)["players"]["online"])


def erreichbar(ziel):
    for _ in range(2):  # ein verlorenes Paket soll nicht als Ausfall gelten
        try:
            with socket.create_connection((ziel[0], int(ziel[1])), timeout=3):
                return True
        except OSError:
            pass
    return False


def dienste():
    try:
        with open(ZIELE) as f:
            ziele = json.load(f)
        with ThreadPoolExecutor(16) as pool:
            return dict(zip(ziele, pool.map(erreichbar, ziele.values())))
    except (OSError, ValueError, AttributeError, TypeError, IndexError) as fehler:
        print("Dienste nicht geprüft:", fehler, file=sys.stderr)
        return {}


def main():
    target = sys.argv[1]
    host = sys.argv[2] if len(sys.argv) > 2 else "mc.xn--krmel-lva.me"
    port = int(sys.argv[3]) if len(sys.argv) > 3 else 25565
    status = {"online": False, "players": 0, "updated": int(time.time())}
    try:
        status.update(online=True, players=players_online(host, port))
    except (OSError, ValueError, KeyError):
        pass
    status["dienste"] = dienste()
    with open(target + ".tmp", "w") as f:
        json.dump(status, f)
    os.replace(target + ".tmp", target)


if __name__ == "__main__":
    main()
