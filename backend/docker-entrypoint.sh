#!/bin/sh
set -e

# Prepare the database (baseline pre-Prisma volumes, apply migrations, seed
# an empty database), then hand the process over to the server.
node dist/database/prepare.js
exec node dist/server.js
