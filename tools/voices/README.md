# Making voices for Blackout

Every spoken line is performed by one AI voice model, VoxCPM2, so each character keeps the same voice from start to finish. It runs on your own computer: a graphics card is faster, but a processor will do (about four seconds of work for one of speech).

You need Python 3.12 or newer and `ffmpeg`. The model is a 5 GB download.

```
pip install -r requirements.txt
python make.py setup
python make.py record 2                  # two takes of every line; finished takes are kept
python make.py record 4 en_gun_contact   # more takes of one line
python make.py check                     # throws out takes that are unclear or drag on
python make.py pack                      # mixes them and writes them into the game
node ../../blackout/test/words.test.js
```

- `cast.py`: who the characters are. Each has a written description and a short audition, which is the reference for every line they speak. No real person's voice was copied.
- `lines.py`: the script. Each line has a direction ("alarmed, urgent warning") and its words in English and French. The words must match the subtitles; the punctuation is there for the acting.
- `mix.py`: the finishing. Everyone is brought to the same loudness. The radio is squeezed into a small speaker's range (about 400 to 2,700 Hz) and driven a little hard.

Work goes in `~/.cache/blackout-voices` (set `VOICE_WORK` to change it). `check` writes `good.json`, the list of takes to use: listen, and edit it to choose by ear.

## Good to know

- Never let an audition shout: every line then comes out shrill. For the gunmen, ask for low, growled threats, and let each line's direction do the screaming.
- The English cast is American, and so are its words: elevator, apartment, super.
- The gunmen share two voices, `gun_` and `gunb_`. Every other man uses the second one.
- A French radio line that changes for a woman has a second version ending in `_f`.
- The recogniser can stumble on a good line, most often a very short one in French.

VoxCPM2 is Apache 2.0.
