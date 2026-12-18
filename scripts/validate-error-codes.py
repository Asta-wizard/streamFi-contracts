#!/usr/bin/env python3
"""
Detect duplicate numeric discriminants in every `#[contracterror]` enum.

A contract error is decoded from (contract, code), so a code repeated inside
one enum is ambiguous and fails the check. Different enums number their
variants independently (see docs/contract-errors.md), so codes they share are
reported for information only.

Runs in O(n) time and O(v) space: n = bytes of Rust source, v = variants.
"""

import re
import sys
from pathlib import Path
from typing import Iterator, List, Tuple

ROOT = Path(__file__).resolve().parent.parent
SOURCE_GLOBS = ('contracts/*/src/**/*.rs', 'src/**/*.rs')

LINE_COMMENT = re.compile(r'//[^\n]*')
# The attribute, any further attributes, then the enum. Contract error enums
# are fieldless, so the body ends at the first closing brace.
ERROR_ENUM = re.compile(
    r'#\[(?:soroban_sdk::)?contracterror[^\]]*\]\s*'
    r'(?:#\[[^\]]*\]\s*)*'
    r'(?:pub(?:\([^)]*\))?\s+)?enum\s+(\w+)\s*\{([^}]*)\}'
)
VARIANT = re.compile(r'(\w+)\s*=\s*(\d[\d_]*)')


def error_enums() -> Iterator[Tuple[str, List[Tuple[str, int]]]]:
    """Yield (`path::Enum`, [(variant, code), ...]) for each error enum."""
    for pattern in SOURCE_GLOBS:
        for path in sorted(ROOT.glob(pattern)):
            source = LINE_COMMENT.sub('', path.read_text(encoding='utf-8'))
            for name, body in ERROR_ENUM.findall(source):
                label = f'{path.relative_to(ROOT).as_posix()}::{name}'
                yield label, [(v, int(code)) for v, code in VARIANT.findall(body)]


def main() -> int:
    conflicts = []
    enums_by_code = {}
    enum_count = 0

    for label, variants in error_enums():
        enum_count += 1
        variant_by_code = {}
        for variant, code in variants:
            if code in variant_by_code:
                conflicts.append(
                    f"ERROR: {label}: error code {code} defined for both "
                    f"'{variant_by_code[code]}' and '{variant}'"
                )
                continue
            variant_by_code[code] = variant
            enums_by_code[code] = enums_by_code.get(code, 0) + 1

    if not enum_count:
        print('ERROR: no #[contracterror] enums found')
        return 1
    if conflicts:
        print('\n'.join(conflicts))
        return 1

    shared = sum(1 for count in enums_by_code.values() if count > 1)
    print(f'[OK] {enum_count} error enums checked, no duplicate codes within any enum')
    print(f'[INFO] {shared} codes are reused across enums; decode errors per contract')
    return 0


if __name__ == '__main__':
    sys.exit(main())
