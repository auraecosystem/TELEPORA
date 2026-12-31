# TELEPORA Connect and Notifications

## Connect conversations

TELEPORA Connect uses the existing authenticated conversation endpoints:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/conversations` | List the signed-in user's conversations |
| POST | `/api/conversations` | Start a direct conversation by username |
| GET | `/api/conversations/:id/messages` | Read conversation history |
| POST | `/api/conversations/:id/messages` | Send a message |

The current API supports one-to-one conversations. Group conversations, attachments, read receipts and typing indicators require separate server and persistence work.

While the Connect dialog is open, the browser refreshes the active message history on a four-second interval. The reader's scroll position is preserved when they are not already at the bottom. This is polling-based refresh, not push-based realtime delivery.

## Notification centre

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/notifications` | Fetch up to 50 recent notifications |
| POST | `/api/notifications/read` | Mark the signed-in user's unread notifications as read |

The notification dialog displays the actor, activity type, timestamp and unread state. The read action updates server-side notification state and reloads the current list.

## Security

- Both features rely on the existing server-side session cookie.
- Conversation APIs require authenticated membership.
- Notification reads and updates are scoped to the current user.
- The UI escapes user-controlled strings before inserting message and notification markup.

## Profile editor

The profile dialog updates the signed-in user's display name and bio through `PATCH /api/profile`. The server validates the display name (1–60 characters) and bio (up to 280 characters), then returns the safe public user object. The browser updates its identity labels from that response.

## Remaining work

Push notification delivery, event-stream notification updates, notification preferences, pagination, group conversations, attachments, and browser-level interaction tests remain follow-up work. Do not describe the current four-second message refresh as realtime push.
