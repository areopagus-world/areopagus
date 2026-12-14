# 0013. The outline of a place is a small file kept with the app, with its source

- Status: Proposed
- Date: 2026-12-14

## Context

The page of a place has to show its limits, and the first snapshot of a place has to know which
cells and districts lie inside them. The roadmap named OpenStreetMap as the source. Nice is the
first place. The statistics we fetch for it (ADR 0011) are keyed by the Insee code of the commune,
and the French state publishes commune outlines addressed by the same code, built from the ADMIN
EXPRESS product of IGN. That dataset is under the ODbL, the licence of OpenStreetMap, so the
licence does not decide between the two. The app is built with little memory: a three-megabyte
JSON file once stopped the build.

## Decision

The outline of a place is one file in `apps/web/src/places/boundaries`, fetched by a script on a
developer's machine and committed. The file carries its publisher, licence, attribution, the
address it came from, the day and the SHA-256 of the answer. For a French commune the source is
the national geography API, asked by Insee code. For a place in another country the source is
chosen when the first one is needed; OpenStreetMap is the default. A page draws an outline only
when the point of the place lies inside it.

## Consequences

- No network call at build or at run time; a new or changed outline is a pull request with a
  readable diff.
- The geometry and the statistics of a French place share one key, the Insee code.
- The source is named under every picture. The files stay public under the ODbL, apart from the
  AGPL of the code. Our reading of the ODbL duties goes on the list for the lawyer.
- An outline is refused above 5 000 points. A heavier one has to be generalised first.
- An outline goes stale when communes merge or limits move. Fetching it again shows the change in
  the hash and in the diff.
- This fits tens of places. With hundreds, outlines move to the database or to tiles, by a later
  record.
- Districts inside a place (IRIS, quarters) are not covered here: they are larger files and go
  through the raw layer of ADR 0011.

## Alternatives considered

- **OpenStreetMap through Overpass, for France too.** Addressed by relation id, which then has to
  be matched to the Insee code, and the line can move with any edit. It remains the source where
  no national publisher offers the same.
- **The ADMIN EXPRESS archive of IGN itself.** Under the Licence Ouverte, but a national archive
  that needs GIS tools to cut one commune out of it.
- **PostGIS.** Right for many places and for queries by area; for one place it adds an extension
  and an import step to every deploy.
- **Fetching the outline when the page is asked for.** Makes every place page depend on a third
  party being up.
