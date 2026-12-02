#!/bin/sh
# Turns DATABASE_URL (postgresql://user:pass@host/db?sslmode=require) into the settings Spring Boot expects,
# then starts the app on the port Vercel gives us.
if [ -n "$DATABASE_URL" ]; then
  rest="${DATABASE_URL#*://}"
  creds="${rest%%@*}"
  hostdb="${rest#*@}"
  export SPRING_DATASOURCE_URL="jdbc:postgresql://${hostdb}"
  export SPRING_DATASOURCE_USERNAME="${creds%%:*}"
  export SPRING_DATASOURCE_PASSWORD="${creds#*:}"
fi
exec java -Dserver.port="${PORT:-8080}" -jar /app/app.jar
