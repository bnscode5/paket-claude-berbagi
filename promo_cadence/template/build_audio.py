#!/usr/bin/env python3
"""Strip ID3, measure speech segments + internal pauses, assemble narration.
Adapted from the flat2d pipeline pattern. Original code."""
import subprocess, json, re, os, sys

BASE = os.path.expanduser("~/workspace/video/promo-produkanda-v2")
V = os.path.join(BASE, "voice")
W = os.path.join(BASE, "work")
NSEG = 6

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

def silences(path, noise="-40dB", d="0.18"):
    r = run(["ffmpeg", "-i", path, "-af",
             f"silencedetect=noise={noise}:d={d}", "-f", "null", "-"])
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", r.stderr)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r.stderr)]
    iv = []
    for i, st in enumerate(starts):
        en = ends[i] if i < len(ends) else duration(path)
        iv.append((round(st, 3), round(en, 3)))
    return iv

def speech_bounds(path):
    dur = duration(path)
    iv = silences(path, d="0.25")
    s, e = 0.0, dur
    if iv and iv[0][0] < 0.05:
        s = iv[0][1]
    if iv and abs(iv[-1][1] - dur) < 0.05 and iv[-1][0] > s:
        e = iv[-1][0]
    return s, e, dur, iv

GAP = 0.35
LEAD = 0.5
TAIL = 1.1
segs, trimmed = [], []
for n in range(1, NSEG + 1):
    raw = os.path.join(V, f"s{n}.wav")
    clean = os.path.join(V, f"s{n}.clean.wav")
    strip_id3(raw, clean)
    s, e, dur, _ = speech_bounds(clean)
    s2 = max(0.0, s - 0.05)
    e2 = min(dur, e + 0.12)
    out = os.path.join(V, f"s{n}.trim.wav")
    run(["ffmpeg", "-y", "-v", "error", "-ss", f"{s2:.3f}", "-to", f"{e2:.3f}",
         "-i", clean, "-ar", "48000", "-ac", "1", out])
    d = duration(out)
    trimmed.append(out)
    # internal pauses within the trimmed speech (relative to trim start)
    inner = []
    for (a, b) in silences(out):
        if a > 0.15 and b < d - 0.1:
            inner.append([round(a, 3), round(b, 3)])
    segs.append({"sentence": n, "speech_dur": round(d, 3), "pauses": inner})
    print(f"s{n}: speech {s:.2f}..{e:.2f} of {dur:.2f} -> trim {d:.2f}s pauses={inner}")

t = LEAD
for sg in segs:
    sg["start"] = round(t, 3)
    t += sg["speech_dur"]
    sg["end"] = round(t, 3)
    # absolute pause boundaries
    sg["abs_pauses"] = [[round(sg["start"] + a, 3), round(sg["start"] + b, 3)]
                        for a, b in sg["pauses"]]
    t += GAP
total = t - GAP + TAIL

gap_src = "anullsrc=r=48000:cl=mono"
inputs2, nseg_in = [], 0
inputs2 += ["-f", "lavfi", "-t", str(LEAD), "-i", gap_src]; nseg_in += 1
for i, f in enumerate(trimmed):
    inputs2 += ["-i", f]; nseg_in += 1
    if i < len(trimmed) - 1:
        inputs2 += ["-f", "lavfi", "-t", str(GAP), "-i", gap_src]; nseg_in += 1
inputs2 += ["-f", "lavfi", "-t", str(TAIL), "-i", gap_src]; nseg_in += 1
fc = "".join(f"[{i}:a]" for i in range(nseg_in)) + f"concat=n={nseg_in}:v=0:a=1[out]"
out = os.path.join(BASE, "narration.wav")
r = run(["ffmpeg", "-y", "-v", "error"] + inputs2 +
        ["-filter_complex", fc, "-map", "[out]", "-ar", "48000", "-ac", "1", out])
if r.returncode != 0:
    print(r.stderr[-2000:]); sys.exit(1)
real = duration(out)
print("narration duration:", real, "planned:", round(total, 3))
json.dump({"sentences": segs, "total": real, "lead": LEAD, "tail": TAIL, "gap": GAP},
          open(os.path.join(W, "timings.json"), "w"), indent=1)
print(json.dumps(segs, indent=1))
