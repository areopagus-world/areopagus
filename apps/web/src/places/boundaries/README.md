# Outlines of places

One file per place, named by the id of the place. Each file says who published the outline, under
which licence, where it was fetched and on which day, with the hash of the answer as it arrived.
The reasons are in [ADR 0013](../../../../../docs/adr/0013-place-outlines.md).

To add or refresh one, on your own machine:

```
pnpm --filter @areopagus/web boundary --place 2990440 --insee 06088
```

`--place` is the number at the end of the address of the place page, `--insee` the code of the
French commune. The command rewrites `index.ts`; commit the whole folder.

The files are data, not code: each is available under the licence it names (ODbL 1.0 for French
communes), not under the AGPL that covers the code around them.
