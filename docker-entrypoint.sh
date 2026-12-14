#!/bin/sh
# Start of the API container: pending migrations first, then the server
set -e
node node_modules/typeorm/cli.js -d build/database/config/ormconfig.js migration:run
exec node build/index.js
