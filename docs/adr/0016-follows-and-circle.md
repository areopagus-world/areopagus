# 0016. Following is one-sided; two who follow each other are a circle; nobody is counted

- Status: Proposed
- Date: 2026-12-23

## Context

A capsule stood alone: a person could ask its owner a question and nothing else. People need a way
to keep someone in view and to show who they stand with. The founder decided the shape on
2026-12-23: following from one side is a subscription, following from both sides makes two people
each other's own. ADR 0003 rules out follower counts and anything that ranks people. ADR 0004
gives weight in votes only through a voice a person entrusts to a leader, which is a different act
from following.

## Decision

A capsule may follow another capsule, one-sidedly and without asking. Whom a capsule follows is
seen by its owner and by the owner of the followed capsule, nobody else. When two capsules follow
each other they are in each other's circle, and both public pages show it. Nothing is counted for
show: no number of followers, of follows or of people in a circle appears anywhere, not even to the
owner. The owner of a capsule may remove a capsule from those that follow theirs.

## Consequences

- The only public trace of following is mutual, so both people chose it.
- A public page shows the latest twelve of a circle, without a total and without a full list, so a
  circle cannot be read as a score.
- The owner learns that someone follows them as a yes or a no on their own page, then sees who.
- Following carries no weight anywhere: not in votes (ADR 0004), not in search, not in the order
  of anything.
- Following does not deliver anything yet. The network has a chronology on each page instead of
  a feed; whether a person sees what is new among those they follow is a separate decision.
- Removing a follower does not stop them from following again. Blocking is a separate decision,
  to be taken with moderation.
- A capsule may follow at most 500 others, which keeps following a human act.

## Alternatives considered

- **Friendship by request and acceptance.** Asks the other person to answer before anything
  happens, and leaves requests hanging. Two one-sided follows reach the same circle with no
  waiting state to manage.
- **Public lists of followers and follows.** Turns into a count at a glance and shows ties that
  only one side chose.
- **Following with numbers shown to the owner only.** Still a score, kept in private; ADR 0003
  says no counts anywhere.
