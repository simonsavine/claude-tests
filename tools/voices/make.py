"""Makes the spoken lines for Blackout, so that new ones match the voices already in the game. See README.md beside this file."""
import argparse, base64, glob, json, os, re, subprocess, sys, unicodedata, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
JS = os.path.join(HERE, '..', '..', 'blackout', 'js')
MODELS = os.environ.get('VOICE_MODELS') or os.path.expanduser('~/.cache/blackout-voices')
OUT = os.path.join(MODELS, 'out')

# Who is speaking: the Kokoro voice for each language, and how it is reshaped (None: left as it is).
# Kokoro has one French voice, a woman's, so every French speaker is that voice reshaped.
# (pitch, throat, lively, effort): pitch multiplies the average pitch; throat below 1 is a longer throat, so a deeper voice;
# lively scales how much the pitch moves; effort is brighter, as when raising your voice.
CAST = {
    'radio': {'en': ('af_kore', None), 'fr': ('ff_siwis', (.80, .93, .90, 0))},
    'gun': {'en': ('am_onyx', None), 'fr': ('ff_siwis', (.44, .81, 1.10, .35))},     # the gunmen
    'nbm': {'en': ('am_puck', None), 'fr': ('ff_siwis', (.62, .89, 1.10, .20))},     # the neighbour or the witness, a man
    'nbf': {'en': ('af_sarah', None), 'fr': ('ff_siwis', None)},                     # the neighbour or the witness, a woman
    'you': {'en': ('am_michael', None), 'fr': ('ff_siwis', (.52, .85, 1.15, .70))},  # the player shouting
}
SPEEDS = (1.0, .88, 1.12)  # tried in this order until one is understood word for word
LOUD, CEILING = .15, .85   # how loud the speech is (RMS), and where it is gently limited

FILES = {
    'kokoro': 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/kokoro-multi-lang-v1_0.tar.bz2',
    'whisper': 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-small.tar.bz2',
}
VOICES = ('af_alloy af_aoede af_bella af_heart af_jessica af_kore af_nicole af_nova af_river af_sarah af_sky am_adam am_echo am_eric '
          'am_fenrir am_liam am_michael am_onyx am_puck am_santa bf_alice bf_emma bf_isabella bf_lily bm_daniel bm_fable bm_george '
          'bm_lewis ef_dora em_alex ff_siwis').split()  # the order they are stored in


def setup():
    """Download the voice model and the speech recogniser (about 1 GB)."""
    import tarfile
    for name, url in FILES.items():
        to = os.path.join(MODELS, name)
        if os.path.isdir(to):
            print(name, 'is already there')
            continue
        print('downloading', name, flush=True)
        os.makedirs(to + '.part', exist_ok=True)
        pack = os.path.join(MODELS, name + '.tar.bz2')
        urllib.request.urlretrieve(url, pack)
        with tarfile.open(pack) as t:
            t.extractall(to + '.part', filter='data')
        os.remove(pack)
        os.rename(to + '.part', to)
    print('ready in', MODELS)


def find(name, pattern):
    got = glob.glob(os.path.join(MODELS, name, '**', pattern), recursive=True)
    if not got:
        sys.exit(f'{pattern} is missing. Run: python make.py setup')
    return got[0]


def talker(lang):
    import sherpa_onnx as so
    k = os.path.dirname(find('kokoro', 'voices.bin'))
    f = lambda n: os.path.join(k, n)
    model = so.OfflineTtsKokoroModelConfig(model=f('model.onnx'), voices=f('voices.bin'), tokens=f('tokens.txt'), data_dir=f('espeak-ng-data'),
                                           lexicon=f('lexicon-gb-en.txt') + ',' + f('lexicon-zh.txt'), lang='' if lang == 'en' else lang)
    return so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=model, num_threads=2), max_num_sentences=1))


def listener(lang):
    import sherpa_onnx as so
    return so.OfflineRecognizer.from_whisper(encoder=find('whisper', 'small-encoder.int8.onnx'), decoder=find('whisper', 'small-decoder.int8.onnx'),
                                             tokens=find('whisper', 'small-tokens.txt'), language=lang, task='transcribe', num_threads=2)


def reshape(x, sr, pitch, throat, lively=1.0, effort=0.0):
    """Turn one voice into another by taking it apart (WORLD) and changing its pitch and resonances."""
    import numpy as np, pyworld as pw
    x = x.astype(np.float64)
    f, t = pw.harvest(x, sr, f0_floor=80, f0_ceil=500)
    f = pw.stonemask(x, f, t, sr)
    tone, air = pw.cheaptrick(x, f, t, sr), pw.d4c(x, f, t, sr)
    n = tone.shape[1]
    k = np.arange(n)
    src = np.clip(k / throat, 0, n - 1)
    lo = src.astype(int)
    hi, w = np.minimum(lo + 1, n - 1), src - lo
    tone = np.log(tone)
    tone, air = tone[:, lo] * (1 - w) + tone[:, hi] * w, air[:, lo] * (1 - w) + air[:, hi] * w
    if effort:
        tone = tone + effort * np.interp(k * sr / 2 / (n - 1), [0, 300, 1000, 3000, 6000, 12000], [-.6, -.3, .5, 1.1, .7, 0])
    voiced = f > 0
    mean = np.exp(np.log(f[voiced]).mean())
    f[voiced] = mean * pitch * (f[voiced] / mean) ** lively
    return pw.synthesize(f, np.exp(tone).copy(order='C'), air.copy(order='C'), sr).astype('f4')


def finish(x, sr):
    """Trim the silence, fade the ends, and bring every line to the same loudness."""
    import numpy as np
    on = np.where(np.abs(x) > .02 * np.abs(x).max())[0]
    x = x[max(0, on[0] - int(.03 * sr)):on[-1] + int(.12 * sr)].copy()
    n = int(.01 * sr)
    x[:n] *= np.linspace(0, 1, n)
    n = int(.06 * sr)
    x[-n:] *= np.linspace(1, 0, n)
    speech = x[np.abs(x) > .02 * np.abs(x).max()]
    x = x * (LOUD / np.sqrt((speech ** 2).mean()))
    return np.tanh(x / CEILING) * CEILING


def hear(r, x, sr):
    import numpy as np
    n = int(len(x) * 16000 / sr)
    y = np.interp(np.arange(n) * sr / 16000, np.arange(len(x)), x).astype('f4')
    s = r.create_stream()
    s.accept_waveform(16000, np.concatenate([np.zeros(4000, 'f4'), y, np.zeros(6000, 'f4')]))
    r.decode_stream(s)
    return s.result.text.strip()


SAME = {'douze': '12', 'twelve': '12', 'seize': '16', 'sixteen': '16', 'vingt': '20', 'twenty': '20', 'deux': '2', 'two': '2', 'okay': 'ok',
        'neighbour': 'neighbor', 'armour': 'armor'}  # the recogniser spells these its own way


def words(s):
    s = unicodedata.normalize('NFD', s.lower().replace('œ', 'oe'))
    s = re.sub('[^a-z0-9]+', ' ', ''.join(c for c in s if not unicodedata.combining(c)))
    return [SAME.get(w, w) for w in s.split()]


def wrong(a, b):
    """The share of words misheard."""
    a, b = words(a), words(b)
    d = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        p, d[0] = d[0], i
        for j in range(1, len(b) + 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] != b[j - 1]))
    return d[-1] / max(1, len(a))


def say(who, key, lang, text):
    import numpy as np, soundfile as sf
    voice, shape = CAST[who][lang]
    t, r, best = talker(lang), listener(lang), None
    for speed in SPEEDS:
        a = t.generate(text, sid=VOICES.index(voice), speed=speed)
        x, sr = np.array(a.samples, dtype='f4'), a.sample_rate
        x = finish(reshape(x, sr, *shape) if shape else x, sr)
        heard = hear(r, x, sr)
        got = (wrong(text, heard), speed, heard, x)
        if best is None or got[0] < best[0]:
            best = got
        if not got[0]:
            break
    os.makedirs(OUT, exist_ok=True)
    to = os.path.join(OUT, f'{lang}_{key}.wav')
    sf.write(to, best[3], sr)
    print(f'{to}\n  {len(best[3]) / sr:.1f} s at speed {best[1]}, {best[0]:.0%} of words misheard\n  said:  {text}\n  heard: {best[2]}')


def pack(replace=False):
    """Put every line in the out folder into the game's voice files."""
    for lang, name, const in (('en', 'voices.js', 'VOICES'), ('fr', 'voices-fr.js', 'VOICES_FR')):
        path = os.path.join(JS, name)
        src = open(path, encoding='utf-8').read()
        m = re.search(r'const ' + const + r' = (\{.*\})', src, re.S)
        lines, added = json.loads(m.group(1)), []
        for f in sorted(glob.glob(os.path.join(OUT, lang + '_*.wav'))):
            key = os.path.basename(f)[3:-4]
            if key in lines and not replace:
                print(f'{name} already has {key}: left alone (use --replace to change it)')
                continue
            mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', '-map_metadata', '-1',
                                  '-write_xing', '0', '-f', 'mp3', '-'], capture_output=True, check=True).stdout
            lines[key] = [base64.b64encode(mp3).decode()]
            added.append(key)
        if added:
            open(path, 'w', encoding='utf-8').write(src[:m.start(1)] + json.dumps(lines, separators=(',', ':')) + src[m.end(1):])
        print(f'{name}: added {", ".join(added) or "nothing"}; {len(lines)} lines in all')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    s = p.add_subparsers(dest='do', required=True)
    s.add_parser('setup', help='download the models')
    q = s.add_parser('say', help='make one line')
    q.add_argument('who', choices=CAST), q.add_argument('key'), q.add_argument('lang', choices=('en', 'fr')), q.add_argument('text')
    q = s.add_parser('pack', help='put the new lines into the game')
    q.add_argument('--replace', action='store_true')
    a = p.parse_args()
    setup() if a.do == 'setup' else say(a.who, a.key, a.lang, a.text) if a.do == 'say' else pack(a.replace)
