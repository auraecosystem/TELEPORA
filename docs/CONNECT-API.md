# TELEPORA Connect API

All routes below require the first-party session cookie except health and public feed routes.

## Start a direct conversation

`POST /api/conversations`

```json
{ "username": "another_member" }
```

Returns the existing one-to-one conversation when one already exists, otherwise creates it.

## List conversations

`GET /api/conversations`

Returns only conversations where the current user is a participant.

## Read messages

`GET /api/conversations/:id/messages`

Returns up to the latest 100 messages in chronological order. Non-participants receive 404.

## Send a message

`POST /api/conversations/:id/messages`

```json
{ "body": "Hello from TELEPORA Connect." }
```

Message body length: 1–4,000 characters. A notification is created for the other participant.

## Notifications

- `GET /api/notifications` — latest 50 notifications.
- `POST /api/notifications/read` — marks the current user's unread notifications as read.

## Current limitations

No WebSocket/SSE delivery, group chats, attachments, read receipts, typing state, push delivery, blocking, or end-to-end encryption yet. Use HTTPS in any deployed environment; do not put secrets in client code.
