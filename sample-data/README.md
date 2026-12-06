# Sample data (fictional)
Upload one file at a time, in order (frame numbers stay stable):
1. 01-photo.png  2. 02-photo.png  3. 03-photo.png  4. 04-photo.png  5. 05-photo.png  6. 06-voice-ms.m4a (Malay voice note)
Extra photos: 07-photo.png  08-photo.png  09-photo.png  10-photo.png
Description: paste description.txt. Profile: profile.txt. Images should be synthetic, not real photos.
TEMPORARY: 07–10 are screenshots of real press photos used for the demo only — remove/replace after the demo.
Officer: see officer.txt (dashboard login, seed command, sample report ids).

Flags: the duplicate check compares the SHA-256 of every media file across reports, so any file
already used in a registered report will be flagged. Replace all media files with new ones before a
fresh demo. The profile uses Kuala Selangor / 2026-11-18 (inside the recorded flood window) and
photos must not carry an EXIF date before 2026-11-17, so no other flag should fire.
