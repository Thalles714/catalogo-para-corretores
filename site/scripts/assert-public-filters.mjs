import assert from "node:assert/strict";

function isVisibleInPublicCatalog(row) {
  return (
    row.publication_status === "published" &&
    ["available", "reserved"].includes(row.commercial_status)
  );
}

function isVisibleOnPublicDetail(row) {
  return row.publication_status === "published";
}

function isVisibleInSitemap(row) {
  return (
    row.publication_status === "published" &&
    ["available", "reserved"].includes(row.commercial_status)
  );
}

const publishedAvailable = {
  publication_status: "published",
  commercial_status: "available",
};
const publishedSold = {
  publication_status: "published",
  commercial_status: "sold",
};
const draftAvailable = {
  publication_status: "draft",
  commercial_status: "available",
};

assert.equal(isVisibleInPublicCatalog(publishedAvailable), true);
assert.equal(isVisibleInPublicCatalog(publishedSold), false);
assert.equal(isVisibleInPublicCatalog(draftAvailable), false);
assert.equal(isVisibleOnPublicDetail(publishedAvailable), true);
assert.equal(isVisibleOnPublicDetail(publishedSold), true);
assert.equal(isVisibleOnPublicDetail(draftAvailable), false);
assert.equal(isVisibleInSitemap(publishedAvailable), true);
assert.equal(isVisibleInSitemap(publishedSold), false);

console.log("assert-public-filters: OK");
