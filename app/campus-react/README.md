# Smart Campus – React Frontend

Aapke `app/index.html` ka React (Vite) version. Backend (`server.js`) mein koi change nahi chahiye.

## Run karne ka tareeka (2 terminals)

1. Terminal 1 – backend:  `cd app && npm start`   (port 3000)
2. Terminal 2 – frontend: `cd frontend && npm install && npm run dev`   (port 5173)
3. Browser mein kholein: http://localhost:5173

Vite ka proxy `/api` ko automatically `localhost:3000` par bhej deta hai (vite.config.js).

## Production (sirf ek server)
`npm run build` chalayein, phir `dist/` folder ko `app/` ke andar copy karke `server.js` mein
`express.static(path.join(__dirname, 'dist'))` kar dein.

## Sections
**Student:** Dashboard · Browse resources (cards + search/filter) · New booking · My bookings (cancel)
**Admin (admin@gmail.com / 12345678):** Dashboard · Approvals queue (remarks ke saath) · All bookings (filters) · Resource inventory · Maintenance (MongoDB reports + severity chart + naya report form)

## Structure
src/api.js (saare API calls) · src/App.jsx (layout, role-based nav) · src/pages/* · src/components/*
