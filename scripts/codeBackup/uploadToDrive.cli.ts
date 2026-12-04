/**
 * Upload backup files into one day's folder of the backup Google Shared Drive.
 *
 * Run with plain `node` (no npm ci): node scripts/codeBackup/uploadToDrive.cli.ts <file>...
 * Each file keeps its own name. The folder (BACKUP_FOLDER, YYYY-MM-DD) is created when missing.
 * Env: GOOGLE_BACKUP_SA_KEY (the service account's JSON key), BACKUP_DRIVE_ID, BACKUP_FOLDER
 */
import { basename } from "node:path";
import {
  findOrCreateDayFolder,
  getAccessToken,
  uploadToSharedDrive,
} from "./googleDrive.ts";

const rawKey = process.env.GOOGLE_BACKUP_SA_KEY;
const driveId = process.env.BACKUP_DRIVE_ID;
const folder = process.env.BACKUP_FOLDER;
const files = process.argv.slice(2);

if (!rawKey || !driveId || !folder || files.length === 0) {
  console.error(
    "Usage: GOOGLE_BACKUP_SA_KEY=… BACKUP_DRIVE_ID=… BACKUP_FOLDER=YYYY-MM-DD node uploadToDrive.cli.ts <file>...",
  );
  process.exit(2);
}

const accessToken = await getAccessToken(JSON.parse(rawKey));
const parentId = await findOrCreateDayFolder({ accessToken, driveId, name: folder });
for (const filePath of files) {
  const uploaded = await uploadToSharedDrive({
    accessToken,
    parentId,
    filePath,
    name: basename(filePath),
  });
  console.log(
    `Uploaded ${folder}/${uploaded.name}: ${(uploaded.size / 1e6).toFixed(1)} MB (Drive id ${uploaded.id}).`,
  );
}
