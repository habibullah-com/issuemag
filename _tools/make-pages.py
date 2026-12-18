"""Book pages for the page-turning reader, taken from an issue's EPUB (one 800x1132 picture per PDF page).
Usage: python -I _tools/make-pages.py <issue-file-name>     e.g. issue-09-2024-07-quota-movement
Writes site/pages/<issue>/p001.jpg … and 180px thumbnails in site/pages/<issue>/t/. Needs ffmpeg."""
import pathlib, subprocess, sys, zipfile

if len(sys.argv) != 2:
    sys.exit(__doc__)
site = pathlib.Path(__file__).resolve().parent.parent / "site"
out = site / "pages" / pathlib.Path(sys.argv[1]).name
(out / "t").mkdir(parents=True, exist_ok=True)
with zipfile.ZipFile(site / "epub" / f"{out.name}.epub") as z:
    names = [n for n in z.namelist() if n.startswith("OEBPS/img/p") and n.endswith(".jpg")]
    for n in names:
        (out / pathlib.PurePosixPath(n).name).write_bytes(z.read(n))
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-start_number", "1", "-i", str(out / "p%03d.jpg"),
                "-vf", "scale=180:-2", "-q:v", "6", str(out / "t" / "p%03d.jpg")], check=True)
thumbs = len(list((out / "t").glob("*.jpg")))
assert names and thumbs == len(names), f"{len(names)} pages but {thumbs} thumbnails"
print(f"{out.name}: {len(names)} pages")
