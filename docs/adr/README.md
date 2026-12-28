# Decision records

A decision that shapes the product or the architecture is written down here once it is made. A record is short: the context, the decision, what follows from it. A record is never edited to say something else; a later record supersedes it.

| #    | Decision                                                                                                        | Status   | Date       |
| ---- | --------------------------------------------------------------------------------------------------------------- | -------- | ---------- |
| 0001 | [Modular monolith](0001-modular-monolith.md)                                                                    | Accepted | 2026-09-23 |
| 0002 | [PostgreSQL as the single source of truth](0002-postgres-single-source-of-truth.md)                             | Accepted | 2026-11-14 |
| 0003 | [No scoring of individual people](0003-no-individual-scoring.md)                                                | Accepted | 2026-11-14 |
| 0004 | [One voice per space, delegated to chosen leaders](0004-delegated-voting.md)                                    | Accepted | 2026-11-14 |
| 0005 | [Matrix for encrypted messaging](0005-matrix-for-messaging.md)                                                  | Accepted | 2026-11-14 |
| 0006 | [No custom code in spaces](0006-no-custom-code-in-spaces.md)                                                    | Proposed | 2026-11-14 |
| 0007 | [First slice: one Next.js app on Clever Cloud](0007-first-slice-next-on-clever-cloud.md)                        | Accepted | 2026-11-14 |
| 0008 | [Snapshots describe places and are shown only as a summary](0008-place-snapshots.md)                            | Accepted | 2026-11-15 |
| 0009 | [A level belongs to a deed, never to a person](0009-levels-on-deeds.md)                                         | Accepted | 2026-11-15 |
| 0010 | [A person keeps their own spiral](0010-own-spiral.md)                                                           | Accepted | 2026-11-18 |
| 0011 | [Open data is fetched outside the app and kept unchanged](0011-open-data-raw-layer.md)                          | Accepted | 2026-11-18 |
| 0012 | [A partner may invite a person to a capsule, never make one for them](0012-partner-invitations.md)              | Proposed | 2026-11-25 |
| 0013 | [The outline of a place is a small file kept with the app, with its source](0013-place-outlines.md)             | Proposed | 2026-12-14 |
| 0014 | [What is cut out of the raw layer for a place is kept as small files with the app](0014-derived-files.md)       | Proposed | 2026-12-14 |
| 0015 | [A portrait is a picture the app wrote itself, kept in PostgreSQL](0015-portraits.md)                           | Proposed | 2026-12-23 |
| 0016 | [Following is one-sided; two who follow each other are a circle; nobody is counted](0016-follows-and-circle.md) | Proposed | 2026-12-23 |
| 0017 | [A capsule has a wall, and its owner decides who writes on it](0017-wall.md)                                    | Proposed | 2026-12-28 |
| 0018 | [A capsule carries an intent: one line and a day, never rewritten](0018-intent.md)                              | Proposed | 2026-12-28 |

To add one, copy [0000-template.md](0000-template.md), take the next number and open a pull request. Questions still open are in [open-decisions.md](../open-decisions.md).
