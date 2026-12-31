#  FresherAI

**FresherAI** is a career-prep platform for freshers, built as **5 Node.js microservices** behind an API gateway. Students can build and score their resume against ATS checks, practice **AI mock interviews** (HR and technical), and generate a **learning roadmap** with YouTube resources for a target role. Features are paid with interview coins bought through **Razorpay**, and payment events flow through **Apache Kafka**.

**Live:** https://fresher-ai-chi.vercel.app
(the backend runs on Render's free tier, so the first request after it has been idle can take ~1 min to wake up)

---

##  Features

**For students**
- Sign in with Google (Firebase), cookie session kept in Redis for 7 days
- **Resume builder** with an ATS-friendly template and PDF download
- **Resume scorer** - upload a PDF and get an ATS score (0-100), strengths, weaknesses, missing skills and recommendations
- **AI mock interviews** - HR or technical, optionally based on your resume, with a code editor, timer, feedback on every answer and a final report
- **Roadmap generator** - module-by-module plan for a role, level and target package, each module with a YouTube video and an article
- **Dashboard** with interview history, average scores and stats

**Coins**
- New users start with 150 coins
- Interview 50, roadmap 20, resume score 10, PDF download 10
- Buy 300 coins for ₹199 through Razorpay

**Platform / reliability**
- Services only accept requests that come through the gateway (shared internal secret), so nobody can call a service directly and fake a user id
- Payments are credited **exactly once**: billing verifies the Razorpay HMAC and publishes a `payment.verified` event to Kafka keyed by user id, and the auth service credits coins with one atomic update that skips order ids it has already credited
- Roadmaps and interview history are cached in Redis with TTLs and cleared on writes
- **Semantic cache** for roadmap generation: reworded roles ("backend dev" vs "Backend Engineer") are served from a pool of up to 5 earlier roadmaps instead of calling the LLM again, using Gemini embeddings and MongoDB Atlas Vector Search

---

##  Tech stack

| Layer | Technologies |
|---|---|
| **Frontend** | React, Vite, Redux Toolkit, Tailwind CSS, Axios, Firebase Auth |
| **Backend** | Node.js, Express, express-http-proxy (gateway) |
| **AI** | LangChain, LangGraph, Groq (`openai/gpt-oss-120b`), Gemini embeddings (`gemini-embedding-001`) |
| **Database** | MongoDB (Atlas), Mongoose, Atlas Vector Search |
| **Cache / sessions** | Redis (ioredis) |
| **Messaging** | Apache Kafka (kafkajs) |
| **Payments** | Razorpay |
| **Other APIs** | YouTube Data API, pdf-parse |
| **Deploy** | Vercel (frontend), Render (backend), Aiven (Kafka) |

---

##  Architecture

```
                ┌────────────────────────┐
                │   React SPA (Vercel)   │
                └────────────┬───────────┘
                             │ session cookie
                ┌────────────▼───────────┐
                │      API Gateway       │──▶ Redis (sessions, cache)
                │ session check + proxy  │
                └────────────┬───────────┘
                             │ x-user-id + internal secret
     ┌──────────┬────────────┼─────────────┬────────────┐
     ▼          ▼            ▼             ▼            ▼
 ┌──────┐  ┌────────┐  ┌───────────┐  ┌─────────┐  ┌─────────┐
 │ auth │  │ resume │  │ interview │  │ roadmap │  │ billing │
 └───▲──┘  └────────┘  └───────────┘  └─────────┘  └────┬────┘
     │                                                  │
     └──────────── Kafka: payment.verified ─────────────┘

 All services: MongoDB Atlas  |  resume, interview, roadmap: Groq LLM
```

- **Gateway** checks the `session` cookie in Redis, then forwards the request with `x-user-id` and `x-internal-secret` headers.
- **Interview graph (LangGraph):** a router sends `start` to the interview agent and `feedback` to the feedback agent; when the last answer is in, the flow goes on to the summary agent.
- **Roadmap graph (LangGraph):** roadmap agent → resource agent (YouTube Data API).
- **Roadmap semantic cache:** for requests without a resume, the role is embedded with Gemini (768 dims) and Atlas Vector Search looks for the closest earlier role with the same package. Entries with a cosine score of 0.96 or more count as the same search. Until 5 such roadmaps exist, the graph runs and each new roadmap is saved with its embedding; after that a random one of the 5 is served, so repeat users still see variety. Each entry expires 6 hours after it is saved plus a random 0-3 hours (MongoDB TTL index), so the pool refreshes gradually instead of everything expiring and hitting the LLM at once. Numbers in the role must match exactly, because embeddings barely tell "SDE 1" from "SDE 2". If Gemini or Atlas fails, generation just runs as normal. The vector index is created on startup if it's missing.
- **Payments:** the event is published *before* the order is marked paid, so if publishing fails the client can call verify again; duplicates are safe because the consumer skips already-credited order ids.

---

##  Folder structure

```
.
├── frontend/                     # React app (Vite)
│   ├── src/
│   │   ├── pages/                # Home, Dashboard, ResumeBuilder, Scorer, Interview*, Roadmap, Billing
│   │   ├── components/           # interview/, resume/, roadmap/, common UI
│   │   ├── apis/                 # API calls
│   │   ├── redux/                # Redux Toolkit store + slices
│   │   └── utils/                # axios instance, firebase
│   └── vercel.json               # rewrites /api/* to the gateway
│
├── backend/
│   ├── gateway/                  # entry point: session check + proxy to services
│   ├── services/
│   │   ├── auth/                 # login/logout, coins, Kafka payment consumer
│   │   ├── resume/               # PDF upload, ATS analysis agent
│   │   ├── interview/            # LangGraph interview graph, prompts, agents
│   │   ├── roadmap/              # LangGraph roadmap graph, YouTube config
│   │   └── billing/              # Razorpay orders + verification
│   ├── shared/                   # kafka, redis, payment events, internalOnly middleware
│   └── docker-compose.yml        # local Redis + Kafka
│
└── render.yaml                   # Render blueprint for the gateway and all 5 services
```

---

##  Getting started

### Prerequisites
- Node.js 20+
- Docker (for local Redis and Kafka)
- A MongoDB connection string
- Keys for: Firebase (web app + service account), Groq, YouTube Data API, Razorpay (test)

### Install
```bash
git clone https://github.com/a-ditya1910/FresherAI.git
cd FresherAI
npm run setup     # installs root, backend, every service and the frontend
```

### Environment variables

Each service reads its own `.env`. Use the **same** `INTERNAL_SECRET` in all of them.

**`frontend/.env`:**
```
VITE_BACKEND_URL=http://localhost:8000
VITE_FIREBASE_APIKEY=...
VITE_RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
```

**`backend/gateway/.env`:**
```
PORT=8000
REDIS_URL=redis://localhost:6379
AUTH_SERVICE_URL=http://localhost:8001
RESUME_SERVICE_URL=http://localhost:8002
INTERVIEW_SERVICE_URL=http://localhost:8003
ROADMAP_SERVICE_URL=http://localhost:8004
BILLING_SERVICE_URL=http://localhost:8005
FRONTEND_URL=http://localhost:5173
INTERNAL_SECRET=some_long_random_string
```

**Services (`backend/services/<name>/.env`):**

| Service | Port | Variables |
|---|---|---|
| auth | 8001 | `MONGODB_URL`, `REDIS_URL`, `INTERNAL_SECRET` + `serviceAccountKey.json` in the service folder (or `FIREBASE_SERVICE_ACCOUNT`) |
| resume | 8002 | `MONGODB_URL`, `REDIS_URL`, `GROQ_API_KEY`, `INTERNAL_SECRET` |
| interview | 8003 | `MONGODB_URL`, `REDIS_URL`, `GROQ_API_KEY`, `INTERNAL_SECRET` |
| roadmap | 8004 | `MONGODB_URL`, `REDIS_URL`, `GROQ_API_KEY`, `YOUTUBE_API_KEY`, `GEMINI_API_KEY`, `INTERNAL_SECRET` |
| billing | 8005 | `MONGODB_URL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `INTERNAL_SECRET` |

Locally Kafka needs no config (it uses the docker broker on `localhost:9092`). For hosted Kafka (Aiven, Confluent) also set `KAFKA_BROKER`, `KAFKA_USERNAME`, `KAFKA_PASSWORD`, `KAFKA_MECHANISM` and `KAFKA_CA`.

### Run
```bash
npm run dev       # starts Redis + Kafka in docker, then the gateway, all 5 services and the frontend
```
Frontend on http://localhost:5173, gateway on http://localhost:8000.

---

##  Scripts

| Command | What it does |
|---|---|
| `npm run setup` | Install dependencies everywhere |
| `npm run dev` | Start Redis + Kafka (docker) and run every service + the frontend together |
| `npm run build --prefix frontend` | Production build of the frontend |

---

##  Key API routes (through the gateway)

| Method | Route | Purpose |
|---|---|---|
| POST · GET | `/api/auth/login` · `/api/auth/logout` | Login with Firebase ID token / logout |
| GET | `/api/me` | Current user from the session |
| POST | `/api/auth/use-coins` | Spend coins on a feature |
| POST · GET | `/api/resume/upload` · `/api/resume/get-resume` | Upload a PDF for ATS analysis / get the last result |
| POST | `/api/interview/start` · `/api/interview/answer` | Start an interview / submit an answer |
| GET | `/api/interview/all` · `/api/interview/:id` | Interview history / one report |
| POST | `/api/roadmap/generate` | Generate a roadmap |
| GET | `/api/roadmap/all` · `/api/roadmap/:id` | All roadmaps / one roadmap (cached) |
| POST | `/api/billing/create` · `/api/billing/verify` | Create a Razorpay order / verify payment |

---

##  Testing and numbers

Tested locally against a separate test database:

| What | How | Result |
|---|---|---|
| **Redis cache** | 300 uncached vs 300 cached roadmap reads | p50 100 ms → 15 ms, p95 ~210 ms → 17 ms |
| **Exactly-once payments** | 300 Kafka events (100 orders × 3 duplicates) while force-killing the auth service 10 times | 1000/1000 coins, 0 double credits, 0 lost |
| **Load** | 100 concurrent simulated clients through the gateway for 30 s | ~580 req/s, p95 < 265 ms, 0 errors |
| **Semantic cache** | 8 base roles generated, then 10 reworded roles and 6 near-but-different roles (SDE 2, Data Analyst, iOS Developer...) | 8/10 reworded roles matched, 0/6 false matches, p50 5.2 s → 0.79 s |
| **Cache pool + expiry** | 5 requests fill the pool, then 8 repeat/reworded requests, 2 different roles, then one entry forced to expire | 7/8 served from the pool across 4 different roadmaps, 0/2 false matches, expiry spread 6.0-8.6 h, expired entry deleted by MongoDB in 21 s |

Everything ran on one laptop, so the load numbers are a lower bound, not production capacity.

---

##  Deployment

- **Frontend:** Vercel, root `frontend`. `vercel.json` rewrites `/api/*` to the gateway so the session cookie stays first-party.
- **Backend:** Render free tier from `render.yaml` (gateway + 5 services), shared keys in one env group.
- **Kafka:** Aiven free tier over SASL/SSL.
