// Free Supabase projects have no backups, so make one yourself:
//   pnpm backup                  saves the database and photos, encrypted
//   pnpm backup open <file>      unpacks one into backups/open
// Backs up the local database, or a hosted project when BACKUP_DB_URL (its
// connection string), BACKUP_SUPABASE_URL and BACKUP_SERVICE_ROLE_KEY are set.
// BACKUP_PASSWORD encrypts the file: without it a backup can't be opened again.
// Selfies are left out on purpose: they are deleted once staff decide.
import { spawnSync } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, mkdtemp, open, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";

nextEnv.loadEnvConfig(process.cwd(), true, { info() {}, error: console.error });

const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const env = process.env;
const password = env.BACKUP_PASSWORD ?? "";
if (password.length < 12) fail("Set BACKUP_PASSWORD (12 characters or more) in .env.local first.");
const keyFor = (salt) => scryptSync(password, salt, 32);
const run = (command, args) => {
  const { status, stderr } = spawnSync(command, args, { encoding: "utf8", shell: false });
  // The command itself isn't shown: it can hold the database password
  if (status !== 0) throw new Error(stderr?.replace(/postgres(ql)?:\/\/\S+/g, "[url]").slice(-500));
};
// Windows' own tar: Git's would read "C:" as another computer
const TAR = process.platform === "win32" ? `${env.SystemRoot}\\System32\\tar.exe` : "tar";

// File: 16 bytes salt, 12 bytes nonce, 16 bytes tag, then the encrypted archive
const HEAD = 44;

async function backup() {
  const hosted = env.BACKUP_DB_URL;
  if (hosted && !(env.BACKUP_SUPABASE_URL && env.BACKUP_SERVICE_ROLE_KEY)) {
    fail("Set BACKUP_SUPABASE_URL and BACKUP_SERVICE_ROLE_KEY too, for the photos.");
  }
  await mkdir("backups", { recursive: true });
  const work = await mkdtemp(path.resolve("backups", "work-"));
  try {
    const from = hosted ? ["--db-url", hosted] : ["--local"];
    const cli = "node_modules/supabase/dist/supabase.js";
    const dump = (file, ...args) =>
      run(process.execPath, [cli, "db", "dump", ...from, ...args, "-f", path.join(work, file)]);
    dump("schema.sql");
    dump("data.sql", "--data-only", "--use-copy");

    const db = createClient(
      hosted ? env.BACKUP_SUPABASE_URL : env.NEXT_PUBLIC_SUPABASE_URL,
      hosted ? env.BACKUP_SERVICE_ROLE_KEY : env.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { persistSession: false } },
    );
    const paths = [];
    for (let at = 0; ; at += 1000) {
      const { data, error } = await db
        .from("photos")
        .select("storage_path")
        .order("id")
        .range(at, at + 999);
      if (error) throw new Error(`Listing photos failed (${error.code})`);
      paths.push(...data.map((p) => p.storage_path));
      if (data.length < 1000) break;
    }
    let missing = 0;
    const save = async (photo) => {
      const { data, error } = await db.storage.from("photos").download(photo);
      if (error) return void missing++; // removed while we were copying
      const file = path.join(work, "photos", photo);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, Buffer.from(await data.arrayBuffer()));
    };
    for (let i = 0; i < paths.length; i += 8) await Promise.all(paths.slice(i, i + 8).map(save));

    const archive = path.join(work, "backup.tgz");
    const parts = ["schema.sql", "data.sql", ...(paths.length > missing ? ["photos"] : [])];
    run(TAR, ["-czf", archive, "-C", work, ...parts]);
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    const file = path.join("backups", `nginyo-${hosted ? "hosted" : "local"}-${stamp}.backup`);
    const [salt, nonce] = [randomBytes(16), randomBytes(12)];
    const cipher = createCipheriv("aes-256-gcm", keyFor(salt), nonce);
    const out = createWriteStream(file);
    out.write(Buffer.concat([salt, nonce, Buffer.alloc(16)]));
    await pipeline(createReadStream(archive), cipher, out);
    const handle = await open(file, "r+");
    await handle.write(cipher.getAuthTag(), 0, 16, 28);
    await handle.close();
    const size = ((await stat(file)).size / 1024 / 1024).toFixed(1);
    console.log(`Saved ${file} (${size} MB, ${paths.length - missing} photos, ${missing} missing)`);
    console.log("Copy it somewhere other than this computer, and keep the password apart from it.");
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

async function unpack(file) {
  const handle = await open(file, "r");
  const head = Buffer.alloc(HEAD);
  await handle.read(head, 0, HEAD, 0);
  await handle.close();
  const decipher = createDecipheriv(
    "aes-256-gcm",
    keyFor(head.subarray(0, 16)),
    head.subarray(16, 28),
  );
  decipher.setAuthTag(head.subarray(28, 44));
  await rm("backups/open", { recursive: true, force: true });
  await mkdir("backups/open", { recursive: true });
  const archive = path.resolve("backups/open/backup.tgz");
  await pipeline(
    createReadStream(file, { start: HEAD }),
    decipher,
    createWriteStream(archive),
  ).catch(async () => {
    await rm("backups/open", { recursive: true, force: true });
    fail("That file can't be opened: the password is wrong or the file is damaged.");
  });
  run(TAR, ["-xzf", archive, "-C", path.resolve("backups/open")]);
  await rm(archive);
  console.log("Unpacked into backups/open. It holds personal data: delete it when you're done.");
}

const [, , command, file] = process.argv;
if (command === "open") await (file ? unpack(file) : fail("Which file? pnpm backup open <file>"));
else await backup();
