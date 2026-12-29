# Making voices for Blackout

`make.py` makes a spoken line in one of the game's voices, checks it with a speech recogniser, and puts it into the game. Everything runs on your own computer.

You need Python 3.12 or newer and `ffmpeg`. The models take about 1 GB to download.

```
pip install -r requirements.txt
python make.py setup
python make.py say radio radio_door en "The door is on your right."
python make.py say radio radio_door fr "La porte est à votre droite."
python make.py pack
```

`say` takes who is speaking, the line's name, the language and the words. It tries three speeds and keeps the first take the recogniser gets fully right, or else the best one. The files go in `~/.cache/blackout-voices/out` (set `VOICE_MODELS` to use another folder), so listen before you run `pack`. `pack` never changes a line that is already in the game unless you add `--replace`. It writes to `voices.js` and `voices-fr.js` only; the roof's lines live in `voices-roof.js`.

| Who | English | French (`ff_siwis`, reshaped) |
| --- | --- | --- |
| `radio` | `af_kore` | pitch .80, throat .93, lively .90 |
| `gun`, the gunmen | `am_onyx` | pitch .44, throat .81, lively 1.10, effort .35 |
| `nbm`, neighbour or witness, a man | `am_puck` | pitch .62, throat .89, lively 1.10, effort .20 |
| `nbf`, neighbour or witness, a woman | `af_sarah` | as it is |
| `you`, the player shouting | `am_michael` | pitch .52, throat .85, lively 1.15, effort .70 |

The settings are in `CAST` at the top of `make.py`, with what each number does.

## Good to know

- The first English lines (the start of the mission, the gunmen's first calls, the neighbour's first words) were made earlier with OpenAI text to speech. The Kokoro voices above were picked as the closest match to them, so a remake of those lines will sound slightly different.
- A line's name starts with who says it: `radio_`, `gun_`, `nbm_`, `nbf_`, `you_`. A French radio line that changes for a woman has a second version ending in `_f`.
- The recogniser can stumble on a good line: it writes "par balle" for "pare-balles". Read what it heard, not just the score.
- After you add a line, run `node blackout/test/words.test.js`.

Kokoro is Apache 2.0. Its French voice was trained on the SIWIS recordings (CC BY 4.0).
