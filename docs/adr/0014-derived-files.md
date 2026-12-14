# 0014. What is cut out of the raw layer for a place is kept as small files with the app

- Status: Proposed
- Date: 2026-12-14

## Context

ADR 0011 keeps open data unchanged in object storage and says that derived tables and tiles are
built from it in later steps. The first thing to derive is the districts of a place: for Nice,
the Iris of Insee out of a national file of 134 MB. The app builds and runs with little memory
and may not depend on the bucket. A slice of a place, with editions by date and thresholds, is
not designed yet: the catalog of parameters is a draft. Numbers by district shown without
accepted thresholds would rank districts against each other, which the project decided not to do.

## Decision

What is cut out of the raw layer for a place is built by a workflow started by hand, where the
key of the bucket is, and comes into the repository by pull request as small files named by the
id of the place. Each file names the object of the raw layer it came from, by key and SHA-256,
and the workflow checks that hash before it cuts. For districts: the shapes beside the app, a
picture drawn from them ahead of time, and the list of names, which is all the app loads. Only
shapes and names are derived now; numbers wait for the thresholds.

## Consequences

- A place page needs no network and no database for its districts, and the picture is one
  cacheable file whatever the detail of the source.
- Every derived file can be built again from the raw layer and compared; the tests refuse a
  picture or a list that the code would not draw from the shapes.
- The shapes of a place weigh hundreds of kilobytes of text in git. That fits tens of places.
- A change in the districts is a pull request a person reads, not a silent update.
- The districts follow one edition of the geography. Statistics published in another edition
  may carry codes that are absent; the step that joins them must report those.
- When the slice is designed, its numbers go to PostgreSQL by a later record, and the districts
  may follow them there.

## Alternatives considered

- **Tables in PostgreSQL now.** Needs a loader that writes to the production database from a
  workflow, and a model of editions that would be built for a catalog not yet accepted.
- **Read the bucket from the app.** Makes a place page depend on object storage and puts its key
  in the app.
- **Let the workflow open the pull request itself.** Gives a workflow that handles outside data
  the right to write to the repository, and its pull requests would not start the checks.
