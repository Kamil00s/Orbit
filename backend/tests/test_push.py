"""Encrypting and sending, with a small HTTP server on this computer in place of Google or Apple."""

from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread

import http_ece
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from py_vapid import b64urlencode

from app.models import PushDevice
from app.push import new_keys, send_push

AUTH = b"0123456789abcdef"


class PushServer(HTTPServer):
    answer = 201
    body = b""
    signature = ""


class Handler(BaseHTTPRequestHandler):
    server: PushServer

    def do_POST(self) -> None:
        self.server.body = self.rfile.read(int(self.headers["Content-Length"]))
        self.server.signature = self.headers["Authorization"]
        self.send_response(self.server.answer)
        self.end_headers()

    def log_message(self, format: str, *args: object) -> None:
        pass  # the default writes every request to the terminal


@pytest.fixture
def server() -> Iterator[PushServer]:
    server = PushServer(("127.0.0.1", 0), Handler)  # port 0 = any free one
    Thread(target=server.serve_forever, daemon=True).start()
    yield server
    server.shutdown()
    server.server_close()


def device_at(port: int, key: ec.EllipticCurvePrivateKey) -> PushDevice:
    public = key.public_key().public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)
    return PushDevice(
        endpoint=f"http://127.0.0.1:{port}/secret",
        p256dh=b64urlencode(public),
        auth=b64urlencode(AUTH),
        language="en",
    )


def test_only_the_browser_can_read_the_message(server: PushServer) -> None:
    key = ec.generate_private_key(ec.SECP256R1())  # a real browser makes such a key itself
    keys = new_keys()

    assert send_push(device_at(server.server_port, key), "Zażółć", keys)

    assert b"Za" not in server.body
    read = http_ece.decrypt(server.body, private_key=key, auth_secret=AUTH, version="aes128gcm")
    assert read.decode() == "Zażółć"
    assert keys.public_key in server.signature


@pytest.mark.parametrize(
    ("answer", "stays"), [(201, True), (410, False), (404, False), (500, True)]
)
def test_a_device_is_gone_only_when_the_service_says_so(
    server: PushServer, answer: int, stays: bool
) -> None:
    server.answer = answer
    device = device_at(server.server_port, ec.generate_private_key(ec.SECP256R1()))

    assert send_push(device, "x", new_keys()) is stays


def test_no_internet_and_wrong_keys_are_not_a_crash() -> None:
    device = device_at(1, ec.generate_private_key(ec.SECP256R1()))  # nothing listens on port 1
    assert send_push(device, "x", new_keys())

    device.p256dh = "nonsense"
    assert send_push(device, "x", new_keys())
