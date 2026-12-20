#!/usr/bin/env python3
"""Validate mathpron/data.json templates, references, audio files, and index coverage."""

from __future__ import annotations

import json
import os
import re
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(BASE_DIR, "data.json")
AUDIO_DIR = os.path.join(BASE_DIR, "audio")

BUILTIN_TEMPLATES = {
    "audio",
    "dict",
    "ipa",
    "ipb",
    "ipc",
    "ipd",
    "lang",
    "lang*",
    "lang-code",
    "link",
    "orth",
    "orthi",
    "raise",
    "ref",
    "note",
    "require",
    "ruby",
    "small",
    "stat",
    "string",
    "tag",
    "tag-red",
    "tag-green",
}


def find_audio_for_line(lines: list[str], idx: int) -> str | None:
    line = lines[idx]
    m = re.search(r"\{\{audio\|([^}|]+)", line)
    if m:
        return m.group(1)
    if not line.lstrip("*").startswith(">"):
        fallback = None
        for j in range(idx + 1, len(lines)):
            child = lines[j].lstrip("*")
            if not child.startswith(">"):
                break
            cm = re.search(r"\{\{audio\|([^}|]+)", child)
            if cm:
                if "|orig*}}" in child or "|orig|" in child:
                    return cm.group(1)
                if fallback is None:
                    fallback = cm.group(1)
        return fallback
    return None


def main() -> int:
    errors: list[str] = []
    warnings: list[str] = []

    with open(DATA_PATH, encoding="utf-8") as f:
        data = json.load(f)

    strings = data.get("strings", {})
    templates = data.get("templates", {})
    items_by_initial = data.get("items", {})
    audio_on_disk = set(os.listdir(AUDIO_DIR)) if os.path.isdir(AUDIO_DIR) else set()
    audio_referenced: set[str] = set()

    # 1. Check balanced {{ ... }} template braces across all strings in data.json
    def check_braces(obj, path: str = "") -> None:
        if isinstance(obj, str):
            if obj.count("{{") != obj.count("}}"):
                errors.append(f"Unbalanced template braces at {path}: {obj!r}")
        elif isinstance(obj, list):
            for i, v in enumerate(obj):
                check_braces(v, f"{path}[{i}]")
        elif isinstance(obj, dict):
            for k, v in obj.items():
                check_braces(v, f"{path}.{k}")

    check_braces(data)

    # 2. Validate entries, hashes, desc fields, form types, templates, audio refs, and index audio
    hashes_seen: dict[str, str] = {}
    entry_count = 0

    for initial, items in items_by_initial.items():
        for idx_in_group, item in enumerate(items):
            title = item.get("title", "")
            loc = f"items.{initial}[{idx_in_group}] ({title})"
            h = title.replace("|", "").replace(" ", "_").replace("‘", "'").replace("’", "'")
            if h in hashes_seen:
                errors.append(f"Duplicate hash #{h}: {hashes_seen[h]} vs {loc}")
            hashes_seen[h] = loc

            # desc validation
            desc = item.get("desc")
            if desc:
                if "{" in desc or "}" in desc:
                    errors.append(f"Stray brace in desc at {loc}: {desc!r}")
                args = desc.split("|")
                if len(args) < 4:
                    errors.append(f"Malformed desc (<4 parts) at {loc}: {desc!r}")
                else:
                    if f"desc-template-{args[0]}" not in strings:
                        errors.append(f"Missing desc-template-{args[0]} at {loc}")
                    for dem in args[2].split(" "):
                        if dem and f"dem-{dem}" not in strings:
                            errors.append(f"Missing dem-{dem} at {loc}")

            # Audio & template references inside entry
            blob = json.dumps(item, ensure_ascii=False)
            for m in re.finditer(r"\{\{audio\|([^}|]+)", blob):
                fname = m.group(1).strip()
                audio_referenced.add(fname)
                if fname not in audio_on_disk:
                    errors.append(f"Missing audio file '{fname}' referenced at {loc}")

            for m in re.finditer(r"\{\{([^|{}]+)", blob):
                tname = m.group(1)
                if (
                    tname not in BUILTIN_TEMPLATES
                    and tname not in templates
                    and f"lang-{tname}" not in strings
                    and f"tran-{tname}" not in strings
                ):
                    errors.append(f"Unknown template '{{{{{tname}}}}}' at {loc}")

            # Form types & index row coverage
            forms = item.get("forms")
            if not forms:
                continue
            entry_count += 1
            for form in forms:
                ft = form.get("type")
                if ft and f"form-type-{ft}" not in strings:
                    errors.append(f"Missing form-type-{ft} string at {loc}")

            if len(initial) == 1 and forms[0].get("prons"):
                lines = forms[0]["prons"]
                rendered: list[tuple[int, str, bool]] = []
                for pi, s in enumerate(lines):
                    m = re.match(r"^[> ]*\{\{(en)\|orig[^}]*\}\} /([^/]+)/", s)
                    if m:
                        rendered.append((pi, m.group(1), False))
                        continue
                    m = re.match(r"^[> ]*\{\{([^|}+]+)[^|}]*\|orig[^}]*\}\} (\{\{ip[ab]\|[^}]+\}\})", s)
                    if m:
                        rendered.append((pi, m.group(1), False))
                        continue
                    m = re.match(r"^[> ]*\{\{([^|}+]+)[^|}]*\|orig[^}]*\}\} (.*?) (\{\{ip[ab]\|[^}]+\}\})", s)
                    if m:
                        rendered.append((pi, m.group(1), False))
                        continue
                    m = re.match(r"^[> ]*\{\{en\|aprx[^}]*\}\} (\{\{ip[ab]\|[^}]+\}\})", s)
                    if m:
                        rendered.append((pi, "en~", True))

                if not rendered:
                    errors.append(f"No index pronunciation rendered for {loc}")

                rendered_base = {c for _, c, aprx in rendered if not aprx and "-" not in c}
                index_audio_found = False
                for pi, code, aprx in rendered:
                    lang = code.replace("~", "")
                    if not aprx and "-" in lang and lang.split("-")[0] in rendered_base:
                        continue
                    if find_audio_for_line(lines, pi):
                        index_audio_found = True

                has_any_f0_audio = any("{{audio|" in s for s in lines)
                if has_any_f0_audio and not index_audio_found:
                    errors.append(f"forms[0] has audio but no index audio button matched at {loc}")

    unused_audio = sorted(audio_on_disk - audio_referenced)
    if unused_audio:
        warnings.append(f"{len(unused_audio)} unreferenced audio file(s) on disk: {', '.join(unused_audio)}")

    print(f"Validated {entry_count} entries and {len(audio_referenced)} referenced audio files.")
    for w in warnings:
        print(f"[WARN] {w}")
    for e in errors:
        print(f"[ERROR] {e}")

    if errors:
        print(f"Validation FAILED with {len(errors)} error(s).")
        return 1
    print("Validation PASSED with 0 errors.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
