"""Generate original AI-narrated mini-lesson WebM videos and WAV narration for Lingovia."""

import ctypes
import glob
import io
import os
import subprocess
import wave
from pathlib import Path

import espeakng_loader
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
MEDIA_DIR = ROOT / "frontend" / "public" / "media"
AUDIO_DIR = ROOT / "frontend" / "public" / "audio"
FLAGS_DIR = ROOT / "frontend" / "public" / "flags"
PIP_PATH = ROOT / "frontend" / "public" / "art" / "pip.webp"

SAMPLE_RATE = 22050
WIDTH, HEIGHT = 960, 540
FPS = 5


def find_ffmpeg() -> str:
    local_app = Path(os.environ.get("LOCALAPPDATA", ""))
    candidates = sorted(
        glob.glob(str(local_app / "ms-playwright" / "ffmpeg-*" / "ffmpeg-win64.exe")),
        reverse=True,
    )
    if candidates:
        return candidates[0]
    raise FileNotFoundError("Playwright ffmpeg binary not found.")


class _EspeakSynth:
    """Thin ctypes wrapper around espeakng_loader's bundled shared library."""

    def __init__(self) -> None:
        espeakng_loader.make_library_available()
        self.lib = espeakng_loader.load_library()
        self._buf: list[bytes] = []
        self._cb_type = ctypes.CFUNCTYPE(
            ctypes.c_int,
            ctypes.POINTER(ctypes.c_short),
            ctypes.c_int,
            ctypes.c_void_p,
        )
        self._cb = self._cb_type(self._on_samples)

        data_path = espeakng_loader.get_data_path().encode("utf-8")
        # AUDIO_OUTPUT_SYNCHRONOUS = 2
        rate = self.lib.espeak_Initialize(2, 0, data_path, 0)
        if rate <= 0:
            raise RuntimeError("Could not initialize espeak-ng")
        self.rate = rate
        self.lib.espeak_SetSynthCallback(self._cb)

    def _on_samples(self, wav_ptr, num_samples, _events):
        if wav_ptr and num_samples > 0:
            self._buf.append(ctypes.string_at(wav_ptr, num_samples * 2))
        return 0

    def render(self, text: str, voice: str = "en-us", rate_wpm: int = 148) -> tuple[bytes, float]:
        self._buf.clear()
        self.lib.espeak_SetVoiceByName(voice.encode("utf-8"))
        # espeakRATE = 1
        self.lib.espeak_SetParameter(1, rate_wpm, 0)
        raw = text.encode("utf-8")
        # espeakCHARS_UTF8 = 1
        self.lib.espeak_Synth(raw, len(raw) + 1, 0, 0, 0, 1, None, None)
        self.lib.espeak_Synchronize()
        pcm = b"".join(self._buf)
        duration = max(1.6, len(pcm) / (self.rate * 2))
        return pcm, duration


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidates = [
        f"C:/Windows/Fonts/{'segoeuib.ttf' if bold else 'segoeui.ttf'}",
        f"C:/Windows/Fonts/{'arialbd.ttf' if bold else 'arial.ttf'}",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size=size)
    return ImageFont.load_default()


def draw_slide(
    *,
    title: str,
    subtitle: str,
    phrase: str,
    meaning: str,
    tip: str,
    flag_code: str,
    step_idx: int,
    total_steps: int,
    accent: tuple[int, int, int],
) -> Image.Image:
    img = Image.new("RGB", (WIDTH, HEIGHT), (251, 252, 248))
    draw = ImageDraw.Draw(img)

    # Top header band
    draw.rectangle((0, 0, WIDTH, 92), fill=(35, 122, 80))
    draw.text((40, 22), title, fill=(255, 255, 255), font=load_font(28, bold=True))
    draw.text((40, 58), subtitle, fill=(224, 242, 229), font=load_font(16))

    # Flag badge
    flag_path = FLAGS_DIR / f"{flag_code}.webp"
    if flag_path.exists():
        flag = Image.open(flag_path).convert("RGBA").resize((76, 56))
        img.paste(flag, (WIDTH - 116, 18), flag)

    # Main phrase card
    draw.rounded_rectangle(
        (48, 124, WIDTH - 48, 396),
        radius=24,
        fill=(255, 255, 255),
        outline=(218, 226, 212),
        width=2,
    )
    draw.rounded_rectangle((72, 146, 240, 182), radius=12, fill=accent)
    draw.text(
        (90, 154),
        f"PHRASE {step_idx + 1} OF {total_steps}",
        fill=(255, 255, 255),
        font=load_font(15, bold=True),
    )
    draw.text((72, 208), phrase, fill=(37, 61, 52), font=load_font(42, bold=True))
    draw.text((72, 276), meaning, fill=(35, 122, 80), font=load_font(26, bold=True))
    draw.text((72, 330), tip, fill=(92, 108, 99), font=load_font(19))

    # Pip mascot in bottom-right
    if PIP_PATH.exists():
        pip = Image.open(PIP_PATH).convert("RGBA").resize((104, 104))
        img.paste(pip, (WIDTH - 164, 282), pip)

    # Progress bar & AI attribution footer
    draw.rounded_rectangle((48, 434, WIDTH - 48, 450), radius=8, fill=(225, 232, 221))
    fill_w = int((WIDTH - 96) * ((step_idx + 1) / total_steps))
    draw.rounded_rectangle((48, 434, 48 + fill_w, 450), radius=8, fill=(78, 166, 99))
    draw.text(
        (48, 474),
        "Lingovia AI Audio & Video Guide · Generated with Pillow + eSpeak NG",
        fill=(100, 116, 107),
        font=load_font(16),
    )
    return img


LESSONS = [
    {
        "filename": "italian-essentials.webm",
        "audio": "guide-italian.wav",
        "title": "Italian Essentials · Café & Greetings",
        "subtitle": "AI-generated mini-lesson · Listen and repeat aloud",
        "flag": "it",
        "accent": (35, 122, 80),
        "slides": [
            (
                "Buongiorno!",
                "Good morning! / Hello!",
                "Polite daytime greeting used in cafés and shops.",
                [("en-us", "Italian greeting: Good morning."), ("it", "Buongiorno!")],
            ),
            (
                "Un caffè, per favore.",
                "A coffee, please.",
                "At an Italian bar, 'un caffè' orders an espresso.",
                [("en-us", "Ordering coffee:"), ("it", "Un caffè, per favore.")],
            ),
            (
                "Grazie mille!",
                "Thank you very much!",
                "Always thank the barista before leaving.",
                [("en-us", "Saying thank you:"), ("it", "Grazie mille!")],
            ),
        ],
    },
    {
        "filename": "spanish-essentials.webm",
        "audio": "guide-spanish.wav",
        "title": "Spanish Essentials · Madrid Café",
        "subtitle": "AI-generated mini-lesson · Listen and repeat aloud",
        "flag": "es",
        "accent": (184, 92, 42),
        "slides": [
            (
                "Buenos días.",
                "Good morning.",
                "Friendly greeting to start any conversation.",
                [("en-us", "Spanish greeting: Good morning."), ("es", "Buenos días.")],
            ),
            (
                "Un café, por favor.",
                "A coffee, please.",
                "Use 'por favor' at the end of any polite order.",
                [("en-us", "Polite request:"), ("es", "Un café, por favor.")],
            ),
            (
                "La cuenta, por favor.",
                "The bill, please.",
                "Ask for 'la cuenta' when you are ready to pay.",
                [("en-us", "Asking for the bill:"), ("es", "La cuenta, por favor.")],
            ),
        ],
    },
    {
        "filename": "french-essentials.webm",
        "audio": "guide-french.wav",
        "title": "French Essentials · At the Bakery",
        "subtitle": "AI-generated mini-lesson · Listen and repeat aloud",
        "flag": "fr",
        "accent": (46, 98, 152),
        "slides": [
            (
                "Bonjour!",
                "Hello / Good day!",
                "Always greet the baker with 'Bonjour' first.",
                [("en-us", "French greeting:"), ("fr", "Bonjour!")],
            ),
            (
                "Une baguette, s'il vous plaît.",
                "A baguette, please.",
                "Polite request using 's'il vous plaît'.",
                [("en-us", "Ordering bread:"), ("fr", "Une baguette, s'il vous plaît.")],
            ),
            (
                "Merci beaucoup!",
                "Thank you very much!",
                "Say 'Merci' and 'Au revoir' as you leave.",
                [("en-us", "Thanking the baker:"), ("fr", "Merci beaucoup!")],
            ),
        ],
    },
    {
        "filename": "japanese-korean-greetings.webm",
        "audio": "guide-greetings.wav",
        "title": "Japanese & Korean · Polite Greetings",
        "subtitle": "AI-generated mini-lesson · Romanized guide",
        "flag": "jp",
        "accent": (126, 78, 154),
        "slides": [
            (
                "Ohayou gozaimasu",
                "Good morning (Japanese)",
                "Polite morning greeting: o-ha-yo go-za-i-ma-su.",
                [("en-us", "Japanese polite morning greeting:"), ("ja", "おはようございます")],
            ),
            (
                "Arigatou gozaimasu",
                "Thank you (Japanese)",
                "Everyday polite way to express thanks.",
                [("en-us", "Japanese thank you:"), ("ja", "ありがとうございます")],
            ),
            (
                "Annyeonghaseyo",
                "Hello (Korean)",
                "Standard polite Korean greeting for any time of day.",
                [("en-us", "Korean polite hello:"), ("ko", "안녕하세요")],
            ),
        ],
    },
]


def build_video(spec: dict, synth: _EspeakSynth, ffmpeg: str) -> None:
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    audio_pcm: list[bytes] = []
    frame_stream = bytearray()
    silence_pad = b"\x00\x00" * int(synth.rate * 0.45)

    total = len(spec["slides"])
    for idx, (phrase, meaning, tip, utterances) in enumerate(spec["slides"]):
        slide_pcm = bytearray()
        for voice, line in utterances:
            pcm, _ = synth.render(line, voice=voice, rate_wpm=145)
            slide_pcm.extend(pcm)
            slide_pcm.extend(b"\x00\x00" * int(synth.rate * 0.25))
        slide_pcm.extend(silence_pad)
        frames_for_slide = max(14, round((len(slide_pcm) / (synth.rate * 2)) * FPS))
        exact_bytes = int((frames_for_slide / FPS) * synth.rate * 2)
        if len(slide_pcm) < exact_bytes:
            slide_pcm.extend(b"\x00" * (exact_bytes - len(slide_pcm)))
        else:
            slide_pcm = slide_pcm[:exact_bytes]
        audio_pcm.append(bytes(slide_pcm))

        img = draw_slide(
            title=spec["title"],
            subtitle=spec["subtitle"],
            phrase=phrase,
            meaning=meaning,
            tip=tip,
            flag_code=spec["flag"],
            step_idx=idx,
            total_steps=total,
            accent=spec["accent"],
        )
        jpg_buf = io.BytesIO()
        img.save(jpg_buf, format="JPEG", quality=92)
        jpg_bytes = jpg_buf.getvalue()
        for _ in range(frames_for_slide):
            frame_stream.extend(jpg_bytes)

    wav_path = AUDIO_DIR / spec["audio"]
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(synth.rate)
        wf.writeframes(b"".join(audio_pcm))

    out_path = MEDIA_DIR / spec["filename"]
    subprocess.run(
        [
            ffmpeg,
            "-y",
            "-f",
            "image2pipe",
            "-vcodec",
            "mjpeg",
            "-r",
            str(FPS),
            "-i",
            "pipe:0",
            "-c:v",
            "libvpx-vp9",
            "-crf",
            "34",
            "-b:v",
            "0",
            str(out_path),
        ],
        input=bytes(frame_stream),
        check=True,
        capture_output=True,
    )
    print(
        f"Generated {out_path.name} ({out_path.stat().st_size // 1024} KB) + {wav_path.name} ({wav_path.stat().st_size // 1024} KB)"
    )


def main() -> None:
    ffmpeg = find_ffmpeg()
    synth = _EspeakSynth()
    for spec in LESSONS:
        build_video(spec, synth, ffmpeg)


if __name__ == "__main__":
    main()
