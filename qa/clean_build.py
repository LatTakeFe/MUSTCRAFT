"""Build from portable game sources alone, then verify byte-for-byte identity."""
import hashlib
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

def main():
    with tempfile.TemporaryDirectory(prefix="mustcraft-clean-build-") as scratch:
        output = Path(scratch).resolve()
        for name in ("src", "engine", "assets"):
            shutil.copytree(root/name, output/name)
        (output/"qa/next/venues").mkdir(parents=True)
        for name in ("build.py", "bake-contacts.cjs", "qa/physics.cjs", "qa/survey.cjs", "qa/venues.cjs", "qa/connections.cjs",
                     "qa/roads.cjs", "qa/next/venues/check.cjs"):
            shutil.copy2(root/name, output/name)
        assert not (output/"campus").exists()
        assert not (output/"MUSTCRAFT.html").exists()
        subprocess.run([sys.executable, "-B", "build.py", "--check"], cwd=output, check=True)
        expected, actual = digest(root/"MUSTCRAFT.html"), digest(output/"MUSTCRAFT.html")
        if expected != actual:
            raise SystemExit(f"Build mismatch {expected} != {actual}")
        print("Standalone rebuild matches the project HTML exactly.", actual)
if __name__=="__main__":
    main()
