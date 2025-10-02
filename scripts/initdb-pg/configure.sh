#/bin/bash

# Modify default max_connections option
echo "max_connections = 1000" >> /var/lib/postgresql/data/postgresql.conf

# Create database if not exists
DB_NAME="chess"
DB_EXIST=$(psql -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'")
if [ "$DB_EXIST" != "1" ]; then
  psql -U postgres -c "CREATE DATABASE $DB_NAME"
fi
