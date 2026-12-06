// Parse a unified `git diff` into structured per-file changes.
// Pure — takes diff text, returns data. No git, no fs.
//
//   parseDiff(text) -> [ { path, oldPath, status, insertions, deletions,
//                          binary, added: [lines], removed: [lines] } ]
//
// status is one of: added | deleted | modified | renamed

function newFile() {
  return {
    path: null,
    oldPath: null,
    status: "modified",
    insertions: 0,
    deletions: 0,
    binary: false,
    added: [],
    removed: [],
  };
}

// Strip the a/ or b/ prefix git puts on paths in the "diff --git" line.
function stripPrefix(p) {
  if (p.startsWith("a/") || p.startsWith("b/")) return p.slice(2);
  return p;
}

export function parseDiff(text) {
  if (!text || typeof text !== "string") return [];
  const lines = text.split("\n");
  const files = [];
  let cur = null;

  const push = () => {
    if (cur && cur.path) files.push(cur);
  };

  for (const line of lines) {
    if (line.startsWith("diff --git ")) {
      push();
      cur = newFile();
      // diff --git a/old b/new  (paths may contain spaces; take the b/ side after the last " b/")
      const rest = line.slice("diff --git ".length);
      const sep = rest.lastIndexOf(" b/");
      if (sep !== -1) {
        cur.oldPath = stripPrefix(rest.slice(0, sep));
        cur.path = stripPrefix(rest.slice(sep + 1));
      } else {
        cur.path = stripPrefix(rest.trim());
      }
      continue;
    }
    if (!cur) continue;

    if (line.startsWith("new file mode")) {
      cur.status = "added";
    } else if (line.startsWith("deleted file mode")) {
      cur.status = "deleted";
    } else if (line.startsWith("rename from ")) {
      cur.status = "renamed";
      cur.oldPath = line.slice("rename from ".length).trim();
    } else if (line.startsWith("rename to ")) {
      cur.status = "renamed";
      cur.path = line.slice("rename to ".length).trim();
    } else if (line.startsWith("Binary files") || line.startsWith("GIT binary patch")) {
      cur.binary = true;
    } else if (line.startsWith("--- ")) {
      const p = line.slice(4).trim();
      if (p !== "/dev/null") cur.oldPath = stripPrefix(p);
    } else if (line.startsWith("+++ ")) {
      const p = line.slice(4).trim();
      if (p !== "/dev/null") cur.path = stripPrefix(p);
    } else if (line.startsWith("@@")) {
      // hunk header — ignore
    } else if (line.startsWith("+")) {
      cur.insertions++;
      cur.added.push(line.slice(1));
    } else if (line.startsWith("-")) {
      cur.deletions++;
      cur.removed.push(line.slice(1));
    }
  }
  push();
  return files;
}
