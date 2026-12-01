#!/usr/bin/env python3
"""
Build Indonesian phonetic lip-sync timeline (assets/lipsync.json)
from narasi.wav RMS energy + faster-whisper word timestamps + exact naskah.md words.

Visemes (matching BRIEF.md):
  X = closed/rest (silence, pauses between sentences)
  A = pressed closed (M, B, P)
  B = half-open (consonants, I, E)
  C = open (A, open E)
  D = wide open (emphasized / loud A)
  O = round (O, U, W)
"""
import json
import re
import wave
import numpy as np
from pathlib import Path

BASE = Path("/home/hatch/workspace/video-projects/motlab-uji/keunikan-angka-dua-v3")

# Exact scene durations matching v1 SCENE_META (exact boundaries from timing.json)
SCENE_DURS = [4.640, 5.400, 6.480, 5.800, 3.240, 4.480, 3.560, 3.320, 5.560, 5.640]

# Map whisper tokens -> exact spoken Indonesian words from naskah.md
TOKEN_EXPANSIONS = {
    "1": "satu",
    "2": "dua",
    "4": "empat",
    "5": "lima",
    "16": "enam belas",
    "19": "sembilan belas",
    "65536": "enam puluh lima ribu lima ratus tiga puluh enam",
    "729": "ribu tujuh ratus dua puluh sembilan",
    "dijitnya": "digitnya",
    "dijit": "digit",
}

# Emphasized words (key numbers, exclamations, hooks) where 'a' peaks to D
EMPHASIS_WORDS = {
    "belas", "sama", "persis", "langka", "empat", "lima", "enam",
    "panjang", "layar", "mencapai", "ratus", "angka", "dua", "hanya",
    "menara", "hasilnya", "bisa", "tambah", "naikkan",
}


def load_wav_mono(path: Path):
    with wave.open(str(path), "rb") as wf:
        sr = wf.getframerate()
        nch = wf.getnchannels()
        sw = wf.getsampwidth()
        raw = wf.readframes(wf.getnframes())
    dtype = {1: np.int8, 2: np.int16, 4: np.int32}[sw]
    data = np.frombuffer(raw, dtype=dtype).astype(np.float32)
    if nch > 1:
        data = data.reshape(-1, nch).mean(axis=1)
    max_val = float(2 ** (8 * sw - 1))
    return sr, data / max_val


def compute_rms_env(samples: np.ndarray, sr: int, hop_s: float = 0.01):
    hop = max(1, int(sr * hop_s))
    win = max(hop, int(sr * 0.025))
    n_frames = max(1, int(np.ceil(len(samples) / hop)))
    rms = np.zeros(n_frames, dtype=np.float32)
    for i in range(n_frames):
        s = i * hop
        e = min(len(samples), s + win)
        chunk = samples[s:e]
        if len(chunk) > 0:
            rms[i] = float(np.sqrt(np.mean(chunk * chunk)))
    return rms, hop_s


def word_to_visemes(word: str, is_loud: bool) -> list[tuple[str, float]]:
    """
    Convert an Indonesian word into a sequence of (viseme, relative_weight).
    Follows BRIEF.md:
      a -> C (or D if emphasized/loud)
      i, e -> B
      o, u, w -> O
      m, b, p -> A
      other consonants -> brief B only between open vowels/starts
    """
    w = re.sub(r"[^a-z]", "", word.lower())
    if not w:
        return []

    is_emph = is_loud or (w in EMPHASIS_WORDS)
    seq = []
    i = 0
    n = len(w)
    while i < n:
        ch = w[i]
        # Handle digraphs ng, ny
        if i + 1 < n and w[i:i+2] in ("ng", "ny"):
            if not seq or seq[-1][0] != "B":
                seq.append(("B", 0.45))
            i += 2
            continue

        if ch in ("m", "b", "p"):
            seq.append(("A", 0.55))
        elif ch == "a":
            # Stressed / loud 'a' -> D, otherwise C
            seq.append(("D" if is_emph else "C", 1.35))
        elif ch in ("i", "e"):
            seq.append(("B", 1.10))
        elif ch in ("o", "u"):
            seq.append(("O", 1.25))
        elif ch == "w":
            seq.append(("O", 0.70))
        else:
            # Other consonant: insert brief transitional B only if previous wasn't B or A
            if not seq or seq[-1][0] not in ("B", "A"):
                seq.append(("B", 0.40))
        i += 1

    # Collapse consecutive identical visemes by summing weights (capped)
    merged = []
    for v, wt in seq:
        if merged and merged[-1][0] == v:
            merged[-1] = (v, min(2.0, merged[-1][1] + wt * 0.5))
        else:
            merged.append((v, wt))
    return merged


def expand_token(raw_word: str) -> tuple[list[str], bool]:
    """Return (list of Indonesian words, has_sentence_pause_after)."""
    has_punct = bool(re.search(r"[.,?!;—]$", raw_word.strip()))
    cleaned = re.sub(r"[^a-zA-Z0-9]", "", raw_word).lower()
    if cleaned in TOKEN_EXPANSIONS:
        return TOKEN_EXPANSIONS[cleaned].split(), has_punct
    if cleaned:
        return [cleaned], has_punct
    return [], has_punct


def main():
    with open(BASE / "audio/timing.json") as f:
        timing = json.load(f)
    with open(BASE / "audio/whisper_words.json") as f:
        whisper_data = json.load(f)

    speed = float(timing.get("speed", 1.07))
    sr, wav = load_wav_mono(BASE / "audio/narasi.wav")

    output = {
        "fps": 30,
        "speed_factor": speed,
        "visemes": {
            "X": "tutup/istirahat (diam, jeda)",
            "A": "rapat (M, B, P)",
            "B": "setengah terbuka (konsonan, I/E)",
            "C": "terbuka (A, E)",
            "D": "terbuka lebar (A penekanan)",
            "O": "bulat (O, U, W)",
        },
        "scenes": [],
    }

    for idx, (sc_t, sc_w) in enumerate(zip(timing["scenes"], whisper_data)):
        sc_start = float(sc_t["start"])
        sc_speech_dur = float(sc_t["dur"])
        sc_total_dur = SCENE_DURS[idx]

        # Extract exact slice from narasi.wav for this scene
        s0 = int(round(sc_start * sr))
        s1 = min(len(wav), int(round((sc_start + sc_total_dur) * sr)))
        seg_wav = wav[s0:s1]
        rms, hop = compute_rms_env(seg_wav, sr, hop_s=0.01)
        rms_peak = float(np.percentile(rms, 95)) if len(rms) > 0 else 0.1
        silence_thresh = max(0.012, rms_peak * 0.085)
        loud_thresh = rms_peak * 0.52

        def avg_rms(t0, t1):
            i0 = max(0, int(t0 / hop))
            i1 = min(len(rms), max(i0 + 1, int(t1 / hop)))
            return float(np.mean(rms[i0:i1])) if i1 > i0 else 0.0

        # Build raw viseme intervals [start, end, viseme]
        intervals = []
        for wobj in sc_w["words"]:
            t0 = max(0.0, float(wobj["start"]) / speed)
            t1 = min(sc_speech_dur, float(wobj["end"]) / speed)
            if t1 <= t0 + 0.02:
                continue

            subwords, has_punct = expand_token(wobj["word"])
            if not subwords:
                continue

            # Trim leading/trailing pure silence inside whisper's word box using RMS
            i0 = max(0, int(t0 / hop))
            i1 = min(len(rms) - 1, int(t1 / hop))
            while i0 < i1 and rms[i0] < silence_thresh:
                i0 += 1
            while i1 > i0 and rms[i1] < silence_thresh:
                i1 -= 1
            wt0 = max(t0, i0 * hop)
            wt1 = min(t1, (i1 + 1) * hop)
            if wt1 <= wt0 + 0.03:
                continue

            # Distribute subwords proportionally by character length
            total_chars = sum(max(1, len(sw)) for sw in subwords)
            cur = wt0
            for sw in subwords:
                sw_dur = (wt1 - wt0) * (max(1, len(sw)) / total_chars)
                sw_end = cur + sw_dur
                sw_rms = avg_rms(cur, sw_end)
                vis_list = word_to_visemes(sw, is_loud=(sw_rms >= loud_thresh))
                if vis_list:
                    wsum = sum(wt for _, wt in vis_list)
                    vc = cur
                    for v, wt in vis_list:
                        vd = sw_dur * (wt / wsum)
                        intervals.append([vc, vc + vd, v])
                        vc += vd
                cur = sw_end

        # Sample onto a clean 30fps grid (plus RMS silence gating -> X!)
        n_frames = int(np.ceil(sc_total_dur * 30)) + 2
        frame_vis = ["X"] * n_frames
        for f in range(n_frames):
            t_mid = (f + 0.5) / 30.0
            if t_mid >= sc_speech_dur:
                frame_vis[f] = "X"
                continue
            # Check local RMS around t_mid (30ms window)
            local_rms = avg_rms(max(0.0, t_mid - 0.015), min(sc_total_dur, t_mid + 0.015))
            if local_rms < silence_thresh:
                frame_vis[f] = "X"
                continue
            # Find matching phonetic viseme interval
            found = None
            for a, b, v in intervals:
                if a <= t_mid <= b:
                    found = v
                    break
            if found is not None:
                # Modulate C/D by instantaneous loudness so loud syllables truly open wide!
                if found == "C" and local_rms >= rms_peak * 0.68:
                    found = "D"
                elif found == "D" and local_rms < rms_peak * 0.30:
                    found = "C"
                frame_vis[f] = found
            else:
                # Voice is active outside whisper word box (e.g. slight boundary offset):
                # pick nearest interval within 0.12s, else energy-based B/C
                best_v = None
                best_d = 0.12
                for a, b, v in intervals:
                    d = min(abs(t_mid - a), abs(t_mid - b))
                    if d < best_d:
                        best_d = d
                        best_v = v
                if best_v:
                    frame_vis[f] = best_v
                else:
                    frame_vis[f] = "C" if local_rms >= loud_thresh else "B"

        # Smooth 1-frame isolated blips (except A/X closures which can be brief 2 frames)
        for f in range(1, n_frames - 1):
            if frame_vis[f] != frame_vis[f - 1] and frame_vis[f] != frame_vis[f + 1]:
                if frame_vis[f - 1] == frame_vis[f + 1]:
                    frame_vis[f] = frame_vis[f - 1]

        # Run-length encode into compact cues [{t, v}]
        cues = []
        for f, v in enumerate(frame_vis):
            t_sec = round(f / 30.0, 3)
            if t_sec > sc_total_dur + 0.05:
                break
            if not cues or cues[-1]["v"] != v:
                cues.append({"t": t_sec, "v": v})

        # Compute viseme distribution for verification
        counts = {}
        for v in frame_vis[:int(round(sc_total_dur * 30))]:
            counts[v] = counts.get(v, 0) + 1

        output["scenes"].append({
            "scene": idx + 1,
            "start": sc_start,
            "dur": sc_total_dur,
            "speech_dur": sc_speech_dur,
            "cues": cues,
            "frame_counts": counts,
        })
        print(f"Scene {idx+1:02d} ({sc_total_dur:.3f}s): {len(cues):3d} cues | counts={counts}")

    out_path = BASE / "assets/lipsync.json"
    with open(out_path, "w") as f:
        json.dump(output, f, indent=2, ensure_ascii=False)
    print(f"\nWrote {out_path}")


if __name__ == "__main__":
    main()
