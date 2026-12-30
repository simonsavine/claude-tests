"""Records the spoken lines for Blackout. See README.md beside this file."""
import base64, glob, json, os, re, subprocess, sys, unicodedata
import numpy as np
from cast import CAST
from lines import jobs
import mix

HERE = os.path.dirname(os.path.abspath(__file__))
JS = os.path.join(HERE, '..', '..', 'blackout', 'js')
WORK = os.environ.get('VOICE_WORK') or os.path.expanduser('~/.cache/blackout-voices')
WHISPER = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-whisper-small.tar.bz2'
ROOF = ['radio_roof', 'radio_genny', 'radio_seen', 'radio_fire', 'radio_below', 'radio_over']
at = lambda *p: os.path.join(WORK, *p)


def model():
    from voxcpm import VoxCPM
    return VoxCPM(at('model'), enable_denoiser=False, optimize=False)


def speak(m, to, seed, **k):
    import torch, soundfile as sf
    torch.manual_seed(seed)
    x = m.generate(cfg_value=2.0, inference_timesteps=10, retry_badcase=True, **k)
    os.makedirs(os.path.dirname(to), exist_ok=True)
    sf.write(to, x, m.tts_model.sample_rate)
    print(os.path.basename(to), round(len(x) / m.tts_model.sample_rate, 1), 's', flush=True)


def setup():
    """Download the voice model (5 GB) and the speech recogniser."""
    import io, tarfile, urllib.request
    from huggingface_hub import snapshot_download
    snapshot_download('openbmb/VoxCPM2', local_dir=at('model'))
    with tarfile.open(fileobj=io.BytesIO(urllib.request.urlopen(WHISPER).read())) as t:
        t.extractall(at('whisper'), filter='data')


def audition(m):
    """One recording per character: the voice every line of theirs is modelled on."""
    for k, (seed, who, text) in CAST.items():
        if not os.path.exists(at('cast', k + '.wav')):
            speak(m, at('cast', k + '.wav'), seed, text=f'({who}){text}', max_len=130)


def record(takes, only):
    m = model()
    audition(m)
    for n in range(1, takes + 1):
        for lang, who, key, how, text, _ in jobs():
            to = at('takes', f'{lang}_{key}_{n}.wav')
            if (not only or f'{lang}_{key}' in only) and not os.path.exists(to):
                speak(m, to, 1000 * n + sum(map(ord, lang + key)), text=f'({how}){text}', reference_wav_path=at('cast', f'{lang}_{who}.wav'), max_len=70)


SAME = {'neighbor': 'neighbour', 'armor': 'armour', 'ok': 'okay'}
NUMBER = {'12': ('twelve', 'douze'), '16': ('sixteen', 'seize'), '20': ('twenty', 'vingt')}


def letters(s, lang):
    s = unicodedata.normalize('NFD', s.lower().replace('œ', 'oe'))
    words = re.sub('[^a-z0-9]+', ' ', ''.join(c for c in s if not unicodedata.combining(c))).split()
    return ''.join(NUMBER[w][lang == 'fr'] if w in NUMBER else SAME.get(w, w) for w in words)


def wrong(a, b):
    """The share of letters misheard."""
    d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1):
            p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1] / max(1, len(a))


def check():
    """Listen to every take with a speech recogniser. good.json lists the ones it understood that last a sensible time."""
    import sherpa_onnx as so
    w, ears, good = glob.glob(at('whisper', '*', ''))[0], {}, {}
    for lang, _, key, _, text, _ in jobs():
        k, want = f'{lang}_{key}', letters(text, lang)
        good[k] = []
        for f in sorted(glob.glob(at('takes', k + '_[0-9]*.wav'))):
            n = re.fullmatch(re.escape(k) + r'_(\d+)\.wav', os.path.basename(f))
            if not n:
                continue
            if lang not in ears:
                ears[lang] = so.OfflineRecognizer.from_whisper(encoder=w + 'small-encoder.int8.onnx', decoder=w + 'small-decoder.int8.onnx', tokens=w + 'small-tokens.txt', language=lang, task='transcribe', num_threads=2)
            x, s = mix.load(f, 16000).astype('f4'), ears[lang].create_stream()
            s.accept_waveform(16000, np.concatenate([np.zeros(4000, 'f4'), x, np.zeros(6000, 'f4')]))
            ears[lang].decode_stream(s)
            on = np.where(np.abs(x) > .03 * np.abs(x).max())[0]
            heard, long = s.result.text.strip(), (on[-1] - on[0]) / 16000
            if wrong(want, letters(heard, lang)) <= .12 and long < 1.6 + len(want) / 8 + .6 * text.count('...'):
                good[k].append(int(n[1]))
            else:
                print(f'{k} take {n[1]}, {long:.1f} s, heard: {heard}')
    json.dump(good, open(at('good.json'), 'w'), indent=1)
    print('no good take yet:', ' '.join(k for k in good if not good[k]) or 'none')


def pack():
    """Mix the good takes and write the game's three voice files. Edit good.json first to choose by ear."""
    good, out, roof = json.load(open(at('good.json'))), {'en': {}, 'fr': {}}, {'en': {}, 'fr': {}}
    for lang, who, key, _, _, most in jobs():
        takes = []
        for n in good[f'{lang}_{key}'][:most]:
            x = mix.load(at('takes', f'{lang}_{key}_{n}.wav'))
            y = mix.radio(x, n) if who == 'radio' else mix.angry(x) if who.startswith('gun') and 'give' not in key else mix.room(x)
            y = y * min(1, .93 / np.abs(y).max())
            rate, bits = ('16000', '32k') if who == 'radio' else ('24000', '48k')
            mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', '24000', '-ac', '1', '-i', '-', '-ar', rate, '-c:a', 'libmp3lame', '-b:a', bits, '-map_metadata', '-1', '-write_xing', '0', '-f', 'mp3', '-'], input=y.astype('f4').tobytes(), capture_output=True, check=True).stdout
            takes.append(base64.b64encode(mp3).decode())
        if not takes:
            sys.exit(f'{lang}_{key} has no good take')
        (roof if key in ROOF else out)[lang][key] = takes
    how = 'made with VoxCPM2 (Apache 2.0), an AI voice model. Each voice was designed from a written description, not copied from a real person. See tools/voices.'
    for name, const, what, lines in (('voices', 'VOICES', 'Spoken lines', out['en']), ('voices-fr', 'VOICES_FR', 'Spoken lines in French', out['fr']), ('voices-roof', 'VOICES_ROOF', 'The radio\'s lines for the roof, in both languages', roof)):
        text = f'// {what}, {how}\nconst {const} = {json.dumps(lines, separators=(",", ":"))};\n'
        open(os.path.join(JS, name + '.js'), 'w', encoding='utf-8').write(text)
        print(name, len(text) // 1000, 'KB,', sum(len(t) for v in (lines.values() if name != 'voices-roof' else [*lines['en'].values(), *lines['fr'].values()]) for t in [v]), 'takes')


if __name__ == '__main__':
    do, more = (sys.argv + [''])[1], sys.argv[2:]
    if do == 'record':
        record(int(more[0]) if more else 2, set(more[1:]))
    elif do in ('setup', 'check', 'pack'):
        globals()[do]()
    else:
        sys.exit('Usage: python make.py setup | record [takes] [en_radio_start ...] | check | pack')
