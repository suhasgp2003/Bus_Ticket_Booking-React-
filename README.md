# 🚌 Bus Ticket Booking: Frontend (React)

The web app for **GoBus**, a bus ticket booking system. Users search buses for a travel date, choose seats on a visual seat map, book, and manage or cancel their bookings. It talks to a Django REST API.

- **Live app:** https://bus-ticket-booking-react.vercel.app (the API runs on a free tier, so the first load after a while can take ~1 minute)
- **Backend repo:** [Bus_Ticket_Booking](https://github.com/suhasgp2003/Bus_Ticket_Booking) (Django REST Framework + PostgreSQL)

```
┌──────────────────────┐   HTTPS + Token auth   ┌───────────────────────┐
│  React frontend      │ ─────────────────────► │  Django REST API      │
│  (this repo, Vercel) │ ◄───────────────────── │ (Railway, PostgreSQL) │
└──────────────────────┘          JSON          └───────────────────────┘
```

## Features

- **Search by date:** pick a travel date (today up to 60 days ahead) and filter by city or bus name. The date is kept in the URL (`/buses?date=2027-01-15`), so it survives going back and can be shared.
- **Seat map:** window/aisle layout showing which seats are free on that date; select several seats and see the fare total.
- **Booking:** if someone else takes a seat first, the app shows the error and refreshes the seat map, keeping your other selections.
- **My bookings:** upcoming and past journeys shown separately; cancel upcoming ones after a confirmation dialog.
- **Dashboard:** upcoming journeys, latest reservation and booking stats.
- **Accounts:** register and log in; if the server rejects the saved token, you're signed out with a message.
- **Departed buses:** a bus that has already left today is shown as departed and can't be booked.
- **Dark mode,** responsive layout, and accessibility (keyboard support, ARIA labels, live regions, reduced-motion support).

## Tech stack

React 19 · Vite · React Router 7 · Axios · Tailwind CSS 4 · Vitest + Testing Library · deployed on Vercel

## Running locally

Prerequisites: a current Node.js LTS, and the [backend](https://github.com/suhasgp2003/Bus_Ticket_Booking) running locally.

```bash
git clone https://github.com/suhasgp2003/Bus_Ticket_Booking-React-.git
cd Bus_Ticket_Booking-React-
npm install
npm run dev        # http://localhost:5173
```

The API URL comes from `VITE_API_URL`. `.env.development` already points to a local backend:

```env
VITE_API_URL=http://localhost:8000/api
```

For production (for example in Vercel's environment settings), set `VITE_API_URL` to the deployed API, such as `https://<your-backend>.up.railway.app/api`, then redeploy: Vite bakes the value in at build time.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the test suite once |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | Run ESLint |

## Tests

Component and integration tests use Vitest, Testing Library and jsdom, with the API client mocked. They cover routing and session expiry, login and registration, searching by date, booking (including a seat taken by someone else), cancelling, past and upcoming journeys, and the API client's auth handling.

```bash
npm test
```

## Project structure

```
src/
├── api.js                 # Axios client: base URL, auth header, session-expiry handling
├── App.jsx                # Routes, login state, theme, toasts
├── main.jsx
├── index.css              # Tailwind and theme styles
├── components/
│   ├── BusList.jsx        # Search by date and city; bus results
│   ├── BusSeats.jsx       # Seat map and booking for one bus and date
│   ├── UserBookings.jsx   # Upcoming/past bookings, cancellation
│   ├── Dashboard.jsx      # Overview after login
│   ├── LoginForm.jsx
│   ├── RegisterForm.jsx
│   ├── ConfirmationDialog.jsx
│   ├── Toast.jsx
│   ├── Wrapper.jsx        # Page layout and navigation
│   └── *.test.jsx         # Tests next to the components they cover
├── utils/
│   ├── dates.js           # Travel-date helpers (local dates, booking window, departed check)
│   └── formatTime.js
└── test/setup.js          # Test setup
vercel.json                # Sends every route to index.html (client-side routing)
```

## Author

**Suhas GP** · [GitHub @suhasgp2003](https://github.com/suhasgp2003)
