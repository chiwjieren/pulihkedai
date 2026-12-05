# Eval cases (S6)

One folder per case: `eval/<case>/`. Each folder holds:
- photos (`.jpg` / `.png`) and/or a short video (`.mp4` / `.mov`). The first 8 frames are used.
- an optional voice note (`.ogg` / `.mp3` / `.m4a`)
- an optional `description.txt`
- `expected.json`, which lists keywords for the items that are actually **visible or stated**:

```json
{ "lang": "ms", "businessType": "runcit", "items": ["beras", "peti sejuk", "kotak"] }
```

Keywords are matched as substrings of the item names the model returns. Use the case's language.
Run `pnpm eval` and quote the "caught X of Y" line in the pitch. Use only staged or fictional scenes, never real traders' photos.
