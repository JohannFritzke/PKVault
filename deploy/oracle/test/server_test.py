"""
End-to-end tests of the PokéHome PocketBase setup (migrations + pb_hooks), against a LOCAL PocketBase.

    pocketbase superuser upsert admin@test.local TestAdmin12345 --dir ./inst/pb_data --migrationsDir <repo>/deploy/oracle/pb_migrations
    pocketbase serve --http=127.0.0.1:8099 --dir ./inst/pb_data --migrationsDir <repo>/deploy/oracle/pb_migrations --hooksDir <repo>/deploy/oracle/pb_hooks
    python server_test.py

Use a throwaway data dir: the script creates test users, trades and backups. Never run it against the real server.
"""
import json, uuid, urllib.request, urllib.error, sys, time, io, zipfile, hashlib

BASE = "http://127.0.0.1:8099"
results = []

def req(method, path, token=None, body=None, files=None, raw=False):
    headers = {}
    data = None
    if files is not None:
        boundary = uuid.uuid4().hex
        parts = []
        for k, v in (body or {}).items():
            parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
        for k, (fname, content) in files.items():
            parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{k}"; filename="{fname}"\r\nContent-Type: application/octet-stream\r\n\r\n'.encode() + content + b"\r\n")
        parts.append(f"--{boundary}--\r\n".encode())
        data = b"".join(parts)
        headers["Content-Type"] = f"multipart/form-data; boundary={boundary}"
    elif body is not None:
        data = json.dumps(body).encode()
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = token
    r = urllib.request.Request(BASE + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(r) as resp:
            content = resp.read()
            return resp.status, (content if raw else (json.loads(content) if content else None))
    except urllib.error.HTTPError as e:
        content = e.read()
        try:
            return e.code, json.loads(content)
        except Exception:
            return e.code, content

def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else f"  -> {detail}"))

# --- setup
st, r = req("POST", "/api/collections/_superusers/auth-with-password", body={"identity": "admin@test.local", "password": "TestAdmin12345"})
admin = r["token"]

def make_user(name, status="APPROVED"):
    """Users log in only with OAuth2: the test creates them as superuser and takes a token by impersonation."""
    email = f"{name.lower()}@test.local"
    body = {"email": email, "password": "Passw0rd!123", "passwordConfirm": "Passw0rd!123", "name": name}
    if status is not None:
        body["status"] = status
    st, r = req("POST", "/api/collections/users/records", admin, body)
    user_id = r["id"]
    st, r = req("POST", f"/api/collections/users/impersonate/{user_id}", admin, {"duration": 3600})
    return r["token"], user_id

A, a_id = make_user("Ash")
B, b_id = make_user("Brock")
C, c_id = make_user("Misty")
P, p_id = make_user("Pending", status=None)   # created without status: starts PENDING

# --- approval
st, r = req("GET", f"/api/collections/users/records/{p_id}", admin)
check("approval: a new account starts PENDING", r.get("status") == "PENDING", r)
st, r = req("GET", f"/api/collections/users/records/{p_id}", P)
check("approval: a pending user sees its own status", st == 200 and r["status"] == "PENDING", (st, r))
st, r = req("GET", "/api/collections/users/records", P)
check("approval: a pending user sees nobody else", st == 200 and [u["id"] for u in r["items"]] == [p_id], (st, r))
st, r = req("GET", "/api/collections/users/records", A)
check("approval: approved users do not see pending ones", st == 200 and p_id not in {u["id"] for u in r["items"]}, r)
st, r = req("PATCH", f"/api/collections/users/records/{p_id}", P, {"status": "APPROVED"})
check("approval: a user cannot approve itself", st in (403, 404), (st, r))
st, r = req("GET", f"/api/collections/users/records/{p_id}", admin)
check("approval: status unchanged after the attempt", r.get("status") == "PENDING", r)
st, r = req("POST", "/api/collections/users/records", None, {"email": "intruder@test.local", "password": "Passw0rd!123", "passwordConfirm": "Passw0rd!123"})
check("approval: anonymous account creation refused", st in (400, 403), (st, r))
st, r = req("POST", "/api/collections/users/records", P, {"email": "intruder2@test.local", "password": "Passw0rd!123", "passwordConfirm": "Passw0rd!123", "status": "APPROVED"})
check("approval: a user cannot create accounts", st in (400, 403), (st, r))
st, r = req("POST", "/api/collections/users/auth-with-password", body={"identity": "ash@test.local", "password": "Passw0rd!123"})
check("approval: email + password login is off for users", st in (400, 403), (st, r))
st, r = req("DELETE", f"/api/collections/users/records/{a_id}", A)
check("approval: a user cannot delete its account", st in (403, 404), (st, r))
buf = io.BytesIO()
with zipfile.ZipFile(buf, "w") as z:
    z.writestr("n.txt", "pending")
st, r = req("POST", "/api/pokehome/vault/commit", P, {"manifest": json.dumps({"device": "PC", "db": {"parent": None, "sha256": hashlib.sha256(buf.getvalue()).hexdigest()}, "saves": []})}, {"db": ("p.zip", buf.getvalue())})
check("approval: a pending user cannot upload backups", st == 403, (st, r))
st, r = req("GET", "/api/settings", admin)
check("approval: rate limiter on", st == 200 and r["rateLimits"]["enabled"] is True and len(r["rateLimits"]["rules"]) > 0, (st, r.get("rateLimits") if isinstance(r, dict) else r))

st, r = req("GET", "/api/collections/users/records", A)
check("users: a user can list friends", st == 200 and {u["id"] for u in r["items"]} >= {b_id, c_id}, (st, r))
check("users: emails stay hidden", all("email" not in u or u["email"] == "" for u in r["items"] if u["id"] != a_id), r)
st, r = req("GET", "/api/collections/users/records")
check("users: anonymous cannot list", st == 200 and r["totalItems"] == 0 or st in (401, 403), (st, r))

def pk(fp, species=25, nick="PIKA"):
    return {"fingerprint": fp, "format": "pk3", "species": species, "form": 0, "nickname": nick, "level": 12,
            "shiny": "true", "gender": 1, "otName": "ASH", "tid": 12345, "version": 3}

PIKA = b"PK3-PIKACHU-BYTES"
EEVEE = b"PK3-EEVEE-BYTES"

def offer(token, to, fp="fp-pika", content=PIKA, message="quero um eevee", kind="TRADE"):
    return req("POST", "/api/pokehome/trades", token, {**pk(fp), "to": to, "message": message, "kind": kind}, {"file": ("pika.pk3", content)})

# --- friends (trades below need A-B and A-C to be friends)
D, d_id = make_user("Dawn")
def friends(token):
    st, r = req("GET", "/api/pokehome/friends", token)
    return r
def ids(items):
    return {x["userId"] for x in items}

st, r = req("GET", "/api/pokehome/friends/search?q=bro", A)
check("friends: search finds approved users by name", st == 200 and [u["userId"] for u in r["users"]] == [b_id] and r["users"][0]["relation"] == "NONE", (st, r))
st, r = req("GET", "/api/pokehome/friends/search?q=a", A)
check("friends: search hides me and pending users", st == 200 and a_id not in ids(r["users"]) and p_id not in ids(r["users"]), r)
st, r = req("GET", "/api/pokehome/friends", P)
check("friends: pending user refused", st == 403, (st, r))
st, r = req("POST", f"/api/pokehome/friends/{p_id}/request", A)
check("friends: cannot ask a pending user", st == 400, (st, r))
st, r = req("POST", f"/api/pokehome/friends/{a_id}/request", A)
check("friends: cannot ask myself", st == 400, (st, r))

st, r = req("POST", f"/api/pokehome/friends/{b_id}/request", A)
check("friends: request sent", st == 200 and r["result"] == "SENT", (st, r))
st, r = req("POST", f"/api/pokehome/friends/{b_id}/request", A)
check("friends: same request twice refused", st == 400, (st, r))
check("friends: request listed as sent", ids(friends(A)["sent"]) == {b_id})
check("friends: request listed as received", ids(friends(B)["received"]) == {a_id})
st, r = req("POST", f"/api/pokehome/friends/{b_id}/accept", A)
check("friends: the requester cannot accept", st == 400, (st, r))
st, r = req("POST", f"/api/pokehome/friends/{a_id}/accept", C)
check("friends: someone else cannot accept", st == 400, (st, r))
st, r = req("POST", f"/api/pokehome/friends/{a_id}/accept", B)
check("friends: request accepted", st == 200, (st, r))
check("friends: both sides see the friend", ids(friends(A)["friends"]) == {b_id} and ids(friends(B)["friends"]) == {a_id} and not friends(A)["sent"])
st, r = req("GET", "/api/pokehome/friends/search?q=bro", A)
check("friends: search shows FRIEND", r["users"][0]["relation"] == "FRIEND", r)

st, r = req("POST", f"/api/pokehome/friends/{c_id}/request", A)
st, r = req("POST", f"/api/pokehome/friends/{a_id}/request", C)
check("friends: asking back accepts", st == 200 and r["result"] == "ACCEPTED" and c_id in ids(friends(A)["friends"]), (st, r))

st, r = req("POST", f"/api/pokehome/friends/{c_id}/request", B)
st, r = req("POST", f"/api/pokehome/friends/{b_id}/remove", C)
check("friends: decline removes the request", st == 200 and not friends(B)["sent"] and not friends(C)["received"], (st, r))

st, r = req("POST", f"/api/pokehome/friends/{d_id}/request", A)
req("POST", f"/api/pokehome/friends/{a_id}/accept", D)
st, r = req("POST", f"/api/pokehome/friends/{d_id}/remove", A)
check("friends: remove a friend", st == 200 and d_id not in ids(friends(A)["friends"]) and a_id not in ids(friends(D)["friends"]), (st, r))
st, r = req("POST", "/api/pokehome/trades", A, {**pk("fp-ex"), "to": d_id, "kind": "GIFT"}, {"file": ("x.pk3", b"x")})
check("friends: no trade with a removed friend", st == 400, (st, r))
st, r = req("POST", "/api/pokehome/trades", B, {**pk("fp-nf"), "to": c_id, "kind": "GIFT"}, {"file": ("x.pk3", b"x")})
check("friends: no trade with a non-friend", st == 400, (st, r))

st, r = req("GET", "/api/collections/friendships/records", A)
check("friends: collection not readable directly", st in (403, 404) or (st == 200 and r["totalItems"] == 0), (st, r))
st, r = req("POST", "/api/collections/friendships/records", A, {"requester": a_id, "addressee": d_id, "status": "ACCEPTED"})
check("friends: collection not writable directly", st in (400, 403, 404), (st, r))
st, r = req("POST", "/api/collections/presence/records", A, {"user": b_id, "lastSeenMs": 1})
check("presence: collection not writable directly", st in (400, 403, 404), (st, r))

def status_of(token, user_id):
    return next((f for f in friends(token)["friends"] if f["userId"] == user_id), None)
check("presence: never seen = OFFLINE", status_of(A, b_id)["status"] == "OFFLINE")
st, r = req("POST", "/api/pokehome/presence", B, {"away": False})
check("presence: heartbeat accepted", st == 200, (st, r))
f = status_of(A, b_id)
check("presence: friend ONLINE", f["status"] == "ONLINE" and f["lastSeen"] and not f["awaySince"], f)
req("POST", "/api/pokehome/presence", B, {"away": True})
f = status_of(A, b_id)
check("presence: friend AWAY with since", f["status"] == "AWAY" and f["awaySince"], f)
since = f["awaySince"]
time.sleep(0.05)
req("POST", "/api/pokehome/presence", B, {"away": True})
check("presence: away since kept", status_of(A, b_id)["awaySince"] == since)
req("POST", "/api/pokehome/presence", B, {"away": False})
check("presence: back to ONLINE", status_of(A, b_id)["status"] == "ONLINE")

# --- login session
st, r = req("GET", "/api/collections/users", admin)
check("session: user tokens last 30 days", st == 200 and r["authToken"]["duration"] == 30 * 24 * 60 * 60, (st, r.get("authToken") if isinstance(r, dict) else r))

# --- validation
st, r = req("POST", "/api/pokehome/trades", None, {**pk("x"), "to": b_id}, {"file": ("x.pk3", b"x")})
check("offer: anonymous refused", st == 401, (st, r))
st, r = offer(A, a_id)
check("offer: to self refused", st == 400, (st, r))
st, r = req("POST", "/api/pokehome/trades", A, {**pk("x"), "to": b_id})
check("offer: without file refused", st == 400, (st, r))
st, r = req("POST", "/api/collections/trades/records", A, {"from": a_id, "to": b_id, "status": "DONE"})
check("records API: direct trade creation refused", st in (400, 403), (st, r))
st, r = offer(P, a_id, fp="fp-pending")
check("approval: a pending user cannot offer", st == 403, (st, r))
st, r = offer(A, p_id, fp="fp-to-pending")
check("approval: cannot offer to a pending user", st == 400, (st, r))

# --- exchange: offer -> counter -> accept
st, t = offer(A, b_id)
check("offer: created OPEN", st == 200 and t["status"] == "OPEN" and t["kind"] == "TRADE", (st, t))
tid = t["id"]
offered_id = t["offered"]
check("offer: summary stored", t.get("offeredSummary", {}).get("species") == 25 and t["offeredSummary"]["shiny"] is True, t)

st, r = req("GET", f"/api/collections/trades/records/{tid}", B)
check("read: receiver sees trade", st == 200, (st, r))
st, r = req("GET", f"/api/collections/trades/records/{tid}", C)
check("read: stranger cannot see trade", st == 404, (st, r))
st, r = req("GET", f"/api/collections/trade_pokemon/records/{offered_id}", B)
check("read: receiver sees offered pokemon", st == 200 and r["status"] == "CUSTODY", (st, r))
st, r = req("GET", f"/api/collections/trade_pokemon/records/{offered_id}", C)
check("read: stranger cannot see offered pokemon", st == 404, (st, r))

st, r = req("POST", f"/api/pokehome/trades/{tid}/accept", C)
check("accept: stranger refused", st == 400, (st, r))
st, r = req("POST", f"/api/pokehome/trades/{tid}/accept", A)
check("accept: sender cannot accept an OPEN trade", st == 400, (st, r))
st, r = req("POST", f"/api/pokehome/trades/{tid}/accept", B)
check("accept: receiver cannot take a TRADE without answering", st == 400, (st, r))
st, r = offer(A, b_id, "x", kind="LOAN")
check("offer: unknown kind refused", st == 400, (st, r))
st, r = req("POST", f"/api/pokehome/trades/{tid}/counter", A, pk("fp-eevee", 133, "EEVEE"), {"file": ("e.pk3", EEVEE)})
check("counter: sender refused", st == 403, (st, r))

st, t = req("POST", f"/api/pokehome/trades/{tid}/counter", B, {**pk("fp-eevee", 133, "EEVEE"), "counterMessage": "toma"}, {"file": ("e.pk3", EEVEE)})
check("counter: receiver -> COUNTERED", st == 200 and t["status"] == "COUNTERED" and t["countered"], (st, t))
countered_id = t["countered"]

st, r = req("POST", f"/api/pokehome/trades/{tid}/accept", B)
check("accept: receiver cannot accept own counter", st == 400, (st, r))
st, t = req("POST", f"/api/pokehome/trades/{tid}/accept", A)
check("accept: sender -> DONE", st == 200 and t["status"] == "DONE" and t["closedAt"], (st, t))

st, r = req("GET", "/api/collections/trade_pokemon/records?filter=" + urllib.parse.quote("status='TO_CLAIM'"), B)
mine_b = [p for p in r["items"] if p["owner"] == b_id]
check("swap: Brock now owns Pikachu to claim", len(mine_b) == 1 and mine_b[0]["species"] == 25, r)
st, r = req("GET", "/api/collections/trade_pokemon/records?filter=" + urllib.parse.quote("status='TO_CLAIM'"), A)
mine_a = [p for p in r["items"] if p["owner"] == a_id]
check("swap: Ash now owns Eevee to claim", len(mine_a) == 1 and mine_a[0]["species"] == 133, r)

st, r = req("GET", "/api/collections/pokemon_history/records?filter=" + urllib.parse.quote(f"trade='{tid}'"), C)
check("history: 2 entries, readable by any user", st == 200 and r["totalItems"] == 2, (st, r))

# download with file token
p = mine_b[0]
st, ft = req("POST", "/api/files/token", B)
st, content = req("GET", f"/api/files/{p['collectionId']}/{p['id']}/{p['file']}?token={ft['token']}", raw=True)
check("download: new owner gets the exact bytes", st == 200 and content == PIKA, (st, content[:40] if isinstance(content, bytes) else content))
st, ftc = req("POST", "/api/files/token", C)
st, content = req("GET", f"/api/files/{p['collectionId']}/{p['id']}/{p['file']}?token={ftc['token']}", raw=True)
check("download: stranger refused", st in (403, 404), st)

st, r = req("POST", f"/api/pokehome/pokemon/{p['id']}/claimed", A)
check("claim: someone else's pokemon refused", st == 400, (st, r))
st, r = req("POST", f"/api/pokehome/pokemon/{p['id']}/claimed", B)
check("claim: owner claims", st == 200, (st, r))
st, r = req("GET", f"/api/collections/trade_pokemon/records/{p['id']}", B)
check("claim: record deleted", st == 404, (st, r))
st, r = req("POST", f"/api/pokehome/pokemon/{p['id']}/claimed", B)
check("claim: twice is harmless", st == 200, (st, r))
st, r = req("GET", f"/api/collections/trades/records/{tid}", A)
check("claim: trade kept with summary after claim", st == 200 and r["offeredSummary"]["species"] == 25 and r["offered"] == "", (st, r))
req("POST", f"/api/pokehome/pokemon/{mine_a[0]['id']}/claimed", A)

# --- gift
st, t = offer(A, b_id, "fp-gift", kind="GIFT")
check("gift: created as GIFT", st == 200 and t["kind"] == "GIFT", (st, t))
st, r = req("POST", f"/api/pokehome/trades/{t['id']}/counter", B, pk("fp-g2", 1, "B"), {"file": ("b.pk3", b"B")})
check("gift: cannot be countered", st == 400, (st, r))
st, t = req("POST", f"/api/pokehome/trades/{t['id']}/accept", B)
check("gift: receiver accepts OPEN -> DONE", st == 200 and t["status"] == "DONE", (st, t))
st, r = req("GET", f"/api/collections/trade_pokemon/records/{t['offered']}", B)
check("gift: receiver owns it to claim", st == 200 and r["owner"] == b_id and r["status"] == "TO_CLAIM", (st, r))

# --- decline
st, t = offer(A, b_id, "fp-decline")
st, t2 = req("POST", f"/api/pokehome/trades/{t['id']}/decline", B)
check("decline: -> DECLINED", st == 200 and t2["status"] == "DECLINED", (st, t2))
check("decline: closedBy = who declined", t2.get("closedBy") == b_id, t2)
st, r = req("GET", f"/api/collections/trade_pokemon/records/{t['offered']}", A)
check("decline: pokemon back to sender", st == 200 and r["owner"] == a_id and r["status"] == "TO_CLAIM", (st, r))
st, r = req("POST", f"/api/pokehome/trades/{t['id']}/accept", B)
check("decline: closed trade cannot be accepted", st == 400, (st, r))

# --- cancel after counter
st, t = offer(A, b_id, "fp-cancel")
st, t = req("POST", f"/api/pokehome/trades/{t['id']}/counter", B, pk("fp-cancel-b", 1, "BULBA"), {"file": ("b.pk3", b"B")})
st, r = req("POST", f"/api/pokehome/trades/{t['id']}/cancel", B)
check("cancel: receiver cannot cancel", st == 400, (st, r))
st, t2 = req("POST", f"/api/pokehome/trades/{t['id']}/cancel", A)
check("cancel: sender -> CANCELLED", st == 200 and t2["status"] == "CANCELLED", (st, t2))
check("cancel: closedBy = sender", t2.get("closedBy") == a_id, t2)
st, r1 = req("GET", f"/api/collections/trade_pokemon/records/{t['offered']}", A)
st, r2 = req("GET", f"/api/collections/trade_pokemon/records/{t['countered']}", B)
check("cancel: both pokemon back to their owners", r1["owner"] == a_id and r2["owner"] == b_id and r1["status"] == r2["status"] == "TO_CLAIM", (r1, r2))

# --- expiry (cron run on demand)
st, t = offer(A, c_id, "fp-expire")
req("PATCH", f"/api/collections/trades/records/{t['id']}", admin, {"expiresAt": "2020-01-01 00:00:00.000Z"})
st, r = req("POST", "/api/crons/pokehome_trades_expire", admin)
check("expiry: cron runs", st in (200, 204), (st, r))
time.sleep(1)
st, t2 = req("GET", f"/api/collections/trades/records/{t['id']}", A)
check("expiry: old trade -> EXPIRED", t2["status"] == "EXPIRED", t2)
st, r = req("GET", f"/api/collections/trade_pokemon/records/{t['offered']}", A)
check("expiry: pokemon back to sender", r["owner"] == a_id and r["status"] == "TO_CLAIM", r)

# --- notifications (written by the trade and friends routes above)
def notifs(token):
    st, r = req("GET", "/api/pokehome/notifications", token)
    return r if st == 200 else {"items": [], "unread": -1, "error": (st, r)}
def kinds(n):
    return [i["kind"] for i in n["items"]]
na, nb, nc = notifs(A), notifs(B), notifs(C)
check("notif: anonymous refused", req("GET", "/api/pokehome/notifications")[0] == 401)
check("notif: friend request + accepted", "FRIEND_REQUEST" in kinds(nb) and kinds(na).count("FRIEND_ACCEPTED") >= 2, (kinds(na), kinds(nb)))
check("notif: actor name kept", all(i["actorName"] for i in na["items"]), na)
countered = [i for i in na["items"] if i["kind"] == "TRADE_COUNTERED"]
check("notif: counter -> sender, with both pokemon", len(countered) == 2 and countered[-1]["pokemon"]["species"] == 133 and countered[-1]["otherPokemon"]["species"] == 25, countered)
accepted_b = [i for i in nb["items"] if i["kind"] == "TRADE_ACCEPTED"]
check("notif: exchange accepted -> receiver gets the offered pokemon", len(accepted_b) == 1 and accepted_b[0]["pokemon"]["species"] == 25 and accepted_b[0]["trade"] == tid, accepted_b)
gift_a = [i for i in na["items"] if i["kind"] == "TRADE_ACCEPTED"]
check("notif: gift taken -> sender", len(gift_a) == 1 and gift_a[0]["tradeKind"] == "GIFT" and gift_a[0]["pokemon"] is None, gift_a)
check("notif: offers -> receiver (trade + gift)", kinds(nb).count("TRADE_OFFERED") == 4 and any(i["tradeKind"] == "GIFT" for i in nb["items"] if i["kind"] == "TRADE_OFFERED"), kinds(nb))
declined = [i for i in na["items"] if i["kind"] == "TRADE_DECLINED"]
check("notif: decline -> sender, pokemon coming back", len(declined) == 1 and declined[0]["pokemon"]["species"] == 25, declined)
check("notif: newest first", nb["items"][0]["kind"] == "TRADE_CANCELLED" and nb["items"][0]["pokemon"]["species"] == 1, nb["items"][:1])
expired = [i for i in na["items"] + nc["items"] if i["kind"] == "TRADE_EXPIRED"]
check("notif: expiry -> both sides", len(expired) == 2 and sorted(i["pokemon"] is None for i in expired) == [False, True], expired)
check("notif: all unread at first", na["unread"] == len(na["items"]) > 0, (na["unread"], len(na["items"])))
st, r = req("POST", "/api/pokehome/notifications/read", A, {"ids": [na["items"][0]["id"], na["items"][1]["id"], nb["items"][0]["id"]]})
check("notif: mark read (only my own)", st == 200 and r["read"] == 2, (st, r))
check("notif: unread count updated", notifs(A)["unread"] == na["unread"] - 2 and notifs(B)["unread"] == nb["unread"])
check("notif: read flag", [i["read"] for i in notifs(A)["items"][:3]] == [True, True, False])
st, r = req("GET", "/api/collections/notifications/records", A)
check("notif: collection not readable directly", st in (403, 404) or (st == 200 and r["totalItems"] == 0), (st, r))
st, r = req("POST", "/api/collections/notifications/records", A, {"user": a_id, "kind": "X"})
check("notif: collection not writable directly", st in (400, 403, 404), (st, r))
for i in range(53):
    req("POST", f"/api/pokehome/friends/{c_id}/request", D)
    req("POST", f"/api/pokehome/friends/{d_id}/remove", C)
nc = notifs(C)
check("notif: only the last 50 kept", len(nc["items"]) == 50 and all(i["kind"] == "FRIEND_REQUEST" for i in nc["items"]), (len(nc["items"]), nc.get("error")))

# --- save sync (docs/fork/save-sync.md)
def zipped(text):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("n.txt", text)
    return buf.getvalue()

def sha(data):
    return hashlib.sha256(data).hexdigest()

def commit(token, db=None, saves=(), device="PC-A"):
    """db = (parent, bytes) or None; saves = [(saveId, parent, bytes, playTime)]"""
    manifest = {"device": device, "appVersion": "test", "saves": []}
    files = {}
    if db is not None:
        manifest["db"] = {"parent": db[0], "sha256": sha(db[1])}
        files["db"] = ("db.zip", db[1])
    for n, (save_id, parent, content, play) in enumerate(saves):
        manifest["saves"].append({"saveId": save_id, "parent": parent, "sha256": sha(content), "playTime": play,
                                  "file": f"save_{n}", "version": 3, "generation": 3, "trainerName": "ASH", "tid": 12345})
        files[f"save_{n}"] = (f"{save_id}.sav", content)
    return req("POST", "/api/pokehome/vault/commit", token, {"manifest": json.dumps(manifest)}, files)

def state(token):
    st, r = req("GET", "/api/pokehome/vault/state", token)
    return r

def save_of(token, save_id):
    return next((x for x in state(token)["saves"] if x["saveId"] == save_id), None)

st, r = req("GET", "/api/pokehome/vault/state", P)
check("sync: pending user refused", st == 403, (st, r))
check("sync: empty state", state(B) == {"db": None, "saves": []}, state(B))

st, r = commit(B, saves=[("111", None, b"EMERALD-1", 100)])
check("sync: first save version accepted", st == 200 and r["saves"][0]["version"]["parent"] is None, (st, r))
v1 = r["saves"][0]["version"]["id"]
s = save_of(B, "111")
check("sync: save row created enabled with head", s and s["enabled"] is True and s["head"]["id"] == v1 and s["head"]["playTime"] == 100 and s["trainerName"] == "ASH", s)

st, r = commit(B, saves=[("111", None, b"EMERALD-OTHER", 90)])
check("sync: first contact on an existing save -> 409", st == 409 and r["conflicts"][0]["kind"] == "SAVE" and r["conflicts"][0]["head"]["id"] == v1, (st, r))
st, r = commit(B, saves=[("111", v1, b"EMERALD-2", 200)], device="PC-B")
check("sync: version on the head accepted", st == 200, (st, r))
v2 = r["saves"][0]["version"]["id"]
st, r = commit(B, saves=[("111", v1, b"EMERALD-3", 300)])
check("sync: version on an old head -> 409 (R2)", st == 409 and r["conflicts"][0]["head"]["id"] == v2 and r["conflicts"][0]["head"]["device"] == "PC-B", (st, r))
check("sync: head unchanged after 409", save_of(B, "111")["head"]["id"] == v2)

# package: db + saves together, or nothing
st, r = commit(B, db=(None, zipped("db1")), saves=[("111", v2, b"EMERALD-4", 400), ("222", None, b"RUBY-1", 50)])
check("sync: package accepted", st == 200 and r["db"] and len(r["saves"]) == 2, (st, r))
db1 = r["db"]["id"]
pkg_versions = {x["version"]["id"] for x in r["saves"]}
v4 = next(x["version"]["id"] for x in r["saves"] if x["saveId"] == "111")
stt = state(B)
check("sync: db head lists the package saves", stt["db"]["id"] == db1 and set(stt["db"]["saves"]) == pkg_versions, stt["db"])
check("sync: package versions point to the db", all(x["head"]["package"] == db1 for x in stt["saves"]), stt["saves"])

before = state(B)
st, r = commit(B, db=(db1, zipped("db2")), saves=[("111", v4, b"EMERALD-5", 500), ("222", None, b"RUBY-OTHER", 60)])
check("sync: package with one stale save -> 409", st == 409 and [c["saveId"] for c in r["conflicts"]] == ["222"], (st, r))
check("sync: nothing of the package written", state(B) == before, state(B))
st, r = commit(B, db=(None, zipped("db3")))
check("sync: db on an old head -> 409 (R9)", st == 409 and r["conflicts"][0]["kind"] == "DB" and r["conflicts"][0]["head"]["id"] == db1, (st, r))
st, r = commit(B, db=(db1, zipped("db1")))
check("sync: same db content again is a new version", st == 200 and r["db"]["parent"] == db1, (st, r))

st, r = commit(A, saves=[("111", None, b"MISTY-EMERALD", 10)])
check("sync: same save id on another account is separate", st == 200 and save_of(B, "111")["head"]["id"] == v4, (st, r))

# enable / delete
st, r = req("DELETE", "/api/pokehome/vault/saves/222", B)
check("sync: cannot delete an enabled save", st == 400, (st, r))
st, r = req("POST", "/api/pokehome/vault/saves/222/enabled", B, {"enabled": False})
check("sync: turn off", st == 200 and r["enabled"] is False, (st, r))
ruby_head = save_of(B, "222")["head"]["id"]
st, r = commit(B, saves=[("222", ruby_head, b"RUBY-2", 70)])
check("sync: no version for a disabled save", st == 409 and r["conflicts"][0]["kind"] == "DISABLED", (st, r))
st, r = req("POST", "/api/pokehome/vault/saves/999/enabled", B, {"enabled": False})
check("sync: unknown save", st == 404, (st, r))
st, r = req("DELETE", "/api/pokehome/vault/saves/222", A)
check("sync: cannot touch another account's save", st == 404, (st, r))
st, r = req("DELETE", "/api/pokehome/vault/saves/222", B)
check("sync: delete a disabled save", st == 200 and save_of(B, "222") is None, (st, r))
st, r = req("GET", f"/api/collections/vault_save_versions/records?filter=(sha256='{sha(b'RUBY-1')}')", B)
check("sync: its versions are gone", st == 200 and r["totalItems"] == 0, (st, r))

# reads and direct writes
st, r = req("GET", "/api/collections/vault_save_versions/records", A)
check("sync: versions only listed by the owner", st == 200 and r["totalItems"] == 1, (st, r))
st, r = req("GET", f"/api/collections/vault_save_versions/records/{v4}", A)
check("sync: other users cannot view a version", st == 404, (st, r))
st, r = req("POST", "/api/collections/vault_backups/records", B, {"owner": b_id, "sha256": sha(b"x"), "device": "PC"}, {"file": ("b.zip", zipped("x"))})
check("sync: direct backup upload refused", st in (400, 403), (st, r))
st, r = req("POST", "/api/collections/vault_save_versions/records", B, {"owner": b_id}, {"file": ("s.sav", b"x")})
check("sync: direct version upload refused", st in (400, 403), (st, r))
st, r = req("PATCH", f"/api/collections/vault_saves/records/{save_of(B, '111')['head']['id']}", B, {"enabled": False})
check("sync: direct save update refused", st in (400, 403, 404), (st, r))

# prune: 5 versions per save
head = save_of(B, "111")["head"]["id"]
for i in range(6):
    st, r = commit(B, saves=[("111", head, f"EMERALD-P{i}".encode(), 600 + i)])
    if st != 200:
        check("prune: save upload", False, (i, st, r)); break
    head = r["saves"][0]["version"]["id"]
    time.sleep(0.3)
st, r = req("GET", "/api/collections/vault_save_versions/records?perPage=50&sort=-created", B)
check("prune: 5 newest versions of a save kept", len([x for x in r["items"] if x["save"] == r["items"][0]["save"]]) == 5 and r["items"][0]["id"] == head, (len(r["items"]), r["items"][0]["id"], head))

# --- backups prune (32 uploads -> 30 kept)
parent = state(A)["db"]["id"] if state(A)["db"] else None
for i in range(32):
    data = zipped(str(i))
    st, r = commit(A, db=(parent, data))
    if st != 200:
        check("prune: upload", False, (i, st, r)); break
    parent = r["db"]["id"]
    time.sleep(0.3)   # stay under the rate limiter
st, r = req("GET", "/api/collections/vault_backups/records?perPage=50", A)
check("prune: 30 newest kept", r["totalItems"] == 30, r["totalItems"])

passed = sum(1 for _, ok in results if ok)
print(f"\n{passed}/{len(results)} passed")
