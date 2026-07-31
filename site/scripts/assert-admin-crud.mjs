import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("..", import.meta.url);
const actions = await readFile(new URL("src/app/admin/listing-actions.ts", root), "utf8");
const form = await readFile(new URL("src/components/admin/listing-form.tsx", root), "utf8");
const migration = await readFile(new URL("supabase/migrations/20260721141000_atomic_listing_draft_saves.sql", root), "utf8");
const ruralEdit = await readFile(new URL("src/app/admin/imoveis/[id]/editar/page.tsx", root), "utf8");
const machineEdit = await readFile(new URL("src/app/admin/maquinas/[id]/editar/page.tsx", root), "utf8");
const ruralListing = await readFile(new URL("src/app/admin/imoveis/page.tsx", root), "utf8");
const machineListing = await readFile(new URL("src/app/admin/maquinas/page.tsx", root), "utf8");
const saveFeedback = await readFile(new URL("src/components/admin/admin-save-feedback.tsx", root), "utf8");
const mediaActions = await readFile(new URL("src/app/admin/listing-media-actions.ts", root), "utf8");
const menu = await readFile(new URL("src/components/admin/listing-action-menu.tsx", root), "utf8");
const table = await readFile(new URL("src/components/admin/admin-listing-table.tsx", root), "utf8");

for (const name of ["createListingDraftAction", "saveListingAction", "transitionListingAction", "duplicateListingAction", "batchListingAction", "deleteListingAction"]) {
  assert.match(actions, new RegExp(`function ${name}`), `${name} must remain available`);
}
assert.match(actions, /delete_listing/, "hard delete must use delete_listing RPC");
assert.match(actions, /listing_deleted|delete_listing/, "listing delete must be audited via RPC");
assert.match(actions, /action === "delete"/, "batch must support delete");
assert.match(menu, /Excluir anúncio/, "list menu must offer hard delete");
assert.match(menu, /deleteListingAction/, "list menu must call deleteListingAction");
assert.match(form, /Excluir anúncio/, "edit form must offer hard delete");
assert.match(form, /deleteListingAction/, "edit form must call deleteListingAction");
assert.match(table, /runBatch\("delete"\)/, "bulk toolbar must offer delete");
assert.match(table, /Excluir permanentemente/, "bulk delete must confirm");

assert.match(actions, /requireCatalogManager/, "all catalog mutations must be gated");
assert.match(actions, /save_machine_listing_draft/, "machine saves must use the atomic RPC");
assert.match(actions, /save_rural_listing_draft/, "rural saves must use the atomic RPC");
assert.doesNotMatch(actions, /\.from\("machine_details"\)\.upsert/, "machine details must not be saved separately");
assert.doesNotMatch(actions, /\.from\("rural_property_details"\)\.upsert/, "rural details must not be saved separately");
assert.match(actions, /publishListingWithMediaGate|publish_listing/, "publish must use media-gated RPC");
assert.match(actions, /contact_override_whatsapp_digits/, "contact override must be whitelisted");
assert.match(actions, /listing_unpublished/, "unpublish must be audited");
assert.match(migration, /save_machine_listing_draft/, "migration must define machine atomic RPC");
assert.match(migration, /save_rural_listing_draft/, "migration must define rural atomic RPC");
assert.match(migration, /is_price_on_request/, "migration must persist explicit on-request pricing");
assert.match(form, /900/, "draft autosave must be debounced");
assert.match(form, /Alterações pendentes/, "autosave must expose pending state");
assert.match(form, /Condiç(ão|ão)/, "machine condition must be editable");
assert.match(form, /Consulte o valor/, "on-request pricing must be explicit");
assert.match(form, /LISTING_VERSION_CONFLICT_TITLE|Este anúncio foi alterado por outra pessoa/);
assert.match(form, /saveInFlight/, "saves must be serialized");
assert.match(form, /await save\("autosave"\)/, "Continue must flush a pending save");
assert.match(form, /getListingReviewMissing\(data\)/, "review must use current form state");
assert.match(form, /Tipo de imóvel/, "rural classification must have one clear label");
assert.doesNotMatch(form, /data\.listingType === "rural_property" \? <label>Categoria/, "rural must not expose a second category decision");
for (const label of ["Informações principais", "Características", "Contato", "Fotos", "Situação", "Editar informações principais", "Editar características", "Editar contato", "Editar fotos"]) {
  assert.match(form, new RegExp(label), `review summary is missing ${label}`);
}
assert.match(form, /ListingMediaManager/, "form must mount the media gallery manager");
assert.match(form, /photoMaxCount/, "form must receive explicit photo max");
assert.match(machineEdit, /loadAdminListingGallery/, "machine edit must load gallery");
assert.match(ruralEdit, /loadAdminListingGallery/, "rural edit must load gallery");
assert.match(machineEdit, /initialPhotos/, "machine edit must pass photos");
assert.match(ruralEdit, /initialPhotos/, "rural edit must pass photos");
assert.doesNotMatch(form, /As fotos serão adicionadas no próximo bloco/, "placeholder for undeveloped photos must be gone");
assert.match(form, /Todos os campos obrigatórios estão preenchidos/, "complete reviews must use the final-save copy");
assert.match(form, /router\.push\("\/admin\?saved=1"\)/, "final save must return to admin overview");
assert.match(form, /router\.push\("\/admin\?published=1"\)/, "publish must return to admin overview");
assert.match(form, /aria-current=\{current \? "step" : undefined\}/, "steps must be directly selectable");
assert.match(form, /intent === "autosave" && currentSnapshot === lastSaved\.current/, "final save must still reach the server after autosave");
assert.match(form, /setStatus\(result\.reason === "conflict" \? "conflict" : "error"\)/, "errors and conflicts must remain on the form");
assert.match(form, /Recarregar versão atual/, "conflict UI must offer reload");
assert.match(form, /window\.location\.reload\(\)/, "conflict reload must hard-refresh form state");
assert.match(form, /LISTING_VERSION_CONFLICT_TITLE|Este anúncio foi alterado por outra pessoa/, "conflict copy must be layperson");
assert.match(form, /expectedVersion=\{data\.version\}/, "media manager must receive listing version");
assert.match(form, /onVersionConflict/, "media version conflict must raise form banner");
assert.match(actions, /LISTING_VERSION_CONFLICT_MESSAGE/, "CRUD conflict message must be shared");
assert.match(mediaActions, /assertListingExpectedVersion/, "media actions must gate on listing version");
assert.match(mediaActions, /bumpListingVersionAfterMedia/, "media success must bump listing version");
assert.match(menu, /LISTING_VERSION_CONFLICT_MESSAGE|Recarregar lista/, "list menu must surface conflict reload");
assert.match(machineEdit, /key=\{`\$\{listing\.id\}-v\$\{listing\.version\}`\}/, "edit form remounts on version");
assert.match(ruralEdit, /key=\{`\$\{listing\.id\}-v\$\{listing\.version\}`\}/, "edit form remounts on version");
assert.match(form, /getListingPublishMediaReadiness/, "review must surface media readiness");
assert.match(form, /Voltar para Fotos/, "review must offer return to photos");
assert.match(form, /Publicar/, "review must offer publish when draft is ready");
assert.match(form, /Salvar alterações/, "draft save must remain available without photos");
for (const field of ["version", "title", "description", "city", "state", "categoryId", "priceCents", "isPriceOnRequest", "contactOverrideWhatsappDigits", "propertyType", "areaHectares", "hasWater", "hasEnergy", "improvements", "distanceToCityKm", "regionLabel"]) {
  assert.match(ruralEdit, new RegExp(field), `rural edit initial state is missing ${field}`);
}
for (const field of ["version", "title", "description", "city", "state", "categoryId", "priceCents", "isPriceOnRequest", "contactOverrideWhatsappDigits", "brandId", "model", "year", "usageHours", "powerHp", "traction", "condition"]) {
  assert.match(machineEdit, new RegExp(field), `machine edit initial state is missing ${field}`);
}
assert.match(ruralListing, /AdminSaveFeedback/);
assert.match(machineListing, /AdminSaveFeedback/);
assert.match(saveFeedback, /Alterações salvas com sucesso\./);
assert.match(saveFeedback, /aria-live="polite"/);
assert.match(saveFeedback, /router\.replace\(path\)/, "success feedback must consume the query parameter");
assert.match(form, /Usar WhatsApp da empresa/, "listing form must offer inherit company contact");
assert.match(form, /Usar WhatsApp específico deste anúncio/, "listing form must offer custom override");
assert.match(form, /Número que aparece no site/, "listing form must show effective contact");
assert.match(form, /setInheritContact|contactOverrideWhatsappDigits: null/, "clearing custom must restore inheritance");
assert.match(ruralEdit, /companyWhatsAppDigits/, "rural edit must pass company contact");
assert.match(machineEdit, /companyWhatsAppDigits/, "machine edit must pass company contact");
assert.match(actions, /digits \|\| null/, "empty override must persist as null inheritance");
assert.doesNotMatch(actions, /service_role/i, "server CRUD must not use service role");
console.log("Admin CRUD structural assertions passed.");
