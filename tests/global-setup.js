// DEV ONLY — before each test run, clear the LOCAL per-IP rate-limit counters
// (uploads/ratelimit in this working copy) so creating test cards isn't throttled.
// Never touches the server: uploads/ is git-ignored and excluded from deploy.
const fs = require('fs');
const path = require('path');

module.exports = async () => {
  const dir = path.resolve(__dirname, '..', 'uploads', 'ratelimit');
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir)) {
    if (f.endsWith('.txt')) fs.unlinkSync(path.join(dir, f));
  }
};
