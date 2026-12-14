#!/usr/bin/env python3
"""Prints the Iris districts of the given communes, one JSON object per line.

    python3 scripts/data/iris-of-communes.py contours_iris.parquet 06088 [06011 ...]

Reads the GeoParquet file of Contours... IRIS as IGN publishes it, in WGS 84. Each line holds
the commune, the code, name and type of the district, and its shape as GeoJSON, smallest code
first. Nothing is simplified here. Needs the Python module duckdb, version 2 or later.
"""
import json
import sys

import duckdb

NEEDED = ["code_insee", "code_iris", "nom_iris", "type_iris", "geometrie"]


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__, file=sys.stderr)
        return 2
    path, communes = sys.argv[1], sys.argv[2:]
    columns = {
        row[0]
        for row in duckdb.execute("DESCRIBE SELECT * FROM read_parquet(?)", [path]).fetchall()
    }
    missing = [name for name in NEEDED if name not in columns]
    if missing:
        print(f"{path}: no column {', '.join(missing)}", file=sys.stderr)
        return 1
    rows = duckdb.execute(
        """
        SELECT code_insee, code_iris, nom_iris, type_iris, ST_AsGeoJSON(geometrie)
        FROM read_parquet(?)
        WHERE code_insee IN (SELECT unnest(?))
        ORDER BY code_iris
        """,
        [path, communes],
    ).fetchall()
    for commune, code, name, kind, geometry in rows:
        line = {
            "commune": commune,
            "code": code,
            "name": name,
            "type": kind,
            "geometry": json.loads(geometry),
        }
        print(json.dumps(line, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
