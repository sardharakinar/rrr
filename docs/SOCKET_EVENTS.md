# Socket.IO Events

Namespaces: `/` (chat users) and `/admin` (dashboard, admins only; see the end of this document).

Types live in `src/shared/socket.types.ts` and payload schemas in `src/shared/socket.schemas.ts`, mirrored in both apps.

## Connecting

1. **Origin check (handshake):** the `Origin` header must be in `CORS_ORIGINS`, otherwise the connection is refused. This blocks cross-site WebSocket hijacking, which normal CORS does not cover for WebSockets. A missing `Origin` is allowed only when `NODE_ENV=test`.
2. **Identity:**
   - A valid `sc_session` cookie makes you identity `user:<userId>`.
   - Otherwise a valid `auth.guestToken` (from `POST /auth/guest`) makes you identity `guest:<g_…>`.
   - Anything else fails with `connect_error` and message `UNAUTHORIZED`. The web client then fetches a guest token and reconnects.
3. On success the server emits `session:ready`.

The web app opens the socket in an effect on `/chat/text` and `/chat/video` and closes it on cleanup. Leaving a chat page, including Next.js hiding the route client-side, disconnects you, and your partner is notified.

## Acknowledgements

Every client→server event takes an ack callback and gets one response:

```ts
{ ok: true, data: { state: 'idle' | 'searching' | 'matched' } }
{ ok: false, error: { code, message } }
```

Events without an ack are ignored (and counted as a violation). Payloads are validated with zod.

| Error code | Meaning |
|------------|---------|
| `VALIDATION_ERROR` | Bad payload |
| `RATE_LIMITED` | Per-socket token bucket exceeded, or a join/next less than 500 ms after your previous one |
| `INVALID_STATE` | e.g. joining while already searching or chatting |
| `SESSION_ACTIVE_ELSEWHERE` | Your identity already has an active chat in another tab (retry with `takeover: true`) |
| `MEDIA_REQUIRED` | Video join without `mediaReady: true` |
| `UNAUTHORIZED` | Session no longer known (reconnect) |

After 20 violations (no ack, invalid payload, rate-limit hits) the socket is disconnected.

## Client → Server

| Event | Payload | Effect |
|-------|---------|--------|
| `queue:join` | `{ mode: 'text' \| 'video', mediaReady?: boolean, takeover?: boolean }` | Idle → searching, or straight to matched if someone is waiting |
| `queue:leave` | — | Searching → idle |
| `chat:next` | — | Matched → partner is told `partner_next`, you go back to searching (same mode). Idle → re-join the last mode. Searching → no-op |
| `chat:stop` | — | End the match (partner told `partner_stop`) or leave the queue → idle |
| `system:ping` | — | `{ serverTime }` |
| `chat:message` | `{ text }` | Relayed to your current partner only. Ack `{ id, at }` (server-generated id, also sent to the partner). Not matched → `INVALID_STATE` |
| `chat:typing` | `{ isTyping }` | **No ack** (fire-and-forget). Relayed to the partner if matched, otherwise dropped |
| `report:submit` | `{ matchId, reason, details? }` | Report your current partner, or the partner of a match that ended less than 60 s ago. Ack `{ reportId }` |
| `rtc:config` | — | Ack `{ iceServers, expiresAt }`: STUN plus TURN, with fresh time-limited credentials when `TURN_SECRET` is set |
| `rtc:ready` | `{ matchId }` | No ack. "My peer connection exists and I'm listening" (see the handshake below) |
| `rtc:offer` | `{ matchId, sdp }` | No ack. **Initiator only** |
| `rtc:answer` | `{ matchId, sdp }` | No ack. **Receiver only** |
| `rtc:ice-candidate` | `{ matchId, candidate: { candidate, sdpMid?, sdpMLineIndex?, usernameFragment? } }` | No ack |
| `rtc:media-state` | `{ matchId, audio, video }` | No ack. Mute and camera-off indicators |
| `rtc:transport` | `{ matchId, relayed }` | No ack. Sent once the call connects (and if it changes): whether the selected ICE pair uses a TURN relay. Counted in the live admin stats only |

Per-socket rate limits (token buckets):

| Events | Burst | Refill |
|--------|-------|--------|
| `queue:*`, `chat:next`, `chat:stop` | 4 | 2/s |
| `chat:message` | 10 | 5/s |
| `chat:typing` | 6 | 2/s |
| `report:submit` | 3 | 1 per 5 s |
| `rtc:config` | 5 | 1 per 2 s |
| `rtc:ready`, `rtc:offer`, `rtc:answer` | 6 | 1/s |
| `rtc:ice-candidate` | 60 | 20/s |
| `rtc:media-state` | 10 | 2/s |

### Message rules

- `text` is normalised on the server (`normalizeMessageText` in `socket.schemas.ts`):
  - line breaks are unified;
  - control characters and invisible or bidirectional-override characters (U+200B–U+200F, U+2028–U+202E, U+2066–U+2069) are removed;
  - 3+ blank lines collapse to 2;
  - leading and trailing whitespace is trimmed.

  After normalising, the text must be 1–1000 characters.
- Messages are **never stored or logged**. They exist only in the two browsers. The web app renders them as plain text (React escaping), so HTML and scripts are inert.
- After Next, Stop or a disconnect, the old partner can no longer receive anything: the relay resolves the partner from the server's current match at send time.

### Report rules

- `reason` is one of `nudity_sexual`, `harassment`, `hate_speech`, `spam_scam`, `underage`, `violence`, `other`. `details` is normalised like messages, max 300 characters.
- One report per reporter per match (`INVALID_STATE` "already reported"), and at most 5 reports per reporter identity per 10 minutes (`RATE_LIMITED`).
- Reports are kept **in server memory only**: max 500, expiring after 24 h, lost on restart. A stored report holds id, time, reason, details, mode, matchId, both sides' identity type and country, and the reported side's anonymous `sessionRef`. It never holds IPs, user IDs, guest IDs or message content.
- Admin review of reports arrives in Phase 8.

## Server → Client

| Event | Payload | When |
|-------|---------|------|
| `session:ready` | `{ identityType, country }` | After the connection is accepted. `country` is the ISO code, or `null` if unknown (private IP, no data) |
| `queue:searching` | `{ mode }` | You entered the waiting queue |
| `match:found` | `{ matchId, mode, role: 'initiator' \| 'receiver', partner: { country } }` | Paired. `role` decides who sends the WebRTC offer (Phase 7) |
| `match:ended` | `{ matchId, reason }` | Your match ended. Reasons: `partner_next`, `partner_stop`, `partner_disconnected`, `self_next`, `self_stop`, `replaced` |
| `session:replaced` | — | Another tab of yours took over with `takeover: true` |
| `chat:message` | `{ id, text, at }` | Your partner sent a message |
| `chat:typing` | `{ isTyping }` | Your partner started or stopped typing. The client hides it after 5 s without an update |
| `rtc:ready` / `rtc:offer` / `rtc:answer` / `rtc:ice-candidate` / `rtc:media-state` | as sent | Relayed from your video partner |

The client ignores `match:ended` whose `matchId` is not the current match, and also `self_next`, because `queue:searching` follows it.

## WebRTC signaling

**Relay rules (server):** an `rtc:*` signal is forwarded only if the sender is currently in a **video** match whose id equals `matchId`. Offers are forwarded only from the `initiator`, and answers only from the `receiver`. Everything else (stale `matchId` after Next, text matches, outsiders, wrong role) is silently dropped. SDP is capped at 30 000 characters and candidate strings at 1 024.

**Handshake (client, `useVideoCall`):**

1. On `match:found` in video mode, each side fetches `rtc:config`, creates an `RTCPeerConnection` (with `iceTransportPolicy: 'relay'` when `?forceRelay=1` is in the URL, development only), adds its camera and mic tracks and registers the signal listeners. Then it emits `rtc:ready`.
2. When a side receives the partner's `rtc:ready` while already ready, it replies with its own `rtc:ready` **once**. This covers either side having missed the first one.
3. The **initiator** creates and sends the offer only once both it and its partner are ready, so an offer can never arrive before the receiver is listening. The receiver answers. ICE candidates arriving before the remote description are buffered.
4. If not connected within 20 s, the call shows "Couldn't connect video". If a connected call fails, or stays disconnected for more than 5 s, the initiator performs **one** ICE restart (the receiver waits for it); after 15 s more it gives up.
5. Next, Stop, a disconnect or leaving the page closes the peer connection. Leaving the page also stops the camera and microphone tracks.

## Matchmaking rules

Implemented in `apps/server/src/realtime/matchmaking/matchmaking.service.ts`: pure and synchronous, with no I/O.

- Separate `text` and `video` queues.
- Never matched with yourself, or with another tab of the same identity.
- At most one active (searching or matched) session per identity. A second tab gets `SESSION_ACTIVE_ELSEWHERE`, or takes over with `takeover: true`; the old tab gets `session:replaced`, and its partner gets `partner_disconnected`.
- The newcomer is paired with a **random** person among everyone eligible who is waiting.
- Two people who just chatted are not re-paired for 10 s (`rematchAvoidMs`). Without this, two users who both press Next bounce straight back to each other. A background pass every 2 s (`pairIntervalMs`) pairs waiting users once they become eligible.
- All state changes happen in one synchronous call, so no other event can run between picking a partner and committing the match. Notifications are emitted after the commit.
- A disconnect ends the match (partner told `partner_disconnected`) and removes the session. A sweep every 30 s removes sessions whose socket no longer exists.
- State is in memory only. It is never persisted, and is lost on restart, by design.

## Not yet implemented

## `/admin` namespace

- **Auth:** the `sc_admin` cookie in the handshake, checked against the database (role must still be `admin`, token version must match). Anything else gets `connect_error` `UNAUTHORIZED`. Every 30 s the server re-checks every connected admin's session and disconnects revoked ones.
- **Server → client:**
  - `admin:snapshot` (`LiveSnapshot`): sent immediately on connect, then every 2 s, but only while at least one admin is connected.
  - `admin:report-new` (`ReportRecord`): the moment a user submits a report.
- **Client → server:** none. Report actions use the REST API.

## Country detection

The country is resolved once, in the `/` namespace handshake, and stored only as `socket.data.country`:

1. If `TRUST_CF_HEADER=true`, use Cloudflare's `CF-IPCountry` (codes such as `XX`/`T1` are ignored).
2. Otherwise take the client IP: the socket address, or the **nearest** `X-Forwarded-For` hop when `TRUST_PROXY=true` (one trusted reverse proxy). Look it up in the offline `geoip-country` database (MaxMind GeoLite2, attribution on the Privacy page).
3. Private, loopback and invalid addresses give `null` (shown as "Unknown").

The IP address is not stored, logged, sent to clients or included in admin data.
