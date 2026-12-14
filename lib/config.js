// Fixed facts and the DEFAULT network.
// The live network (stops, buses, timings, fares, settings) is in the database and edited in the admin panel.
// DEFAULT_NETWORK is used only when the database is not connected or the step-2 tables are missing,
// and it mirrors the starting rows in supabase/002_admin_network.sql.
// Plain ESM with no imports: works in server code, client code and node scripts.

export const BRAND = {
  name: "L D Tours & Travels",
  legalName: "Laxmi Dipak Tours and Travels",
  domain: "ldbus.com",
};

export const DECKS = [
  { id: "L", name: "Lower deck" },
  { id: "U", name: "Upper deck" },
];

// Bus berth layouts: berths left of the aisle + right of the aisle, per row.
export const LAYOUTS = {
  "1+2": { left: 1, right: 2, label: "2+1: single + double" },
  "1+1": { left: 1, right: 1, label: "1+1: single + single" },
  "2+2": { left: 2, right: 2, label: "2+2: double + double" },
};

export const EXPENSE_CATEGORIES = ["Diesel", "Toll", "Driver salary", "Maintenance", "Cleaning", "Permit and tax", "Other"];

export const DEFAULT_NETWORK = {
  stops: [
    { code: "RJT", name: "Rajkot", lat: 22.3039, lng: 70.8022, sort: 1, active: true },
    { code: "AMD", name: "Ahmedabad", lat: 23.0225, lng: 72.5714, sort: 2, active: true },
    { code: "BRC", name: "Vadodara", lat: 22.3072, lng: 73.1812, sort: 3, active: true },
    { code: "STV", name: "Surat", lat: 21.1702, lng: 72.8311, sort: 4, active: true },
  ],
  buses: [
    { code: "C1", name: "Coach 1", model: "Volvo AC sleeper", reg_no: null, layout: "1+2", lower_rows: 6, upper_rows: 6, blocked: [], lower_extra: 0, active: true },
    { code: "C2", name: "Coach 2", model: "Volvo AC sleeper", reg_no: null, layout: "1+2", lower_rows: 6, upper_rows: 6, blocked: [], lower_extra: 0, active: true },
  ],
  services: [
    {
      code: "LD101", bus_code: "C1", shift: "night", days: [0, 1, 2, 3, 4, 5, 6], active: true,
      stops: [
        { stop: "RJT", time: "21:00", day: 0 },
        { stop: "AMD", time: "01:00", day: 1 },
        { stop: "BRC", time: "02:45", day: 1 },
        { stop: "STV", time: "05:15", day: 1 },
      ],
    },
    {
      code: "LD102", bus_code: "C1", shift: "day", days: [0, 1, 2, 3, 4, 5, 6], active: true,
      stops: [
        { stop: "STV", time: "10:00", day: 0 },
        { stop: "BRC", time: "12:30", day: 0 },
        { stop: "AMD", time: "14:15", day: 0 },
        { stop: "RJT", time: "18:15", day: 0 },
      ],
    },
    {
      code: "LD201", bus_code: "C2", shift: "day", days: [0, 1, 2, 3, 4, 5, 6], active: true,
      stops: [
        { stop: "RJT", time: "08:30", day: 0 },
        { stop: "AMD", time: "12:30", day: 0 },
        { stop: "BRC", time: "14:15", day: 0 },
        { stop: "STV", time: "16:45", day: 0 },
      ],
    },
    {
      code: "LD202", bus_code: "C2", shift: "night", days: [0, 1, 2, 3, 4, 5, 6], active: true,
      stops: [
        { stop: "STV", time: "22:00", day: 0 },
        { stop: "BRC", time: "00:30", day: 1 },
        { stop: "AMD", time: "02:15", day: 1 },
        { stop: "RJT", time: "06:15", day: 1 },
      ],
    },
  ],
  // [stopA, stopB, rupees]: same fare both ways
  fares: [
    ["AMD", "RJT", 500],
    ["BRC", "RJT", 700],
    ["RJT", "STV", 900],
    ["AMD", "BRC", 300],
    ["AMD", "STV", 550],
    ["BRC", "STV", 350],
  ],
  settings: {
    phone: "92749 66262",
    whatsapp: "919274966262",
    holdMinutes: 10,
    bookingDaysAhead: 30,
    maxSeatsPerBooking: 6,
    gstRate: 5,
    refundRules: [
      { minHours: 24, percent: 90 },
      { minHours: 6, percent: 50 },
      { minHours: 0, percent: 0 },
    ],
  },
};
