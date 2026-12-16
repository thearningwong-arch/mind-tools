"""Check thin Mach-O page hashes after ad-hoc signing on a Linux build host."""
import hashlib
import plistlib
import struct
import sys
from pathlib import Path


def require(ok, target):
    if not ok:
        raise ValueError(f"Invalid Mach-O or resource digest: {target}")


def check_binary(path, cpu):
    data = path.read_bytes()
    magic, arch, _, _, count = struct.unpack_from("<5I", data)
    require(magic == 0xFEEDFACF and arch == cpu, path)
    offset = 32
    for _ in range(count):
        command, size = struct.unpack_from("<II", data, offset)
        if command == 0x1D:  # LC_CODE_SIGNATURE
            start, length = struct.unpack_from("<II", data, offset + 8)
            break
        offset += size
    else:
        raise ValueError(f"Missing signature: {path}")
    blob = data[start:start + length]
    magic, _, count = struct.unpack_from(">3I", blob)
    require(magic == 0xFADE0CC0, path)
    indices = dict(struct.iter_unpack(">II", blob[12:12 + count * 8]))
    directory = blob[indices[0]:]
    magic, _, _, flags, hashes, _, _, pages, limit = struct.unpack_from(">9I", directory)
    require(magic == 0xFADE0C02 and flags & 2 and limit == start, path)
    require(directory[36:38] == bytes((32, 2)), path)  # SHA-256
    chunk = 1 << directory[39]
    require(pages == (limit + chunk - 1) // chunk, path)
    for i in range(pages):
        block = data[i * chunk:min(limit, (i + 1) * chunk)]
        pos = hashes + i * 32
        require(hashlib.sha256(block).digest() == directory[pos:pos + 32], path)
    if path.parent.name == "MacOS":
        for slot, name in [(1, "Info.plist"), (3, "_CodeSignature/CodeResources")]:
            content = (path.parent.parent / name).read_bytes()
            pos = hashes - slot * 32
            require(hashlib.sha256(content).digest() == directory[pos:pos + 32], path)


root = Path(sys.argv[1]) / "Contents"
cpu = {"arm64": 0x100000C, "x64": 0x1000007}[sys.argv[2]]
files = [p for p in root.rglob("*") if not p.is_symlink() and p.is_file() and p.stat().st_mode & 0o111]
require(root / "MacOS/Mind Lite" in files, root)
for file in files:
    check_binary(file, cpu)
resources = plistlib.loads((root / "_CodeSignature/CodeResources").read_bytes())
for name, info in resources["files2"].items():
    if "hash2" in info:
        require(hashlib.sha256((root / name).read_bytes()).digest() == info["hash2"], name)
print(f"{len(files)} {sys.argv[2]} Mach-O page digests and app resources verified")
