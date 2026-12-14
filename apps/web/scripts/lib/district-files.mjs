// What scripts/build-districts.mjs reads and writes around the districts of a place.

/** What the generated list of districts looks like. */
export const DISTRICT_INDEX = {
  script: "scripts/build-districts.mjs",
  type: "DistrictList",
  module: "../districts",
  name: "DISTRICTS",
  prefix: "d",
};

/** A French commune by its Insee code; Corsica is 2A and 2B. */
export const INSEE = /^(\d{2}|2[AB])\d{3}$/;

/**
 * The newest fetched file of the sources whose id starts with `prefix`, from the manifests of the
 * raw layer: the latest run that holds one, and in it the source with the greatest id, which for
 * ids ending in a year is the latest edition.
 */
export function latestSource(manifests, prefix) {
  const runs = [...manifests].sort((a, b) =>
    String(a?.generatedAt) < String(b?.generatedAt) ? 1 : -1,
  );
  for (const run of runs) {
    const found = (run?.sources ?? [])
      .filter((source) => String(source?.id).startsWith(prefix) && source.files?.[0]?.key)
      .sort((a, b) => (a.id < b.id ? 1 : -1))[0];
    if (!found) continue;
    const file = found.files[0];
    return {
      id: found.id,
      publisher: found.publisher,
      licence: found.licence,
      attribution: found.attribution,
      page: found.page,
      key: file.key,
      sha256: file.sha256,
      fetched: String(found.fetchedAt ?? run.generatedAt).slice(0, 10),
    };
  }
  throw new Error(`no fetched file of a source "${prefix}…" in the manifests`);
}

/** The file of district shapes: the fields first, then one district per line. */
export function serializeGeometry(geometry) {
  const { districts, ...fields } = geometry;
  const head = Object.entries(fields)
    .map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)},\n`)
    .join("");
  const body = districts.map((district) => `    ${JSON.stringify(district)}`).join(",\n");
  return `{\n${head}  "districts": [\n${body}\n  ]\n}\n`;
}
