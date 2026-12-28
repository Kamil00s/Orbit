"""Sending notifications to browsers (Web Push).

We don't talk to the phone directly. The browser gives us an address at its maker's push service
(Apple, Google, Mozilla), we send an encrypted message there, and the service delivers it.
"""

import logging

from cryptography.hazmat.primitives.serialization import Encoding, PublicFormat
from py_vapid import Vapid02, b64urlencode  # type: ignore[import-untyped]  # it has no types
from pywebpush import WebPushException, webpush  # type: ignore[import-untyped]

from app.config import settings
from app.models import PushDevice, PushKeys

logger = logging.getLogger(__name__)

KEEP_FOR = 3600  # seconds; a phone that is off longer than that doesn't need the reminder anymore
GONE = (404, 410)  # answers that mean: this device doesn't want notifications anymore


def new_keys() -> PushKeys:
    vapid = Vapid02()  # VAPID = the standard that says how a server signs its notifications
    vapid.generate_keys()
    public = vapid.public_key.public_bytes(Encoding.X962, PublicFormat.UncompressedPoint)
    return PushKeys(private_key=vapid.private_pem().decode(), public_key=b64urlencode(public))


def send_push(device: PushDevice, message: str, keys: PushKeys) -> bool:
    """Sends one message. False = the device is gone and should be forgotten."""
    try:
        webpush(
            {
                "endpoint": device.endpoint,
                "keys": {"p256dh": device.p256dh, "auth": device.auth},
            },
            message,
            vapid_private_key=Vapid02.from_pem(keys.private_key.encode()),
            vapid_claims={"sub": settings.push_contact},
            ttl=KEEP_FOR,
            timeout=10,
        )
    except WebPushException as error:
        status = None if error.response is None else error.response.status_code
        logger.warning("A notification was refused, status %s", status)
        return status not in GONE
    except (OSError, ValueError) as error:
        # OSError: no internet. ValueError: the device sent keys that make no sense.
        # Only the kind of the error: its text contains the secret address of the device.
        logger.warning("A notification was not sent: %s", type(error).__name__)
    return True
