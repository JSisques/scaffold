# Automatic PostgreSQL backups in infra/compose

Issue: https://github.com/JSisques/scaffold/issues/84. One pull request, `feat/infra-compose-backups`.

## Specs

- S1. "The backups are made without anyone doing anything, and also after restarting the server". "How often and how many are configurable."
- S2. "The old ones are deleted, but only after a new one was made correctly".
- S3. "An incomplete backup is never kept as a good one".
- S4. "A failed backup can be noticed without reading the logs".
- S5. "CI restores a backup and finds the same rows": "makes a backup and restores it in an empty database".
- S6. "The script does not overwrite a database that has data without an explicit confirmation".
- S7. "No password appears in the logs, and only the owner can read the files".
- S8. "The README explains how to restore, how to copy them outside, and what can be lost between two backups". "A backup on the same disk does not help if the disk fails, and the README says so."
- S9. "A copy outside the server, optional, in storage compatible with S3."

"Only for `infra/compose`. A managed database has its own backups."

## Tasks

- [x] T1. Service, scripts, test in CI and README (S1-S9). Inline.
- [x] T2. Pull request.

## Log

- L1. "En su propio worktree tenemos que hacer esta https://github.com/JSisques/scaffold/issues/84"
- L2. The scripts are in an image of their own, `backup`, because a server with the published images only downloads the compose files. The old copies in the bucket are left to its lifecycle rules, so the server needs no permission to delete them.
- L3. T1 done: `.github/scripts/check-backups.sh` passes, with `rclone serve s3` as the bucket. Not tried against a real provider of S3.
- L4. Independent verification: S1-S9 met. Fixed what it and the native review found: a server that stops answering, a restore that failed without saying why, files with other names, and gaps of the README.
- L5. After the merge of #162, the verification found that a restore waits for a copy to a bucket that does not answer. Now they have different locks, and only a backup makes a restore wait. "Si hazlo".
- L6. The verification of L5 found that a backup whose lock could not be opened went on without it. It now fails before it starts, as before.
