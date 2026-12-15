"""Make Angular LCOV source paths relative to the repository root for SonarQube."""

from pathlib import Path
import sys


def main() -> None:
    source, target, project = sys.argv[1:]
    root = Path(__file__).resolve().parents[2]
    frontend = root / "frontend"
    project_dir = {
        "shared": frontend / "shared",
        "custFrontend": frontend / "cust-frontend",
        "empFrontend": frontend / "emp-frontend",
    }[project]

    output = []
    resolved_count = 0
    unresolved = []
    for line in Path(source).read_text(encoding="utf-8").splitlines(keepends=True):
        if line.startswith("SF:"):
            raw = line[3:].strip()
            path = Path(raw)
            candidates = [path] if path.is_absolute() else [
                project_dir / path, frontend / path, root / path,
            ]
            match = next((item.resolve() for item in candidates if item.is_file()), None)
            if match is None or not match.is_relative_to(root):
                unresolved.append(raw)
            else:
                line = f"SF:{match.relative_to(root).as_posix()}\n"
                resolved_count += 1
        output.append(line)

    if not resolved_count or unresolved:
        raise SystemExit(f"LCOV paths unresolved for {project}: {unresolved[:5]}")

    Path(target).write_text("".join(output), encoding="utf-8")
    print(f"Normalized {resolved_count} LCOV source paths for {project}")


if __name__ == "__main__":
    main()
