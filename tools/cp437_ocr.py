#!/usr/bin/env python3
"""Скриншоты DOS-текста (CP437, IBM VGA 8x16) -> текст арта для ASCII Collection.

Зачем: арты в src/content/projects/ascii-collection/ascii-arts.txt хранятся текстом
(CP437 -> Unicode), а часть исходников осталась только скриншотами в references/vapz.
Tesseract такие глифы (█ ░ ═ ╬ ☼ ♫ ª) не читает, поэтому распознавание идёт не OCR,
а точным сопоставлением ячеек 8x16 с эталонным атласом шрифта сайта.

Пайплайн:
  1) WebPlus_IBM_VGA_8x16.woff -> ttf (чистый zlib, без fonttools) -> атлас 256 глифов 8x16;
  2) кадр: отрезаем статус-бар Android и нижнюю панель приложения;
  3) калибровка сетки (pitch/offset) по «бинарности» сэмплов;
  4) классификация ячеек по атласу, margin как confidence;
  5) печать текста + отчёт; --verify рендерит результат обратно в сетку и считает diff.

Запуск:
  python3 tools/cp437_ocr.py references/vapz/2026-10-07_02.49.48.jpg
  python3 tools/cp437_ocr.py references/vapz/*.jpg --block --caption "skull38 - VAPZ (2026)" --out /tmp/arts.txt
  python3 tools/cp437_ocr.py <img> --render /tmp/cmp.png   # сверка кадр/рендер
  python3 tools/cp437_ocr.py <img> --review /tmp/fix       # материалы для ручной доводки

Скрипт вспомогательный (tools/), в сборку сайта не входит.
"""

from __future__ import annotations

import argparse
import struct
import sys
import time
import zlib
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FONT_WOFF = ROOT / "public/projects/ascii-collection/WebPlus_IBM_VGA_8x16.woff"
CACHE_DIR = Path(__file__).resolve().parent / ".cache"
TTF_PATH = CACHE_DIR / "WebPlus_IBM_VGA_8x16.ttf"
ATLAS_PATH = CACHE_DIR / "atlas_cp437_16x8.npy"

CELL_COLS = 8
CELL_ROWS = 16
EM_LOGICAL_PX = 16  # em шрифта = 16 логических пикселей (проверено: pointsize 160 -> ячейка 160px)
ATLAS_RENDER_PX = 256  # em в пикселях при рендере атласа: 1 логический пиксель = 16 px

# Диапазоны поиска питча (px на ячейку). Вьюер зумили по-разному, а некоторые кадры
# ещё и сплюснуты по вертикали, поэтому диапазоны широкие; окончательный выбор — по атласу.
PITCH_X_RANGE = (15.0, 80.0)
PITCH_Y_RANGE = (20.0, 140.0)

# Разделитель блоков в ascii-arts.txt (regex в ascii-arts.ts: ^\s*-+8<-+\s*(.*)$).
SEPARATOR = "-----------8<----------- {caption}"

# ---------- CP437 -> Unicode (официальная таблица; 0x01-0x1F и 0x7F - графические) ----------

CP437_HIGH = {
    0x7F: "\u2302",
    0x80: "\u00c7", 0x81: "\u00fc", 0x82: "\u00e9", 0x83: "\u00e2",
    0x84: "\u00e4", 0x85: "\u00e0", 0x86: "\u00e5", 0x87: "\u00e7",
    0x88: "\u00ea", 0x89: "\u00eb", 0x8A: "\u00e8", 0x8B: "\u00ef",
    0x8C: "\u00ee", 0x8D: "\u00ec", 0x8E: "\u00c4", 0x8F: "\u00c5",
    0x90: "\u00c9", 0x91: "\u00e6", 0x92: "\u00c6", 0x93: "\u00f4",
    0x94: "\u00f6", 0x95: "\u00f2", 0x96: "\u00fb", 0x97: "\u00f9",
    0x98: "\u00ff", 0x99: "\u00d6", 0x9A: "\u00dc", 0x9B: "\u00a2",
    0x9C: "\u00a3", 0x9D: "\u00a5", 0x9E: "\u20a7", 0x9F: "\u0192",
    0xA0: "\u00e1", 0xA1: "\u00ed", 0xA2: "\u00f3", 0xA3: "\u00fa",
    0xA4: "\u00f1", 0xA5: "\u00d1", 0xA6: "\u00aa", 0xA7: "\u00ba",
    0xA8: "\u00bf", 0xA9: "\u2310", 0xAA: "\u00ac", 0xAB: "\u00bd",
    0xAC: "\u00bc", 0xAD: "\u00a1", 0xAE: "\u00ab", 0xAF: "\u00bb",
    0xB0: "\u2591", 0xB1: "\u2592", 0xB2: "\u2593", 0xB3: "\u2502",
    0xB4: "\u2524", 0xB5: "\u2561", 0xB6: "\u2562", 0xB7: "\u2556",
    0xB8: "\u2555", 0xB9: "\u2563", 0xBA: "\u2551", 0xBB: "\u2557",
    0xBC: "\u255d", 0xBD: "\u255c", 0xBE: "\u255b", 0xBF: "\u2510",
    0xC0: "\u2514", 0xC1: "\u2534", 0xC2: "\u252c", 0xC3: "\u251c",
    0xC4: "\u2500", 0xC5: "\u253c", 0xC6: "\u255e", 0xC7: "\u255f",
    0xC8: "\u255a", 0xC9: "\u2554", 0xCA: "\u2569", 0xCB: "\u2566",
    0xCC: "\u2560", 0xCD: "\u2550", 0xCE: "\u256c", 0xCF: "\u2567",
    0xD0: "\u2568", 0xD1: "\u2564", 0xD2: "\u2565", 0xD3: "\u2559",
    0xD4: "\u2558", 0xD5: "\u2552", 0xD6: "\u2553", 0xD7: "\u256b",
    0xD8: "\u256a", 0xD9: "\u2518", 0xDA: "\u250c", 0xDB: "\u2588",
    0xDC: "\u2584", 0xDD: "\u258c", 0xDE: "\u2590", 0xDF: "\u2580",
    0xE0: "\u03b1", 0xE1: "\u00df", 0xE2: "\u0393", 0xE3: "\u03c0",
    0xE4: "\u03a3", 0xE5: "\u03c3", 0xE6: "\u00b5", 0xE7: "\u03c4",
    0xE8: "\u03a6", 0xE9: "\u0398", 0xEA: "\u03a9", 0xEB: "\u03b4",
    0xEC: "\u221e", 0xED: "\u03c6", 0xEE: "\u03b5", 0xEF: "\u2229",
    0xF0: "\u2261", 0xF1: "\u00b1", 0xF2: "\u2265", 0xF3: "\u2264",
    0xF4: "\u2320", 0xF5: "\u2321", 0xF6: "\u00f7", 0xF7: "\u2248",
    0xF8: "\u00b0", 0xF9: "\u2219", 0xFA: "\u00b7", 0xFB: "\u221a",
    0xFC: "\u207f", 0xFD: "\u00b2", 0xFE: "\u25a0", 0xFF: " ",
}

CP437_CONTROL = {
    0x01: "\u263a", 0x02: "\u263b", 0x03: "\u2665", 0x04: "\u2666",
    0x05: "\u2663", 0x06: "\u2660", 0x07: "\u2022", 0x08: "\u25d8",
    0x09: "\u25cb", 0x0A: "\u25d9", 0x0B: "\u2642", 0x0C: "\u2640",
    0x0D: "\u266a", 0x0E: "\u266b", 0x0F: "\u263c", 0x10: "\u25ba",
    0x11: "\u25c4", 0x12: "\u2195", 0x13: "\u203c", 0x14: "\u00b6",
    0x15: "\u00a7", 0x16: "\u25ac", 0x17: "\u21a8", 0x18: "\u2191",
    0x19: "\u2193", 0x1A: "\u2192", 0x1B: "\u2190", 0x1C: "\u221f",
    0x1D: "\u2194", 0x1E: "\u25b2", 0x1F: "\u25bc",
}


def cp437_table() -> list[str]:
    """256 символов CP437 в Unicode; 0x00 -> пробел (глиф NUL в шрифте пустой)."""
    table = [" "] * 256
    for code in range(0x20, 0x7F):
        table[code] = chr(code)
    for code, char in CP437_CONTROL.items():
        table[code] = char
    for code, char in CP437_HIGH.items():
        table[code] = char
    return table


CP437 = cp437_table()

# Символы вне CP437, которые встречаются в авторских артах (уже есть в ascii-arts.txt).
# В CP437 на их месте другие глифы, поэтому без них распознавание отдаёт пробел:
# `¨` (две точки) ближе всего к пустой клетке, `’`/`‾` — тоже. `†` и `™` иначе
# превращаются в `│`/`'`. Берём только те, у которых есть глиф в шрифте и которые
# заметно отличаются от всех 256 глифов CP437.
EXTRA_SYMBOLS = ("¨", "’", "‾", "†", "™")

# Рабочий алфавит распознавания: 256 кодов CP437 + добавки выше.
SYMBOLS = CP437 + list(EXTRA_SYMBOLS)


# ---------- шрифт: woff -> ttf -> атлас 256 x 16 x 8 ----------


def woff_to_ttf(woff_path: Path, ttf_path: Path) -> Path:
    """WOFF1 -> sfnt (ttf) без fonttools: таблицы в woff сжаты zlib, всё остальное — перепаковка."""
    data = woff_path.read_bytes()
    signature, flavor, _length, num_tables, _reserved, _total = struct.unpack(
        ">4sIIHHI", data[:20]
    )
    if signature != b"wOFF":
        raise SystemExit(f"{woff_path}: не woff ({signature!r})")

    tables: list[tuple[bytes, int, bytes]] = []
    for index in range(num_tables):
        head = 44 + index * 20
        tag, offset, comp_len, orig_len, checksum = struct.unpack(">4sIIII", data[head : head + 20])
        raw = data[offset : offset + comp_len]
        table = zlib.decompress(raw) if comp_len < orig_len else raw
        if len(table) != orig_len:
            raise SystemExit(f"{woff_path}: таблица {tag!r} распаковалась в {len(table)} != {orig_len}")
        tables.append((tag, checksum, table))
    tables.sort(key=lambda item: item[0])

    count = len(tables)
    entry_selector = int(np.floor(np.log2(count)))
    search_range = 16 * (2**entry_selector)

    directory = bytearray()
    payload = bytearray()
    offset = 12 + 16 * count
    for tag, checksum, table in tables:
        directory += struct.pack(">4sIII", tag, checksum, offset, len(table))
        payload += table
        padding = (4 - len(table) % 4) % 4
        payload += b"\0" * padding
        offset += len(table) + padding

    header = struct.pack(
        ">IHHHH", flavor, count, search_range, entry_selector, count * 16 - search_range
    )
    ttf_path.parent.mkdir(parents=True, exist_ok=True)
    ttf_path.write_bytes(header + bytes(directory) + bytes(payload))
    return ttf_path


def _glyph_grid(font: ImageFont.FreeTypeFont, box: tuple[int, int, int, int], char: str,
                baseline: tuple[int, int], canvas_size: tuple[int, int]) -> np.ndarray:
    """Один глиф 8x16: рисуем в крупном масштабе и усредняем блоком px_per_logical."""
    step = ATLAS_RENDER_PX // EM_LOGICAL_PX
    canvas = Image.new("L", canvas_size, 0)
    ImageDraw.Draw(canvas).text(baseline, char, font=font, fill=255, anchor="ls")
    cell = canvas.crop(box)
    raw = np.asarray(cell, dtype=np.float32) / 255.0
    rows, cols = raw.shape[0] // step, raw.shape[1] // step
    raw = raw[: rows * step, : cols * step]
    grid = raw.reshape(CELL_ROWS, step, CELL_COLS, step).mean(axis=(1, 3))
    return grid


def build_atlas(force: bool = False) -> np.ndarray:
    """Атлас (len(SYMBOLS), 16, 8): покрытие пикселя 0..1 для каждого символа алфавита."""
    if ATLAS_PATH.exists() and not force:
        cached = np.load(ATLAS_PATH)
        if cached.shape[0] == len(SYMBOLS):
            return cached

    ttf = woff_to_ttf(FONT_WOFF, TTF_PATH)
    font = ImageFont.truetype(str(ttf), ATLAS_RENDER_PX)
    step = ATLAS_RENDER_PX // EM_LOGICAL_PX
    canvas_size = (ATLAS_RENDER_PX * 3, ATLAS_RENDER_PX * 3)
    baseline = (ATLAS_RENDER_PX, ATLAS_RENDER_PX * 2)

    # Полный блок (CP437 0xDB) занимает всю ячейку — по нему находим её прямоугольник.
    probe = Image.new("L", canvas_size, 0)
    ImageDraw.Draw(probe).text(baseline, "\u2588", font=font, fill=255, anchor="ls")
    bbox = probe.getbbox()
    if bbox is None:
        raise SystemExit("шрифт не нарисовал блок U+2588 — атлас не собрать")
    x0, y0, x1, y1 = bbox
    width, height = x1 - x0, y1 - y0
    expected = (CELL_COLS * step, CELL_ROWS * step)
    if (width, height) != expected:
        print(
            f"warning: блок U+2588 {width}x{height}, ожидалось {expected[0]}x{expected[1]}",
            file=sys.stderr,
        )
    box = (x0, y0, x0 + expected[0], y0 + expected[1])

    atlas = np.zeros((len(SYMBOLS), CELL_ROWS, CELL_COLS), dtype=np.float32)
    for index, char in enumerate(SYMBOLS):
        atlas[index] = _glyph_grid(font, box, char, baseline, canvas_size)
    atlas = np.clip(atlas, 0.0, 1.0)
    ATLAS_PATH.parent.mkdir(parents=True, exist_ok=True)
    np.save(ATLAS_PATH, atlas)
    return atlas


# ---------- кадр: отделяем экран арта от статус-бара и панели приложения ----------

TOP_SKIP = 120  # статус-бар Android
BOTTOM_SKIP = 60  # системная полоса жестов
PANEL_ROW_MEAN = 0.15  # серая панель приложения по всей ширине
INK_THRESHOLD = 0.35  # фон 0.0, чернила ~0.73 (JPEG-шум между ними)


def load_ink(
    path: Path, crop: tuple[int, int, int, int] | None = None, bars: bool = True
) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Возвращает (жёсткая бинаризация, маска чернил, мягкие уровни 0..1).

    Скриншот двухуровневый (фон ~0, чернила ~0.73). Жёсткая версия (рампа вокруг середины)
    нужна для калибровки сетки; мягкая — линейная растяжка уровней без порога — для
    распознавания: при дробном масштабе приложение размывает глиф, и порог теряет
    разницу между похожими плотными символами (`$`/`S`/`8`/`%`).
    Панель приложения и системные бары гасятся только у полного кадра (crop=None и
    bars=True): на обрезанном кадре плотные строки самого арта (длинные горизонтали,
    нижнее меню) иначе принимаются за серую панель. bars=False — если кадр уже обрезан
    до арта и отрезать верх/низ нельзя. crop — прямоугольник (x0, y0, x1, y1)
    в пикселях кадра, если на кадре есть посторонние элементы (оверлеи).
    """
    gray = np.asarray(Image.open(path).convert("L"), dtype=np.float32) / 255.0
    if crop is not None:
        x0, y0, x1, y1 = crop
        gray = gray[y0:y1, x0:x1]

    keep = np.ones(gray.shape, dtype=bool)
    if crop is None and bars:
        row_mean = gray.mean(axis=1)
        row_median = np.median(gray, axis=1)
        panel = (row_mean > PANEL_ROW_MEAN) & (row_median > PANEL_ROW_MEAN)
        keep[panel] = False
        keep[:TOP_SKIP] = False
        keep[-BOTTOM_SKIP:] = False

    ink = (gray > INK_THRESHOLD) & keep
    background = float(np.median(gray[keep])) if keep.any() else 0.0
    foreground = float(np.percentile(gray[ink], 90)) if ink.any() else 1.0
    scale = max(foreground - background, 1e-3)

    soft = np.clip((gray - background) / scale, 0.0, 1.0)
    soft[~keep] = 0.0
    middle = 0.5
    ramp = 0.25
    hard = np.clip((soft - (middle - ramp / 2)) / ramp, 0.0, 1.0)
    hard[~keep] = 0.0
    return hard, ink.astype(np.float32), soft


# ---------- калибровка сетки ----------
# Скриншот — nearest-neighbor апскейл текстового экрана 8x16, поэтому профиль чернил
# кусочно-постоянен, а изменения возможны только на границах логических пикселей.
# Значит: минимизируем градиент профиля ВНЕ границ сетки (pitch, offset).


def _axis_candidates(
    profile: np.ndarray, per_cell: int, pitch_min: float, pitch_max: float, count: int = 6
) -> list[tuple[float, float, float]]:
    """Кандидаты (pitch, offset, амплитуда) по спектру градиента профиля.

    Профиль чернил кусочно-постоянен, а меняется только на границах логических пикселей,
    поэтому градиент — «гребёнка» с периодом pitch/per_cell. Спектр даёт несколько близких
    кандидатов (JPEG-шум, неравномерный апскейл), окончательный выбор — по совпадению с атласом.

    Сильный пик бывает и на периоде самой ячейки (строки глифов повторяются через клетку),
    поэтому смотрим две полосы: период логического пикселя и период ячейки.
    """
    ink_rows = np.flatnonzero(profile > 0)
    if ink_rows.size == 0:
        raise SystemExit("в кадре нет чернил — нечего калибровать")
    lo, hi = int(ink_rows[0]), int(ink_rows[-1])
    gradient = np.abs(np.diff(profile, prepend=profile[0]))[lo : hi + 1]
    if not gradient.any():
        raise SystemExit("профиль плоский — сетку не найти")
    positions = np.arange(lo, hi + 1, dtype=np.float64)

    pixel_periods = np.arange(pitch_min / per_cell, pitch_max / per_cell, 0.0025)
    cell_periods = np.arange(pitch_min, pitch_max, per_cell * 0.0025) / per_cell
    periods = np.unique(np.concatenate([pixel_periods, cell_periods]))
    basis = np.exp(-2j * np.pi * np.outer(positions, 1.0 / periods))
    response = gradient.astype(np.float64) @ basis
    amplitude = np.abs(response)

    chosen: list[int] = []
    for index in np.argsort(-amplitude):
        if all(abs(periods[index] - periods[j]) > 0.05 * periods[index] for j in chosen):
            chosen.append(int(index))
        if len(chosen) >= count:
            break

    candidates: list[tuple[float, float, float]] = []
    for index in chosen:
        period = float(periods[index])
        offset = float((-np.angle(response[index]) / (2 * np.pi) * period) % period)
        candidates.append((period * per_cell, offset, float(amplitude[index])))
    return candidates


def _sample(gray: np.ndarray, ys: np.ndarray, xs: np.ndarray) -> np.ndarray:
    """Билинейная выборка изображения в заданных координатах (строки ys, столбцы xs)."""
    height, width = gray.shape
    ys = np.clip(ys, 0, height - 1.001)
    xs = np.clip(xs, 0, width - 1.001)
    y0 = np.floor(ys).astype(np.int64)
    x0 = np.floor(xs).astype(np.int64)
    fy = ys - y0
    fx = xs - x0
    top = gray[y0][:, x0] * (1 - fx) + gray[y0][:, x0 + 1] * fx
    bottom = gray[y0 + 1][:, x0] * (1 - fx) + gray[y0 + 1][:, x0 + 1] * fx
    return top * (1 - fy)[:, None] + bottom * fy[:, None]


def logical_grid(
    gray: np.ndarray, px: float, py: float, ox: float, oy: float, spread: float = 0.0
) -> np.ndarray:
    """Весь кадр в логических пикселях 8x16-сетки: массив (rows_log, cols_log) 0..1.

    spread > 0 — брать медиану по площади логического пикселя (±spread от его размера):
    это гасит JPEG-шум и дрожание субпиксельного сдвига, которое легко путает
    похожие плотные глифы (`$`/`S`/`8`/`%`). Для калибровки хватает одной точки.
    """
    height, width = gray.shape
    ys = oy + (np.arange(int(np.ceil((height - oy) / (py / CELL_ROWS)))) + 0.5) * (py / CELL_ROWS)
    xs = ox + (np.arange(int(np.ceil((width - ox) / (px / CELL_COLS)))) + 0.5) * (px / CELL_COLS)
    if spread <= 0.0:
        return _sample(gray, ys, xs)
    dy = spread * py / CELL_ROWS
    dx = spread * px / CELL_COLS
    points = [
        _sample(gray, ys + offset_y, xs + offset_x)
        for offset_y in (-dy, 0.0, dy)
        for offset_x in (-dx, 0.0, dx)
    ]
    return np.median(np.stack(points), axis=0)


def _cells_from_grid(grid: np.ndarray, shift_x: int, shift_y: int) -> np.ndarray:
    """Группирует логические пиксели в ячейки: (rows, cols, 16, 8)."""
    body = grid[shift_y:, shift_x:]
    rows = body.shape[0] // CELL_ROWS
    cols = body.shape[1] // CELL_COLS
    body = body[: rows * CELL_ROWS, : cols * CELL_COLS]
    return body.reshape(rows, CELL_ROWS, cols, CELL_COLS).transpose(0, 2, 1, 3)


def _distances(patches: np.ndarray, atlas: np.ndarray) -> np.ndarray:
    """Квадрат L2-расстояния каждого патча до каждого глифа атласа: (patches, 256).

    Через скалярное произведение (GEMM): |p-a|^2 = |p|^2 + |a|^2 - 2 p·a.
    """
    flat = patches.reshape(patches.shape[0], -1).astype(np.float32)
    glyphs = atlas.reshape(atlas.shape[0], -1).astype(np.float32)
    dots = flat @ glyphs.T
    return (
        (flat * flat).sum(axis=1)[:, None]
        + (glyphs * glyphs).sum(axis=1)[None, :]
        - 2.0 * dots
    )


MIN_GLYPH_ENERGY = 6.0  # меньше — точка/запятая: для оценки сетки такие клетки бесполезны
MAX_ALIGNMENT_CELLS = 400  # ограничение на GEMM; берём равномерно по кадру, а не самые плотные
GOOD_SCORE = 2.0  # медиана L2 ниже этого — сетка найдена, остальных кандидатов не перебираем
# Дробный масштаб в приложении размывает глиф; шаблоны пробуем с несколькими размытиями.
BLUR_SIGMAS = (0.0, 0.35, 0.6, 0.85)
# Разброс уровней внутри подсвеченной клетки: больше — под курсором есть глиф.
HIGHLIGHT_CONTRAST = 0.15


def _blur_axis(volume: np.ndarray, kernel: np.ndarray, axis: int) -> np.ndarray:
    """Свёртка по одной оси с обнулением за краями (в отличие от np.roll без заворота)."""
    radius = kernel.size // 2
    out = np.zeros_like(volume)
    for index, weight in enumerate(kernel):
        shift = index - radius
        if shift == 0:
            out += weight * volume
            continue
        source = [slice(None)] * volume.ndim
        target = [slice(None)] * volume.ndim
        if shift > 0:
            source[axis] = slice(0, volume.shape[axis] - shift)
            target[axis] = slice(shift, volume.shape[axis])
        else:
            source[axis] = slice(-shift, volume.shape[axis])
            target[axis] = slice(0, volume.shape[axis] + shift)
        out[tuple(target)] += weight * volume[tuple(source)]
    return out


def blurred_atlas(atlas: np.ndarray, sigma: float) -> np.ndarray:
    """Атлас, размытый примерно так же, как приложение размывает глиф при дробном масштабе."""
    if sigma <= 0.0:
        return atlas
    radius = max(1, int(round(3 * sigma)))
    offsets = np.arange(-radius, radius + 1, dtype=np.float32)
    kernel = np.exp(-0.5 * (offsets / sigma) ** 2)
    kernel /= kernel.sum()
    return _blur_axis(_blur_axis(atlas, kernel, 1), kernel, 2)


def atlas_stack(atlas: np.ndarray) -> list[np.ndarray]:
    return [blurred_atlas(atlas, sigma) for sigma in BLUR_SIGMAS]


def calibration_stack(atlas: np.ndarray) -> list[np.ndarray]:
    """Шаблоны для оценки сетки: резкий и умеренно размытый (сглаженные кропы)."""
    return [atlas, blurred_atlas(atlas, 0.6)]


def fit_alignment(grid: np.ndarray, stack: list[np.ndarray]) -> tuple[float, int, int]:
    """Сдвиг группировки логических пикселей в ячейки (0..7 по X, 0..15 по Y) и оценка качества.

    Структурно отличить границу ячейки от границы логического пикселя нельзя, поэтому
    перебираем варианты. Оценка — медиана L2-расстояний до атласа по «чернильным» клеткам:
    среднее смещается к плотным участкам, которые притворяются глифом `█`, медиана — нет.
    stack — шаблоны атласа (резкий и размытые): кадр бывает перемасштабирован со сглаживанием.
    """
    best = (np.inf, 0, 0)
    for shift_y in range(CELL_ROWS):
        for shift_x in range(CELL_COLS):
            cells = _cells_from_grid(grid, shift_x, shift_y).reshape(-1, CELL_ROWS, CELL_COLS)
            energy = cells.sum(axis=(1, 2))
            picked = np.flatnonzero(energy >= MIN_GLYPH_ENERGY)
            if picked.size < 12:
                picked = np.argsort(-energy)[:32]
            elif picked.size > MAX_ALIGNMENT_CELLS:
                stride = int(np.ceil(picked.size / MAX_ALIGNMENT_CELLS))
                picked = picked[::stride]
            distances = None
            for atlas in stack:
                current = _distances(cells[picked], atlas)
                distances = current if distances is None else np.minimum(distances, current)
            score = float(np.median(distances.min(axis=1)))
            if score < best[0]:
                best = (score, shift_x, shift_y)
    return best


# ---------- ручная доводка: сетка по структуре кадра ----------
# Если кадр сильно сглажен, атлас не «залипает» и калибровка не сходится. Для ручной
# работы сетку можно найти грубо, по расположению чернил: полосы текста дают питч по Y,
# прогоны внутри полос — по X. Точности ±1 px человеку, читающему увеличенный глиф, хватает.

REVIEW_SCALE = 2  # во сколько раз увеличивать клетки на контактном листе
REVIEW_SEPARATOR = 2  # толщина линий-разделителей между клетками, px
REVIEW_RULER = 34  # ширина/высота линеек с номерами на листе
REVIEW_PAD = 0.15  # поля вокруг клетки (доля её размера) — чтобы сдвиг сетки не резал глиф
REVIEW_DOUBT = 3.0  # margin меньше этого — клетку показываем в списке сомнительных


def _comb_contrast(profile: np.ndarray, pitch: float, offset: float) -> float:
    """Контраст «чернила в центрах клеток / пусто на границах» для данной сетки.

    Нормированная разность (в диапазоне -1..1), поэтому сравнима для разных питчей —
    в отличие от «просто суммы чернил на границах», которая смещена к крупному питчу.
    """
    positions = np.arange(profile.size, dtype=np.float64)
    distance = np.abs(((positions - offset + pitch / 2) % pitch) - pitch / 2)
    border = distance < pitch * 0.15
    interior = (distance > pitch * 0.25) & (distance < pitch * 0.45)
    if not border.any() or not interior.any():
        return -1.0
    border_mean = float(profile[border].mean())
    interior_mean = float(profile[interior].mean())
    return (interior_mean - border_mean) / (interior_mean + border_mean + 1e-6)


def _best_pitch_phase(
    profile: np.ndarray, pitch_min: float, pitch_max: float, pitch_step: float, offset_step: float
) -> tuple[float, float, float]:
    """Питч и фаза, дающие максимальный контраст гребёнки: (контраст, питч, сдвиг)."""
    best = (-1.0, pitch_min, 0.0)
    for pitch in np.arange(pitch_min, pitch_max, pitch_step):
        for offset in np.arange(0.0, pitch, offset_step):
            score = _comb_contrast(profile, pitch, offset)
            if score > best[0]:
                best = (score, float(pitch), float(offset))
    return best


def structure_geometry(
    ink: np.ndarray, args: argparse.Namespace
) -> tuple[float, float, float, float, float, float]:
    """Питч и сдвиг сетки по структуре кадра: полосы строк по Y, контраст гребёнки по X.

    По Y питч берётся по полосам текста и уточняется контрастом «пусто на границах /
    чернила в центрах». По X стартуем от пропорции VGA (ширина = половина высоты) и
    уточняем тем же контрастом — так сглаженные кадры тоже ложатся в сетку.
    Возвращает (pitch_x, pitch_y, offset_x, offset_y, contrast_x, contrast_y).
    """
    row_profile = ink.mean(axis=1)
    col_profile = ink.mean(axis=0)
    active = np.flatnonzero(row_profile > 0.003)
    if active.size == 0:
        raise SystemExit("в кадре нет чернил")
    breaks = np.flatnonzero(np.diff(active) > 1)
    starts = np.r_[active[0], active[breaks + 1]]
    ends = np.r_[active[breaks], active[-1]]
    bands = [(int(start), int(end)) for start, end in zip(starts, ends) if end > start]
    steps = np.diff([start for start, _ in bands])
    pitch_y = float(np.median(steps)) if steps.size else 32.0

    contrast_y, pitch_y, offset_y = _best_pitch_phase(
        row_profile, pitch_y - 2.0, pitch_y + 2.5, 0.1, 0.5
    )
    pitch_x = pitch_y / 2 if not args.square_cells else pitch_y
    contrast_x, pitch_x, offset_x = _best_pitch_phase(
        col_profile, pitch_x * 0.75, pitch_x * 1.3, 0.1, 0.5
    )

    if args.pitch_y is not None:
        pitch_y = args.pitch_y
    if args.pitch_x is not None:
        pitch_x = args.pitch_x
    if args.offset_x is not None:
        offset_x = args.offset_x
    if args.offset_y is not None:
        offset_y = args.offset_y
    return pitch_x, pitch_y, offset_x, offset_y, contrast_x, contrast_y


def save_review(
    folder: Path,
    source: Path,
    cells: np.ndarray,
    codes: np.ndarray,
    margins: np.ndarray,
    px: float,
    py: float,
    ox: float,
    oy: float,
    crop: tuple[int, int, int, int] | None,
) -> tuple[int, int, int]:
    """Складывает материалы для ручной правки: контактный лист, черновик текста, таблицу клеток."""
    folder.mkdir(parents=True, exist_ok=True)
    energy = cells.sum(axis=(2, 3))
    rows_with_ink = np.flatnonzero(energy.max(axis=1) >= 1.0)
    cols_with_ink = np.flatnonzero(energy.max(axis=0) >= 1.0)
    if rows_with_ink.size == 0:
        raise SystemExit("клетки пустые — сетку найти не удалось")
    row_from, row_to = int(rows_with_ink[0]), int(rows_with_ink[-1])
    col_from, col_to = int(cols_with_ink[0]), int(cols_with_ink[-1])

    # 1) черновик текста
    lines: list[str] = []
    for row in range(row_from, row_to + 1):
        chars = "".join(SYMBOLS[code] for code in codes[row, col_from : col_to + 1])
        lines.append(chars.rstrip())
    (folder / "art.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")

    # 2) таблица клеток: строка, колонка, догадка, margin
    table = ["row\tcol\tguess\tmargin\tink"]
    for row in range(row_from, row_to + 1):
        for col in range(col_from, col_to + 1):
            if energy[row, col] < 1.0:
                continue
            table.append(
                f"{row - row_from}\t{col - col_from}\t{SYMBOLS[codes[row, col]]}"
                f"\t{margins[row, col]:.2f}\t{energy[row, col]:.0f}"
            )
    (folder / "cells.tsv").write_text("\n".join(table) + "\n", encoding="utf-8")

    # 3) контактный лист: клетки кадра в увеличенном виде с линейками
    picture = Image.open(source).convert("L")
    offset_x, offset_y = (crop[0], crop[1]) if crop else (0, 0)
    pad_x, pad_y = px * REVIEW_PAD, py * REVIEW_PAD
    tile_w = round((px + 2 * pad_x) * REVIEW_SCALE)
    tile_h = round((py + 2 * pad_y) * REVIEW_SCALE)
    width = (col_to - col_from + 1) * (tile_w + REVIEW_SEPARATOR)
    height = (row_to - row_from + 1) * (tile_h + REVIEW_SEPARATOR)
    sheet = Image.new("L", (REVIEW_RULER + width, REVIEW_RULER + height), 40)
    draw = ImageDraw.Draw(sheet)
    for row in range(row_from, row_to + 1):
        top = REVIEW_RULER + (row - row_from) * (tile_h + REVIEW_SEPARATOR)
        draw.text((4, top + 4), f"{row - row_from:02d}", fill=200)
        for col in range(col_from, col_to + 1):
            left = REVIEW_RULER + (col - col_from) * (tile_w + REVIEW_SEPARATOR)
            box = (
                offset_x + round(ox + col * px - pad_x),
                offset_y + round(oy + row * py - pad_y),
                offset_x + round(ox + (col + 1) * px + pad_x),
                offset_y + round(oy + (row + 1) * py + pad_y),
            )
            piece = picture.crop(box).resize((tile_w, tile_h))
            sheet.paste(piece, (left, top))
            # рамка самой клетки внутри плитки — видно, где её границы
            draw.rectangle(
                [
                    left + round(pad_x * REVIEW_SCALE),
                    top + round(pad_y * REVIEW_SCALE),
                    left + round((pad_x + px) * REVIEW_SCALE),
                    top + round((pad_y + py) * REVIEW_SCALE),
                ],
                outline=90,
            )
        if row == row_from:
            for col in range(col_from, col_to + 1):
                left = REVIEW_RULER + (col - col_from) * (round(px) * REVIEW_SCALE + REVIEW_SEPARATOR)
                draw.text((left + 2, 4), f"{col - col_from:02d}", fill=200)
    sheet.save(folder / "sheet.png")

    # 4) крупный построчный вид без сетки по X — по нему удобно набирать текст вручную
    top_y = offset_y + round(oy + row_from * py)
    bottom_y = offset_y + round(oy + (row_to + 1) * py)
    large = picture.crop((0, max(0, top_y), picture.width, min(picture.height, bottom_y)))
    large = large.resize((large.width * REVIEW_SCALE, large.height * REVIEW_SCALE))
    canvas = Image.new("L", (large.width + REVIEW_RULER, large.height), 40)
    canvas.paste(large, (REVIEW_RULER, 0))
    canvas_draw = ImageDraw.Draw(canvas)
    for row in range(row_from, row_to + 1):
        top = (row - row_from) * round(py) * REVIEW_SCALE
        canvas_draw.text((4, top + 4), f"{row - row_from:02d}", fill=200)
        canvas_draw.line([(REVIEW_RULER, top), (REVIEW_RULER + large.width, top)], fill=70)
    canvas.save(folder / "art_large.png")

    doubtful = int(((margins < REVIEW_DOUBT) & (energy >= 1.0))[row_from : row_to + 1,
                                                               col_from : col_to + 1].sum())
    total = int((energy >= 1.0)[row_from : row_to + 1, col_from : col_to + 1].sum())
    return row_to - row_from + 1, total, doubtful



def calibrate(
    hard: np.ndarray, ink: np.ndarray, atlas: np.ndarray, args: argparse.Namespace
) -> tuple[float, float, float, float, float]:
    """Подбирает сетку: кандидаты по спектру, выбор и уточнение — по совпадению с атласом."""
    if args.pitch_x and args.pitch_y:
        ox = args.offset_x if args.offset_x is not None else 0.0
        oy = args.offset_y if args.offset_y is not None else 0.0
        return args.pitch_x, args.pitch_y, ox, oy, 0.0

    candidates_x = _axis_candidates(ink.mean(axis=0), CELL_COLS, *PITCH_X_RANGE)
    candidates_y = _axis_candidates(ink.mean(axis=1), CELL_ROWS, *PITCH_Y_RANGE)

    def evaluate(px: float, py: float, ox: float, oy: float) -> float:
        return fit_alignment(logical_grid(hard, px, py, ox, oy), [atlas])[0]

    # Фаза из спектра приблизительная (доли логического пикселя), поэтому вокруг неё —
    # небольшой перебор; грубая ошибка фазы на четверть пикселя уже размывает штрихи.
    pairs = sorted(
        ((ax * ay, px, ox, py, oy) for px, ox, ax in candidates_x for py, oy, ay in candidates_y),
        reverse=True,
    )
    best = (np.inf, 0.0, 0.0, 0.0, 0.0)
    for _, px, ox, py, oy in pairs:
        for dx in (-0.3, 0.0, 0.3):
            for dy in (-0.3, 0.0, 0.3):
                candidate = (px, py, ox + dx * px / CELL_COLS, oy + dy * py / CELL_ROWS)
                score = evaluate(*candidate)
                if score < best[0]:
                    best = (score, *candidate)
        if best[0] < GOOD_SCORE:
            break
    score, px, py, ox, oy = best

    # Доводим питч и фазу мелкими шагами.
    for _ in range(2):
        improved = False
        for axis in (0, 1):
            period = (px / CELL_COLS) if axis == 0 else (py / CELL_ROWS)
            for factor in (0.9994, 1.0, 1.0006):
                for step in (-0.2, 0.0, 0.2):
                    if axis == 0:
                        candidate = (px * factor, py, ox + step * period, oy)
                    else:
                        candidate = (px, py * factor, ox, oy + step * period)
                    local = evaluate(*candidate)
                    if local < score - 1e-3:
                        score, px, py, ox, oy = local, *candidate
                        improved = True
        if not improved:
            break
    if args.offset_x is not None:
        ox = args.offset_x
    if args.offset_y is not None:
        oy = args.offset_y
    return px, py, ox, oy, score


def adjust_cells(cells: np.ndarray) -> np.ndarray:
    """Пересобирает клетки под курсором-подсветкой.

    В такой клетке фон серый и почти такой же яркий, как глиф: после общей нормировки
    всё выглядит как блок `█`. Если разброс уровней в клетке заметный — растягиваем
    контраст локально и читаем глиф; если клетка залита ровно — под курсором пусто,
    и это пробел.
    """
    adjusted = cells.copy()
    view = adjusted.reshape(-1, CELL_ROWS, CELL_COLS)
    for index, patch in enumerate(view):
        median = float(np.median(patch))
        if median <= 0.4:
            continue
        top = float(np.percentile(patch, 98))
        if top - median > HIGHLIGHT_CONTRAST:
            view[index] = np.clip((patch - median) / (top - median), 0.0, 1.0)
        else:
            view[index] = 0.0
    return adjusted


def classify(cells: np.ndarray, stack: list[np.ndarray]) -> tuple[np.ndarray, np.ndarray]:
    """Коды CP437 и margin (разница до второго кандидата) для каждой ячейки.

    Сравнение идёт по «мягким» уровням сразу с несколькими размытиями атласа:
    так размытый кадр сопоставляется с размытым шаблоном, а резкий — с резким.
    """
    flat = cells.reshape(-1, CELL_ROWS, CELL_COLS)
    distances = None
    for atlas in stack:
        current = _distances(flat, atlas)
        distances = current if distances is None else np.minimum(distances, current)
    order = np.argsort(distances, axis=1)
    codes = order[:, 0].astype(np.int64)
    best = distances[np.arange(distances.shape[0]), codes]
    second = distances[np.arange(distances.shape[0]), order[:, 1]]
    shape = cells.shape[:2]
    return codes.reshape(shape), (second - best).reshape(shape)


def grid_to_lines(codes: np.ndarray) -> list[str]:
    """Коды -> строки текста: срезаем пустые края и висячие пробелы."""
    lines = ["".join(SYMBOLS[code] for code in row).rstrip() for row in codes]
    while lines and lines[0] == "":
        lines.pop(0)
    while lines and lines[-1] == "":
        lines.pop()
    return lines


def report_mismatch(cells: np.ndarray, codes: np.ndarray, atlas: np.ndarray, limit: int = 12) -> int:
    """Сравнивает ячейки кадра с глифами атласа (по бинаризации) и печатает худшие расхождения."""
    produced = atlas[codes] > 0.5
    actual = cells > 0.5
    diff = actual ^ produced
    per_cell = diff.sum(axis=(2, 3))
    total = int(per_cell.sum())
    print(f"verify: расхождений {total} логических пикселей")
    if total:
        worst = np.dstack(np.unravel_index(np.argsort(-per_cell.ravel())[:limit], per_cell.shape))[0]
        for row, col in worst:
            if per_cell[row, col] == 0:
                break
            print(
                f"  строка {row} колонка {col}: {int(per_cell[row, col])} px, "
                f"код {SYMBOLS[codes[row, col]]!r}"
            )
    return total


def save_comparison(
    png: Path,
    source: Path,
    codes: np.ndarray,
    shift_x: int,
    shift_y: int,
    px: float,
    py: float,
    ox: float,
    oy: float,
    atlas: np.ndarray,
    crop: tuple[int, int, int, int] | None = None,
) -> None:
    """Сохраняет картинку «кадр сверху / распознанный рендер снизу» для визуальной сверки."""
    rows, cols = codes.shape
    bits = (atlas[codes] > 0.5).astype(np.uint8) * 255
    flat = bits.transpose(0, 2, 1, 3).reshape(rows * CELL_ROWS, cols * CELL_COLS)
    render = Image.fromarray(flat, mode="L").resize(
        (round(cols * px), round(rows * py)), Image.NEAREST
    )
    offset_x, offset_y = (crop[0], crop[1]) if crop else (0, 0)
    x0 = offset_x + round(ox + shift_x * px / CELL_COLS)
    y0 = offset_y + round(oy + shift_y * py / CELL_ROWS)
    original = Image.open(source).convert("L").crop((x0, y0, x0 + render.width, y0 + render.height))
    canvas = Image.new("L", (render.width, render.height * 2 + 10), 64)
    canvas.paste(original, (0, 0))
    canvas.paste(render, (0, render.height + 10))
    canvas.save(png)


def process(path: Path, atlas: np.ndarray, args: argparse.Namespace) -> list[str]:
    started = time.monotonic()
    crop = args.crop
    hard, ink, soft = load_ink(path, crop, args.bars)
    if args.review:
        px, py, ox, oy, contrast_x, contrast_y = structure_geometry(ink, args)
        print(
            f"{path.name}: сетка по структуре {px:.2f}x{py:.2f}, offset {ox:.2f},{oy:.2f}, "
            f"контраст X {contrast_x:.2f} / Y {contrast_y:.2f}"
        )
    else:
        px, py, ox, oy, score = calibrate(hard, ink, atlas, args)
        print(f"{path.name}: pitch {px:.3f}x{py:.3f}, offset {ox:.2f},{oy:.2f}, атлас {score:.2f}")

    grid = logical_grid(soft, px, py, ox, oy, spread=0.25)
    if args.review:
        shift_x = shift_y = 0
    else:
        _, shift_x, shift_y = fit_alignment(logical_grid(hard, px, py, ox, oy), [atlas])
    cells = adjust_cells(_cells_from_grid(grid, shift_x, shift_y))
    codes, margins = classify(cells, atlas_stack(atlas))
    print(f"  ячейки {codes.shape[1]}x{codes.shape[0]}, выравнивание {shift_x},{shift_y}")

    if args.review:
        folder = args.review / path.stem
        rows, total, doubtful = save_review(
            folder, path, cells, codes, margins, px, py, ox, oy, crop
        )
        print(
            f"  правка: {folder} — строк {rows}, клеток с чернилами {total}, "
            f"сомнительных (margin < {REVIEW_DOUBT}) {doubtful}"
        )
        return grid_to_lines(codes)

    if args.verbose:
        energy = cells.reshape(cells.shape[0], cells.shape[1], -1).sum(axis=2)
        weak = np.argwhere((margins < args.margin) & (energy >= 1.0))
        for row, col in weak:
            print(
                f"  неуверенно ({row},{col}) margin={margins[row, col]:.1f} "
                f"код {SYMBOLS[codes[row, col]]!r}"
            )

    report_mismatch(cells, codes, atlas)
    if args.render:
        save_comparison(args.render, path, codes, shift_x, shift_y, px, py, ox, oy, atlas, crop)
        print(f"сверка: {args.render}")
    print(f"  время: {time.monotonic() - started:.1f} c")
    return grid_to_lines(codes)


def _parse_crop(text: str) -> tuple[int, int, int, int]:
    try:
        parts = [int(value) for value in text.split(",")]
    except ValueError as error:
        raise argparse.ArgumentTypeError('нужно "x0,y0,x1,y1" в пикселях') from error
    if len(parts) != 4:
        raise argparse.ArgumentTypeError('нужно "x0,y0,x1,y1" в пикселях')
    return parts[0], parts[1], parts[2], parts[3]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Скриншот DOS-текста (CP437) -> текст арта")
    parser.add_argument("images", nargs="+", type=Path)
    parser.add_argument("--out", type=Path, help="куда записать текст (по умолчанию stdout)")
    parser.add_argument("--render", type=Path, help="PNG-сверка: кадр сверху, распознанный рендер снизу")
    parser.add_argument(
        "--review",
        type=Path,
        help="папка для ручной доводки: сетка по структуре кадра + sheet.png, cells.tsv, art.txt",
    )
    parser.add_argument("--caption", default="", help='подпись блока: "skull38 - VAPZ (2026)"')
    parser.add_argument("--block", action="store_true", help="печатать с разделителем -----------8<-----------")
    parser.add_argument("--rebuild-atlas", action="store_true")
    parser.add_argument("--pitch-x", type=float, help="питч по X (px), если известен вручную")
    parser.add_argument("--pitch-y", type=float, help="питч по Y (px), если известен вручную")
    parser.add_argument("--offset-x", type=float, help="сдвиг сетки по X (px)")
    parser.add_argument("--offset-y", type=float, help="сдвиг сетки по Y (px)")
    parser.add_argument(
        "--square-cells",
        dest="square_cells",
        action="store_true",
        help="ячейка квадратная (кадр растянут по горизонтали) — только для --review",
    )
    parser.add_argument("--margin", type=float, default=3.0, help="порог уверенности (квадрат L2)")
    parser.add_argument(
        "--crop",
        type=_parse_crop,
        help='обрезать кадр до прямоугольника "x0,y0,x1,y1" (px), если есть оверлеи',
    )
    parser.add_argument(
        "--no-bars",
        dest="bars",
        action="store_false",
        help="кадр уже обрезан до арта: не отрезать верх (статус-бар) и низ (полоса жестов)",
    )
    parser.add_argument("--verbose", action="store_true")
    args = parser.parse_args(argv)

    atlas = build_atlas(force=args.rebuild_atlas)
    chunks: list[str] = []
    for path in args.images:
        lines = process(path, atlas, args)
        if args.block:
            chunks.append(SEPARATOR.format(caption=args.caption))
        chunks.extend(lines)

    text = "\n".join(chunks) + "\n"
    if args.out:
        args.out.write_text(text, encoding="utf-8")
        print(f"записано: {args.out}")
    else:
        sys.stdout.write(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
