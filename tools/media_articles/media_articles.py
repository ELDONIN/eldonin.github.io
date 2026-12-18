#!/usr/bin/env python3
"""Фото из своей папки -> анонимные WebP: поворот по EXIF, sRGB, Full HD, оригиналы удаляются.

Положи фото в эту папку (рядом со скриптом) и запусти:
  python3 tools/media_articles/media_articles.py

Скрипт обрабатывает все картинки в папке, где лежит сам (не рекурсивно), и на каждую:
  * поворачивает по EXIF;
  * переводит цвета из встроенного ICC-профиля (Display P3, AdobeRGB…) в sRGB;
  * вписывает в рамку Full HD без апскейла: альбомное — 1920x1080, портретное — 1080x1920;
  * пишет WebP (качество 80, метод сжатия 6) без EXIF/GPS/ICC/XMP;
  * даёт имя ГГГГММДД_xxxxxxxx.webp, как references/!11 Anon-webp.sh: дата конвертации +
    8 случайных [a-z0-9] из системного CSPRNG (secrets); коллизия с файлом на диске или
    именем в пачке решается перегенерацией id;
  * удаляет оригинал после успешной записи (при ошибке оригинал остаётся).

Аргументов нет: папка — это папка скрипта. Фото и результаты в папке локальные, в git не
попадают (см. .gitignore рядом). Готовые .webp для статей переносятся в
public/media_articles/ — контракт имени и размера в docs/AUTHORING.md.
"""

from __future__ import annotations

import argparse
import io
import secrets
import string
from datetime import date
from pathlib import Path

try:
    from PIL import Image, ImageCms, ImageOps
except ImportError:  # pragma: no cover - зависит от окружения
    raise SystemExit("нужен Pillow: python3 -m pip install --user Pillow")

HERE = Path(__file__).resolve().parent
SOURCE_SUFFIXES = {
    ".jpg",
    ".jpeg",
    ".png",
    ".bmp",
    ".tiff",
    ".tif",
    ".heic",
    ".heif",
    ".gif",
    ".avif",
}
QUALITY = 80
WEBP_METHOD = 6  # 0..6: чем больше, тем дольше и тем меньше файл
MAX_LONG = 1920  # Full HD: длинная сторона
MAX_SHORT = 1080  # Full HD: короткая сторона
ID_LEN = 8
ID_ALPHABET = string.ascii_lowercase + string.digits
SRGB_PROFILE = ImageCms.createProfile("sRGB")


class ConversionError(Exception):
    """Ошибка одного файла: остальные файлы в папке всё равно обрабатываются."""


def rand_id(length: int = ID_LEN) -> str:
    """Случайный id [a-z0-9] из системного CSPRNG (аналог /dev/urandom в sh-скрипте)."""
    return "".join(secrets.choice(ID_ALPHABET) for _ in range(length))


def unique_name(folder: Path, taken: set[str], day: str) -> str:
    """Имя ГГГГММДД_xxxxxxxx.webp; коллизия с диском или пачкой — перегенерация id."""
    while True:
        name = f"{day}_{rand_id()}.webp"
        if name not in taken and not (folder / name).exists():
            return name


def frame_box(width: int, height: int) -> tuple[int, int]:
    """Рамка по ориентации кадра: альбом/квадрат — 1920x1080, книжное — 1080x1920."""
    return (MAX_LONG, MAX_SHORT) if width >= height else (MAX_SHORT, MAX_LONG)


def contain_size(width: int, height: int, box: tuple[int, int]) -> tuple[int, int]:
    """Вписать изображение в рамку без апскейла: меньшее фото остаётся как есть."""
    max_width, max_height = box
    scale = min(max_width / width, max_height / height, 1.0)
    return max(1, round(width * scale)), max(1, round(height * scale))


def to_rgb_or_rgba(image: Image.Image) -> Image.Image:
    """WebP умеет альфу, но палитру и CMYK надо привести к RGB(A)."""
    has_alpha = image.mode in ("RGBA", "LA", "PA") or (
        image.mode == "P" and "transparency" in image.info
    )
    return image.convert("RGBA" if has_alpha else "RGB")


def to_srgb(image: Image.Image, icc_profile: bytes | None) -> Image.Image:
    """Перевести пиксели из встроенного ICC-профиля в sRGB (сам профиль не переносится).

    Нужно для широкого гамута (Display P3 у iPhone, AdobeRGB): без конверсии после
    удаления профиля такие цвета на sRGB-экранах выглядят блёклыми. Если профиля нет
    или трансформ не собрался, кадр возвращается как есть — его добьёт to_rgb_or_rgba.
    """
    if not icc_profile:
        return image
    try:
        source = ImageCms.ImageCmsProfile(io.BytesIO(icc_profile))
        if image.mode == "RGBA":
            alpha = image.getchannel("A")
            converted = ImageCms.profileToProfile(
                image.convert("RGB"), source, SRGB_PROFILE, outputMode="RGB"
            )
            converted.putalpha(alpha)
            return converted
        if image.mode not in ("RGB", "CMYK", "L"):
            return to_srgb(to_rgb_or_rgba(image), icc_profile)
        return ImageCms.profileToProfile(image, source, SRGB_PROFILE, outputMode="RGB")
    except (ImageCms.PyCMSError, OSError, ValueError):
        return image


def convert_one(source: Path, destination: Path) -> tuple[tuple[int, int], tuple[int, int]]:
    """Файл -> WebP: EXIF-поворот, sRGB, рамка Full HD, запись. Возвращает размеры до/после."""
    try:
        with Image.open(source) as opened:
            opened.load()
            icc_profile = opened.info.get("icc_profile")
            image = ImageOps.exif_transpose(opened)
            before = (image.width, image.height)
            # Порядок как в sh-скрипте: поворот -> sRGB -> ресайз -> WebP без метаданных
            image = to_rgb_or_rgba(to_srgb(image, icc_profile))
            frame = frame_box(image.width, image.height)
            target = contain_size(image.width, image.height, frame)
            if target != (image.width, image.height):
                image = image.resize(target, Image.Resampling.LANCZOS, reducing_gap=3.0)
            after = (image.width, image.height)
            image.save(destination, "WEBP", quality=QUALITY, method=WEBP_METHOD)
            image.close()
    except (OSError, ValueError) as error:
        destination.unlink(missing_ok=True)
        raise ConversionError(str(error)) from error
    return before, after


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Фото из своей папки -> анонимные WebP (оригиналы удаляются)"
    )
    parser.parse_args(argv)  # аргументов нет; -h печатает справку

    files = sorted(
        path
        for path in HERE.iterdir()
        if path.is_file() and path.suffix.lower() in SOURCE_SUFFIXES
    )
    if not files:
        print("В папке нет подходящих изображений.")
        return 0

    today = date.today().strftime("%Y%m%d")
    print(f"Папка: {HERE}")
    ok = 0
    fail = 0
    taken: set[str] = set()
    for source in files:
        name = unique_name(HERE, taken, today)
        taken.add(name)
        destination = HERE / name
        print(f"→ {source.name} -> {name} ... ", end="", flush=True)
        try:
            before, after = convert_one(source, destination)
        except ConversionError as error:
            fail += 1
            print(f"ОШИБКА: {error}")
            continue
        source.unlink()
        ok += 1
        note = f" [{before[0]}x{before[1]} -> {after[0]}x{after[1]}]" if before != after else ""
        print(f"ok{note}")

    print()
    print(f"Готово: успешно {ok}, ошибок {fail}.")
    return 1 if fail else 0


if __name__ == "__main__":
    raise SystemExit(main())
