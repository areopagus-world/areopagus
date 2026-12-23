# 0015. A portrait is a picture the app wrote itself, kept in PostgreSQL

- Status: Proposed
- Date: 2026-12-23

## Context

A capsule without a face reads as a form, not as a person. The first picture the network takes
from people is the portrait of a capsule. A file sent by a person is the most dangerous thing a
site can keep and serve: it may be something else than it claims, it may carry the place where it
was taken, and it may be made to exhaust the memory of whoever decodes it. ADR 0006 asks that
uploads be served from a separate domain. ADR 0002 keeps everything valuable in PostgreSQL. The
network is small, runs on one application with little memory, and has no object storage wired
into the app yet: the storage at the second provider holds the nightly copies and the open data.

## Decision

The file a person sends is never kept and never served. The app decodes it, turns it upright, cuts
it to a square, shrinks it to 512 pixels a side and writes it again as WebP; only JPEG, PNG and
WebP are read, at most 8 MB and 50 million pixels. What is kept is that new picture, in the table
`space_portraits` next to the capsule, at most 256 kB. It is served from the address of the
capsule (`/<handle>/portrait`) as an image and nothing else: fixed content type, `nosniff`, a
content security policy that allows nothing.

## Consequences

- Hidden data of the file (place, camera, date, thumbnail) does not reach the site, because the
  picture is written anew. A test checks it.
- A file that is not a picture, or is a picture of a kind that can carry code (SVG), is refused
  before anything is stored.
- The portrait is in the nightly copies, in the download of one's own data, and goes with the
  capsule and the account, with no second system to keep in step.
- The separate domain of ADR 0006 is not used for portraits: the reason for it is a file served as
  the person sent it, and no such file exists here. It stays the rule for any upload served as
  sent.
- Decoding costs memory and processor time on the one application. The limits above bound it; if
  portraits ever load the app, the work moves to a queue.
- The database grows by about 50 kB per portrait. At a hundred thousand capsules that is 5 GB,
  the point at which portraits move to object storage; `src/spaces/portrait-store.ts` is the only
  file that changes then.
- The app gains its first native dependency, `sharp`, which ships ready-made binaries for the
  machines we build on.

## Alternatives considered

- **Object storage at the second provider from the start.** Right for photos in the chronology
  and for video, which come later. For one small picture per capsule it adds keys, a second
  system to back up and erase, and a second place for a deletion to be forgotten.
- **Keeping the file as sent and resizing on request.** Keeps hidden data and the risks of the
  original file on the site.
- **Resizing in the browser.** Lighter for the server and for slow connections, but forms have to
  work without JavaScript, and the server could not trust the result anyway. It can be added
  later on top of this, to shorten the upload.
- **Avatars from an outside service by e-mail hash.** Sends a trace of every visitor of a page to
  a third party.
