/* ------------------------------------------------------------------ */
/* Internet Archive: free, public-domain feature films                */
/* Server only. No API key is needed.                                 */
/* ------------------------------------------------------------------ */

const SEARCH_URL = "https://archive.org/advancedsearch.php";
const METADATA_URL = "https://archive.org/metadata";
const ITEM_URL = "https://archive.org/details";
const DOWNLOAD_URL = "https://archive.org/download";
const THUMB_URL = "https://archive.org/services/img";

/* Collections that hold feature-length films the Archive streams for free. */
const COLLECTIONS = ["feature_films", "film_noir"];

const FIELDS = [
  "identifier",
  "title",
  "year",
  "description",
  "downloads",
  "licenseurl",
  "creator",
  "subject",
];

/* Keep the public catalogue free of exploitation and adult uploads. */
const BLOCKED =
  /\b(sex|naked|nudist|nudism|molester|erotic|porn|porno|reefer|striptease)\b/i;

const REVALIDATE = 3600;

/* ------------------------------------------------------------------ */
/* Text helpers                                                       */
/* ------------------------------------------------------------------ */

function textOf(value) {
  if (!value) return "";
  if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join(" ");

  return String(value);
}

export function plainText(value) {
  return textOf(value)
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function trimTo(value, length) {
  const text = plainText(value);

  if (text.length <= length) return text;

  return `${text.slice(0, length).replace(/\s+\S*$/, "")}…`;
}

function yearOf(value) {
  const match = String(value || "").match(/\d{4}/);

  return match ? Number(match[0]) : null;
}

/* Remove Lucene syntax so a visitor cannot build an expensive query. */
function sanitiseQuery(value) {
  return String(value || "")
    .replace(/[\\":()[\]{}^~*?!|&+/=-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

/* ------------------------------------------------------------------ */
/* Search                                                             */
/* ------------------------------------------------------------------ */

function toCard(doc) {
  if (!doc?.identifier) return null;

  const title = plainText(doc.title) || doc.identifier;
  const subject = plainText(doc.subject);

  if (BLOCKED.test(title) || BLOCKED.test(subject)) return null;

  return {
    identifier: doc.identifier,
    title,
    year: yearOf(doc.year),
    description: trimTo(doc.description, 260),
    downloads: Number(doc.downloads) || 0,
    creator: plainText(doc.creator),
    poster: `${THUMB_URL}/${encodeURIComponent(doc.identifier)}`,
    href: `/watch/${encodeURIComponent(doc.identifier)}`,
  };
}

export async function searchArchive({ query = "", page = 1, rows = 24 } = {}) {
  const parts = [
    `collection:(${COLLECTIONS.join(" OR ")})`,
    "mediatype:movies",
  ];
  const clean = sanitiseQuery(query);

  if (clean) parts.push(`title:(${clean})`);

  const params = new URLSearchParams();
  params.set("q", parts.join(" AND "));
  FIELDS.forEach((field) => params.append("fl[]", field));
  params.append("sort[]", "downloads desc");
  params.set("rows", String(rows));
  params.set("page", String(Math.max(1, page)));
  params.set("output", "json");

  const response = await fetch(`${SEARCH_URL}?${params.toString()}`, {
    next: { revalidate: REVALIDATE },
  });

  if (!response.ok) {
    throw new Error(`Archive search failed: ${response.status}`);
  }

  const data = await response.json();
  const docs = data.response?.docs || [];
  const found = Number(data.response?.numFound) || 0;

  /* The Archive only serves sorted pages up to 10,000 results. */
  const totalPages = Math.min(Math.max(Math.ceil(found / rows), 1), 40);

  return {
    items: docs.map(toCard).filter(Boolean),
    page: Math.max(1, page),
    totalPages,
    total: found,
  };
}

/* ------------------------------------------------------------------ */
/* One item                                                           */
/* ------------------------------------------------------------------ */

const VIDEO_EXTENSIONS = [".mp4", ".webm", ".ogv"];

function isVideoFile(file) {
  const name = String(file?.name || "").toLowerCase();

  if (!name) return false;
  if (!VIDEO_EXTENSIONS.some((extension) => name.endsWith(extension))) {
    return false;
  }

  return !/(^|\/)(thumbs|__ia_thumb|_sample|sample)/.test(name);
}

function fileSize(file) {
  return Number(file?.size) || 0;
}

/* Prefer a plain MP4, then the largest one: that is usually the best encode. */
function pickVideoFile(files = []) {
  const videos = files.filter(isVideoFile);

  if (videos.length === 0) return null;

  const mp4 = videos.filter((file) => file.name.toLowerCase().endsWith(".mp4"));
  const pool = mp4.length > 0 ? mp4 : videos;

  return pool.sort((a, b) => fileSize(b) - fileSize(a))[0];
}

function downloadUrl(identifier, name) {
  const encoded = String(name)
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");

  return `${DOWNLOAD_URL}/${encodeURIComponent(identifier)}/${encoded}`;
}

function runtimeLabel(runtime) {
  const text = String(runtime || "");
  const parts = text.split(":").map(Number);

  if (parts.length === 2 && parts.every(Number.isFinite)) {
    return `${parts[0]} min`;
  }

  if (parts.length === 3 && parts.every(Number.isFinite)) {
    return `${parts[0]}h ${parts[1]}m`;
  }

  return "";
}

export async function getArchiveItem(identifier) {
  if (!identifier || !/^[A-Za-z0-9._-]+$/.test(identifier)) return null;

  const response = await fetch(
    `${METADATA_URL}/${encodeURIComponent(identifier)}`,
    { next: { revalidate: REVALIDATE } }
  );

  if (!response.ok) return null;

  const data = await response.json();

  /* Removed, blocked or copyright-flagged items come back as "dark". */
  if (data.is_dark) return null;

  const meta = data.metadata || {};

  if (!meta.identifier) return null;

  const file = pickVideoFile(data.files || []);

  if (!file) return null;

  const title = plainText(meta.title) || meta.identifier;

  return {
    identifier: meta.identifier,
    title,
    year: yearOf(meta.date || meta.year || meta.publicdate),
    creator: plainText(meta.creator),
    description: plainText(meta.description),
    runtime: runtimeLabel(meta.runtime),
    licenseUrl: plainText(meta.licenseurl),
    copyrightStatus: plainText(
      meta["possible-copyright-status"] || meta.rights || meta.copyright
    ),
    collection: Array.isArray(meta.collection)
      ? meta.collection
      : [meta.collection].filter(Boolean),
    poster: `${THUMB_URL}/${encodeURIComponent(meta.identifier)}`,
    videoUrl: downloadUrl(meta.identifier, file.name),
    fileName: file.name,
    fileSize: fileSize(file),
    itemUrl: `${ITEM_URL}/${encodeURIComponent(meta.identifier)}`,
  };
}

/* ------------------------------------------------------------------ */
/* A free, cleared copy of a catalogue film                           */
/* ------------------------------------------------------------------ */

/* Only a film with a free licence may be played on a details page. */
const CLEARED_LICENSE =
  /(publicdomain|public_domain|creativecommons|creative-commons)/i;
const CLEARED_RIGHTS =
  /(public domain|not in copyright|no known copyright|no copyright)/i;

function normaliseName(value = "") {
  return plainText(value)
    .toLowerCase()
    .replace(/\s*\(\d{4}\)\s*/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function hasClearedRights(item) {
  if (!item) return false;
  if (CLEARED_LICENSE.test(item.licenseUrl || "")) return true;
  if (CLEARED_RIGHTS.test(item.copyrightStatus || "")) return true;

  return (item.collection || []).some((name) =>
    /publicdomain|public_domain/i.test(name)
  );
}

/* Find the same film on the Internet Archive, but only when the Archive
   states a public-domain or Creative Commons licence for it. */
export async function findFreeCopy({ title, year } = {}) {
  const wanted = normaliseName(title);

  if (!wanted) return null;

  const words = sanitiseQuery(title).split(" ").filter(Boolean);

  if (words.length === 0) return null;

  const params = new URLSearchParams();
  params.set(
    "q",
    `collection:(${COLLECTIONS.join(" OR ")}) AND mediatype:movies AND title:("${words.join(" ")}")`
  );
  FIELDS.forEach((field) => params.append("fl[]", field));
  params.append("sort[]", "downloads desc");
  params.set("rows", "8");
  params.set("output", "json");

  const response = await fetch(`${SEARCH_URL}?${params.toString()}`, {
    next: { revalidate: REVALIDATE },
  });

  if (!response.ok) {
    throw new Error(`Archive search failed: ${response.status}`);
  }

  const data = await response.json();
  const wantedYear = Number(year) || null;
  const docs = (data.response?.docs || []).filter(
    (doc) => doc?.identifier && !BLOCKED.test(plainText(doc.title))
  );

  for (const doc of docs.slice(0, 4)) {
    const name = normaliseName(doc.title);

    if (!name) continue;

    const sameName =
      name === wanted ||
      name.startsWith(`${wanted} `) ||
      wanted.startsWith(`${name} `);

    if (!sameName) continue;

    const docYear = yearOf(doc.year);

    if (wantedYear && docYear && Math.abs(docYear - wantedYear) > 1) continue;

    let item = null;

    try {
      item = await getArchiveItem(doc.identifier);
    } catch {
      item = null;
    }

    if (!item) continue;
    if (wantedYear && item.year && Math.abs(item.year - wantedYear) > 1) {
      continue;
    }
    /* Skip uploads split into parts: one part is not the whole film. */
    if (/\b\d+\s*of\s*\d+\b/i.test(item.fileName || "")) continue;
    if (!hasClearedRights(item)) continue;

    return item;
  }

  return null;
}
