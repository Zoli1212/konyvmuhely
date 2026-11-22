/**
 * Bulk publisher.
 *
 * Takes a catalogue definition, renders a cover for each title, uploads the
 * PDF and the cover to Vercel Blob, and writes the rows. Re-running it is
 * safe: a book is matched on its slug and updated rather than duplicated,
 * and a file is only re-uploaded when its bytes have changed.
 *
 * It talks to the *live* site rather than holding the Blob token itself. The
 * browser-upload route already issues scoped, short-lived tokens to an admin,
 * so signing in as one and reusing that route means this script needs no
 * secret beyond the admin password - and it exercises the same path a real
 * upload takes.
 *
 *   SITE_URL=https://konyvmuhely.vercel.app \
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... \
 *   DATABASE_URL=... \
 *   npx tsx scripts/publish-books.mts [--dry-run]
 */
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client.ts";
import { renderCover, type AccentName, type MarkName } from "./make-cover.mts";
import { CATALOGUE, type CatalogueEntry } from "./catalogue.mts";
import { BOOKLET_MAX_PAGES } from "../src/lib/book-kind.ts";
import { pdfPageCount } from "./pdf-pages.mts";
import { storeFile, storageDriver } from "../src/lib/storage.ts";

for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch {
    // Not present.
  }
}

const SITE = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const DRY_RUN = process.argv.includes("--dry-run");
const STATIC_COVER_DIR = path.join(process.cwd(), "public", "covers");
const COVER_DIR = path.join(process.cwd(), ".covers");

function need(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing ${name}`);
    process.exit(1);
  }
  return value;
}

// --- a cookie jar just large enough for the Auth.js handshake ---

const jar = new Map<string, string>();

function remember(response: Response): void {
  for (const raw of response.headers.getSetCookie()) {
    const [pair] = raw.split(";");
    const index = pair.indexOf("=");
    if (index > 0) jar.set(pair.slice(0, index).trim(), pair.slice(index + 1).trim());
  }
}

function cookieHeader(): string {
  return [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
}

/**
 * Signs in the way the browser does. Auth.js requires the CSRF token both as
 * a cookie and in the body, so the order here matters.
 */
async function signIn(email: string, password: string): Promise<void> {
  const csrfResponse = await fetch(`${SITE}/api/auth/csrf`);
  remember(csrfResponse);
  const { csrfToken } = (await csrfResponse.json()) as { csrfToken: string };

  const body = new URLSearchParams({
    csrfToken,
    email,
    password,
    callbackUrl: `${SITE}/hu/admin`,
    redirect: "false",
  });

  const signInResponse = await fetch(`${SITE}/api/auth/callback/credentials`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      cookie: cookieHeader(),
    },
    body,
    redirect: "manual",
  });
  remember(signInResponse);

  const session = await fetch(`${SITE}/api/auth/session`, {
    headers: { cookie: cookieHeader() },
  });
  const data = (await session.json()) as { user?: { email?: string; role?: string } };

  if (data.user?.role !== "ADMIN") {
    console.error(
      `Sign-in failed or the account is not an admin (got ${JSON.stringify(data)}).`,
    );
    process.exit(1);
  }
  console.log(`signed in as ${data.user.email} (${data.user.role})`);
}

// --- uploading ---

/**
 * Writes a book file to wherever the *live site* stores things.
 *
 * It asks the site to sign an upload and then PUTs the bytes straight to the
 * bucket. Two reasons it works this way rather than calling storeFile() here:
 *
 *  - the store is whatever the running app uses, so the script cannot write to
 *    one place while the site reads from another (that is what happened when
 *    Blob was suspended mid-migration);
 *  - and the script needs no storage credentials of its own, only an admin
 *    password. The keys stay on Vercel.
 *
 * It falls back to storeFile() when the credentials *are* present locally,
 * which is how local development and the one-shot migrations run.
 */
async function uploadFile(
  pathname: string,
  bytes: Buffer,
  visibility: "public" | "private",
  contentType: string,
): Promise<{ storage: "BLOB" | "LOCAL" | "R2"; url: string; pathname: string }> {
  if (storageDriver() === "r2") {
    const stored = await storeFile(pathname, bytes, { visibility, contentType });
    return { storage: stored.storage, url: stored.url, pathname: stored.pathname };
  }

  const signRes = await fetch(`${SITE}/api/admin/r2-upload`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: cookieHeader() },
    body: JSON.stringify({ pathname, contentType }),
  });
  if (!signRes.ok) {
    throw new Error(
      `could not sign an upload for ${pathname}: ${signRes.status} ${await signRes.text()}`,
    );
  }
  const { uploadUrl, pathname: key } = (await signRes.json()) as {
    uploadUrl: string;
    pathname: string;
  };

  const putRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "content-type": contentType },
    body: new Uint8Array(bytes),
  });
  if (!putRes.ok) {
    throw new Error(
      `upload of ${pathname} failed: ${putRes.status} ${await putRes.text()}`,
    );
  }

  // Mirrors what storeFile() returns for R2: a private bucket has no
  // browser-reachable URL, so public assets are addressed by our own route.
  return {
    storage: "R2",
    url: visibility === "public" ? `/api/assets/${key}` : "",
    pathname: key,
  };
}

function sha(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex").slice(0, 16);
}

// --- main ---

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: need("DATABASE_URL") }),
});

async function publish(entry: CatalogueEntry, index: number): Promise<void> {
  const pdf = await readFile(entry.file);
  const label = `${entry.slug} (${(pdf.byteLength / 1024 / 1024).toFixed(1)} MB)`;

  // These books get rebuilt after they are listed, and a rebuild changes
  // the length. The file is uploaded on every change, but the page count
  // and the prose that quotes it live in the catalogue by hand — so a
  // listing can end up advertising 83 pages for a 118-page book. Refuse
  // the book rather than publish a number that is not true.
  const actualPages = pdfPageCount(pdf);
  if (actualPages !== null && actualPages !== entry.pages) {
    throw new Error(
      `page count drift: the catalogue says ${entry.pages}, the file has ` +
        `${actualPages}. Update pages (and any mention of it in the blurb ` +
        `and description) in the catalogue entry.`,
    );
  }

  const cover = await renderCover({
    title: entry.coverTitle ?? entry.titleHu,
    subtitle: entry.coverSubtitle ?? entry.subtitleHu,
    author: entry.author,
    eyebrow: entry.series,
    accent: entry.accent as AccentName,
    mark: entry.mark as MarkName,
  });

  // Covers are served as static files from the repo, not from Blob: they
  // are 16 kB apiece and never change between builds, so paying a metered
  // authenticated read for each one is waste — and when the store's quota
  // ran out, every cover in the shop went dark at once.
  await mkdir(COVER_DIR, { recursive: true });
  await writeFile(path.join(COVER_DIR, `${entry.slug}.webp`), cover);
  await mkdir(STATIC_COVER_DIR, { recursive: true });
  await writeFile(path.join(STATIC_COVER_DIR, `${entry.slug}.webp`), cover);

  if (DRY_RUN) {
    console.log(`[dry-run] ${label} — cover written to .covers/${entry.slug}.webp`);
    return;
  }

  const existing = await prisma.book.findUnique({
    where: { slug: entry.slug },
    select: { id: true, files: { select: { id: true, sizeBytes: true } } },
  });

  // Only pay for an upload when there is something new to upload.
  const alreadyHasFile = existing?.files.some((f) => f.sizeBytes === pdf.byteLength);

  const pdfBlob = alreadyHasFile
    ? null
    : await uploadFile(
        `books/${entry.slug}/${entry.slug}-hu.pdf`,
        pdf,
        "private",
        "application/pdf",
      );

  const data = {
    slug: entry.slug,
    author: entry.author,
    titleHu: entry.titleHu,
    titleEn: entry.titleEn,
    subtitleHu: entry.subtitleHu,
    subtitleEn: entry.subtitleEn,
    blurbHu: entry.blurbHu,
    blurbEn: entry.blurbEn,
    descriptionHu: entry.descriptionHu,
    descriptionEn: entry.descriptionEn,
    priceMinor: entry.priceHuf * 100,
    currency: "huf",
    pageCount: entry.pages,
    published: true,
    featured: entry.featured ?? false,
    ageRestricted: entry.ageRestricted ?? false,
    category: entry.category ?? "BUDDHIST",
    sortIndex: index,
    coverUrl: `/covers/${entry.slug}.webp`,
    coverPathname: null,
    coverStorage: null,
  };

  const book = await prisma.book.upsert({
    where: { slug: entry.slug },
    update: data,
    create: data,
    select: { id: true },
  });

  if (pdfBlob) {
    await prisma.bookFile.upsert({
      where: {
        bookId_format_fileLocale: {
          bookId: book.id,
          format: "PDF",
          fileLocale: "HU",
        },
      },
      update: {
        storage: pdfBlob.storage,
        url: pdfBlob.url,
        pathname: pdfBlob.pathname,
        fileName: entry.downloadName,
        sizeBytes: pdf.byteLength,
      },
      create: {
        bookId: book.id,
        format: "PDF",
        fileLocale: "HU",
        storage: pdfBlob.storage,
        url: pdfBlob.url,
        pathname: pdfBlob.pathname,
        fileName: entry.downloadName,
        sizeBytes: pdf.byteLength,
      },
    });
  }

  // Further editions, if the entry lists any. Same skip-when-unchanged rule
  // as the main file: re-uploading 80 MB to fix a blurb helps nobody.
  for (const extra of entry.extraFiles ?? []) {
    const bytes = await readFile(extra.file);
    const slot = { format: extra.format, fileLocale: extra.locale };

    const stored = await prisma.bookFile.findUnique({
      where: { bookId_format_fileLocale: { bookId: book.id, ...slot } },
      select: { sizeBytes: true },
    });

    const extension = extra.format.toLowerCase();
    const blob =
      stored?.sizeBytes === bytes.byteLength
        ? null
        : await uploadFile(
            `books/${entry.slug}/${entry.slug}-${extra.locale.toLowerCase()}.${extension}`,
            bytes,
            "private",
            extra.contentType,
          );

    if (!blob) {
      console.log(`  ${extra.format} ${extra.locale}: unchanged`);
      continue;
    }

    const fileData = {
      storage: blob.storage,
      url: blob.url,
      pathname: blob.pathname,
      fileName: extra.downloadName,
      sizeBytes: bytes.byteLength,
    };

    await prisma.bookFile.upsert({
      where: { bookId_format_fileLocale: { bookId: book.id, ...slot } },
      update: fileData,
      create: { bookId: book.id, ...slot, ...fileData },
    });

    console.log(
      `  ${extra.format} ${extra.locale}: ${(bytes.byteLength / 1024 / 1024).toFixed(1)} MB uploaded`,
    );
  }

  console.log(
    `published ${label}${pdfBlob ? "" : " (file unchanged, cover refreshed)"}`,
  );
}

/**
 * Storefront order: every long volume before every booklet, keeping the
 * catalogue's own order within each group.
 *
 * Done here rather than by arranging the catalogue modules, because the
 * two kinds are not cleanly separated by module - the yogic series is
 * booklets except for one long volume, and that one would otherwise land
 * at the end of its shelf, behind titles a fifth of its length.
 */
function storefrontOrder(entries: CatalogueEntry[]): CatalogueEntry[] {
  const booklet = (e: CatalogueEntry) => e.pages <= BOOKLET_MAX_PAGES;
  return [...entries.filter((e) => !booklet(e)), ...entries.filter(booklet)];
}

async function main(): Promise<void> {
  // Signing in only buys one thing: the right to have an upload signed by the
  // live site (see uploadFile). With storage credentials present locally there
  // is nothing to ask the site for, so an admin password is not required
  // either — which keeps the set of secrets this script needs to a minimum.
  if (!DRY_RUN && storageDriver() !== "r2") {
    await signIn(need("ADMIN_EMAIL"), need("ADMIN_PASSWORD"));
  }

  for (const [index, entry] of storefrontOrder(CATALOGUE).entries()) {
    try {
      await publish(entry, index);
    } catch (error) {
      console.error(
        `FAILED ${entry.slug}:`,
        error instanceof Error ? error.message : error,
      );
    }
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
