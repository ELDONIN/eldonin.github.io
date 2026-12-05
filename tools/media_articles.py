#!/usr/bin/env python3
"""Фото для статей -> WebP: поворот по EXIF, уменьшение до Full HD, сжатие.

Зачем: медиа статей живут только в public/media_articles/, имена подчиняются
`^[a-z0-9][a-z0-9._-]*$`, файл крупнее 50 МБ — ошибка сборки (docs/AUTHORING.md).
Скрипт делает из исходника готовый к публикации файл: ориентирует по EXIF,
вписывает в рамку (по умолчанию 1920x1080, без апскейла), при `--crop` обрезает
до пропорции рамки и сохраняет WebP с потерей качества.

Один файл — одно изображение: вариантов `<имя>-<ширина>w.webp` скрипт не делает,
нужная ширина задаётся подписью `![Подпись|640](/media_articles/photo.webp)`.

Запуск:
  python3 tools/media_articles.py ~/Pictures/photo.jpg
  python3 tools/media_articles.py references/photos/*.jpg --max 1280x720
  python3 tools/media_articles.py cover.png --crop --focus 0.5,0.35 --quality 88
  python3 tools/media_articles.py shot.jpg --dry-run --out /tmp/media

Скрипт вспомогательный (tools/), в сборку сайта не входит.
"""

from __future__ import annotations

import argparse
import re
import sys
import unicodedata
from pathlib import Path
from typing import NamedTuple

try:
    from PIL import Image, ImageOps
except ImportError:  # pragma: no cover - зависит от окружения
    raise SystemExit("нужен Pillow: python3 -m pip install --user Pillow")

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT = ROOT / "public/media_articles"
DEFAULT_MAX = (1920, 1080)
DEFAULT_QUALITY = 82
WEBP_METHOD = 6  # 0..6: чем больше, тем дольше и тем меньше файл
MAX_BYTES = 50 * 1024 * 1024  # docs/AUTHORING.md: крупнее — ошибка сборки
NAME_RE = re.compile(r"^[a-z0-9][a-z0-9._-]*$")


class Result(NamedTuple):
    destination: Path
    before: tuple[int, int]
    after: tuple[int, int]
    before_bytes: int
    after_bytes: int


class ConversionError(Exception):
    """Ошибка одного файла: остальные в пачке всё равно обрабатываются."""


def display(path: Path) -> str:
    """Путь относительно корня репозитория, если он внутри него."""
    try:
        return str(path.resolve().relative_to(ROOT))
    except ValueError:
        return str(path)


def human_size(size: int) -> str:
    value = float(size)
    for unit in ("Б", "КБ", "МБ", "ГБ"):
        if value < 1024 or unit == "ГБ":
            return f"{value:.0f} {unit}" if unit == "Б" else f"{value:.1f} {unit}"
        value /= 1024
    return f"{size} Б"


def slugify(stem: str) -> str:
    """Имя файла по правилу медиа: ASCII, нижний регистр, только [a-z0-9._-]."""
    ascii_stem = unicodedata.normalize("NFKD", stem).encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-z0-9._-]+", "-", ascii_stem.lower())
    slug = re.sub(r"[-_.]{2,}", "-", slug)
    return slug.strip("-._")


def contain_size(width: int, height: int, box: tuple[int, int]) -> tuple[int, int]:
    """Вписать изображение в рамку без апскейла: меньшее фото остаётся как есть."""
    max_width, max_height = box
    scale = min(max_width / width, max_height / height, 1.0)
    return max(1, round(width * scale)), max(1, round(height * scale))


def cover_window(
    width: int, height: int, box: tuple[int, int], focus: tuple[float, float]
) -> tuple[int, int, int, int]:
    """Окно кропа с пропорцией рамки (как object-fit: cover) внутри кадра.

    focus — точка интереса в долях (0..1): 0.5,0.5 — центр кадра, 0.5,0.2 — выше центра.
    """
    max_width, max_height = box
    aspect = max_width / max_height
    if width / height > aspect:
        crop_height = height
        crop_width = min(width, max(1, round(height * aspect)))
    else:
        crop_width = width
        crop_height = min(height, max(1, round(width / aspect)))
    left = round((width - crop_width) * focus[0])
    top = round((height - crop_height) * focus[1])
    return left, top, left + crop_width, top + crop_height


def to_rgb_or_rgba(image: Image.Image) -> Image.Image:
    """WebP умеет альфу, но палитру и CMYK надо привести к RGB(A)."""
    has_alpha = image.mode in ("RGBA", "LA", "PA") or (
        image.mode == "P" and "transparency" in image.info
    )
    return image.convert("RGBA" if has_alpha else "RGB")


def convert_one(source: Path, name: str, destination: Path, args: argparse.Namespace) -> Result:
    """Один файл: открыть, ориентировать, обрезать/уменьшить, сохранить WebP."""
    before_bytes = source.stat().st_size
    try:
        with Image.open(source) as opened:
            opened.load()
            image = ImageOps.exif_transpose(opened)
            before = (image.width, image.height)
            big_enough = image.width >= args.max[0] and image.height >= args.max[1]
            if args.crop and big_enough:
                # ImageOps.fit: кроп «cover» по точке интереса и точная посадка в рамку.
                image = ImageOps.fit(
                    image, args.max, Image.Resampling.LANCZOS, centering=args.focus
                )
            else:
                if args.crop:
                    image = image.crop(cover_window(image.width, image.height, args.max, args.focus))
                target = contain_size(image.width, image.height, args.max)
                if target != (image.width, image.height):
                    image = image.resize(target, Image.Resampling.LANCZOS, reducing_gap=3.0)
            image = to_rgb_or_rgba(image)
    except (OSError, ValueError) as error:
        raise ConversionError(f"{source.name}: не открыть как изображение ({error})") from error
    after = (image.width, image.height)

    if args.dry_run:
        return Result(destination, before, after, before_bytes, before_bytes)

    destination.parent.mkdir(parents=True, exist_ok=True)
    try:
        image.save(destination, "WEBP", quality=args.quality, method=WEBP_METHOD)
    except OSError as error:
        raise ConversionError(f"{source.name}: не сохранить {destination.name} ({error})") from error
    image.close()

    after_bytes = destination.stat().st_size
    if after_bytes > MAX_BYTES:
        destination.unlink(missing_ok=True)
        raise ConversionError(
            f"{source.name}: результат {human_size(after_bytes)} крупнее 50 МБ — уменьшите --max"
        )
    return Result(destination, before, after, before_bytes, after_bytes)


def markdown_url(destination: Path) -> str | None:
    """URL медиа для статьи, если файл лежит под public/."""
    try:
        return "/" + destination.resolve().relative_to(ROOT / "public").as_posix()
    except ValueError:
        return None


def savings_label(saved: float) -> str:
    """Знак экономии: уменьшение — «−N%», рост — «+N%»."""
    return f"−{saved:.0f}%" if saved >= 0 else f"+{-saved:.0f}%"


def print_report(result: Result, dry_run: bool) -> None:
    before = f"{result.before[0]}x{result.before[1]}"
    after = f"{result.after[0]}x{result.after[1]}"
    sizes = (
        human_size(result.before_bytes)
        if dry_run
        else f"{human_size(result.after_bytes)} ← {human_size(result.before_bytes)}"
    )
    savings = ""
    if not dry_run and result.before_bytes:
        savings = f", {savings_label(100 * (1 - result.after_bytes / result.before_bytes))}"
    mode = " (план)" if dry_run else ""
    print(f"{display(result.destination)}{mode}: {before} → {after}, {sizes}{savings}")
    url = markdown_url(result.destination)
    if url:
        print(f"  в статье: ![Подпись]({url})")


def _parse_box(text: str) -> tuple[int, int]:
    parts = [part for part in re.split(r"[x×*:]", text.strip().lower()) if part]
    try:
        numbers = [int(part) for part in parts]
    except ValueError as error:
        raise argparse.ArgumentTypeError('нужно "ШxВ", например 1920x1080') from error
    if len(numbers) == 1:
        numbers = numbers * 2
    if len(numbers) != 2 or any(value <= 0 for value in numbers):
        raise argparse.ArgumentTypeError('нужно "ШxВ", например 1920x1080')
    return numbers[0], numbers[1]


def _parse_focus(text: str) -> tuple[float, float]:
    try:
        values = [float(part) for part in text.split(",")]
    except ValueError as error:
        raise argparse.ArgumentTypeError('нужно "x,y" в долях 0..1, например 0.5,0.5') from error
    if len(values) != 2 or any(value < 0.0 or value > 1.0 for value in values):
        raise argparse.ArgumentTypeError('нужно "x,y" в долях 0..1, например 0.5,0.5')
    return values[0], values[1]


def _parse_quality(text: str) -> int:
    try:
        value = int(text)
    except ValueError as error:
        raise argparse.ArgumentTypeError("нужно целое 1..100") from error
    if not 1 <= value <= 100:
        raise argparse.ArgumentTypeError("нужно целое 1..100")
    return value


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Фото статей -> WebP: поворот по EXIF, уменьшение до --max, сжатие"
    )
    parser.add_argument("images", nargs="+", type=Path, help="исходные фото (jpg, png, webp, ...)")
    parser.add_argument(
        "-o",
        "--out",
        type=Path,
        default=DEFAULT_OUT,
        help=f"папка назначения (по умолчанию {display(DEFAULT_OUT)})",
    )
    parser.add_argument(
        "--max",
        type=_parse_box,
        default=DEFAULT_MAX,
        metavar="ШxВ",
        help="предел размера без апскейла (по умолчанию 1920x1080)",
    )
    parser.add_argument(
        "--crop",
        action="store_true",
        help="обрезать до пропорции --max (как object-fit: cover), а не только вписать",
    )
    parser.add_argument(
        "--focus",
        type=_parse_focus,
        default=(0.5, 0.5),
        metavar="x,y",
        help='точка интереса для --crop в долях 0..1 (по умолчанию "0.5,0.5")',
    )
    parser.add_argument(
        "--quality",
        type=_parse_quality,
        default=DEFAULT_QUALITY,
        metavar="1..100",
        help=f"качество WebP (по умолчанию {DEFAULT_QUALITY})",
    )
    parser.add_argument("--name", help="имя результата без .webp (только для одного файла)")
    parser.add_argument("--force", action="store_true", help="перезаписать существующий файл")
    parser.add_argument("--dry-run", action="store_true", help="показать план, ничего не записывая")
    args = parser.parse_args(argv)

    if args.name and len(args.images) > 1:
        parser.error("--name задаётся только для одного файла")

    results: list[Result] = []
    failures = 0
    planned: dict[str, Path] = {}
    for source in args.images:
        try:
            if not source.is_file():
                raise ConversionError(f"{source}: файл не найден")
            name = args.name or slugify(source.stem)
            if not name or not NAME_RE.match(name):
                raise ConversionError(
                    f"{source.name}: имя {name!r} не подходит под ^[a-z0-9][a-z0-9._-]*$ — "
                    "задайте --name латиницей"
                )
            if name in planned:
                raise ConversionError(
                    f"{source.name}: имя {name}.webp уже занято файлом {planned[name].name} — "
                    "переименуйте исходник или задайте --name"
                )
            planned[name] = source
            destination = args.out / f"{name}.webp"
            if destination.exists() and not args.force and not args.dry_run:
                raise ConversionError(f"{display(destination)} уже есть — перезапись только с --force")
            results.append(convert_one(source, name, destination, args))
        except ConversionError as error:
            failures += 1
            print(f"ошибка: {error}", file=sys.stderr)

    for result in results:
        print_report(result, args.dry_run)

    if len(results) > 1 and not args.dry_run:
        before = sum(result.before_bytes for result in results)
        after = sum(result.after_bytes for result in results)
        saved = 100 * (1 - after / before) if before else 0.0
        print(
            f"всего: {len(results)} файл(ов), {human_size(before)} → {human_size(after)}, "
            f"{savings_label(saved)}"
        )
    if args.dry_run:
        print("план: файлы не записаны (--dry-run)")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
