"""Push notifications. Each device row says how to reach it:
  kind="expo" -> Expo Push Service (which relays through FCM on Android / APNs on iOS)
  kind="fcm"  -> Firebase Cloud Messaging directly via firebase-admin (needs FIREBASE_CREDENTIALS)
If nothing is configured the message is just logged, so the app works with zero setup."""
import logging

import httpx

from . import config

log = logging.getLogger("fittrack.push")
EXPO_URL = "https://exp.host/--/api/v2/push/send"
_fcm_ready = None


def _send_expo(tokens: list[str], title: str, body: str, data: dict) -> None:
    msgs = [{"to": t, "title": title, "body": body, "data": data, "sound": "default"} for t in tokens]
    r = httpx.post(EXPO_URL, json=msgs, timeout=10)
    log.info("Expo push -> %s %s", r.status_code, r.text[:200])


def _send_fcm(tokens: list[str], title: str, body: str, data: dict) -> None:
    global _fcm_ready
    if not config.FIREBASE_CREDENTIALS:
        log.warning("FCM token present but FIREBASE_CREDENTIALS is not set; skipping")
        return
    import firebase_admin
    from firebase_admin import credentials, messaging
    if _fcm_ready is None:
        firebase_admin.initialize_app(credentials.Certificate(config.FIREBASE_CREDENTIALS))
        _fcm_ready = True
    for t in tokens:
        messaging.send(messaging.Message(
            token=t, notification=messaging.Notification(title=title, body=body),
            data={k: str(v) for k, v in data.items()}))


def send(devices, title: str, body: str, data: dict | None = None) -> None:
    """Never raises: a push failure must not break an API request."""
    data = data or {}
    by_kind: dict[str, list[str]] = {}
    for d in devices:
        by_kind.setdefault(d.kind, []).append(d.token)
    for kind, tokens in by_kind.items():
        try:
            (_send_expo if kind == "expo" else _send_fcm)(tokens, title, body, data)
        except Exception:  # noqa: BLE001
            log.exception("Push via %s failed", kind)
    if not by_kind:
        log.info("PUSH (no devices registered): %s - %s", title, body)
