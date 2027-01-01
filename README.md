# Amplemind CRM

Multi-industry CRM with separate admin and employee logins (React, Node/Express, MySQL).

## Run locally

1. Copy `backend/.env.example` to `backend/.env` and fill in the database and admin details.
2. `npm run build`
3. `npm start`

The database tables are created automatically.

## Logins

- Admin: `/admin`. The account is created from `.env` on the first start.
- Employees: the admin creates a username and password under **Employee logins**, then shares the department login link.
- Disabling a login or marking an employee inactive signs them out.

## Deploy

Set the values from `.env.example` as environment variables (secrets) on the host, including a long random `JWT_SECRET`. Use HTTPS.

## Maintenance scripts

- `npm run crm` manages extra CRMs.
- `npm run vapid` creates push notification keys.
