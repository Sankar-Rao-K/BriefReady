# Evaluation

20 cases: 15 conversations (4 of them Hinglish) and 5 scope-change messages. All are synthetic at present.

```bash
node eval/run.mjs            # real AI, about 4 minutes, writes eval/results.md
node eval/run.mjs --no-ai    # only the checks that need no AI, writes eval/results-no-ai.md
```

The full run reads the address and public key from `web/.env.local`. It makes 20 AI calls and the server allows
40 an hour per visitor, so it can run twice an hour.

**To add a real conversation:** get the client's permission, remove names, phone numbers, addresses and links, add it
to `cases.json` with `"source": "real"`, and write the expected answers before running it.

**When a case fails,** keep it in the results. Do not change the expected answer unless it was wrong.
