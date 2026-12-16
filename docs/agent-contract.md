# Yappr Agent Contract

This document describes how the **yappr-coach** LiveKit voice agent integrates with the Yappr web application.

## Agent name

The agent **must** register with the name:

```
yappr-coach
```

This matches the `agentName` used by the web app when dispatching via the LiveKit Agent Dispatch API.

## Room name format

Rooms are named:

```
conv_<conversationId>
```

where `conversationId` is a cuid (e.g. `conv_cm4x7abc0000108l5ghij1234`).

## Dispatch metadata

When the agent is dispatched to a room, it receives a JSON metadata string with these fields:

| Field | Type | Description |
|---|---|---|
| `conversationId` | string | The conversation ID in the Yappr database |
| `scenario` | string | Scenario slug (e.g. `"job-interview-hr"`, `"cafe-spain"`) |
| `language` | string | Language code (e.g. `"en"`, `"es"`) |
| `agentPrompt` | string | Full system prompt for the agent's persona |
| `openingLine` | string | The first thing the agent should say |
| `maxSeconds` | number | Maximum talk time in seconds (the user's remaining balance) |

### Example metadata

```json
{
  "conversationId": "cm4x7abc0000108l5ghij1234",
  "scenario": "job-interview-hr",
  "language": "en",
  "agentPrompt": "You are a friendly but professional HR interviewer...",
  "openingLine": "Hi, thanks for coming in today! Let's get started — could you tell me a little about yourself?",
  "maxSeconds": 300
}
```

## Scenario prompts

The full set of scenarios (with their `agentPrompt` and `openingLine`) is available in [`scenarios.json`](./scenarios.json).

The agent should use the `agentPrompt` from the dispatch metadata as its system prompt. It should speak the `openingLine` as its first utterance.

## Saving messages

The agent **must** POST every final (non-interim) user and agent turn to the Yappr API:

```
POST <YAPPR_BASE_URL>/api/agent/messages
Authorization: Bearer <AGENT_SECRET>
Content-Type: application/json

{
  "conversationId": "cm4x7abc0000108l5ghij1234",
  "role": "USER" | "AGENT",
  "content": "The transcribed text of this turn"
}
```

- `role` is `"USER"` for user speech and `"AGENT"` for agent speech.
- Only send **final** transcriptions, not interim/partial ones.
- Returns `201` with `{ "id": "<messageId>" }` on success.

## Ending the conversation

The agent **must** POST to end the conversation when:

1. `maxSeconds` has elapsed (time's up), OR
2. The user disconnects from the room

```
POST <YAPPR_BASE_URL>/api/agent/end
Authorization: Bearer <AGENT_SECRET>
Content-Type: application/json

{
  "conversationId": "cm4x7abc0000108l5ghij1234"
}
```

- This endpoint is idempotent — calling it twice is safe.
- After calling this, the agent should stop speaking and disconnect from the room.
- Returns `200` with `{ "success": true }`.

## Authentication

All agent API calls must include the header:

```
Authorization: Bearer <AGENT_SECRET>
```

The `AGENT_SECRET` is a shared secret configured in both the web app's environment and the agent's environment.

## Live transcription (optional)

If the agent wants to show a live transcript in the web UI, it can send data channel messages with this JSON format:

```json
{
  "type": "transcription",
  "role": "user" | "agent",
  "text": "What was transcribed"
}
```

The web UI listens for these on the LiveKit data channel and displays them in real time.

## Environment variables the agent needs

| Variable | Description |
|---|---|
| `LIVEKIT_URL` | LiveKit server URL (e.g. `wss://your-project.livekit.cloud`) |
| `LIVEKIT_API_KEY` | LiveKit API key |
| `LIVEKIT_API_SECRET` | LiveKit API secret |
| `YAPPR_BASE_URL` | Yappr web app URL (e.g. `https://yappr.app` or `http://localhost:3000`) |
| `AGENT_SECRET` | Shared secret for authenticating API calls |
