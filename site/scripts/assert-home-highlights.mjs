/**
 * Home Destaques — independent banners vs catalog regression (Modelo A).
 *
 * Full fingerprint of BOTH slots before/after catalog mutations.
 * Structural search for leftover listing coupling in Destaques-active code.
 *
 * Run: npm run test:home-highlights
 */
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  LOCAL_API,
  HOME_HIGHLIGHTS_TITLE,
  HOME_HIGHLIGHTS_SLUG_PREFIX,
  loadDotEnvLocal,
  readStatusValue,
  assertLocalOnly,
  assertExpectedDbContainer,
  preCleanSuiteLeftovers,
  privilegedTeardownTracked,
  assertSuiteFullyClean,
  psqlExec,
} from "./local-supabase-privileged.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const uploadListingMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-photo-upload.ts")).href
);
const { uploadListingPhoto } = uploadListingMod;

const publishMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/listing-publication.ts")).href
);
const { publishListingWithMediaGate } = publishMod;

const highlightMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/home-highlight-upload.ts")).href
);
const { uploadHomeHighlightImage, removeHomeHighlightImage, swapHomeHighlightBanners, uploadHomeHighlightImageFromFormData } = highlightMod;

const heroActivityMod = await import(
  pathToFileURL(path.join(root, "src/lib/admin/hero-activity.ts")).href
);
const { recordHeroSlotActivity, HERO_SLOT_ACTIVITY_OPS, heroSlotActivityLabel } =
  heroActivityMod;

const highlightContractMod = await import(
  pathToFileURL(path.join(root, "src/lib/media/home-highlight-contract.ts")).href
);
const { hasValidHomeHighlightDimensions, HOME_HIGHLIGHT_MAX_BYTES, HOME_HIGHLIGHT_IMAGE_MESSAGES } = highlightContractMod;

const resolveMod = await import(
  pathToFileURL(path.join(root, "src/lib/listings/home-highlight-image.ts")).href
);
const {
  resolveHomeHighlightImage,
  isHomeHighlightBannerComplete,
} = resolveMod;

const ctaMod = await import(
  pathToFileURL(path.join(root, "src/lib/listings/home-highlight-cta-url.ts")).href
);
const { normalizeHeroCtaUrl } = ctaMod;

const scheduleMod = await import(
  pathToFileURL(path.join(root, "src/lib/listings/home-highlight-schedule.ts")).href
);
const {
  isWithinHeroSchedule,
  isHomeHighlightBannerOnAir,
  resolveHeroScheduleStatus,
  fromHeroDatetimeLocalValue,
  toHeroDatetimeLocalValue,
  fromHeroDateAndTimeParts,
  toHeroDateAndTimeParts,
  heroScheduleStatusLabel,
} = scheduleMod;

const mapMod = await import(
  pathToFileURL(path.join(root, "src/lib/listings/home-hero-map.ts")).href
);
const { mapHeroSlotRowToSlide, buildHeroPlaceholderSlide } = mapMod;

const heroSrc = await readFile(
  path.join(root, "src/lib/listings/home-hero.ts"),
  "utf8",
);
const carouselSrc = await readFile(
  path.join(root, "src/components/home/hero-listing-carousel.tsx"),
  "utf8",
);
const heroActionsSrc = await readFile(
  path.join(root, "src/app/admin/hero-actions.ts"),
  "utf8",
);
const highlightImageSrc = await readFile(
  path.join(root, "src/lib/listings/home-highlight-image.ts"),
  "utf8",
);
const highlightUploadSrc = await readFile(
  path.join(root, "src/lib/media/home-highlight-upload.ts"),
  "utf8",
);

let passed = 0;
function pass(name) {
  passed += 1;
  console.log(`PASS ${name}`);
}

function u16be(n) {
  return [(n >> 8) & 0xff, n & 0xff];
}

function makeJpeg(width = 400, height = 300) {
  return Uint8Array.from([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x0b, 0x08, ...u16be(height), ...u16be(width),
    0x01, 0x01, 0x11, 0x00, 0xff, 0xd9,
  ]);
}

function listingJpegFile(name = "photo.jpg") {
  return new File([makeJpeg(400, 300)], name, { type: "image/jpeg" });
}

function highlightJpegFile(name = "banner.jpg") {
  return new File([makeJpeg(1280, 720)], name, { type: "image/jpeg" });
}

async function signIn(url, anonKey, email, password) {
  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (error || !data.session) {
    throw new Error(`sign-in failed for role fixture (${email.split("@")[0]})`);
  }
  return client;
}

async function createCompleteDraft(client, slug, title = HOME_HIGHLIGHTS_TITLE) {
  const { data, error } = await client
    .from("listings")
    .insert({
      listing_type: "machine",
      title,
      slug,
      description: "Home highlights independence regression draft.",
      city: "Oeiras",
      state: "PI",
      publication_status: "draft",
      is_price_on_request: true,
      category_id: "11111111-1111-1111-1111-111111111101",
    })
    .select("id, version")
    .single();
  if (error || !data) throw new Error(error?.message ?? "listing insert failed");

  const { error: detailsError } = await client.from("machine_details").insert({
    listing_id: data.id,
    brand_id: "22222222-2222-2222-2222-222222222201",
    model: "Independence",
    year: 2024,
    traction: "4x4",
    condition: "used",
  });
  if (detailsError) throw new Error(detailsError.message);
  return data;
}

/** Integral fingerprint of both fixed slots (Modelo A — no listing_id/image_id). */
function readBothBannersFingerprint() {
  const { stdout } = psqlExec(
    `SELECT string_agg(
       slot::text
       || '|' || coalesce(title, '')
       || '|' || coalesce(eyebrow, '')
       || '|' || coalesce(body, '')
       || '|' || coalesce(price_label, '')
       || '|' || layout::text
       || '|' || is_active::text
       || '|' || coalesce(highlight_storage_path, '')
       || '|' || coalesce(highlight_alt_text, '')
       || '|' || coalesce(starts_at::text, '')
       || '|' || coalesce(ends_at::text, '')
       || '|' || cta_enabled::text
       || '|' || coalesce(cta_kind::text, '')
       || '|' || coalesce(cta_url, '')
       || '|' || coalesce(cta_label, '')
       || '|' || coalesce(updated_at::text, '')
       || '|' || coalesce(created_at::text, ''),
       E'\\n' ORDER BY slot
     )
     FROM public.home_hero_slots WHERE slot IN (1, 2);`,
    { tuplesOnly: true },
  );
  return String(stdout ?? "").trim();
}

function assertBannersUnchanged(before, label) {
  const after = readBothBannersFingerprint();
  assert.equal(
    after,
    before,
    `${label}: banner fingerprint changed\nBEFORE:\n${before}\nAFTER:\n${after}`,
  );
}

async function collectDestaquesSources() {
  const files = [
    "src/lib/listings/home-hero.ts",
    "src/lib/listings/home-hero-map.ts",
    "src/lib/listings/home-hero-types.ts",
    "src/lib/listings/home-highlight-image.ts",
    "src/lib/listings/home-highlight-schedule.ts",
    "src/lib/listings/home-highlight-cta-url.ts",
    "src/lib/media/home-highlight-upload.ts",
    "src/lib/media/home-highlight-contract.ts",
    "src/lib/storage/home-highlight-signed-url.ts",
    "src/app/admin/hero-actions.ts",
    "src/components/admin/hero-selection-preview.tsx",
    "src/components/home/hero-listing-carousel.tsx",
  ];
  const out = [];
  for (const rel of files) {
    const abs = path.join(root, rel);
    try {
      out.push({ rel, src: await readFile(abs, "utf8") });
    } catch {
      // optional path
    }
  }
  // Admin destaques page if present
  try {
    const adminDir = path.join(root, "src/app/admin");
    const entries = await readdir(adminDir, { withFileTypes: true });
    for (const e of entries) {
      if (e.isDirectory() && /destaque/i.test(e.name)) {
        const page = path.join(adminDir, e.name, "page.tsx");
        try {
          out.push({
            rel: path.relative(root, page).replace(/\\/g, "/"),
            src: await readFile(page, "utf8"),
          });
        } catch {
          /* skip */
        }
      }
    }
  } catch {
    /* skip */
  }
  return out;
}

async function structuralRegressionSearch() {
  const patterns = [
    { name: "listing_id", re: /\blisting_id\b/ },
    { name: "listingId", re: /\blistingId\b/ },
    { name: "listing_photos", re: /\blisting_photos\b/ },
    { name: "image_id", re: /\bimage_id\b/ },
    { name: "primaryPhoto", re: /\bprimaryPhoto\b/ },
    { name: "getRecentListings", re: /\bgetRecentListings\b/ },
    { name: "getFeaturedListings", re: /\bgetFeaturedListings\b/ },
    { name: "fetchRecentListings", re: /\bfetchRecentListings\b/ },
    { name: "resolveListingImage", re: /\bresolveListingImage\b/ },
    { name: "featured selection", re: /\.eq\(\s*["']is_featured["']/ },
  ];

  /** @type {{ file: string, pattern: string, line: string, class: string }[]} */
  const hits = [];
  const sources = await collectDestaquesSources();
  for (const { rel, src } of sources) {
    const lines = src.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const p of patterns) {
        if (!p.re.test(line)) continue;
        const isComment =
          /^\s*(\/\/|\*|\/\*)/.test(line) ||
          /NEVER|never|not |não |Modelo A|independent|deprecated|LEGACY/i.test(
            line,
          );
        const classification = isComment
          ? "OK_COMMENT"
          : "FUNCTIONAL_COUPLING";
        hits.push({
          file: rel,
          pattern: p.name,
          line: `${i + 1}: ${line.trim()}`,
          class: classification,
        });
      }
    }
  }

  const bad = hits.filter((h) => h.class === "FUNCTIONAL_COUPLING");
  if (bad.length) {
    console.error("Structural coupling hits:");
    for (const h of bad) {
      console.error(`  [${h.pattern}] ${h.file} — ${h.line}`);
    }
  }
  assert.equal(
    bad.length,
    0,
    `Destaques-active code has functional listing coupling (${bad.length})`,
  );

  // Allowed dead-type mention of "listing" image source must never be chosen.
  assert.doesNotMatch(highlightImageSrc, /imageSource:\s*["']listing["']/);
  assert.doesNotMatch(heroSrc, /from\(["']listings["']\)/);
  assert.doesNotMatch(
    heroSrc
      .split(/\r?\n/)
      .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
      .join("\n"),
    /\blisting_photos\b/,
  );
  assert.doesNotMatch(
    heroActionsSrc
      .split(/\r?\n/)
      .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
      .join("\n"),
    /\blisting_photos\b|from\(["']listings["']\)/,
  );
  assert.doesNotMatch(
    highlightUploadSrc
      .split(/\r?\n/)
      .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
      .join("\n"),
    /\.from\(\s*["']listing_photos["']|\blisting-images\b/,
  );
  assert.match(heroSrc, /company_whatsapp|getCompanyWhatsAppDigits/);
  assert.match(carouselSrc, /cube-faces|flipFace|data-hero-mode/);
  assert.doesNotMatch(carouselSrc, /\.\.\.slides,\s*slides\[0\]/);

  // CTA URL sanitizer
  assert.equal(normalizeHeroCtaUrl("javascript:alert(1)").ok, false);
  assert.equal(normalizeHeroCtaUrl("data:text/html,x").ok, false);
  assert.equal(normalizeHeroCtaUrl("/contato").ok, true);
  assert.equal(normalizeHeroCtaUrl("https://example.com/x").ok, true);
  assert.equal(hasValidHomeHighlightDimensions(640, 360), true);
  assert.equal(hasValidHomeHighlightDimensions(1280, 720), true);
  assert.equal(hasValidHomeHighlightDimensions(1080, 1920), true);
  assert.equal(hasValidHomeHighlightDimensions(800, 800), true);
  assert.equal(hasValidHomeHighlightDimensions(639, 360), false);
  assert.equal(hasValidHomeHighlightDimensions(640, 359), false);

  assert.equal(
    isHomeHighlightBannerComplete({
      isActive: true,
      title: "X",
      highlightStoragePath: "1/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg",
    }),
    true,
  );
  assert.equal(
    isHomeHighlightBannerComplete({
      isActive: true,
      title: "X",
      highlightStoragePath: null,
    }),
    false,
  );
  const pure = resolveHomeHighlightImage({
    segment: "rural",
    signedHighlightUrl: null,
  });
  assert.equal(pure.imageSource, "placeholder");
  assert.match(pure.imageUrl, /^\/images\/hero\//);

  // Schema: columns listing_id / image_id must be gone after 191000.
  const cols = psqlExec(
    `SELECT string_agg(column_name, ',' ORDER BY column_name)
     FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'home_hero_slots'
       AND column_name IN ('listing_id', 'image_id');`,
    { tuplesOnly: true },
  ).stdout.trim();
  assert.equal(cols, "", `legacy columns still present: ${cols}`);

  assert.match(carouselSrc, /slide\.eyebrow/);
  assert.match(carouselSrc, /slide\.body/);
  assert.match(carouselSrc, /slide\.price/);
  assert.match(carouselSrc, /slide\.ctaEnabled && slide\.href && slide\.ctaLabel/);
  assert.match(heroActionsSrc, /eyebrow/);
  assert.match(heroActionsSrc, /price_label/);
  assert.match(heroActionsSrc, /cta_label/);

  pass("structural independence + regression search + CTA sanitizer");
  return hits.filter((h) => h.class === "OK_COMMENT").length;
}

/** Field continuity: incomplete must not leak draft texts/layout; complete must keep all fields. */
function assertPublicFieldContinuity() {
  const draftRow = {
    slot: 1,
    is_active: false,
    layout: "center_content",
    eyebrow: "TESTE CHAMADA 123",
    title: "TESTE TITULO 123",
    body: "TESTE COMPLEMENTO 123",
    price_label: "R$ 123.456",
    cta_enabled: true,
    cta_label: "TESTE BOTAO 123",
    cta_kind: "url",
    cta_url: "/contato",
    highlight_storage_path: null,
    highlight_alt_text: null,
    starts_at: null,
    ends_at: null,
  };

  const incompletePublic = mapHeroSlotRowToSlide({
    row: draftRow,
    signedHighlightUrl: null,
    companyWhatsAppDigits: "5586981000000",
    asAdmin: false,
  });
  assert.equal(incompletePublic.isComplete, false);
  assert.equal(incompletePublic.isOnAir, false);
  assert.equal(incompletePublic.title, "");
  assert.equal(incompletePublic.imageSource, "placeholder");
  assert.equal(incompletePublic.eyebrow, undefined);
  assert.equal(incompletePublic.body, undefined);
  assert.equal(incompletePublic.price, undefined);
  assert.equal(incompletePublic.ctaEnabled, false);
  assert.equal(incompletePublic.href, null);
  // Incomplete must NOT leak draft layout (was the confusing partial-success UX).
  assert.equal(incompletePublic.layout, "left_content");
  assert.notEqual(incompletePublic.layout, "center_content");

  const incompleteAdmin = mapHeroSlotRowToSlide({
    row: draftRow,
    signedHighlightUrl: null,
    companyWhatsAppDigits: "5586981000000",
    asAdmin: true,
  });
  assert.equal(incompleteAdmin.title, "TESTE TITULO 123");
  assert.equal(incompleteAdmin.eyebrow, "TESTE CHAMADA 123");
  assert.equal(incompleteAdmin.body, "TESTE COMPLEMENTO 123");
  assert.equal(incompleteAdmin.price, "R$ 123.456");
  assert.equal(incompleteAdmin.ctaEnabled, true);
  assert.equal(incompleteAdmin.ctaLabel, "TESTE BOTAO 123");
  assert.equal(incompleteAdmin.href, "/contato");
  assert.equal(incompleteAdmin.layout, "center_content");
  assert.equal(incompleteAdmin.scheduleStatus, "inactive");

  const activeIncomplete = mapHeroSlotRowToSlide({
    row: { ...draftRow, is_active: true },
    signedHighlightUrl: null,
    companyWhatsAppDigits: "5586981000000",
    asAdmin: true,
  });
  assert.equal(activeIncomplete.scheduleStatus, "incomplete");
  assert.equal(activeIncomplete.isOnAir, false);

  const completeRow = {
    ...draftRow,
    is_active: true,
    highlight_storage_path: "1/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.jpg",
  };
  const completePublic = mapHeroSlotRowToSlide({
    row: completeRow,
    signedHighlightUrl: "https://example.test/banner1.jpg",
    companyWhatsAppDigits: "5586981000000",
    asAdmin: false,
  });
  assert.equal(completePublic.isComplete, true);
  assert.equal(completePublic.isOnAir, true);
  assert.equal(completePublic.title, "TESTE TITULO 123");
  assert.equal(completePublic.eyebrow, "TESTE CHAMADA 123");
  assert.equal(completePublic.body, "TESTE COMPLEMENTO 123");
  assert.equal(completePublic.price, "R$ 123.456");
  assert.equal(completePublic.layout, "center_content");
  assert.equal(completePublic.ctaEnabled, true);
  assert.equal(completePublic.ctaLabel, "TESTE BOTAO 123");
  assert.equal(completePublic.href, "/contato");
  assert.equal(completePublic.imageSource, "admin");
  assert.equal(completePublic.scheduleStatus, "live");

  const waRow = {
    slot: 2,
    is_active: true,
    layout: "right_content",
    eyebrow: "CHAMADA B",
    title: "TITULO B",
    body: "CORPO B",
    price_label: "Preço B",
    cta_enabled: true,
    cta_label: "Falar no WhatsApp",
    cta_kind: "company_whatsapp",
    cta_url: null,
    highlight_storage_path: "2/bbbbbbbb-bbbb-4ccc-8ddd-eeeeeeeeeeee.jpg",
    highlight_alt_text: null,
    starts_at: null,
    ends_at: null,
  };
  const waSlide = mapHeroSlotRowToSlide({
    row: waRow,
    signedHighlightUrl: "https://example.test/banner2.jpg",
    companyWhatsAppDigits: "5586981000000",
    asAdmin: false,
  });
  assert.equal(waSlide.ctaKind, "company_whatsapp");
  assert.match(waSlide.href ?? "", /wa\.me\/5586981000000/);
  assert.equal(waSlide.title, "TITULO B");

  const waMissing = mapHeroSlotRowToSlide({
    row: waRow,
    signedHighlightUrl: "https://example.test/banner2.jpg",
    companyWhatsAppDigits: "not-a-number",
    asAdmin: false,
  });
  assert.equal(waMissing.ctaEnabled, true);
  assert.equal(waMissing.href, null);

  const placeholder = buildHeroPlaceholderSlide(1);
  assert.equal(placeholder.layout, "left_content");
  assert.equal(placeholder.title, "");
  assert.equal(placeholder.highlightAltText, null);
  assert.equal(placeholder.imageSource, "placeholder");
  assert.equal(placeholder.isComplete, false);

  const withAlt = mapHeroSlotRowToSlide({
    row: {
      ...waRow,
      highlight_alt_text: "Alt do banner B",
      title: "Banner com alt",
      is_active: true,
      highlight_storage_path: "2/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg",
    },
    signedHighlightUrl: "https://example.test/banner2.jpg",
    companyWhatsAppDigits: "5586981000000",
    asAdmin: false,
  });
  assert.equal(withAlt.highlightAltText, "Alt do banner B");
  assert.equal(withAlt.imageAlt, "Alt do banner B");

  // B6.4 schedule window edges (public → placeholder off-air; admin still sees draft)
  const now = new Date("2026-07-26T15:00:00.000Z");
  const scheduledRow = {
    ...completeRow,
    starts_at: "2026-07-26T18:00:00.000Z",
    ends_at: null,
  };
  const beforeStart = mapHeroSlotRowToSlide({
    row: scheduledRow,
    signedHighlightUrl: "https://example.test/banner1.jpg",
    companyWhatsAppDigits: "5586981000000",
    asAdmin: false,
    now,
  });
  assert.equal(beforeStart.isOnAir, false);
  assert.equal(beforeStart.title, "");
  assert.equal(beforeStart.imageSource, "placeholder");
  assert.equal(beforeStart.scheduleStatus, "scheduled");

  const during = mapHeroSlotRowToSlide({
    row: scheduledRow,
    signedHighlightUrl: "https://example.test/banner1.jpg",
    companyWhatsAppDigits: "5586981000000",
    asAdmin: false,
    now: new Date("2026-07-26T19:00:00.000Z"),
  });
  assert.equal(during.isOnAir, true);
  assert.equal(during.title, "TESTE TITULO 123");
  assert.equal(during.scheduleStatus, "live");

  const expiredRow = {
    ...completeRow,
    starts_at: null,
    ends_at: "2026-07-26T12:00:00.000Z",
  };
  const afterEnd = mapHeroSlotRowToSlide({
    row: expiredRow,
    signedHighlightUrl: "https://example.test/banner1.jpg",
    companyWhatsAppDigits: "5586981000000",
    asAdmin: false,
    now,
  });
  assert.equal(afterEnd.isOnAir, false);
  assert.equal(afterEnd.title, "");
  assert.equal(afterEnd.scheduleStatus, "expired");

  const onlyStartLive = mapHeroSlotRowToSlide({
    row: { ...completeRow, starts_at: "2026-07-26T10:00:00.000Z", ends_at: null },
    signedHighlightUrl: "https://example.test/banner1.jpg",
    companyWhatsAppDigits: null,
    asAdmin: false,
    now,
  });
  assert.equal(onlyStartLive.isOnAir, true);

  const onlyEndExpired = mapHeroSlotRowToSlide({
    row: { ...completeRow, starts_at: null, ends_at: "2026-07-26T14:59:59.000Z" },
    signedHighlightUrl: "https://example.test/banner1.jpg",
    companyWhatsAppDigits: null,
    asAdmin: false,
    now,
  });
  assert.equal(onlyEndExpired.isOnAir, false);

  const adminScheduled = mapHeroSlotRowToSlide({
    row: scheduledRow,
    signedHighlightUrl: "https://example.test/banner1.jpg",
    companyWhatsAppDigits: "5586981000000",
    asAdmin: true,
    now,
  });
  assert.equal(adminScheduled.title, "TESTE TITULO 123");
  assert.equal(adminScheduled.scheduleStatus, "scheduled");
  assert.equal(adminScheduled.isOnAir, false);

  assert.equal(isWithinHeroSchedule({ now, startsAt: null, endsAt: null }), true);
  assert.equal(
    isHomeHighlightBannerOnAir({
      isActive: true,
      title: "X",
      highlightStoragePath: "1/a.jpg",
      startsAt: "2026-07-26T18:00:00.000Z",
      now,
    }),
    false,
  );
  assert.equal(resolveHeroScheduleStatus({
    isActive: false,
    title: "X",
    highlightStoragePath: "1/a.jpg",
  }), "inactive");
  assert.match(heroScheduleStatusLabel("live"), /No ar/i);

  const roundTrip = fromHeroDatetimeLocalValue("26/07/2026 - 12:00");
  assert.equal(roundTrip.ok, true);
  assert.equal(toHeroDatetimeLocalValue(roundTrip.value), "26/07/2026 - 12:00");
  assert.equal(fromHeroDatetimeLocalValue("07/26/2026 - 12:00").ok, false);
  const parts = fromHeroDateAndTimeParts("2026-07-26", "12:00");
  assert.equal(parts.ok, true);
  assert.equal(toHeroDatetimeLocalValue(parts.value), "26/07/2026 - 12:00");
  assert.equal(toHeroDateAndTimeParts(parts.value).date, "2026-07-26");
  assert.equal(toHeroDateAndTimeParts(parts.value).time, "12:00");

  pass("public field continuity (incomplete leak fixed; complete keeps all fields)");
}

function seedIndependentBanners() {
  psqlExec(`
    INSERT INTO public.home_hero_slots (
      slot, is_active, layout, eyebrow, title, body, price_label,
      cta_enabled, cta_label, cta_kind, cta_url,
      highlight_storage_path, highlight_alt_text, starts_at, ends_at
    ) VALUES
      (
        1, true, 'left_content', 'Campanha', 'Banner fixo A', 'Corpo A', 'R$ 1,00',
        true, 'Saiba mais', 'url', '/contato', NULL, NULL, NULL, NULL
      ),
      (
        2, true, 'right_content', 'Aviso', 'Banner fixo B', 'Corpo B', 'Consulte',
        true, 'Falar', 'company_whatsapp', NULL, NULL, NULL, NULL, NULL
      )
    ON CONFLICT (slot) DO UPDATE SET
      is_active = EXCLUDED.is_active,
      layout = EXCLUDED.layout,
      eyebrow = EXCLUDED.eyebrow,
      title = EXCLUDED.title,
      body = EXCLUDED.body,
      price_label = EXCLUDED.price_label,
      cta_enabled = EXCLUDED.cta_enabled,
      cta_label = EXCLUDED.cta_label,
      cta_kind = EXCLUDED.cta_kind,
      cta_url = EXCLUDED.cta_url,
      highlight_storage_path = EXCLUDED.highlight_storage_path,
      highlight_alt_text = EXCLUDED.highlight_alt_text,
      starts_at = EXCLUDED.starts_at,
      ends_at = EXCLUDED.ends_at;
  `);
}

function resetBannersSafe() {
  psqlExec(`
    INSERT INTO public.home_hero_slots (
      slot, is_active, layout, eyebrow, title, body, price_label,
      cta_enabled, cta_label, cta_kind, cta_url,
      highlight_storage_path, highlight_alt_text, starts_at, ends_at
    ) VALUES
      (1, false, 'left_content', NULL, NULL, NULL, NULL, false, NULL, NULL, NULL, NULL, NULL, NULL, NULL),
      (2, false, 'right_content', NULL, NULL, NULL, NULL, false, NULL, NULL, NULL, NULL, NULL, NULL, NULL)
    ON CONFLICT (slot) DO UPDATE SET
      is_active = false,
      layout = EXCLUDED.layout,
      eyebrow = NULL,
      title = NULL,
      body = NULL,
      price_label = NULL,
      cta_enabled = false,
      cta_label = NULL,
      cta_kind = NULL,
      cta_url = NULL,
      highlight_storage_path = NULL,
      highlight_alt_text = NULL,
      starts_at = NULL,
      ends_at = NULL;
  `);
}

const HOME_HIGHLIGHTS_BUCKET = "home-highlights";

/**
 * Capture live admin banners (DB + Storage bytes) so tests can mutate slots
 * and still put the operator's content back afterwards.
 */
async function snapshotHeroBanners(supabase) {
  const { data: rows, error } = await supabase
    .from("home_hero_slots")
    .select(
      "slot, is_active, layout, eyebrow, title, body, price_label, cta_enabled, cta_label, cta_kind, cta_url, highlight_storage_path, highlight_alt_text, starts_at, ends_at",
    )
    .in("slot", [1, 2])
    .order("slot");
  if (error) throw new Error(error.message);

  const files = [];
  for (const row of rows ?? []) {
    const storagePath = row.highlight_storage_path;
    if (!storagePath) continue;
    const { data: blob, error: downloadError } = await supabase.storage
      .from(HOME_HIGHLIGHTS_BUCKET)
      .download(storagePath);
    if (downloadError || !blob) continue;
    const bytes = Buffer.from(await blob.arrayBuffer());
    const ext = (storagePath.split(".").pop() || "jpg").toLowerCase();
    const contentType =
      ext === "png"
        ? "image/png"
        : ext === "webp"
          ? "image/webp"
          : "image/jpeg";
    files.push({ path: storagePath, bytes, contentType });
  }

  return { rows: rows ?? [], files };
}

async function restoreHeroBanners(supabase, snapshot) {
  for (const file of snapshot.files) {
    const { error: uploadError } = await supabase.storage
      .from(HOME_HIGHLIGHTS_BUCKET)
      .upload(file.path, file.bytes, {
        contentType: file.contentType,
        upsert: true,
      });
    if (uploadError) {
      throw new Error(
        `restore storage ${file.path}: ${uploadError.message}`,
      );
    }
  }

  for (const row of snapshot.rows) {
    const { error } = await supabase.from("home_hero_slots").upsert(row, {
      onConflict: "slot",
    });
    if (error) {
      throw new Error(`restore slot ${row.slot}: ${error.message}`);
    }
  }
}

async function main() {
  loadDotEnvLocal();
  assertExpectedDbContainer();

  const url = assertLocalOnly(
    (process.env.PIAUI_LOCAL_SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      LOCAL_API).replace(/\/$/, ""),
  );
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || readStatusValue("ANON_KEY");
  const adminEmail =
    process.env.TEST_ADMIN_EMAIL ||
    process.env.ADMIN_BOOTSTRAP_EMAIL ||
    "demo@exemplo.local";
  const adminPassword =
    process.env.TEST_ADMIN_PASSWORD || process.env.ADMIN_BOOTSTRAP_PASSWORD;
  if (!adminPassword) {
    console.error(
      "Missing TEST_ADMIN_PASSWORD. Run npm run auth:setup-local first.",
    );
    process.exit(1);
  }
  assert.ok(anonKey, "missing anon key");

  await structuralRegressionSearch();
  assertPublicFieldContinuity();

  /** @type {{ listingIds: string[], photoIds: string[], storagePaths: string[], highlightStoragePaths: string[] }} */
  const tracked = {
    listingIds: [],
    photoIds: [],
    storagePaths: [],
    highlightStoragePaths: [],
  };

  await preCleanSuiteLeftovers({
    url,
    title: HOME_HIGHLIGHTS_TITLE,
    slugPrefix: HOME_HIGHLIGHTS_SLUG_PREFIX,
  });

  /** @type {Awaited<ReturnType<typeof snapshotHeroBanners>> | null} */
  let bannerSnapshot = null;
  /** @type {import("@supabase/supabase-js").SupabaseClient | null} */
  let admin = null;

  try {
    admin = await signIn(url, anonKey, adminEmail, adminPassword);
    bannerSnapshot = await snapshotHeroBanners(admin);

    seedIndependentBanners();
    const baseline = readBothBannersFingerprint();
    assert.match(baseline, /Banner fixo A/);
    assert.match(baseline, /Banner fixo B/);
    assert.match(baseline, /company_whatsapp/);

    const slugA = `${HOME_HIGHLIGHTS_SLUG_PREFIX}${crypto.randomUUID().slice(0, 8)}`;
    const listingA = await createCompleteDraft(admin, slugA);
    tracked.listingIds.push(listingA.id);
    assertBannersUnchanged(baseline, "after create draft");
    pass("A0 — create draft does not mutate either banner");

    const uploadedA = await uploadListingPhoto(
      { listingId: listingA.id, file: listingJpegFile("listing-a.jpg") },
      { supabase: admin },
    );
    assert.equal(uploadedA.ok, true, uploadedA.message);
    tracked.photoIds.push(uploadedA.photo.id);
    tracked.storagePaths.push(uploadedA.photo.storagePath);
    assertBannersUnchanged(baseline, "after listing photo upload");

    const pubA = await publishListingWithMediaGate(
      listingA.id,
      listingA.version,
      { supabase: admin },
    );
    assert.equal(pubA.ok, true, pubA.message ?? "publish A");
    assertBannersUnchanged(baseline, "after publish");
    pass("A — create/photo/publish does not mutate either banner");

    const uploadedA2 = await uploadListingPhoto(
      { listingId: listingA.id, file: listingJpegFile("listing-a2.jpg") },
      { supabase: admin },
    );
    assert.equal(uploadedA2.ok, true);
    tracked.photoIds.push(uploadedA2.photo.id);
    tracked.storagePaths.push(uploadedA2.photo.storagePath);
    assertBannersUnchanged(baseline, "after cover/photo change");
    pass("B — listing cover/photo change does not mutate either banner");

    // Edit listing title/price — banners must stay identical.
    const { data: liveEdit } = await admin
      .from("listings")
      .select("version")
      .eq("id", listingA.id)
      .single();
    const { error: editErr } = await admin
      .from("listings")
      .update({
        title: `${HOME_HIGHLIGHTS_TITLE} EDITED`,
        price_cents: 999999,
        is_price_on_request: false,
      })
      .eq("id", listingA.id)
      .eq("version", liveEdit.version);
    assert.equal(editErr, null, editErr?.message);
    assertBannersUnchanged(baseline, "after listing edit");
    pass("B2 — edit listing title/price does not mutate banners");

    // Highlight upload is an intentional banner mutation (slot 1 only).
    const beforePhotos = psqlExec(
      `SELECT count(*)::text FROM public.listing_photos WHERE listing_id = '${listingA.id}'::uuid;`,
      { tuplesOnly: true },
    ).stdout.trim();
    const highlightUp = await uploadHomeHighlightImage({
      supabase: admin,
      slot: 1,
      file: highlightJpegFile("slot-1.jpg"),
      declaredMimeType: "image/jpeg",
      originalFileName: "slot-1.jpg",
    });
    assert.equal(highlightUp.ok, true, highlightUp.message);
    if (highlightUp.ok) {
      tracked.highlightStoragePaths.push(highlightUp.storagePath);
    }
    const afterPhotos = psqlExec(
      `SELECT count(*)::text FROM public.listing_photos WHERE listing_id = '${listingA.id}'::uuid;`,
      { tuplesOnly: true },
    ).stdout.trim();
    assert.equal(afterPhotos, beforePhotos);
    const afterHighlight = readBothBannersFingerprint();
    assert.match(afterHighlight, /Banner fixo A/);
    assert.match(afterHighlight, /Banner fixo B/);
    assert.match(afterHighlight, /1\/[0-9a-f-]{36}\.jpg/i);
    assert.ok(!afterHighlight.includes(listingA.id));
    // Slot 2 fingerprint portion (title/body/cta) must still match baseline's slot 2.
    const slot2Before = baseline.split("\n").find((l) => l.startsWith("2|"));
    const slot2After = afterHighlight.split("\n").find((l) => l.startsWith("2|"));
    assert.ok(slot2Before && slot2After);
    // Compare without updated_at/created_at (last two fields) — slot 2 must be byte-equal on content fields.
    const stripTs = (line) => line.split("|").slice(0, -2).join("|");
    assert.equal(stripTs(slot2After), stripTs(slot2Before));
    pass("C — highlight image upload independent; slot 2 unchanged");

    const tiny = await uploadHomeHighlightImage({
      supabase: admin,
      slot: 1,
      file: listingJpegFile("tiny.jpg"),
      declaredMimeType: "image/jpeg",
      originalFileName: "tiny.jpg",
    });
    assert.equal(tiny.ok, false);
    assert.match(tiny.message ?? "", /640/);
    pass("C2 — accept common resolutions; reject below 640×360 by edges");

    // listing_id column must not exist (cannot associate).
    const associate = psqlExec(`
      DO $$
      BEGIN
        BEGIN
          EXECUTE 'UPDATE public.home_hero_slots SET listing_id = ''${listingA.id}''::uuid WHERE slot = 1';
          RAISE EXCEPTION 'expected missing listing_id column';
        EXCEPTION
          WHEN undefined_column THEN NULL;
          WHEN others THEN
            RAISE EXCEPTION 'unexpected: %', SQLERRM;
        END;
      END $$;
    `);
    void associate;
    pass("D — listing_id column absent (cannot couple)");

    const beforeRemove = readBothBannersFingerprint();
    const removed = await removeHomeHighlightImage({
      supabase: admin,
      slot: 1,
    });
    assert.equal(removed.ok, true, removed.message);
    const afterE = readBothBannersFingerprint();
    assert.match(afterE, /Banner fixo A/);
    assert.doesNotMatch(afterE, /1\/[0-9a-f-]{36}\.jpg/i);
    const resolved = resolveHomeHighlightImage({
      segment: "rural",
      signedHighlightUrl: null,
    });
    assert.equal(resolved.imageSource, "placeholder");
    assert.match(resolved.imageUrl, /^\/images\/hero\//);
    // Slot 2 still intact vs beforeRemove (content fields).
    const s2b = beforeRemove.split("\n").find((l) => l.startsWith("2|"));
    const s2a = afterE.split("\n").find((l) => l.startsWith("2|"));
    assert.equal(stripTs(s2a), stripTs(s2b));
    pass("E — remove highlight → module placeholder; slot 2 unchanged");

    const baselineAfterE = afterE;
    const { data: liveA } = await admin
      .from("listings")
      .select("version")
      .eq("id", listingA.id)
      .single();
    await admin
      .from("listings")
      .update({ publication_status: "archived" })
      .eq("id", listingA.id)
      .eq("version", liveA.version);
    assertBannersUnchanged(baselineAfterE, "after archive");
    pass("F — archive listing does not mutate either banner");

    // Delete listing via privileged path must not touch banners.
    await privilegedTeardownTracked({
      url,
      listingIds: [...tracked.listingIds],
      photoIds: [...tracked.photoIds],
      storagePaths: [...tracked.storagePaths],
      highlightStoragePaths: [],
    });
    tracked.listingIds = [];
    tracked.photoIds = [];
    tracked.storagePaths = [];
    assertBannersUnchanged(baselineAfterE, "after listing delete");
    pass("G — delete listing does not mutate either banner");

    assert.doesNotMatch(heroSrc, /fetchRecentListings|from\("listings"\)/);
    pass("no auto-fill from recent/featured in getHomeHeroSlides");

    // H — complete banners: DB texts/CTA must survive into public slide mapping.
    const up1 = await uploadHomeHighlightImage({
      supabase: admin,
      slot: 1,
      file: highlightJpegFile("complete-1.jpg"),
      declaredMimeType: "image/jpeg",
      originalFileName: "complete-1.jpg",
    });
    assert.equal(up1.ok, true, up1.message);
    if (up1.ok) tracked.highlightStoragePaths.push(up1.storagePath);

    const up2 = await uploadHomeHighlightImage({
      supabase: admin,
      slot: 2,
      file: highlightJpegFile("complete-2.jpg"),
      declaredMimeType: "image/jpeg",
      originalFileName: "complete-2.jpg",
    });
    assert.equal(up2.ok, true, up2.message);
    if (up2.ok) tracked.highlightStoragePaths.push(up2.storagePath);

    psqlExec(`
      UPDATE public.home_hero_slots SET
        is_active = true,
        layout = 'left_content',
        eyebrow = 'CHAMADA SLOT1',
        title = 'TITULO SLOT1 UNICO',
        body = 'CORPO SLOT1 UNICO',
        price_label = 'R$ 111',
        cta_enabled = true,
        cta_label = 'BOTAO SLOT1',
        cta_kind = 'url',
        cta_url = '/contato'
      WHERE slot = 1;
      UPDATE public.home_hero_slots SET
        is_active = true,
        layout = 'center_content',
        eyebrow = 'CHAMADA SLOT2',
        title = 'TITULO SLOT2 UNICO',
        body = 'CORPO SLOT2 UNICO',
        price_label = 'R$ 222',
        cta_enabled = true,
        cta_label = 'BOTAO SLOT2',
        cta_kind = 'company_whatsapp',
        cta_url = NULL
      WHERE slot = 2;
    `);

    const dbFp = readBothBannersFingerprint();
    assert.match(dbFp, /TITULO SLOT1 UNICO/);
    assert.match(dbFp, /TITULO SLOT2 UNICO/);
    assert.match(dbFp, /CHAMADA SLOT1/);
    assert.match(dbFp, /CHAMADA SLOT2/);
    assert.match(dbFp, /CORPO SLOT1 UNICO/);
    assert.match(dbFp, /BOTAO SLOT1/);
    assert.match(dbFp, /company_whatsapp/);

    const { data: liveRows, error: liveErr } = await admin
      .from("home_hero_slots")
      .select(
        "slot, is_active, layout, eyebrow, title, body, price_label, cta_enabled, cta_label, cta_kind, cta_url, highlight_storage_path, highlight_alt_text, starts_at, ends_at",
      )
      .order("slot");
    assert.equal(liveErr, null, liveErr?.message);
    assert.equal(liveRows?.length, 2);

    const slide1 = mapHeroSlotRowToSlide({
      row: liveRows[0],
      signedHighlightUrl: "https://example.test/1.jpg",
      companyWhatsAppDigits: "5586981000000",
      asAdmin: false,
    });
    const slide2 = mapHeroSlotRowToSlide({
      row: liveRows[1],
      signedHighlightUrl: "https://example.test/2.jpg",
      companyWhatsAppDigits: "5586981000000",
      asAdmin: false,
    });

    assert.equal(slide1.isComplete, true);
    assert.equal(slide1.isOnAir, true);
    assert.equal(slide1.title, "TITULO SLOT1 UNICO");
    assert.equal(slide1.eyebrow, "CHAMADA SLOT1");
    assert.equal(slide1.body, "CORPO SLOT1 UNICO");
    assert.equal(slide1.price, "R$ 111");
    assert.equal(slide1.layout, "left_content");
    assert.equal(slide1.ctaLabel, "BOTAO SLOT1");
    assert.equal(slide1.href, "/contato");

    assert.equal(slide2.isComplete, true);
    assert.equal(slide2.title, "TITULO SLOT2 UNICO");
    assert.equal(slide2.eyebrow, "CHAMADA SLOT2");
    assert.equal(slide2.body, "CORPO SLOT2 UNICO");
    assert.equal(slide2.price, "R$ 222");
    assert.equal(slide2.layout, "center_content");
    assert.equal(slide2.ctaKind, "company_whatsapp");
    assert.match(slide2.href ?? "", /wa\.me\/5586981000000/);
    assert.notEqual(slide1.title, slide2.title);
    pass("H — complete slots: all text/CTA fields reach public slide model");

    // I — swap banners (content + slot-prefixed image paths); Home still opens on slot 1.
    const pathBefore1 = liveRows[0].highlight_storage_path;
    const pathBefore2 = liveRows[1].highlight_storage_path;
    assert.ok(pathBefore1 && pathBefore2);

    const swapOnce = await swapHomeHighlightBanners({ supabase: admin });
    assert.equal(swapOnce.ok, true, swapOnce.message);
    if (swapOnce.ok) {
      tracked.highlightStoragePaths.push(...swapOnce.pathsCreated);
    }

    const { data: swappedRows, error: swappedErr } = await admin
      .from("home_hero_slots")
      .select(
        "slot, title, eyebrow, body, price_label, layout, cta_label, cta_kind, cta_url, highlight_storage_path",
      )
      .order("slot");
    assert.equal(swappedErr, null, swappedErr?.message);
    assert.equal(swappedRows?.[0]?.title, "TITULO SLOT2 UNICO");
    assert.equal(swappedRows?.[1]?.title, "TITULO SLOT1 UNICO");
    assert.equal(swappedRows?.[0]?.eyebrow, "CHAMADA SLOT2");
    assert.equal(swappedRows?.[1]?.eyebrow, "CHAMADA SLOT1");
    assert.equal(swappedRows?.[0]?.layout, "center_content");
    assert.equal(swappedRows?.[1]?.layout, "left_content");
    assert.equal(swappedRows?.[0]?.cta_kind, "company_whatsapp");
    assert.equal(swappedRows?.[1]?.cta_url, "/contato");
    assert.match(swappedRows?.[0]?.highlight_storage_path ?? "", /^1\//);
    assert.match(swappedRows?.[1]?.highlight_storage_path ?? "", /^2\//);
    assert.notEqual(swappedRows?.[0]?.highlight_storage_path, pathBefore1);
    assert.notEqual(swappedRows?.[1]?.highlight_storage_path, pathBefore2);

    const swapBack = await swapHomeHighlightBanners({ supabase: admin });
    assert.equal(swapBack.ok, true, swapBack.message);
    if (swapBack.ok) {
      tracked.highlightStoragePaths.push(...swapBack.pathsCreated);
    }

    const { data: restoredRows, error: restoredErr } = await admin
      .from("home_hero_slots")
      .select("slot, title, layout, cta_kind, highlight_storage_path")
      .order("slot");
    assert.equal(restoredErr, null, restoredErr?.message);
    assert.equal(restoredRows?.[0]?.title, "TITULO SLOT1 UNICO");
    assert.equal(restoredRows?.[1]?.title, "TITULO SLOT2 UNICO");
    assert.equal(restoredRows?.[0]?.layout, "left_content");
    assert.equal(restoredRows?.[1]?.cta_kind, "company_whatsapp");
    assert.match(restoredRows?.[0]?.highlight_storage_path ?? "", /^1\//);
    assert.match(restoredRows?.[1]?.highlight_storage_path ?? "", /^2\//);
    pass("I — swap banners inverts content; paths stay {slot}/…; swap back restores");

    assert.match(heroActionsSrc, /swapHeroBannerSlotsAction/);
    assert.match(
      await readFile(
        path.join(root, "src/components/admin/hero-selection-preview.tsx"),
        "utf8",
      ),
      /Trocar os dois/,
    );
    pass("I2 — admin exposes Trocar os dois + swap action");

    // J — admin_activity for Destaques (B6.2)
    assert.match(heroActionsSrc, /recordHeroSlotActivity/);
    assert.doesNotMatch(
      heroActionsSrc
        .split(/\r?\n/)
        .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
        .join("\n"),
      /record_admin_activity/,
    );
    for (const op of [
      "save_banner",
      "upload_highlight_image",
      "remove_highlight_image",
      "swap_banners",
    ]) {
      assert.match(heroActionsSrc, new RegExp(`op:\\s*["']${op}["']`));
    }
    assert.ok(HERO_SLOT_ACTIVITY_OPS.includes("save_banner"));
    assert.ok(HERO_SLOT_ACTIVITY_OPS.includes("update_alt_text"));
    assert.ok(HERO_SLOT_ACTIVITY_OPS.includes("update_schedule"));
    assert.match(heroSlotActivityLabel("swap_banners", null), /trocado/i);
    assert.match(heroSlotActivityLabel("save_banner", 1), /destaque 1/i);

    function countHeroOp(op) {
      const { stdout } = psqlExec(
        `SELECT count(*)::text FROM public.admin_activity_log
         WHERE action = 'hero_slot_updated'
           AND entity_type = 'home_hero_slot'
           AND metadata->>'op' = '${op}';`,
        { tuplesOnly: true },
      );
      return Number(String(stdout ?? "").trim());
    }

    const beforeUploadOp = countHeroOp("upload_highlight_image");
    const auditUp = await uploadHomeHighlightImage({
      supabase: admin,
      slot: 1,
      file: highlightJpegFile("audit-slot-1.jpg"),
      declaredMimeType: "image/jpeg",
      originalFileName: "audit-slot-1.jpg",
    });
    assert.equal(auditUp.ok, true, auditUp.message);
    if (auditUp.ok) tracked.highlightStoragePaths.push(auditUp.storagePath);
    const loggedUpload = await recordHeroSlotActivity(admin, {
      slot: 1,
      op: "upload_highlight_image",
    });
    assert.equal(loggedUpload.ok, true, loggedUpload.message);
    assert.equal(countHeroOp("upload_highlight_image"), beforeUploadOp + 1);

    const beforeSaveOp = countHeroOp("save_banner");
    const loggedSave = await recordHeroSlotActivity(admin, {
      slot: 1,
      op: "save_banner",
    });
    assert.equal(loggedSave.ok, true);
    assert.equal(countHeroOp("save_banner"), beforeSaveOp + 1);

    const beforeRemoveOp = countHeroOp("remove_highlight_image");
    const rem = await removeHomeHighlightImage({ supabase: admin, slot: 1 });
    assert.equal(rem.ok, true, rem.message);
    const loggedRemove = await recordHeroSlotActivity(admin, {
      slot: 1,
      op: "remove_highlight_image",
    });
    assert.equal(loggedRemove.ok, true);
    assert.equal(countHeroOp("remove_highlight_image"), beforeRemoveOp + 1);

    const beforeSwapOp = countHeroOp("swap_banners");
    const loggedSwap = await recordHeroSlotActivity(admin, { op: "swap_banners" });
    assert.equal(loggedSwap.ok, true);
    assert.equal(countHeroOp("swap_banners"), beforeSwapOp + 1);

    const destaquesPage = await readFile(
      path.join(root, "src/app/admin/destaques/page.tsx"),
      "utf8",
    );
    assert.match(destaquesPage, /HeroActivityRecent/);
    pass("J — hero_slot_updated activity helper + ops wired; DB records; UI history");

    // K — editable highlight_alt_text (B6.3)
    const previewSrc = await readFile(
      path.join(root, "src/components/admin/hero-selection-preview.tsx"),
      "utf8",
    );
    assert.match(previewSrc, /Texto alternativo da imagem/);
    assert.match(previewSrc, /name="altText"/);
    assert.match(previewSrc, /highlightAltText/);
    assert.match(heroActionsSrc, /highlight_alt_text/);
    assert.match(heroActionsSrc, /op:\s*["']update_alt_text["']/);
    assert.match(heroActionsSrc, /parseHighlightAltText|LISTING_PHOTO_ALT_TEXT_MAX_LENGTH/);

    const altUp = await uploadHomeHighlightImage({
      supabase: admin,
      slot: 1,
      file: highlightJpegFile("alt-preserve.jpg"),
      declaredMimeType: "image/jpeg",
      originalFileName: "alt-preserve.jpg",
    });
    assert.equal(altUp.ok, true, altUp.message);
    if (altUp.ok) tracked.highlightStoragePaths.push(altUp.storagePath);

    const customAlt = "Trator vermelho em campo ao entardecer";
    const { error: altWriteErr } = await admin
      .from("home_hero_slots")
      .update({
        highlight_alt_text: customAlt,
        title: "Banner alt text",
        is_active: false,
      })
      .eq("slot", 1);
    assert.equal(altWriteErr, null, altWriteErr?.message);

    const replaceUp = await uploadHomeHighlightImage({
      supabase: admin,
      slot: 1,
      file: highlightJpegFile("alt-preserve-2.jpg"),
      declaredMimeType: "image/jpeg",
      originalFileName: "alt-preserve-2.jpg",
      // altText omitted — must preserve admin-edited alt
    });
    assert.equal(replaceUp.ok, true, replaceUp.message);
    if (replaceUp.ok) tracked.highlightStoragePaths.push(replaceUp.storagePath);

    const { data: preserved, error: preservedErr } = await admin
      .from("home_hero_slots")
      .select("highlight_alt_text, highlight_storage_path")
      .eq("slot", 1)
      .maybeSingle();
    assert.equal(preservedErr, null, preservedErr?.message);
    assert.equal(preserved?.highlight_alt_text, customAlt);
    assert.match(preserved?.highlight_storage_path ?? "", /^1\//);

    const beforeAltOp = countHeroOp("update_alt_text");
    const loggedAlt = await recordHeroSlotActivity(admin, {
      slot: 1,
      op: "update_alt_text",
    });
    assert.equal(loggedAlt.ok, true, loggedAlt.message);
    assert.equal(countHeroOp("update_alt_text"), beforeAltOp + 1);
    assert.match(heroSlotActivityLabel("update_alt_text", 2), /alternativo/i);

    assert.match(
      await readFile(
        path.join(root, "src/components/home/hero-listing-carousel.tsx"),
        "utf8",
      ),
      /slide\.isOnAir \?/,
    );
    pass("K — alt text editable in admin; upload preserves alt; update_alt_text activity");

    // L — schedule window (B6.4)
    assert.match(heroActionsSrc, /starts_at/);
    assert.match(heroActionsSrc, /ends_at/);
    assert.match(heroActionsSrc, /op:\s*["']update_schedule["']/);
    assert.match(heroActionsSrc, /fromHeroDatetimeLocalValue/);
    const previewSrcL = await readFile(
      path.join(root, "src/components/admin/hero-selection-preview.tsx"),
      "utf8",
    );
    assert.match(previewSrcL, /HeroScheduleDateTimeField/);
    const scheduleFieldSrc = await readFile(
      path.join(root, "src/components/admin/hero-schedule-datetime-field.tsx"),
      "utf8",
    );
    assert.match(scheduleFieldSrc, /Janeiro/);
    assert.match(scheduleFieldSrc, /aria-label="Dia"/);
    assert.match(scheduleFieldSrc, /aria-label="Hora"/);
    assert.doesNotMatch(scheduleFieldSrc, /type="date"/);
    assert.doesNotMatch(scheduleFieldSrc, /type="time"/);
    assert.doesNotMatch(previewSrcL, /datetime-local/);
    assert.match(previewSrcL, /Definir vigência|scheduleEnabled/);
    assert.doesNotMatch(previewSrcL, /America\/Sao_Paulo/);
    assert.doesNotMatch(
      previewSrcL,
      /Clique em Escolher e selecione dia/,
    );

    const beforeSchedOp = countHeroOp("update_schedule");
    const loggedSched = await recordHeroSlotActivity(admin, {
      slot: 1,
      op: "update_schedule",
    });
    assert.equal(loggedSched.ok, true, loggedSched.message);
    assert.equal(countHeroOp("update_schedule"), beforeSchedOp + 1);

    const startIso = "2026-07-26T18:00:00.000Z";
    const endIso = "2026-07-27T18:00:00.000Z";
    const { error: schedWriteErr } = await admin
      .from("home_hero_slots")
      .update({ starts_at: startIso, ends_at: endIso })
      .eq("slot", 1);
    assert.equal(schedWriteErr, null, schedWriteErr?.message);

    const { data: schedRow, error: schedReadErr } = await admin
      .from("home_hero_slots")
      .select("starts_at, ends_at, title, is_active, highlight_storage_path")
      .eq("slot", 1)
      .maybeSingle();
    assert.equal(schedReadErr, null, schedReadErr?.message);
    assert.ok(schedRow?.starts_at?.startsWith("2026-07-26"));
    assert.ok(schedRow?.ends_at?.startsWith("2026-07-27"));

    const badOrder = await admin
      .from("home_hero_slots")
      .update({
        starts_at: endIso,
        ends_at: startIso,
      })
      .eq("slot", 1);
    assert.ok(badOrder.error, "ends_at before starts_at must fail");

    // restore open window for leftover cleanup friendliness before snapshot restore
    await admin
      .from("home_hero_slots")
      .update({ starts_at: null, ends_at: null })
      .eq("slot", 1);

    pass("L — schedule window UI/action/DB + update_schedule activity; order check");

    // M — B6.5 FormData / UI upload pipeline (same as uploadHeroSlotImageAction)
    assert.match(heroActionsSrc, /uploadHomeHighlightImageFromFormData/);
    assert.match(heroActionsSrc, /uploadHeroSlotImageAction/);
    const previewSrcM = await readFile(
      path.join(root, "src/components/admin/hero-selection-preview.tsx"),
      "utf8",
    );
    assert.match(previewSrcM, /uploadHeroSlotImageAction/);
    assert.match(previewSrcM, /formData\.set\(["']file["']/);
    assert.match(highlightUploadSrc, /uploadHomeHighlightImageFromFormData/);

    const emptyFd = new FormData();
    const emptyUp = await uploadHomeHighlightImageFromFormData({
      supabase: admin,
      slot: 1,
      formData: emptyFd,
    });
    assert.equal(emptyUp.ok, false);
    assert.match(emptyUp.message ?? "", /Selecione uma imagem/);

    const badMimeFd = new FormData();
    badMimeFd.set(
      "file",
      new File([makeJpeg(1280, 720)], "x.svg", { type: "image/svg+xml" }),
    );
    const badMime = await uploadHomeHighlightImageFromFormData({
      supabase: admin,
      slot: 1,
      formData: badMimeFd,
    });
    assert.equal(badMime.ok, false);

    const oversized = new Uint8Array(HOME_HIGHLIGHT_MAX_BYTES + 1);
    oversized.set(makeJpeg(1280, 720));
    const bigFd = new FormData();
    bigFd.set(
      "file",
      new File([oversized], "big.jpg", { type: "image/jpeg" }),
    );
    const tooBig = await uploadHomeHighlightImageFromFormData({
      supabase: admin,
      slot: 1,
      formData: bigFd,
    });
    assert.equal(tooBig.ok, false);
    assert.equal(tooBig.message, HOME_HIGHLIGHT_IMAGE_MESSAGES.FILE_TOO_LARGE);

    const okFd = new FormData();
    okFd.set("file", highlightJpegFile("formdata-slot-1.jpg"));
    const formUp = await uploadHomeHighlightImageFromFormData({
      supabase: admin,
      slot: 1,
      formData: okFd,
    });
    assert.equal(formUp.ok, true, formUp.message);
    if (formUp.ok) tracked.highlightStoragePaths.push(formUp.storagePath);
    assert.match(formUp.storagePath, /^1\/[0-9a-f-]{36}\.jpg$/i);

    pass("M — FormData upload pipeline (UI action path) success + MIME/size rejects");
  } finally {
    await privilegedTeardownTracked({ url, ...tracked });
    if (admin && bannerSnapshot) {
      try {
        await restoreHeroBanners(admin, bannerSnapshot);
      } catch (restoreError) {
        console.error(
          "Failed to restore Home Destaques after tests:",
          restoreError,
        );
        // Last resort so the local site is not left on fixture banners.
        resetBannersSafe();
      }
    }
    assertSuiteFullyClean({
      title: HOME_HIGHLIGHTS_TITLE,
      slugPrefix: HOME_HIGHLIGHTS_SLUG_PREFIX,
      listingIds: tracked.listingIds,
    });
  }

  console.log(`\nassert-home-highlights: ${passed} passed`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
