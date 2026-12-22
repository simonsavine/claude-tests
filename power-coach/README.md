# Powerbuilding coach

Writes and adjusts squat, bench, deadlift and press training plus size work, and logs it. Open `index.html`; there is no build step.

- `coach.js`: the rules (four-week blocks, max estimates, progression, volume). Pure functions; test with `node --test`
- `app.js`: screens and storage. Published as an artifact it uses the viewer's private `db` rows; opened as a file it uses localStorage
