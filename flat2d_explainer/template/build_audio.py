#!/usr/bin/env python3
"""Strip ID3, measure speech segments, assemble narration with gaps. Original code."""
import subprocess, json, re, os, sys

V = os.path.expanduser("~/workspace/video/flat2d-tutup-got/voice")
W = os.path.expanduser("~/workspace/video/flat2d-tutup-got/work")

def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)

def strip_id3(path, out):
    data = open(path, "rb").read()
    i = data.find(b"RIFF")
    assert i >= 0, path
    open(out, "wb").write(data[i:])
    return out

def duration(path):
    r = run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "csv=p=0", path])
    return float(r.stdout.strip())

def speech_bounds(path):
    r = run(["ffmpeg", "-i", path, "-af",
             "silencedetect=noise=-40dB:d=0.25", "-f", "null", "-"])
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", r.stderr)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r.stderr)]
    dur = duration(path)
    # speech starts at 0 unless first silence starts at 0
    s = 0.0
    pairs = []
    # build silence intervals
    iv = []
    for i, st in enumerate(starts):
        en = ends[i] if i < len(ends) else dur
        iv.append((st, en))
    if iv and iv[0][0] < 0.05:
        s = iv[0][1]
    e = dur
    if iv and abs(iv[-1][1] - dur) < 0.05 and iv[-1][0] > s:
        e = iv[-1][0]
    return s, e, dur

GAP = 0.35
LEAD = 0.6
TAIL = 0.9
segs = []
trimmed = []
for n in range(1, 6):
    raw = os.path.join(V, f"s{n}.wav")
    clean = os.path.join(V, f"s{n}.clean.wav")
    strip_id3(raw, clean)
    s, e, dur = speech_bounds(clean)
    s2 = max(0.0, s - 0.05)
    e2 = min(dur, e + 0.12)
    out = os.path.join(V, f"s{n}.trim.wav")
    run(["ffmpeg", "-y", "-v", "error", "-ss", f"{s2:.3f}", "-to", f"{e2:.3f}",
         "-i", clean, "-ar", "48000", "-ac", "1", out])
    d = duration(out)
    trimmed.append(out)
    segs.append({"sentence": n, "speech_dur": round(d, 3)})
    print(f"s{n}: speech {s:.2f}..{e:.2f} of {dur:.2f} -> trim {d:.2f}s")

# assemble: lead silence + seg + gap + seg ... + tail silence
t = LEAD
for i, sg in enumerate(segs):
    sg["start"] = round(t, 3)
    t += sg["speech_dur"]
    sg["end"] = round(t, 3)
    t += GAP
total = t - GAP + TAIL

inputs = []
filters = []
# silence lead
inputs += ["-f", "lavfi", "-t", str(LEAD), "-i", "anullsrc=r=48000:cl=mono"]
for f in trimmed:
    inputs += ["-i", f]
inputs += ["-f", "lavfi", "-t", str(TAIL), "-i", "anullsrc=r=48000:cl=mono"]
n_in = 2 + len(trimmed)
gap_src = f"anullsrc=r=48000:cl=mono"
# build concat manually with adelay-free approach: use concat filter with gap silences as inputs
inputs2 = []
nseg = 0
inputs2 += ["-f", "lavfi", "-t", str(LEAD), "-i", gap_src]; nseg += 1
for i, f in enumerate(trimmed):
    inputs2 += ["-i", f]; nseg += 1
    if i < len(trimmed) - 1:
        inputs2 += ["-f", "lavfi", "-t", str(GAP), "-i", gap_src]; nseg += 1
inputs2 += ["-f", "lavfi", "-t", str(TAIL), "-i", gap_src]; nseg += 1
fc = "".join(f"[{i}:a]" for i in range(nseg)) + f"concat=n={nseg}:v=0:a=1[out]"
out = os.path.expanduser("~/workspace/video/flat2d-tutup-got/narration.wav")
r = run(["ffmpeg", "-y", "-v", "error"] + inputs2 +
        ["-filter_complex", fc, "-map", "[out]", "-ar", "48000", "-ac", "1", out])
if r.returncode != 0:
    print(r.stderr[-2000:]); sys.exit(1)
real = duration(out)
print("narration duration:", real, "planned:", round(total, 3))
json.dump({"sentences": segs, "total": real, "lead": LEAD, "tail": TAIL, "gap": GAP},
          open(os.path.join(W, "timings.json"), "w"), indent=1)
print(json.dumps(segs, indent=1))
