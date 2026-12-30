# The major version has to be the one of the `postgres` service: pg_dump cannot
# read a newer server.
FROM postgres:18-alpine
RUN apk add --no-cache rclone \
  && install -d -o postgres -g postgres -m 700 /backups
COPY --chmod=755 backup.sh /usr/local/bin/backup
COPY --chmod=755 restore.sh /usr/local/bin/restore
# rclone only reads the environment.
ENV RCLONE_CONFIG=/dev/null
USER postgres
ENTRYPOINT []
CMD ["backup", "schedule"]
