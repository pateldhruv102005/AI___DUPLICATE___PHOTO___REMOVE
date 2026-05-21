"""
Local duplicate cleaner CLI.

You can run this script directly on your machine to detect and delete
duplicate images. By default it uses a lightweight perceptual hash
engine (no TensorFlow required). If you prefer the original deep
feature extractor, pass `--engine deep --model vgg|resnet` and ensure
TensorFlow is installed.
"""

import argparse
import os
import sys
from pathlib import Path
from typing import Dict, List, Literal, Tuple

import numpy as np
from PIL import Image
import imagehash  # type: ignore

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "gif", "bmp", "webp"}

try:
    from app import (  # type: ignore
        allowed_file as backend_allowed_file,
        calculate_similarity_matrix,
        extract_features,
        find_duplicate_groups,
    )

    HAS_DEEP_ENGINE = True
    DEEP_IMPORT_ERROR = None
except Exception as exc:  # pragma: no cover - fallback path
    backend_allowed_file = None
    calculate_similarity_matrix = None
    extract_features = None
    find_duplicate_groups = None
    HAS_DEEP_ENGINE = False
    DEEP_IMPORT_ERROR = exc

EngineType = Literal["hash", "deep"]


def allowed_file(filename: str) -> bool:
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def gather_images(root: Path) -> List[Path]:
    images: List[Path] = []
    for dirpath, _, filenames in os.walk(root):
        for name in filenames:
            checker = backend_allowed_file or allowed_file
            if checker(name):
                images.append(Path(dirpath) / name)
    return images


def confirm(prompt: str) -> bool:
    try:
        return input(f"{prompt} [y/N]: ").strip().lower() in {"y", "yes"}
    except KeyboardInterrupt:
        print("\nAborted by user.")
        return False


def hash_feature(path: Path) -> np.ndarray:
    try:
        img = Image.open(path)
        if img.mode != "RGB":
            img = img.convert("RGB")
        phash = imagehash.phash(img)
        return np.array(phash.hash, dtype=np.float32).flatten()
    except Exception as exc:
        print(f"    Error hashing {path}: {exc}")
        return None  # type: ignore[return-value]


def build_similarity_matrix_hash(features: List[np.ndarray]) -> np.ndarray:
    if len(features) == 0:
        return np.array([])
    features_array = np.vstack(features)
    # Normalize to avoid zero division
    norms = np.linalg.norm(features_array, axis=1, keepdims=True)
    norms[norms == 0] = 1.0
    normalized = features_array / norms
    return normalized @ normalized.T


def find_duplicate_groups_hash(sim_matrix: np.ndarray, filenames: List[str], threshold: float):
    # Reuse the same grouping logic as backend implementation
    visited = [False] * len(filenames)
    groups = []

    for i in range(len(filenames)):
        if visited[i]:
            continue
        group = [i]
        visited[i] = True
        for j in range(i + 1, len(filenames)):
            if not visited[j] and sim_matrix[i][j] >= threshold:
                group.append(j)
                visited[j] = True
        if len(group) > 1:
            result = []
            for idx in group:
                similarities = {}
                for other_idx in group:
                    if idx != other_idx:
                        similarities[filenames[other_idx]] = float(sim_matrix[idx][other_idx])
                result.append({"filename": filenames[idx], "similarities": similarities})
            groups.append(result)

    return groups


def analyze_folder(
    folder: Path,
    engine: EngineType,
    model_type: str,
    threshold: float,
) -> Tuple[List[List[Dict[str, Dict[str, float]]]], Dict[str, Path]]:
    print(f"[+] Scanning {folder} for images...")
    image_paths = gather_images(folder)
    if len(image_paths) < 2:
        print("[!] Need at least 2 images to compare.")
        return [], {}

    features: List[np.ndarray] = []
    rel_paths: List[str] = []
    abs_lookup: Dict[str, Path] = {}

    for path in image_paths:
        rel_path = str(path.relative_to(folder))
        if engine == "deep":
            feat = extract_features(str(path), model_type)  # type: ignore[arg-type]
        else:
            feat = hash_feature(path)
        if feat is None:
            print(f"    Skipping unreadable image: {rel_path}")
            continue
        features.append(feat)
        rel_paths.append(rel_path)
        abs_lookup[rel_path] = path

    if len(features) < 2:
        print("[!] Could not extract enough features to compare images.")
        return [], abs_lookup

    print(f"[+] Calculating similarity matrix for {len(features)} images...")
    if engine == "deep":
        similarity_matrix = calculate_similarity_matrix(features)  # type: ignore[operator]
        duplicate_groups = find_duplicate_groups(similarity_matrix, rel_paths, threshold)  # type: ignore[arg-type]
    else:
        similarity_matrix = build_similarity_matrix_hash(features)
        duplicate_groups = find_duplicate_groups_hash(similarity_matrix, rel_paths, threshold)

    if not duplicate_groups:
        print("[+] No duplicates detected at the chosen threshold.")

    return duplicate_groups, abs_lookup


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Detect and delete duplicate photos directly from a local folder."
    )
    parser.add_argument(
        "folder",
        type=Path,
        help="Folder to scan recursively for duplicate images.",
    )
    parser.add_argument(
        "--engine",
        choices=["hash", "deep"],
        default="hash",
        help="Similarity engine to use (default: hash, no TensorFlow required).",
    )
    parser.add_argument(
        "--model",
        choices=["vgg", "resnet"],
        default="vgg",
        help="Model to use when --engine deep (default: vgg).",
    )
    parser.add_argument(
        "--threshold",
        type=float,
        default=0.85,
        help="Similarity threshold between 0 and 1 (default: 0.85).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Only print duplicates; do not delete anything.",
    )
    parser.add_argument(
        "--yes",
        action="store_true",
        help="Skip confirmation prompt and delete automatically.",
    )

    args = parser.parse_args()

    if args.engine == "deep" and not HAS_DEEP_ENGINE:
        print("[!] Deep engine requested but TensorFlow backend is unavailable.")
        print(f"    Import error: {DEEP_IMPORT_ERROR}")
        print("    Install backend dependencies (pip install -r requirements.txt) and retry.")
        sys.exit(1)

    folder: Path = args.folder.expanduser().resolve()

    if not folder.exists() or not folder.is_dir():
        print(f"[!] Folder not found: {folder}")
        sys.exit(1)

    duplicate_groups, abs_lookup = analyze_folder(
        folder=folder,
        engine=args.engine,
        model_type=args.model,
        threshold=args.threshold,
    )

    if not duplicate_groups:
        sys.exit(0)

    print(f"[+] Found {len(duplicate_groups)} duplicate group(s).")

    deletion_plan: List[Path] = []
    for idx, group in enumerate(duplicate_groups, start=1):
        print(f"\nGroup {idx}:")
        for entry_index, entry in enumerate(group):
            rel = entry["filename"]
            full_path = abs_lookup.get(rel, folder / rel)
            prefix = "KEEP " if entry_index == 0 else "DEL  "
            print(f"  {prefix}{full_path}")
            if entry_index > 0:
                deletion_plan.append(full_path)

    if args.dry_run:
        print("\n[+] Dry run complete. No files were deleted.")
        sys.exit(0)

    if not deletion_plan:
        print("\n[+] Nothing to delete (each group already has only one file).")
        sys.exit(0)

    print(f"\n[!] Ready to delete {len(deletion_plan)} file(s).")

    if not args.yes and not confirm("Delete the files listed above?"):
        print("[-] Aborted. No files were deleted.")
        sys.exit(0)

    deleted = 0
    for path in deletion_plan:
        try:
            path.unlink()
            deleted += 1
            print(f"    Deleted {path}")
        except FileNotFoundError:
            print(f"    Skipped missing file: {path}")
        except PermissionError:
            print(f"    Permission denied: {path}")
        except OSError as exc:
            print(f"    Failed to delete {path}: {exc}")

    print(f"\n[+] Done. Deleted {deleted} file(s).")


if __name__ == "__main__":
    main()

