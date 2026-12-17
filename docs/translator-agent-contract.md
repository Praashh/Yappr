# Yappr Translator Agent Contract

## Agent name

`yappr-translator`

## Dispatch metadata

The web app dispatches this agent with the following metadata (JSON):

```json
{
  "sessionId": "<TranslationSession.id>",
  "myLanguage": "<language code, e.g. 'hi'>",
  "theirLanguage": "<language code, e.g. 'es'>",
  "maxSeconds": 160
}
```

- `myLanguage`: the language of the user who started the session ("me").
- `theirLanguage`: the language of the other person ("them").
- `maxSeconds`: the maximum session length in real seconds (already divided by the translator rate). The agent MUST stop when this time elapses.

## Room naming

Room name format: `tr_<sessionId>`

## Data message formats

### Captions (agent → client)

Topic: `captions`

```json
{
  "id": "<unique caption ID>",
  "speaker": "me" | "them",
  "original": "Hola, ¿cómo estás?",
  "originalLang": "es",
  "translation": "Hello, how are you?",
  "translationLang": "en",
  "final": false
}
```

- `id`: stable ID for in-place updates. Reuse the same `id` while `final: false`.
- `speaker`: detected speaker direction. `"me"` = the session starter's language, `"them"` = the other person's language.
- `original`: the spoken text in the detected language.
- `translation`: the translated text in the other language.
- `final`: `true` once the utterance is complete. The client replaces interim captions in-place until `final: true`.

Send an initial `{ "type": "agent_joined" }` message when the agent is ready, so the client knows the agent connected.

### Direction override (client → agent)

Topic: `direction`

```json
{
  "speaker": "me" | "them" | "auto"
}
```

- `"auto"` (default): the agent detects which language is being spoken and translates into the other.
- `"me"`: force interpreting as the "me" language (translate into "their" language).
- `"them"`: force interpreting as the "them" language (translate into "my" language).

## Pipeline

```
Mic audio → Streaming STT (both languages) → LLM "translate only" → Streaming TTS → Speaker
```

### Speech-to-Text
- Use a streaming STT model that supports both `myLanguage` and `theirLanguage`.
- Detect which language is being spoken to determine the `speaker` direction.
- If a direction override is active (`"me"` or `"them"`), skip detection and use the specified language.

### Translation LLM
- System prompt: "You are a real-time interpreter. Translate the following text from {sourceLang} to {targetLang}. Translate only — never reply, add commentary, or change meaning. Keep the same tone and register."
- Stream the translation for low latency.

### Text-to-Speech
- Speak the translation in the target language using a voice appropriate for that language.
- Stream the TTS output for low delay.

## Echo rule

**Critical:** While the agent is speaking a translation through TTS, it MUST ignore all mic input. This prevents the agent from picking up and re-translating its own spoken output, which would cause an infinite feedback loop.

Implementation: mute the STT pipeline while TTS is playing. Resume listening once TTS playback completes.

## Session lifecycle

1. Agent receives dispatch, joins the room, sends `{ "type": "agent_joined" }`.
2. Agent listens to mic audio, runs the STT → translate → TTS pipeline.
3. Agent sends `captions` data messages for each utterance.
4. Agent stops when:
   - `maxSeconds` has elapsed since the agent joined, OR
   - The user participant leaves the room.
5. On stop, the agent disconnects from the room. The web app handles billing via the `translator.end` tRPC call.
