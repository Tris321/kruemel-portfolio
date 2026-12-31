#!/usr/bin/env python3
"""Fragt den Minecraft-Proxy nach der Spielerzahl und schreibt status.json.
Aufruf: python3 status.py /srv/kruemel-test/status.json [host] [port]"""
import json, os, socket, struct, sys, time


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


def main():
    target = sys.argv[1]
    host = sys.argv[2] if len(sys.argv) > 2 else "mc.xn--krmel-lva.me"
    port = int(sys.argv[3]) if len(sys.argv) > 3 else 25565
    status = {"online": False, "players": 0, "updated": int(time.time())}
    try:
        status.update(online=True, players=players_online(host, port))
    except (OSError, ValueError, KeyError):
        pass
    with open(target + ".tmp", "w") as f:
        json.dump(status, f)
    os.replace(target + ".tmp", target)


if __name__ == "__main__":
    main()
