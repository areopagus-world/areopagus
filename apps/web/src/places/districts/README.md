# Districts of places

For a place that has an outline, the districts inside it: in France the Iris of Insee, about two
thousand residents each. Three things are kept for a place, all named by its id:

| Where                            | What                                                                    |
| -------------------------------- | ----------------------------------------------------------------------- |
| `apps/web/data/districts/`       | the shapes, one district per line; never loaded by the app              |
| `apps/web/public/map/districts/` | the picture the place page shows, drawn from the shapes                 |
| here                             | the names of the districts and the size of the picture, with `index.ts` |

Each says which file of the raw layer it was cut from, by its key and SHA-256. The reasons are in
[ADR 0014](../../../../../docs/adr/0014-derived-files.md).

## Cutting them out of the raw layer

The shapes come from Contours... IRIS in the bucket of open data, so they are cut where the key of
the bucket is: Actions, **districts**, **Run workflow**. Then bring the result into a branch:

```
rm -rf .data/districts-run
gh run download RUN -n districts -D .data/districts-run
cp -R .data/districts-run/ apps/web/
pnpm test
```

Commit the three folders together. The tests refuse a picture or a list that is not what the code
draws from the shapes.

## Drawing again

After a change to the drawing code or to an outline, no bucket is needed:

```
pnpm --filter @areopagus/web districts --redraw
```

The shapes are data, not code: they are available under the licence their source names (Licence
Ouverte 2.0 for Contours... IRIS), not under the AGPL that covers the code around them.
