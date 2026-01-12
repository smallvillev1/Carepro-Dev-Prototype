# CarePro Dev Prototype

CarePro is Africa’s most trusted, technology-enabled care services marketplace. This is a functional MVP prototype demonstrating the core user journeys for both Clients and Caregivers.

## Features

### Client Journey
- **Service Discovery**: Browse available care services (Elderly Care, Nanny, etc.).
- **Caregiver Evaluation**: View caregivers filtered by service type, with ratings and verification badges.
- **Booking**: "Book Now" flow with a modal to capture booking details (Name, Date, Time).
- **Reviews**: "My Bookings" section allows clients to complete jobs and leave star ratings + comments.

### Caregiver Journey
- **Signup**: "Become a Caregiver" flow with registration modal.
- **Dashboard**: Caregivers have a dashboard to view and "Accept" available jobs (sourced from client bookings).

## Tech Stack
- **Frontend**: HTML5, CSS3, Vanilla JavaScript (Mock SPA behavior).
- **Backend**: Node.js, Express.js (Mock In-Memory Database).

## Setup & Running

1. **Install Dependencies**:
   ```bash
   cd server
   npm install
   ```

2. **Start the Server**:
   ```bash
   npm start
   ```
   The server will run on `http://localhost:3000`.

## API Endpoints (Mock)
- `GET /api/services` - List all services
- `GET /api/caregivers?serviceId=X` - Filter caregivers
- `POST /api/bookings` - Create a booking
- `POST /api/caregivers/signup` - Register a caregiver
- `GET /api/caregiver/jobs` - List jobs for dashboard
- `GET /api/client/bookings` - List client bookings
- `POST /api/reviews` - Submit a review

---
*Created by CarePro Engineering Team*
