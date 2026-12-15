# Roadmap

Each stage starts only when the previous one is in use. One developer cannot rebuild everything at once, so the order is strict.

## Stage 0. Foundations

- [x] Concept, architecture and governance written down
- [x] Monorepo, linting, tests, CI, local services
- [x] `journal`: hash-chained append-only journal
- [ ] Close the open decisions that block Stage 1 ([open decisions](open-decisions.md)); the first place, domain, languages, hosting and server framework are closed
- [x] Public page "Built together" on areopagus.world: the path, how to take part, support; nine languages
- [ ] Three screens designed and tested with three generations: map, space, question to a person
- [ ] An hour with a lawyer: DSA duties, the shop, joint projects with money, messaging
- [ ] Association statutes with the core written in; second founder

## Stage 1. One place

A person can create a space, list skills, join a community, find people on the map and ask a question.

- [x] `identity`: passkey sign-in and mail-link sign-in
- [ ] `identity`: vouching
- [x] `places`: settlements of Europe, the map of lights, a page per place
- [x] `places`: the outline of a place on its page, kept with its source; Nice first ([ADR 0013](adr/0013-place-outlines.md))
- [x] `places`: the districts inside the first place (Iris), cut out of the open data layer; shapes and names, no numbers yet ([ADR 0014](adr/0014-derived-files.md))
- [x] `spaces`: address, name, place, skills, public page
- [x] `spaces`: download of all one's data, and deletion of one's account from /me (GDPR articles 20 and 17)
- [ ] `spaces`: blocks, themes, three-value visibility
- [ ] `spaces`: invitations from partner programmes; the person accepts, then picks which entries come over ([ADR 0012](adr/0012-partner-invitations.md))
- [ ] `skills`: dictionary import, levels, confirmations
- [x] `communities`: create, join, leave, a timeline of its own
- [ ] `communities`: roles, rules, open ledger
- [x] `questions`: ask a person, a place or everyone; answers and thanks
- [x] `search`: people by skill and place, communities by description
- [x] `moderation`: reports, decisions with reasons, hide and restore
- [ ] `moderation`: appeals inside the network (by e-mail for now)
- [x] `chronology`: events, "continues" links, the timeline on space and community pages
- [x] `apps/web`: interface in English, French and Russian; the public page served as static files
- [ ] `apps/web`: PWA with offline cache and send queue
- [x] Nightly encrypted backups at a second provider (Scaleway), kept 30 days
- [ ] Monthly restore drill on record, status page
- [x] Open data of places fetched as published and kept with its hashes (first nine sources)
- [ ] Privacy page: a section on entries carried from a partner programme, before the first invitation is sent

## Stage 2. Several places

- [ ] `governance`: votes, delegated voices, mandates
- [ ] Extended capsule: own domain, more storage, extended themes, priced from cost; prepaid years by voucher ([ADR 0012](adr/0012-partner-invitations.md))
- [ ] `shop` and `payments`: shopfronts, orders, Stripe Connect, buyer reviews
- [ ] Skill map and the profile of a place
- [ ] `messaging`: Matrix homeserver, encrypted chats, community chats, bots
- [ ] Stages of development for communities, tested on three real communities first
- [ ] External security audit before voting and the shop open
- [ ] A second person with access; two-person rule for dangerous operations

## Stage 3. Country and beyond

- [ ] `projects`: joint projects, tasks, files, shares
- [ ] Events and fundraising for places
- [ ] `library`: Scripture and the library from the earlier charter
- [ ] `federation`: ActivityPub
- [ ] Mobile app, voice and video calls
- [ ] Cryptographic secret voting, bug bounty

## Later

- Chronological feed and interest groups, with no engagement algorithm
- The world beyond Europe on the same levels and rules
