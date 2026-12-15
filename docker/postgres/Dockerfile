# The local database for development: PostgreSQL 16 with the two extensions the migrations create,
# pgvector and PostGIS. No published image carries both on a supported Debian for every processor,
# so pgvector's own image gets PostGIS from the PostgreSQL package repository.
FROM pgvector/pgvector:pg16
RUN apt-get update \
  && apt-get install -y --no-install-recommends postgresql-16-postgis-3 \
  && rm -rf /var/lib/apt/lists/*
