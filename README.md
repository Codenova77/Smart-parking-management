# ParkZen

A parking marketplace for a college demonstration. A space owner can publish six bays at ₹30 an hour. A driver can find the listing, reserve P01 for two hours and show a ticket at the gate. The owner checks the vehicle in and out. The dashboard then records ₹60 in simulated earnings.

![Illustration of the ParkZen car park](public/city.svg)

[Five-minute presentation and viva](docs/presentation.md) · [Database and API](docs/architecture.md)

## Try the demo

The app opens as Aarav, a driver. Use the profile button to switch between Aarav, Meera (owner) and Zoya (second driver). The addresses, positions and past bookings are illustrative. No payments are processed.

- Select **List a space** to switch to Meera's dashboard. Use **List a space** there to publish a listing.
- Switch to Aarav, choose the same vehicle type, select the listing and reserve a numbered bay.
- Save the ticket code. Switch to Zoya to see the occupied bay, then to Meera to verify the ticket and release the bay.
- **Reset demo data** restores the fictional listings and clears changes in this browser. Each tab can keep a different profile. The tabs share data on the same origin.

The demo stores data in local storage. A second device or private window has a separate copy. For a shared database, use the account mode below.

## Deploy on Vercel

1. Import the repository at its root. Choose the branch containing this README and `vercel.json`.
2. Use the **Other** preset and the repository settings. The build copies browser libraries to `public/vendor`. Vercel serves `public` and runs `api/parking.js` at `/api/parking`.
3. Leave both environment variables unset for a presentation. Deploy, then open the site and check for the **Demo** profile.

### Shared accounts

Configure both values in the Vercel project and redeploy. The server rejects incomplete configuration.

| Variable | Value |
| --- | --- |
| `MONGODB_URI` | A fresh Atlas connection string with read and write access to the `parkzen_v1` database |
| `JWT_SECRET` | A private random signing key of at least 32 characters |

Use a dedicated database user and allow the server's network to reach Atlas. Keep secrets out of Git. Generate a signing key locally with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.

Account mode starts empty. Register an owner and publish a space first. Sign out and register a driver with a different email, or use a separate browser profile. Demo records stay local and never migrate into MongoDB.

## Run locally

Use Node.js 22.9+ or 24 and npm. Run from the repository root.

```sh
npm install
npm run build
npm test
npm start
```

Open [localhost:4173](http://127.0.0.1:4173). For account mode, copy `.env.example` to `.env` and set both values before starting. The app requires HTTP or HTTPS. Opening the HTML file directly will skip the API.

## How it works

| Area | Implementation |
| --- | --- |
| Search | Filter names and addresses, select vehicle and time, sort by straight-line distance. Location access is optional. |
| Map | Leaflet markers show hourly rates. OpenStreetMap provides map tiles. Coordinates can also be entered manually. |
| Availability | Choose a stay of 30 minutes to 12 hours in half-hour increments, up to 30 days ahead. All times use IST. |
| Reservation | The server checks the vehicle, bay number, opening hours and conflicts before accepting the calculated fee. |
| Ticket | The QR holds a ten-character code. Read it with a QR reader or type the printed code into the owner's check-in form. |
| Earnings | Chart.js shows seven days of completed stays. Early checkout releases the bay and retains the booked price. |

## Project structure

- `public/app.js` handles navigation, forms and refreshes.
- `public/ui.js` and `public/visuals.js` render tickets, parking layouts, charts and maps.
- `public/client.js` selects browser storage or the server.
- `public/parking.js` contains the rules used by both modes.
- `api/parking.js` handles sessions, access checks and MongoDB writes.
- `test/booking.test.js` checks rules and competing requests without a running database.
- `scripts/integration.js` exercises the API against a disposable MongoDB instance. `scripts/presentation.js` drives Chrome and captures the demonstration. The GitHub workflow configures both.

## Scope

A listing covers one vehicle type and up to 24 bays. Create separate listings for mixed facilities. Hours use whole hours within one day, with a 24-hour option. Availability comes from bookings and check-ins. There are no physical sensors, automated gates or bank transactions.

The shared database design is for small demonstrations. Before public use, separate growing booking histories, add abuse protection and account recovery, and arrange a map tile provider suited to the traffic. Map tiles and the optional web font require internet access.

Built on the original [Smart Parking Management](https://github.com/Codenova77/Smart-parking-management) project by Codenova77.
