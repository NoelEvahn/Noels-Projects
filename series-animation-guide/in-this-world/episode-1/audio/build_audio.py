#!/usr/bin/env python3
"""Episode 1 "The Knock": voices + music + SFX + mix.
   python audio/build_audio.py [tts|words|music|mix|all]
Reads build/timeline.json (node -e import('./src/timeline.js') dump), writes build/audio/*.wav, build/audio/words.json (word timings for the captions)
and build/audio/mix.wav (48 kHz stereo, -14 LUFS, true peak <= -1.5 dBTP before AAC).
Narrator: Piper en_US-ryan-high. Characters: Kokoro (one voice each: Mum / real Mum share the voice on purpose; Pip, Mara, Jonah are different).
Everything else (music, knocks, door, creaks) is synthesised here with numpy (seeded, deterministic)."""
import sys, os, json, subprocess, re, wave
import numpy as np, soundfile as sf
from scipy import signal as ss

HERE = os.path.dirname(os.path.abspath(__file__)); EP = os.path.dirname(HERE)
B = os.path.join(EP, 'build', 'audio'); os.makedirs(os.path.join(B, 'tts'), exist_ok=True)
TTS = os.environ.get('TTS_DIR', '/tmp/claude-0/s/427419797259/scratchpad/tts')
SR = 48000; DUR = 120.0; N = int(SR * DUR)
TL = json.load(open(os.path.join(EP, 'build', 'timeline.json')))
LINES = TL['LINES']; KNOCKS = TL['KNOCKS']
rng = np.random.default_rng(1)

VOICES = {   # who -> (kokoro voice, lang, speed, pitch semitones)
    'mum': ('bf_emma', 'en-gb', 0.95, 0.0), 'realmum': ('bf_emma', 'en-gb', 0.88, 0.0),
    'pip': ('bf_lily', 'en-gb', 1.12, 3.0), 'mara': ('bf_isabella', 'en-gb', 1.0, 0.0), 'jonah': ('bm_lewis', 'en-gb', 0.98, 0.5),
}

def rs(x, a, b):
    from math import gcd
    g = gcd(a, b); return ss.resample_poly(x, b // g, a // g)

def rubber(x, sr, semis=0.0, tempo=1.0):
    if abs(semis) < 1e-3 and abs(tempo - 1) < 1e-3: return x
    tmp = os.path.join(B, 'tts', '_rb_in.wav'); out = os.path.join(B, 'tts', '_rb_out.wav'); sf.write(tmp, x, sr)
    f = f'rubberband=pitch={2 ** (semis / 12):.5f}:tempo={tempo:.5f}'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp, '-af', f, out], check=True); y, _ = sf.read(out); return y

def trim(x, sr, lead=0.03, thr=0.012):
    a = np.abs(x); idx = np.where(a > thr * max(1e-9, a.max()))[0]
    if len(idx) == 0: return x
    s = max(0, idx[0] - int(lead * sr)); e = min(len(x), idx[-1] + int(0.12 * sr)); return x[s:e]

def deess(x, sr):
    hp = ss.butter(4, 5200 / (sr / 2), 'high', output='sos'); hi = ss.sosfilt(hp, x); lo = x - hi
    env = ss.sosfilt(ss.butter(2, 60 / (sr / 2), 'low', output='sos'), np.abs(hi)); thr = np.percentile(env, 85) + 1e-9
    g = np.clip(thr / (env + 1e-9), 0.45, 1.0); g = ss.sosfilt(ss.butter(2, 80 / (sr / 2), 'low', output='sos'), g); return lo + hi * np.clip(g, 0.45, 1.0)

def lufs(x, sr=SR):
    import pyloudnorm as pln
    m = pln.Meter(sr); y = x if x.ndim == 1 else x.T
    return m.integrated_loudness(y.T if y.ndim > 1 else y) if x.ndim == 1 else m.integrated_loudness(x)

def reverb(x, sr, t60=0.4, wet=0.2, pre=0.01, lp=4500):
    n = int(sr * t60 * 1.2); t = np.arange(n) / sr; ir = rng.standard_normal(n) * np.exp(-6.9 * t / t60); ir[:int(pre * sr)] = 0
    ir = ss.sosfilt(ss.butter(2, lp / (sr / 2), 'low', output='sos'), ir); ir /= np.sqrt((ir ** 2).sum()) + 1e-9
    w = ss.fftconvolve(x, ir)[:len(x)]; return x * (1 - wet * 0.5) + w * wet

# ------------------------------------------------------------------------------------------------------------ TTS
def piper(text, ls, path):
    p = subprocess.run([os.path.join(os.path.dirname(sys.executable), 'python'), '-m', 'piper', '-m', os.path.join(TTS, 'ryan.onnx'), '-f', path, '--length-scale', f'{ls:.3f}'],
                       input=text.encode(), capture_output=True, check=True)

_kok = None
def kokoro(text, voice, lang, speed):
    global _kok
    if _kok is None:
        from kokoro_onnx import Kokoro
        _kok = Kokoro(os.path.join(TTS, 'kokoro-v1.0.onnx'), os.path.join(TTS, 'voices-v1.0.bin'))
    s, sr = _kok.create(text, voice=voice, speed=speed, lang=lang); return s, sr

SPEED_OVR = {'d10': 0.92}
TTS_TEXT = {'d10': 'Joey!'}   # same words as the caption; the exclamation avoids a spurious lead-in sound on the bare name

def stage_tts():
    info = {}
    for i, L in enumerate(LINES):
        nxt = LINES[i + 1]['t'] if i + 1 < len(LINES) else DUR
        slot = nxt - L['t'] - 0.2
        path = os.path.join(B, 'tts', L['id'] + '.wav')
        if L['kind'] == 'narr':
            ls = 1.0
            for _ in range(4):
                piper(L['text'], ls, path); x, sr = sf.read(path); x = trim(x, sr); d = len(x) / sr
                if d <= slot or ls <= 0.8: break
                ls = max(0.8, ls * (slot / d) * 0.98)
            x = rs(x, sr, SR); x = deess(x, SR)
        else:
            v, lang, sp, semis = VOICES[L['who']]; x, sr = kokoro(TTS_TEXT.get(L['id'], L['text']), v, lang, SPEED_OVR.get(L['id'], sp)); x = trim(x, sr)
            if semis: x = rubber(x, sr, semis)
            d = len(x) / sr
            if d > slot: x = rubber(x, sr, 0, min(1.25, d / slot)); x = trim(x, sr)
            x = rs(x, sr, SR); x = deess(x, SR)
        x = apply_fx(x, L)
        sf.write(os.path.join(B, 'tts', L['id'] + '_fx.wav'), x, SR); info[L['id']] = len(x) / SR
        print(f"{L['id']} {L['who']:8s} t={L['t']:6.1f} dur={info[L['id']]:.2f} slot={slot + 0.2:.1f}", flush=True)
    json.dump(info, open(os.path.join(B, 'durs.json'), 'w'))

def apply_fx(x, L):
    fx = L.get('fx')
    if L['who'] == 'mum':      # the Mum in the house: a faint second voice a little too low under her, so she is almost right
        low = rubber(x, SR, -1.4); low = np.pad(low, (0, max(0, len(x) - len(low))))[:len(x)]; x = x + 0.07 * low
    if fx == 'door':           # heard through the front door
        sos = ss.butter(4, [180 / (SR / 2), 2300 / (SR / 2)], 'band', output='sos'); y = ss.sosfilt(sos, x) * 1.5
        return reverb(np.pad(y, (0, int(0.35 * SR))), SR, 0.35, 0.22, 0.02, 3000)
    if fx == 'room':
        return reverb(np.pad(x, (0, int(0.4 * SR))), SR, 0.45, 0.16)
    if fx == 'flat':           # dry, close, too even
        y = x.copy(); env = ss.sosfilt(ss.butter(2, 8 / (SR / 2), 'low', output='sos'), np.abs(y)) + 0.02; y = y / env * 0.2; return np.pad(y * 0.6 + x * 0.4, (0, int(0.1 * SR)))
    return np.pad(x, (0, int(0.1 * SR)))

# ------------------------------------------------------------------------------------------------------------ ASR + word timings
def stage_words():
    from faster_whisper import WhisperModel
    m = WhisperModel('tiny.en', device='cpu', compute_type='int8'); words = {}; rep = []
    for L in LINES:
        x, _ = sf.read(os.path.join(B, 'tts', L['id'] + '_fx.wav')); x16 = rs(x, SR, 16000).astype(np.float32)
        segs, _ = m.transcribe(x16, language='en', word_timestamps=True, beam_size=5, vad_filter=False)
        ws = [w for s in segs for w in s.words]; heard = ' '.join(w.word.strip() for w in ws)
        script = L['text'].split(); norm = lambda s: re.sub(r"[^a-z0-9']", '', s.lower())
        # trim lead: the clip is placed so its start == L.t; whisper times are relative to the clip start
        t0c = ws[0].start if ws else 0.0; end = ws[-1].end if ws else len(x) / SR
        if len(ws) == len(script):
            tt = [(w.start, w.end) for w in ws]
        else:
            ch = np.array([max(1, len(w)) for w in script], float); cs = np.concatenate([[0], np.cumsum(ch)]) / ch.sum(); tt = [(t0c + cs[i] * (end - t0c), t0c + cs[i + 1] * (end - t0c)) for i in range(len(script))]
        words[L['id']] = [{'w': w, 't0': round(L['t'] + a, 3), 't1': round(L['t'] + b, 3)} for w, (a, b) in zip(script, tt)]
        ok = norm(heard) == norm(L['text']); wm = sum(1 for a, b in zip(norm(heard).split(), norm(L['text']).split()) if a == b)
        rep.append((L['id'], ok, heard, L['text']))
        print(f"{L['id']} {'OK ' if ok else 'DIFF'} heard='{heard}' script='{L['text']}'", flush=True)
    json.dump(words, open(os.path.join(B, 'words.json'), 'w'), indent=0)
    json.dump(rep, open(os.path.join(B, 'asr_report.json'), 'w'), indent=0)

# ------------------------------------------------------------------------------------------------------------ music + sfx
def env_at(t, pts):   # piecewise-linear gain envelope over time (seconds)
    ts, gs = zip(*pts); return np.interp(t, ts, gs)

def saw(f, t, ph=0.0):
    return 2 * ((f * t + ph) % 1.0) - 1

def make_music():
    t = np.arange(N) / SR; L = np.zeros(N); R = np.zeros(N)
    lfo = lambda f, p=0: 0.5 + 0.5 * np.sin(2 * np.pi * f * t + p)
    # drone: A1 + E2 + a flat-sixth rub (F2) that breathes in and out; detuned saws through a moving low-pass
    drone = np.zeros(N)
    for f, a in [(55.0, 1.0), (55.18, 0.7), (82.41, 0.5), (82.2, 0.4), (87.31, 0.0)]:
        drone += a * saw(f, t, rng.random())
    cut = 140 + 120 * lfo(0.031) + 160 * np.clip((t - 60) / 40, 0, 1) * lfo(0.047, 1.0)
    # one-pole low-pass with time-varying cutoff (block-wise)
    out = np.zeros(N); z = 0.0; a = 1 - np.exp(-2 * np.pi * cut / SR)
    for i in range(0, N, 1):
        z += a[i] * (drone[i] - z); out[i] = z
    drone = out * 0.5
    # pad: tritone cluster (A2 / Eb3 / Bb3) as soft sines with slow beating, only from chapter 2
    pad = np.zeros(N)
    for f, a in [(110.0, 0.5), (110.4, 0.4), (155.56, 0.35), (156.1, 0.3), (233.08, 0.2), (233.9, 0.15)]:
        pad += a * np.sin(2 * np.pi * f * t + rng.random() * 6.28)
    pad *= (0.4 + 0.6 * lfo(0.07)) * 0.14
    # glass shimmer: sparse high sine pings, long tails (seeded times)
    gl = np.zeros(N)
    for tp in np.concatenate([np.linspace(3, 18, 4), np.linspace(34, 52, 5), np.linspace(60, 84, 5), [96, 101, 106, 112]]):
        f = float(rng.choice([1318.5, 1567.98, 1864.7, 2093.0, 2489.0])); n0 = int(tp * SR); ln = int(3.5 * SR); tt = np.arange(ln) / SR
        ping = np.sin(2 * np.pi * f * tt) * np.exp(-tt / 1.1) * (1 - np.exp(-tt / 0.01)) * 0.05
        gl[n0:n0 + ln] += ping[:max(0, min(ln, N - n0))]
    # heartbeat-like low pulse that creeps in during chapter 3 and quickens to the door
    hb = np.zeros(N); tb = 52.0
    while tb < 86.0:
        per = 1.5 - 0.7 * (tb - 52) / 34
        for off, g in [(0.0, 1.0), (0.24, 0.6)]:
            n0 = int((tb + off) * SR); ln = int(0.5 * SR); tt = np.arange(ln) / SR; f = 52 - 10 * tt / 0.5
            th = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.12) * g * (0.04 + 0.12 * (tb - 52) / 34)
            hb[n0:n0 + ln] += th[:max(0, min(ln, N - n0))]
        tb += per
    # the swell at the unmask (90.8 - 93.6): a rising cluster of detuned saws, cut dead at the "Run" line
    sw = np.zeros(N); n0 = int(90.4 * SR); n1 = int(93.5 * SR); tt = np.arange(n1 - n0) / SR
    for f in [73.4, 77.8, 110.0, 116.5, 164.8, 174.6]:
        sw[n0:n1] += saw(f * (1 + 0.012 * tt / 3.1), tt, rng.random()) * 0.06
    sw[n0:n1] *= (tt / 3.1) ** 2.2
    sw = ss.sosfilt(ss.butter(2, 900 / (SR / 2), 'low', output='sos'), sw)
    # sections: overall envelopes (the music holds back under the opening and the share line, breathes up with the chapters, dies at the door)
    e_drone = env_at(t, [(0, 0.0), (1.5, 0.5), (12.0, 0.6), (12.1, 0.2), (13, 0.55), (20, 0.65), (52, 0.75), (85.9, 0.8), (86.0, 0.1), (87, 0.35), (93.4, 0.9), (93.6, 0.0), (95.2, 0.5), (103, 0.7), (110, 0.6), (116.0, 0.5), (120, 0.0)])
    e_pad = env_at(t, [(0, 0.0), (18, 0.0), (22, 0.7), (50, 0.9), (85.9, 1.0), (86.0, 0.0), (88, 0.5), (93.4, 1.0), (93.6, 0.0), (96, 0.5), (118, 0.3), (120, 0.0)])
    m = drone * e_drone + pad * e_pad + gl + hb * env_at(t, [(52, 1), (85.9, 1), (86.0, 0), (120, 0)]) + sw
    # stereo: a little width from a short Haas delay on the pad and glass
    side = np.roll(pad * e_pad + gl, int(0.013 * SR)); L = m + 0.35 * side; R = m - 0.0 * side + 0.35 * np.roll(side, int(0.007 * SR))
    st = np.stack([L, R], 1); st = np.stack([reverb(st[:, 0], SR, 2.6, 0.35, 0.02, 3500), reverb(st[:, 1], SR, 3.0, 0.35, 0.025, 3500)], 1)
    return st

def knock_sound(vig=1.0, door=True):
    ln = int(0.55 * SR); tt = np.arange(ln) / SR
    body = np.sin(2 * np.pi * np.cumsum(120 - 55 * np.clip(tt / 0.1, 0, 1)) / SR) * np.exp(-tt / 0.07)
    wood = np.sin(2 * np.pi * 228 * tt) * np.exp(-tt / 0.05) * 0.5 + np.sin(2 * np.pi * 410 * tt) * np.exp(-tt / 0.03) * 0.25
    click = ss.sosfilt(ss.butter(2, [900 / (SR / 2), 3200 / (SR / 2)], 'band', output='sos'), rng.standard_normal(ln)) * np.exp(-tt / 0.008) * 0.8
    k = (body + wood + click) * vig; k = reverb(np.pad(k, (0, int(0.4 * SR))), SR, 0.5, 0.3, 0.01, 2500); return k

def creak(dur, f0=180, f1=420, seed=3):
    r = np.random.default_rng(seed); n = int(dur * SR); tt = np.arange(n) / SR
    f = f0 + (f1 - f0) * (0.5 - 0.5 * np.cos(np.pi * tt / dur)) + 18 * np.sin(2 * np.pi * 9 * tt) + 30 * ss.sosfilt(ss.butter(1, 12 / (SR / 2), 'low', output='sos'), r.standard_normal(n)) * 8
    x = saw(np.cumsum(f) / SR, 0.0 * tt) if False else (2 * ((np.cumsum(f) / SR) % 1.0) - 1)
    x = ss.sosfilt(ss.butter(2, [350 / (SR / 2), 1800 / (SR / 2)], 'band', output='sos'), x)
    am = np.clip(0.55 + 0.45 * np.sin(2 * np.pi * 14 * tt + r.random() * 6), 0, 1) * np.sin(np.pi * tt / dur) ** 0.7; return x * am * 0.5

def thud(dur=1.2, f=48, amp=1.0):
    n = int(dur * SR); tt = np.arange(n) / SR
    x = np.sin(2 * np.pi * np.cumsum(f * (1 + 1.4 * np.exp(-tt / 0.05))) / SR) * np.exp(-tt / 0.22) * amp
    x += ss.sosfilt(ss.butter(2, [120 / (SR / 2), 900 / (SR / 2)], 'band', output='sos'), rng.standard_normal(n)) * np.exp(-tt / 0.06) * 0.5 * amp
    return reverb(x, SR, 0.9, 0.3, 0.01, 1800)

def make_sfx():
    S = np.zeros((N, 2)); put = lambda t, x, g=1.0, pan=0.0: _put(S, t, x, g, pan)
    for i, kt in enumerate(KNOCKS):
        v = 0.9 + 0.1 * np.sin(i * 1.7); is_door = True
        put(kt, knock_sound(v), 0.55 if kt > 50 else 0.5, 0.0)
    put(25.9, creak(2.2, 160, 380, 4), 0.35); put(26.1, thud(0.9, 52, 0.4), 0.3)            # Dad opens the door
    put(28.6, creak(1.0, 520, 300, 6), 0.0)
    put(83.0, creak(2.0, 170, 400, 5), 0.35)                                                # Jonah opens the door
    put(101.1, thud(1.6, 44, 1.0), 0.85); put(101.02, knock_sound(1.4), 0.55)                # the door shuts
    put(102.0, np.sin(2 * np.pi * 50 * np.arange(int(1.2 * SR)) / SR) * np.exp(-np.arange(int(1.2 * SR)) / SR / 0.35) * 0.05, 1.0)   # porch light dying: a low hum falling off
    # cold room tone / wind under everything
    tt = np.arange(N) / SR; wn = ss.sosfilt(ss.butter(2, [120 / (SR / 2), 700 / (SR / 2)], 'band', output='sos'), rng.standard_normal(N)); wn *= (0.5 + 0.5 * np.sin(2 * np.pi * 0.06 * tt + 1)) * 0.012
    S[:, 0] += wn; S[:, 1] += np.roll(wn, 900)
    return S

def _put(S, t, x, g, pan):
    n0 = int(t * SR); x = x if x.ndim == 1 else x.mean(1); n1 = min(len(S), n0 + len(x));
    if n1 <= n0: return
    seg = x[:n1 - n0] * g; S[n0:n1, 0] += seg * (1 - max(0, pan)); S[n0:n1, 1] += seg * (1 + min(0, pan))

def stage_music():
    m = make_music(); sf.write(os.path.join(B, 'music.wav'), m, SR); s = make_sfx(); sf.write(os.path.join(B, 'sfx.wav'), s, SR)
    print('music', m.shape, 'rms', np.sqrt((m ** 2).mean()), 'sfx rms', np.sqrt((s ** 2).mean()))

# ------------------------------------------------------------------------------------------------------------ mix
def place(stem, L, x, g):
    n0 = int(L['t'] * SR); n1 = min(N, n0 + len(x)); stem[n0:n1, :] += (x[:n1 - n0] * g)[:, None]

def meas(x):   # integrated LUFS of the active part of a mono stem
    import pyloudnorm as pln
    return pln.Meter(SR).integrated_loudness(np.stack([x, x], 1))

def stage_mix():
    import pyloudnorm as pln
    narr = np.zeros((N, 2)); lines = np.zeros((N, 2)); act_n = np.zeros(N); act_l = np.zeros(N)
    for L in LINES:
        x, _ = sf.read(os.path.join(B, 'tts', L['id'] + '_fx.wav'))
        tgt = -16.5 if L['kind'] == 'narr' else -17.0; cur = meas(np.pad(x, (SR, SR))); g = 10 ** ((tgt - cur) / 20)
        n0 = int(L['t'] * SR); n1 = min(N, n0 + len(x))
        place(narr if L['kind'] == 'narr' else lines, L, x, g)
        a = act_n if L['kind'] == 'narr' else act_l; a[n0:n1] = 1
    music = sf.read(os.path.join(B, 'music.wav'))[0]; sfx = sf.read(os.path.join(B, 'sfx.wav'))[0]
    sm = lambda a, ms: ss.sosfiltfilt(ss.butter(2, 1000.0 / ms / (SR / 2), 'low', output='sos'), a)
    duck = 1.0 - (1 - 10 ** (-5 / 20)) * np.clip(sm(act_n, 250), 0, 1) - (1 - 10 ** (-2.5 / 20)) * np.clip(sm(act_l, 250), 0, 1)
    duck = np.clip(duck, 0.3, 1.0)
    sfx_duck = np.clip(1.0 - 0.55 * np.clip(sm(np.maximum(act_n, act_l), 120), 0, 1), 0.35, 1.0)   # SFX sit well under speech
    mus = music * duck[:, None]; sfxd = sfx * sfx_duck[:, None] * 0.38
    # music to -22 LUFS integrated before the master; SFX stay at their authored level (quiet) relative to it
    gm = 10 ** ((-22.0 - pln.Meter(SR).integrated_loudness(mus)) / 20); mus *= gm
    mix = narr + lines + mus + sfxd
    # HPF 35 Hz, gentle glue limiter
    mix = ss.sosfilt(ss.butter(2, 35 / (SR / 2), 'high', output='sos'), mix, axis=0)
    sf.write(os.path.join(B, 'pre_master.wav'), mix, SR, subtype='FLOAT')
    stems = {'narr': narr, 'lines': lines, 'music': mus, 'sfx': sfxd}
    for k, v in stems.items(): sf.write(os.path.join(B, f'stem_{k}.wav'), v, SR, subtype='FLOAT')
    print('pre-master', pln.Meter(SR).integrated_loudness(mix), 'LUFS; stems:', {k: round(pln.Meter(SR).integrated_loudness(v), 1) for k, v in stems.items() if np.abs(v).max() > 0})
    # master: loudnorm two-pass to -14 LUFS, TP -1.5 (so the AAC stays under -1 dBTP)
    pm = os.path.join(B, 'pre_master.wav'); mm = os.path.join(B, 'mix.wav')
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', pm, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
    j = json.loads(r[r.rindex('{'):r.rindex('}') + 1])
    af = f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,alimiter=limit=0.80:level=false"
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', pm, '-af', af, '-ar', str(SR), '-c:a', 'pcm_s16le', mm], check=True)
    chk = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', mm, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    tail = chk[chk.rindex('Summary'):]; print(tail)

if __name__ == '__main__':
    st = sys.argv[1] if len(sys.argv) > 1 else 'all'
    if st in ('tts', 'all'): stage_tts()
    if st in ('words', 'all'): stage_words()
    if st in ('music', 'all'): stage_music()
    if st in ('mix', 'all'): stage_mix()
