#!/usr/bin/env bash
# Prints what each fetched file holds: the entries of an archive, the first lines of a CSV,
# the columns of a Parquet file. Nothing is changed. A file is read by what it starts with, not
# by its name: a publisher may hand out an archive at an address that promises a single file.
# Parquet needs the Python module duckdb.
#
#   scripts/data/describe.sh .data > .data/schemas/today.md
set -uo pipefail

dir="${1:?usage: describe.sh FOLDER}"

# The first two lines, ending with a line break even when the file has none.
sample() {
  head -c 6000 | head -n 2
  echo
}

# What a file is, from its first bytes. The name only tells text from the unknown.
kind_of() {
  case "$(head -c 4 "$1" | od -An -tx1 | tr -d ' \n')" in
    504b0304) echo zip ;;
    50415231) echo parquet ;;
    1f8b*) echo gzip ;;
    *)
      case "$1" in
        *.csv | *.CSV | *.txt) echo text ;;
        *) echo unknown ;;
      esac
      ;;
  esac
}

# What the name promises, in the same words.
named_as() {
  case "$1" in
    *.zip) echo zip ;;
    *.parquet) echo parquet ;;
    *.gz) echo gzip ;;
    *.csv | *.CSV | *.txt) echo text ;;
    *) echo unknown ;;
  esac
}

in_words() {
  case "$1" in
    zip) echo "a zip archive" ;;
    parquet) echo "a Parquet file" ;;
    gzip) echo "a gzip file" ;;
    text) echo "text" ;;
    *) echo "something else" ;;
  esac
}

# The number of rows and the columns of a Parquet file, or the reason it could not be read.
parquet() {
  echo '```'
  python3 - "$1" <<'PY'
import sys

try:
    import duckdb
except ImportError:
    print("the Python module duckdb is not installed")
    sys.exit(0)

path = sys.argv[1]
try:
    rows = duckdb.execute("SELECT count(*) FROM read_parquet(?)", [path]).fetchone()[0]
    columns = duckdb.execute("DESCRIBE SELECT * FROM read_parquet(?)", [path]).fetchall()
except Exception as error:
    reason = (str(error).splitlines() or ["no reason given"])[0]
    print(f"could not be read as Parquet: {reason}")
    sys.exit(0)
print(f"{rows} rows")
for name, kind, *_ in columns:
    print(f"{name}: {kind}")
PY
  echo '```'
}

# The entries of a zip archive, with a look inside the ones we can read.
archive() {
  unzip -Z1 "$1" | while read -r entry; do
    echo "- $entry"
    case "$entry" in
      *.csv | *.CSV | *.txt)
        echo
        echo '```'
        unzip -p "$1" "$entry" 2>/dev/null | sample
        echo '```'
        ;;
      *.parquet)
        inner="$(mktemp)"
        unzip -p "$1" "$entry" >"$inner" 2>/dev/null
        echo
        parquet "$inner"
        rm -f "$inner"
        ;;
    esac
  done
}

echo "# What the fetched files hold"
find "$dir/raw" -type f | sort | while read -r file; do
  echo
  echo "## ${file#"$dir"/}"
  echo
  echo "$(wc -c <"$file" | tr -d ' ') bytes"
  echo
  kind="$(kind_of "$file")"
  named="$(named_as "$file")"
  if [ "$kind" != "$named" ] && [ "$kind" != unknown ]; then
    echo "The name says $(in_words "$named"); the file is $(in_words "$kind")."
    echo
  fi
  case "$kind" in
    zip) archive "$file" ;;
    parquet) parquet "$file" ;;
    gzip)
      echo '```'
      gzip -dc "$file" 2>/dev/null | sample
      echo '```'
      ;;
    text)
      echo '```'
      sample <"$file"
      echo '```'
      ;;
    *) echo "not described" ;;
  esac
done
exit 0
