/**
 * Upload a backup file to a Google Shared Drive as a service account.
 *
 * No npm dependencies on purpose: the code backup job runs this with plain `node` and never runs
 * `npm ci`, so no third-party package ever runs while the service account key is loaded. Only
 * Node built-ins here. Copied from the bleacher_rentals repo's DB backup; keep the two in step.
 */
import { createSign } from "node:crypto";
import { createReadStream, statSync } from "node:fs";
import { Readable } from "node:stream";

export type ServiceAccountKey = {
  client_email: string;
  private_key: string;
  token_uri?: string;
};

export type UploadedFile = { id: string; name: string; size: number };

type FetchFn = typeof fetch;

const DEFAULT_TOKEN_URI = "https://oauth2.googleapis.com/token";
// Full Drive scope: drive.file cannot add a file to a folder the app did not create. The service
// account can only reach what it was added to (the backup Shared Drive, as Contributor).
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";

function base64url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=+$/, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

/** A signed JWT the service account trades for an access token (RFC 7523). */
export function createServiceAccountJwt(key: ServiceAccountKey, nowSeconds: number): string {
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = base64url(
    JSON.stringify({
      iss: key.client_email,
      scope: DRIVE_SCOPE,
      aud: key.token_uri ?? DEFAULT_TOKEN_URI,
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    }),
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claims}`);
  const signature = base64url(signer.sign(key.private_key));
  return `${header}.${claims}.${signature}`;
}

export async function getAccessToken(
  key: ServiceAccountKey,
  fetchFn: FetchFn = fetch,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<string> {
  const res = await fetchFn(key.token_uri ?? DEFAULT_TOKEN_URI, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: createServiceAccountJwt(key, nowSeconds),
    }).toString(),
  });
  if (!res.ok) throw new Error(`Google token request failed: ${res.status} ${await res.text()}`);
  const body = (await res.json()) as { access_token?: string };
  if (!body.access_token) throw new Error("Google token response had no access_token.");
  return body.access_token;
}

/**
 * Resumable upload (works for files of any size) into a folder of a Shared Drive (or its root,
 * when parentId is the drive id). The file is streamed from disk, never held in memory. Throws
 * unless Drive reports the same byte count.
 */
export async function uploadToSharedDrive(opts: {
  accessToken: string;
  parentId: string;
  filePath: string;
  name: string;
  fetchFn?: FetchFn;
}): Promise<UploadedFile> {
  const fetchFn = opts.fetchFn ?? fetch;
  const size = statSync(opts.filePath).size;

  const start = await fetchFn(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id,name,size",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${opts.accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": "application/octet-stream",
        "X-Upload-Content-Length": String(size),
      },
      body: JSON.stringify({ name: opts.name, parents: [opts.parentId] }),
    },
  );
  if (!start.ok)
    throw new Error(`Drive upload start failed: ${start.status} ${await start.text()}`);
  const sessionUrl = start.headers.get("location");
  if (!sessionUrl) throw new Error("Drive upload start returned no session URL.");

  const put = await fetchFn(sessionUrl, {
    method: "PUT",
    headers: { "Content-Length": String(size), "Content-Type": "application/octet-stream" },
    body: Readable.toWeb(createReadStream(opts.filePath)) as unknown as BodyInit,
    // Node's fetch needs this to stream a request body; the DOM RequestInit type lacks it.
    duplex: "half",
  } as RequestInit);
  if (!put.ok) throw new Error(`Drive upload failed: ${put.status} ${await put.text()}`);

  const uploaded = (await put.json()) as { id: string; name: string; size?: string };
  const uploadedSize = Number(uploaded.size);
  if (uploadedSize !== size) {
    throw new Error(`Drive stored ${uploaded.size} bytes of ${opts.name}, expected ${size}.`);
  }
  return { id: uploaded.id, name: uploaded.name, size: uploadedSize };
}

// ── Day folders ──────────────────────────────────────────────────────────────────────────────
//
// Every backup lands in a folder named after its day (YYYY-MM-DD, America/Toronto) at the root of
// the Shared Drive: the app, br_driver and br_powersync all write into the same day's folder, and
// bleacher_rentals' nightly job trashes the folders older than the retention window (this repo
// never deletes anything).

const FOLDER_MIME = "application/vnd.google-apps.folder";
const DAY_FOLDER = /^(\d{4})-(\d{2})-(\d{2})$/;

type DriveFile = { id: string; name: string };

function driveQueryUrl(driveId: string, q: string): string {
  const params = new URLSearchParams({
    q,
    corpora: "drive",
    driveId,
    includeItemsFromAllDrives: "true",
    supportsAllDrives: "true",
    fields: "nextPageToken,files(id,name)",
    pageSize: "1000",
  });
  return `https://www.googleapis.com/drive/v3/files?${params}`;
}

async function listRootFolders(
  accessToken: string,
  driveId: string,
  extraQuery: string,
  fetchFn: FetchFn,
): Promise<DriveFile[]> {
  const q = `'${driveId}' in parents and mimeType = '${FOLDER_MIME}' and trashed = false${extraQuery}`;
  const files: DriveFile[] = [];
  let pageToken = "";
  do {
    const url =
      driveQueryUrl(driveId, q) + (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "");
    const res = await fetchFn(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) throw new Error(`Drive folder list failed: ${res.status} ${await res.text()}`);
    const body = (await res.json()) as { files: DriveFile[]; nextPageToken?: string };
    files.push(...body.files);
    pageToken = body.nextPageToken ?? "";
  } while (pageToken);
  return files;
}

/** The id of the folder named `name` at the root of the Shared Drive, created when missing. */
export async function findOrCreateDayFolder(opts: {
  accessToken: string;
  driveId: string;
  name: string;
  fetchFn?: FetchFn;
}): Promise<string> {
  const fetchFn = opts.fetchFn ?? fetch;
  if (!DAY_FOLDER.test(opts.name)) throw new Error(`Not a day folder name: ${opts.name}`);
  const existing = await listRootFolders(
    opts.accessToken,
    opts.driveId,
    ` and name = '${opts.name}'`,
    fetchFn,
  );
  if (existing.length > 0) return existing[0].id;

  const res = await fetchFn(
    "https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${opts.accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({ name: opts.name, mimeType: FOLDER_MIME, parents: [opts.driveId] }),
    },
  );
  if (!res.ok) throw new Error(`Drive folder create failed: ${res.status} ${await res.text()}`);
  return ((await res.json()) as DriveFile).id;
}
