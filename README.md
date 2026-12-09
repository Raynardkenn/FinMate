# FinMate

FinMate is a personal finance management web application designed to
help users record income and expenses, manage wallets, monitor budgets,
and understand their financial activity with AI-assisted features.

## Features

-   **Dashboard** --- overview of wallet balances, income, expenses, and
    financial activity.
-   **Transaction management** --- record and manage income and expense
    transactions.
-   **Multiple wallets** --- organize money across cash, bank, e-wallet,
    and other wallet types.
-   **Budget planning** --- set spending limits and monitor budget
    progress.
-   **AI Smart Input** --- turn natural-language transaction notes into
    editable transaction drafts.
-   **AI Financial Assistant** --- ask questions about financial
    information available in the user's account.
-   **Semantic transaction search** --- search transaction history using
    vector similarity and keyword matching.
-   **Authentication and data isolation** --- Supabase Auth and
    PostgreSQL Row Level Security (RLS).
-   **Monitoring foundation** --- Prometheus metrics endpoint and
    Grafana dashboard configuration.

## Technology Stack

  Area              Technology
  ----------------- -----------------------------------------
  Web application   Next.js 15, React 19, TypeScript
  Authentication    Supabase Auth
  Database          Supabase PostgreSQL
  Vector search     pgvector
  AI provider       Google Gemini API
  Embedding model   `gemini-embedding-001` (768 dimensions)
  Metrics           `prom-client`, Prometheus
  Dashboard         Grafana
  Runtime           Node.js custom server

## Architecture Overview

1.  The browser uses Supabase Auth to authenticate the user.
2.  Normal application data is accessed through Supabase using the
    user's authenticated session. PostgreSQL RLS policies restrict
    access to rows owned by that user.
3.  AI API routes authenticate the user's bearer token and create a
    Supabase client using that user's token, so database queries remain
    subject to RLS.
4.  Gemini requests are made server-side. The Gemini API key must not be
    exposed to the browser.
5.  Transaction embeddings are stored in the PostgreSQL `transactions`
    table and searched with pgvector. The hybrid search function
    combines vector similarity with a keyword-match bonus.
6.  The custom Node.js server exposes application metrics at `/metrics`
    for Prometheus to scrape.

## Database Setup

The SQL files are in the `supabase/` directory.

1.  Create a Supabase project.
2.  Open the Supabase **SQL Editor**.
3.  Run `supabase/schema.sql` to create the extension, tables, indexes,
    triggers, views, functions, and RLS policies.
4.  Run `supabase/migration_hybrid.sql` to create or update the hybrid
    transaction-search function.
5.  Optionally run `supabase/seed_dummy.sql` if you need sample data for
    development or testing. Review the script before running it.

The main application tables are:

-   `profiles`
-   `wallets`
-   `categories`
-   `transactions`
-   `budgets`

Transaction amounts are stored as integer Rupiah values (`bigint`).
Transaction embeddings are stored in the `transactions.embedding` column
as `vector(768)`.

**Important:** Apply database SQL only to the intended Supabase project.
Do not run sample-data scripts against real personal financial data.

## Local Development

### Prerequisites

-   Node.js compatible with the installed Next.js 15 project.
-   npm.
-   A Supabase project.
-   A Google Gemini API key.

### 1. Install dependencies

``` bash
npm ci
```

### 2. Configure environment variables

Create a `.env.local` file in the project root. Add the values for your
own services:

``` env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_or_publishable_key
GEMINI_API_KEY=your_gemini_api_key
GEMINI_CHAT_MODEL=gemini-3.5-flash-lite
GEMINI_THINKING=low
METRICS_TOKEN=replace_with_a_long_random_token
```

Environment variable notes:

  -----------------------------------------------------------------------------------
  Variable                          Required                Purpose
  --------------------------------- ----------------------- -------------------------
  `NEXT_PUBLIC_SUPABASE_URL`        Yes                     Supabase project URL

  `NEXT_PUBLIC_SUPABASE_ANON_KEY`   Yes                     Supabase anon/publishable
                                                            key used by the
                                                            application

  `GEMINI_API_KEY`                  Yes for AI features     Server-side Gemini API
                                                            key

  `GEMINI_CHAT_MODEL`               Optional                Chat/generation model;
                                                            code defaults to
                                                            `gemini-3.5-flash-lite`

  `GEMINI_THINKING`                 Optional                Thinking level for Gemini
                                                            3 models; code defaults
                                                            to `low`

  `METRICS_TOKEN`                   Recommended for exposed Bearer token protecting
                                    deployments             `/metrics` when
                                                            configured

  `PORT`                            Set by hosting platform HTTP port; custom server
                                                            defaults to `3000`
                                                            locally
  -----------------------------------------------------------------------------------

Keep `.env.local` private. Never commit API keys, database passwords,
service-role keys, or other secrets. The `NEXT_PUBLIC_` prefix makes a
variable available to browser-side code; only use it for the Supabase
URL and anon/publishable key as intended by this project. Do not put
`GEMINI_API_KEY` or `METRICS_TOKEN` in a `NEXT_PUBLIC_` variable.

### 3. Run the development server

``` bash
npm run dev
```

Open <http://localhost:3000>.

### 4. Build and run the production server locally

``` bash
npm run build
npm start
```

The `start` script runs the custom `server.js` Node.js server.

## Deployment Notes

The project can be deployed as a Node.js web service. Configure the
service to use the repository's application root and the following
commands:

**Build command**

``` bash
npm ci && npm run build
```

**Start command**

``` bash
npm start
```

Set the required environment variables in the hosting provider's
environment-variable settings. In particular, configure
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and
`GEMINI_API_KEY`. Set a strong `METRICS_TOKEN` if the metrics endpoint
is reachable from outside the application environment.

After deployment, verify that:

-   The public application URL loads.
-   A user can sign in.
-   A transaction can be created.
-   The user can log out and sign in again.
-   The created transaction remains available to the same user.
-   One user cannot read or modify another user's data.

## Monitoring

Monitoring configuration is located in `monitoring/`.

The custom server uses `prom-client` and exposes Prometheus metrics at:

``` text
/metrics
```

When `METRICS_TOKEN` is configured, requests to `/metrics` must include:

``` text
Authorization: Bearer <METRICS_TOKEN>
```

The provided Prometheus configuration is a template and must be
configured with the deployed application's hostname and the same metrics
token. Do not commit real tokens.

### Run Prometheus and Grafana locally

1.  Start the application in production mode in one terminal:

    ``` bash
    npm run build
    npm start
    ```

2.  Configure the local Prometheus scrape target in
    `monitoring/prometheus.yml` to point to the application host
    reachable from Docker. For a local host, the provided commented
    example uses `host.docker.internal:3000`.

3.  From the `monitoring/` directory, start the services:

    ``` bash
    docker compose up -d
    ```

4.  Open Prometheus at <http://localhost:9090>.

5.  Open Grafana at <http://localhost:3001>.

The Compose configuration currently sets Grafana's initial admin
password to `admin`. Change this before exposing Grafana beyond a local
development environment.

The supplied dashboard is configured to show:

-   HTTP request rate (requests per second).
-   HTTP response-time p95 (milliseconds).
-   Node.js process CPU usage.
-   Node.js process resident memory (RSS).

CPU and memory metrics describe the Node.js application process, not the
entire hosting container or host machine.

**Monitoring status:** the repository contains monitoring configuration
and instrumentation. Prometheus/Grafana still need to be configured,
started, and tested before monitoring results can be claimed.

## Load Test Script

A load-test script is provided at `scripts/loadtest.mjs`.

Example:

``` bash
node scripts/loadtest.mjs https://your-app-url.example 200
```

The arguments are the application base URL and the number of requests.
Review and validate the script's endpoint behavior and success criteria
before using its output as formal performance evidence. A load-test
result should report the tested URL, request count, concurrency,
duration, failures, and latency percentiles.

## Project Structure

``` text
.
├── monitoring/
│   ├── docker-compose.yml
│   ├── prometheus.yml
│   └── grafana/
│       ├── dashboards/
│       └── provisioning/
├── scripts/
│   └── loadtest.mjs
├── src/
│   ├── app/
│   │   ├── api/
│   │   ├── ai/
│   │   ├── budgets/
│   │   ├── login/
│   │   ├── transactions/
│   │   └── wallets/
│   ├── components/
│   └── lib/
├── supabase/
│   ├── schema.sql
│   ├── migration_hybrid.sql
│   └── seed_dummy.sql
├── server.js
├── package.json
└── tsconfig.json
```

## Security Notes

-   Supabase RLS is a core part of the application's data-isolation
    design. Do not disable RLS to work around access problems.
-   Keep Gemini credentials server-side.
-   Do not publish `.env` files, API keys, access tokens, or database
    credentials.
-   Use dummy data for demonstrations and testing; avoid sending
    sensitive personal financial information to third-party AI services.
-   Protect the `/metrics` endpoint with a strong token when it is
    exposed.
-   Change default Grafana credentials before any non-local deployment.

## Project Status

This repository includes the application code, database SQL, AI
integrations, and monitoring configuration. Deployment, end-to-end
verification, and operational monitoring must be completed and tested in
the target environment before they are described as production-ready.

## Contributors

Add the project members and their roles here.
