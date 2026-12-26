"""List the audio files of given archive.org items with size, length and licence (reciter checks)."""
import json, sys, urllib.request
out = {}
for ident in sys.argv[2:]:
    try:
        d = json.load(urllib.request.urlopen("https://archive.org/metadata/" + ident, timeout=60))
        md = d.get("metadata", {})
        files = [{"name": f["name"], "size": f.get("size"), "length": f.get("length"), "format": f.get("format")}
                 for f in d.get("files", []) if f.get("name", "").lower().endswith(".mp3")]
        out[ident] = {"title": md.get("title"), "creator": md.get("creator"), "uploader": md.get("uploader"), "licenseurl": md.get("licenseurl"),
                      "description": str(md.get("description", ""))[:600], "date": md.get("date") or md.get("publicdate"), "count": len(files), "files": files}
    except Exception as e:
        out[ident] = {"error": str(e)}
json.dump(out, open(sys.argv[1], "w"), ensure_ascii=False, indent=1)
