/**
 * @jest-environment node
 */
import { createVerify, generateKeyPairSync } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServiceAccountJwt, getAccessToken, uploadToSharedDrive } from "./googleDrive";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const key = {
  client_email: "backup@example.iam.gserviceaccount.com",
  private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
};

const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString());

describe("createServiceAccountJwt", () => {
  it("signs RS256 claims for the Drive scope that expire after an hour", () => {
    const jwt = createServiceAccountJwt(key, 1_000);
    const [header, claims, signature] = jwt.split(".");

    expect(decode(header)).toEqual({ alg: "RS256", typ: "JWT" });
    expect(decode(claims)).toEqual({
      iss: key.client_email,
      scope: "https://www.googleapis.com/auth/drive",
      aud: "https://oauth2.googleapis.com/token",
      iat: 1_000,
      exp: 4_600,
    });
    const verifier = createVerify("RSA-SHA256");
    verifier.update(`${header}.${claims}`);
    expect(verifier.verify(publicKey, Buffer.from(signature, "base64url"))).toBe(true);
  });
});

describe("getAccessToken", () => {
  it("trades the JWT for a token", async () => {
    const fetchFn = jest.fn(async () => Response.json({ access_token: "tok" }));
    expect(await getAccessToken(key, fetchFn as typeof fetch, 1_000)).toBe("tok");
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://oauth2.googleapis.com/token");
    expect(String(init.body)).toContain(
      "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer",
    );
  });

  it("throws on a refused key", async () => {
    const fetchFn = jest.fn(async () => new Response("invalid_grant", { status: 400 }));
    await expect(getAccessToken(key, fetchFn as typeof fetch)).rejects.toThrow("400");
  });
});

describe("uploadToSharedDrive", () => {
  const file = join(mkdtempSync(join(tmpdir(), "drive-test-")), "backup.bundle");
  writeFileSync(file, "bundle-bytes-15");

  function driveFetch(storedSize: string) {
    const sent: string[] = [];
    const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        return new Response(null, {
          status: 200,
          headers: { location: "https://upload.example/session" },
        });
      }
      sent.push(await new Response(init?.body).text());
      return Response.json({ id: "file1", name: "backup.bundle", size: storedSize });
    });
    return Object.assign(fetchFn, { sent });
  }

  it("puts the file in the Shared Drive and streams the bytes", async () => {
    const fetchFn = driveFetch("15");
    const result = await uploadToSharedDrive({
      accessToken: "tok",
      driveId: "DRIVE",
      filePath: file,
      name: "backup.bundle",
      fetchFn: fetchFn as unknown as typeof fetch,
    });
    expect(result).toEqual({ id: "file1", name: "backup.bundle", size: 15 });

    const [startUrl, startInit] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(startUrl).toContain("supportsAllDrives=true");
    expect(JSON.parse(String(startInit.body))).toEqual({ name: "backup.bundle", parents: ["DRIVE"] });
    const [putUrl] = fetchFn.mock.calls[1] as unknown as [string];
    expect(putUrl).toBe("https://upload.example/session");
    expect(fetchFn.sent).toEqual(["bundle-bytes-15"]);
  });

  it("fails when Drive stored a different size", async () => {
    await expect(
      uploadToSharedDrive({
        accessToken: "tok",
        driveId: "DRIVE",
        filePath: file,
        name: "backup.bundle",
        fetchFn: driveFetch("3") as unknown as typeof fetch,
      }),
    ).rejects.toThrow("expected 15");
  });
});
