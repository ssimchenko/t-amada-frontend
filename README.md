# T-AMADA — composite travel booking

> One trip, one order, four services. A travel-booking prototype that makes distributed booking progress and failures visible to the traveller.

[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![TanStack Query](https://img.shields.io/badge/TanStack_Query-server_state-ff4154?logo=reactquery&logoColor=white)](https://tanstack.com/query)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-orchestrator-6db33f?logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Docker](https://img.shields.io/badge/Docker_Compose-local_setup-2496ed?logo=docker&logoColor=white)](https://www.docker.com/)

**Team project for the T-Bank project practicum · Team Lead & Frontend Developer: [Alexander Simchenko](https://github.com/ssimchenko)**

[Project presentation](https://docs.google.com/presentation/d/1Lms65BVjAsF4I9pOgdd3g2aXyQzwMaXyhYLY5D2PYmc/edit) · [Figma design](https://www.figma.com/design/M4MgfGXoJDxLx1wt1VH104/) · [Project artefacts](https://drive.google.com/drive/folders/1QFacSV95lTYXiqpguEdLmqR4oLVEX2VV) · [Team frontend](https://github.com/fezugicrix/t-amada-frontend)

The interface is in Russian. The application is an educational prototype using seeded catalog data and simulated suppliers. It does not book real travel.

## The problem

Booking a flight, a hotel and extra services separately makes it hard to understand what happens when one provider fails. T-AMADA brings those services into one flow and gives the traveller a view of the order, each booking step and its result.

## Preview

**Search and plan a trip**

![Trip search](docs/screenshots/home.png)

**Compare flights and accommodation**

| Flights | Hotels |
| --- | --- |
| ![Flight selection with connections and passenger pricing](docs/screenshots/flights.png) | ![Hotel selection with room prices and cancellation conditions](docs/screenshots/hotels.png) |

**When a supplier declines a booking**

![Booking result with a declined return flight and the status of the other services](docs/screenshots/booking-refusal.png)

The search screenshots use seeded API data. The refusal screenshot uses a simulated response to demonstrate the error state.

## What the application does

- Searches flights, hotels and rooms with dates, passengers, filters and prices.
- Adds insurance and transfers, collects passenger details and presents an order summary.
- Sends a composite order to the orchestrator and displays service-by-service progress.
- Handles changed prices and asks the traveller to accept the change or cancel the order.
- Displays supplier refusals, cancellation progress, history and available next actions.
- Restores saved orders and planning data in the browser, and shows retry states for failed requests.

## How it works

The frontend talks to four provider services for search and to the orchestrator for order operations. The orchestrator coordinates the booking steps and compensating actions when a step fails. The frontend follows the order through API requests and server-sent events.

```mermaid
flowchart LR
  UI["React frontend"] -->|Search| Services["Flight · Hotel · Insurance · Transfer"]
  UI -->|Orders + SSE| Orchestrator["Spring Boot orchestrator"]
  Orchestrator -->|Booking and cancellation| Services
  Services --> CatalogDB[("PostgreSQL")]
  Services --> Search[("Elasticsearch")]
  Orchestrator --> OrderDB[("PostgreSQL")]
  Orchestrator --> Kafka["Kafka"]
```

The backend and orchestrator are separate team repositories. Their Git histories and authors remain in those repositories.

| Component | Technologies | Repository |
| --- | --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query and Router | [Frontend](https://github.com/fezugicrix/t-amada-frontend) |
| Provider services | NestJS, PostgreSQL, Drizzle ORM, Elasticsearch | [Services](https://github.com/fezugicrix/t-amada-services) |
| Order orchestrator | Java 21, Spring Boot, PostgreSQL, Kafka, Saga and Transactional Outbox | [Orchestrator](https://github.com/fezugicrix/t-amada-orchestrator) |

## Run locally

You need Git and a running Docker Desktop installation. Clone the three repositories as siblings, then start the stack from this repository:

```bash
git clone https://github.com/ssimchenko/t-amada-frontend.git
git clone https://github.com/fezugicrix/t-amada-services.git
git clone https://github.com/fezugicrix/t-amada-orchestrator.git
cd t-amada-frontend
docker compose up -d --build
```

Open [localhost:5179](http://localhost:5179). The first build downloads images and dependencies. The services seed demo data on startup, including flights for upcoming dates. A fresh database starts with an empty order history.

The setup uses ports 5179, 3001–3004, 8080, 5432, 5433, 6379, 9092 and 9200. If the repositories are elsewhere, set `SERVICES_PATH` and `ORCHESTRATOR_PATH` to their paths.

```bash
docker compose ps
docker compose logs -f
docker compose down
```

`down` stops the stack while preserving the database volumes. Seeded data and supplier failure simulation are for local demonstration. This configuration is not intended for public deployment.

## Frontend development

For frontend-only work, install Node.js 24 and pnpm 12.18.0. Backend-dependent screens require the services to be running.

```bash
pnpm install --frozen-lockfile
pnpm dev
pnpm test:run
pnpm lint
pnpm build
```

The code is organised around app routing, entities, features, pages and shared UI. API requests use typed entity hooks and TanStack Query. Tests use Vitest and React Testing Library.

## My contribution

As team lead and frontend developer, I coordinated tasks and delivery, designed the interface and worked on the user flow from service selection to booking results. My work included API integration, order statuses, price-change confirmation, failure states and the local Docker Compose setup.

## Team

- **Alexander Simchenko** — Team Lead / Frontend
- **Mikhail Ukrainsky** — Fullstack
- **Alexander Torokov** — Java Backend
- **Dmitry Grigoryev** — System Analyst

[Presentation](https://docs.google.com/presentation/d/1Lms65BVjAsF4I9pOgdd3g2aXyQzwMaXyhYLY5D2PYmc/edit) · [Trello board](https://trello.com/b/C47xPo30) · [Design](https://www.figma.com/design/M4MgfGXoJDxLx1wt1VH104/) · [Documentation guide](https://drive.google.com/file/d/1ltLlMGVdPG89dkVQ8QsZ1ls7tvS47Lya/view)

Access to external team artefacts depends on their sharing settings. The original early frontend prototype and planning documents are retained in `docs/archive` and Git history.
