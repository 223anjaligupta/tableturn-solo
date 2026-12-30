# TableTurn (Solo)

Backend service for restaurant order and outlet management built with TypeScript, Node.js, Prisma, and PostgreSQL (Neon).

> **Status:** Phase 1 (WIP) — Initial Prisma schema, routes, and order service setup.

## Tech Stack
- **Language:** TypeScript / Node.js
- **ORM:** Prisma
- **Database:** PostgreSQL (Neon)

## Project Structure
```text
├── prisma/
│   └── schema.prisma
├── src/
│   ├── routes/
│   │   ├── orders.routes.ts
│   │   └── outlets.routes.ts
│   └── services/
│       └── order.service.ts
├── package.json
├── package-lock.json
├── tsconfig.json
└── .gitignore
