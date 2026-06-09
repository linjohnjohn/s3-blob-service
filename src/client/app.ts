const fileInput = document.getElementById("file") as HTMLInputElement;
const uploadBtn = document.getElementById("upload") as HTMLButtonElement;
const progressBar = document.getElementById("progress") as HTMLProgressElement;
const uploadStatus = document.getElementById("upload-status") as HTMLDivElement;
const refreshBtn = document.getElementById("refresh") as HTMLButtonElement;
const objectsContainer = document.getElementById("objects-container") as HTMLDivElement;
const listStatus = document.getElementById("list-status") as HTMLDivElement;

fileInput.addEventListener("change", () => {
  uploadBtn.disabled = fileInput.files?.length === 0;
  uploadStatus.textContent = "";
  uploadStatus.className = "status";
});

// TODO (practice): implement the upload flow.
//
// Goal: take the user's selected file and complete the two-step
// presigned-URL dance (server -> presigned URL -> direct PUT to S3).
//
// Pseudocode:
//   1. Read the selected file from fileInput.files. Bail if none.
//   2. Disable the upload button, reveal the progress bar, set it to 0.
//   3. Show a "requesting presigned URL" status.
//   4. POST { filename, contentType } to /uploads via postJson(...).
//      contentType: fall back to "application/octet-stream" if the
//      browser doesn't know one (file.type can be empty string).
//   5. Show an "uploading" status using the file name.
//   6. PUT the raw file bytes to the returned uploadUrl using
//      putWithProgress(uploadUrl, file, onProgress) so the bar moves.
//   7. On success: show an "uploaded as <key>" status, clear the file
//      input, then await loadObjects() to refresh the list.
//   8. On error: show the error message in the upload status area.
//   9. Always: re-enable the button (only if a file is still selected)
//      and hide the progress bar — use try/finally so this runs whether
//      the upload succeeded or failed.
//
// What's already in scope:
//   - postJson(path, body) -> Promise<any>       (throws on non-2xx)
//   - putWithProgress(url, file, onProgress)     (XHR with upload progress)
//   - setStatus(el, text, kind)                  (kind: null | "ok" | "err")
//   - loadObjects()                              (refreshes the table)
//
uploadBtn.addEventListener("click", async () => {
  // TODO: implement
});

refreshBtn.addEventListener("click", loadObjects);

async function loadObjects(): Promise<void> {
  setStatus(listStatus, "", null);
  try {
    const { objects } = await getJson("/objects");
    renderObjects(objects);
  } catch (err) {
    objectsContainer.innerHTML = "";
    setStatus(listStatus, `Error: ${(err as Error).message}`, "err");
  }
}

interface ObjectSummary {
  key: string;
  size: number;
  lastModified: string;
}

function renderObjects(objects: ObjectSummary[]): void {
  if (objects.length === 0) {
    objectsContainer.innerHTML = '<div class="empty">No objects yet.</div>';
    return;
  }
  const rows = objects
    .slice()
    .sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime())
    .map(
      (o) => `
        <tr data-key="${escapeAttr(o.key)}">
          <td class="key">${escapeHtml(o.key)}</td>
          <td>${formatSize(o.size)}</td>
          <td>${formatDate(o.lastModified)}</td>
          <td class="actions">
            <button class="secondary" data-action="download">Download</button>
            <button class="danger" data-action="delete">Delete</button>
          </td>
        </tr>`,
    )
    .join("");
  objectsContainer.innerHTML = `
    <table>
      <thead><tr><th>Key</th><th>Size</th><th>Last modified</th><th></th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
  objectsContainer.querySelectorAll<HTMLButtonElement>("button[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = (btn.closest("tr") as HTMLTableRowElement).dataset["key"]!;
      if (btn.dataset["action"] === "download") downloadObject(key);
      else if (btn.dataset["action"] === "delete") deleteObject(key);
    });
  });
}

// TODO (practice): implement the download flow.
//
// Goal: ask the server for a short-lived GET URL for `key` and open it.
//
// Pseudocode:
//   1. GET /downloads/<key> via getJson(...). The key may contain "/"
//      and that's fine — the server's regex route captures it. The
//      filename slug is restricted to safe chars so no encoding needed.
//   2. Pull downloadUrl out of the response.
//   3. Open it in a new tab: window.open(url, "_blank", "noopener").
//      The "noopener" is a security best practice — it prevents the
//      opened page from accessing window.opener (reverse-tabnabbing).
//   4. On error, surface the message in the list status area
//      via setStatus(listStatus, ..., "err").
//
// What's already in scope:
//   - getJson(path) -> Promise<any>    (throws on non-2xx)
//   - setStatus(el, text, kind)        (kind: null | "ok" | "err")
//   - listStatus                       (status line below the table)
//
async function downloadObject(_key: string): Promise<void> {
  // TODO: implement
}

async function deleteObject(key: string): Promise<void> {
  if (!confirm(`Delete ${key}?`)) return;
  try {
    const res = await fetch(`/objects/${key}`, { method: "DELETE" });
    if (!res.ok) throw new Error(await readError(res));
    await loadObjects();
  } catch (err) {
    setStatus(listStatus, `Delete error: ${(err as Error).message}`, "err");
  }
}

// ---- helpers ----

async function postJson(path: string, body: unknown): Promise<any> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

async function getJson(path: string): Promise<any> {
  const res = await fetch(path);
  if (!res.ok) throw new Error(await readError(res));
  return res.json();
}

async function readError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    return (body as any)?.error?.message || `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

// fetch doesn't expose upload progress, so XHR for the S3 PUT.
function putWithProgress(
  url: string,
  file: File,
  onProgress: (pct: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    });
    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`S3 PUT failed: HTTP ${xhr.status}`));
    });
    xhr.addEventListener("error", () => reject(new Error("S3 PUT network error")));
    xhr.send(file);
  });
}

function setStatus(el: HTMLElement, text: string, kind: "ok" | "err" | null): void {
  el.textContent = text;
  el.className = kind ? `status ${kind}` : "status";
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] ?? c));
}

function escapeAttr(s: string): string {
  return escapeHtml(s);
}

loadObjects();
