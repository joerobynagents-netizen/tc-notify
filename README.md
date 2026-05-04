# TC Notify — TrialConnect Patient Notification Service

A standalone, GDPR-compliant patient notification service for TrialConnect. Captures patient emails, matches them to new clinical trials via ClinicalTrials.gov, and sends weekly digest emails.

## Features

- **Double opt-in** — subscribers must confirm via email before receiving alerts
- **GDPR compliant from day one** — explicit consent, right to erasure, data portability, privacy policy
- **One-click unsubscribe** — instant deactivation, data purged within 24h
- **ClinicalTrials.gov integration** — real-time trial matching by condition and location
- **Resend email delivery** — or console logging for development
- **Rate limiting** — 5 subscription attempts per IP per hour
- **Auto-cleanup** — inactive subscribers deleted after 12 months
- **Full audit trail** — all consent actions logged with timestamps

## Tech Stack

- Node.js + Express
- SQLite via better-sqlite3
- Resend for email delivery
- ClinicalTrials.gov API v2

## Quick Start

```bash
# Clone
git clone https://github.com/joerobynagents-netizen/tc-notify.git
cd tc-notify

# Install
npm install

# Configure
cp .env.example .env
# Edit .env with your settings

# Run
node index.js
```

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Server port |
| `RESEND_API_KEY` | — | Resend API key (omit to log emails to console) |
| `FROM_EMAIL` | `alerts@trialconnect.uk` | Sender email address |
| `FROM_NAME` | `TrialConnect Alerts` | Sender name |
| `BASE_URL` | `http://localhost:3001` | Public base URL for links |
| `API_KEY` | — | API key for protected routes (digest trigger) |
| `DATABASE_PATH` | `./data/tc-notify.db` | SQLite database path |

## API Endpoints

### Subscribe
```
POST /api/subscribe
Body: { email, conditions: string[], treatmentStage, postcode, consent: true }
```

### Verify Email
```
GET /api/verify/:token
```

### Unsubscribe
```
GET /api/unsubscribe/:token
```

### GDPR Data Export
```
GET /api/export/:token
```

### GDPR Right to Erasure
```
DELETE /api/delete/:token
```

### Trigger Weekly Digest
```
POST /api/digest/send
Header: X-API-Key: <your-api-key>
```

### Health Check
```
GET /api/health
```

## Database

SQLite with three tables:
- **subscribers** — email, conditions, consent, verification tokens
- **consent_log** — audit trail of all consent actions
- **digest_log** — history of sent digests

Schema is auto-created on first run. No migration setup needed.

## GDPR Compliance

- ✅ Double opt-in email verification
- ✅ Explicit consent checkbox (not pre-checked)
- ✅ Full UK GDPR privacy policy at `/privacy`
- ✅ One-click unsubscribe in every email
- ✅ Right to erasure API (`DELETE /api/delete/:token`)
- ✅ Right to portability API (`GET /api/export/:token`)
- ✅ Data minimisation — only email, condition names, optional postcode
- ✅ No medical records stored
- ✅ Auto-cleanup of inactive subscribers (12 months)
- ✅ Full consent audit trail
- ✅ Data deleted within 24h of unsubscribe
- ✅ No tracking cookies

## Project Structure

```
tc-notify/
├── index.js              # Express server entry point
├── db/
│   ├── schema.sql        # Database schema
│   ├── database.js       # SQLite connection
│   └── migrations.js     # Schema migrations
├── routes/
│   ├── subscribe.js      # POST /api/subscribe
│   ├── verify.js         # GET /api/verify/:token
│   ├── unsubscribe.js    # GET /api/unsubscribe/:token
│   ├── export.js         # GET /api/export/:token
│   ├── delete.js         # DELETE /api/delete/:token
│   └── digest.js         # POST /api/digest/send
├── services/
│   ├── email.js          # Resend integration
│   ├── matcher.js        # ClinicalTrials.gov matching
│   └── cleanup.js        # Auto-cleanup service
├── templates/
│   ├── confirmation-email.html
│   ├── digest-email.html
│   ├── unsubscribe-confirm.html
│   └── privacy-policy.html
├── public/
│   ├── privacy.html
│   ├── verify-success.html
│   └── unsubscribe-success.html
├── middleware/
│   └── rateLimit.js
└── .env.example
```

## License

UNLICENSED — proprietary to Clinical Vendor Compare Limited.
