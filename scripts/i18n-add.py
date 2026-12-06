#!/usr/bin/env python3
"""Safely add/overwrite message keys in messages/{en,ar,tr}.json.

Several people (or agents) may add strings at once, so every write takes an
exclusive lock and re-reads the file first.

Usage:
  python3 scripts/i18n-add.py '{"en": {"ns": {"key": "Text"}}, "ar": {...}, "tr": {...}}'
Nested objects are merged; existing keys are overwritten.
"""
import collections, fcntl, json, os, sys

ROOT = os.path.join(os.path.dirname(__file__), "..", "messages")


def merge(dst, src):
    for k, v in src.items():
        if isinstance(v, dict) and isinstance(dst.get(k), dict):
            merge(dst[k], v)
        else:
            dst[k] = v


def main():
    payload = json.loads(sys.argv[1])
    with open(os.path.join(ROOT, ".lock"), "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        for locale, tree in payload.items():
            path = os.path.join(ROOT, f"{locale}.json")
            with open(path, encoding="utf-8") as f:
                data = json.load(f, object_pairs_hook=collections.OrderedDict)
            merge(data, tree)
            tmp = path + ".tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
                f.write("\n")
            os.replace(tmp, path)
    print("ok")


if __name__ == "__main__":
    main()
