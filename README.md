# SYWTC Offer & Pricing Agent (Project 4)

A client-facing virtual offer strategist for **Speak Your Way To Cash®**. A client describes what they sell, who they sell to, what the offer does and what's in it. Then the coach:

- **Talks it through.** Voice or text, one follow-up question at a time. No long forms.
- **Names everything.** It proposes names for the offer and every component, with the reason for each. "Clear is better than cute."
- **Structures the offer** with the Six Elements of a Great Offer: name, one-liner, 3–5 core elements, bonuses tied to objections, milestones, and no-brainer pricing.
- **Prices it** with the *Millions From The Stage* Ch. 12 formula:
  - minimum viable price = cost ÷ (1 − margin)
  - value anchor ≈ half the client's result
  - Both are calculated in code. The model can never price below the floor.
- **Runs a preliminary trademark search** (USPTO, live) on any proposed name. Each result records the source, date, possible conflicts, links to the records and a risk note. It also gives manual-search links for WIPO, EUIPO and CIPO. It is never presented as legal clearance.
- **Grounds every answer in the SYWTC books** through retrieval (RAG) over *Speak Your Way To Cash* and *Millions From The Stage*, and shows citations to the client. This is document retrieval, not fine-tuning.
- **Lets the client save and export.** Projects persist per client. The client can copy, download Markdown, or print/save as PDF.

## Architecture

```
base44/                      Base44 backend (entities, functions, auth, shared code)
  config.jsonc               app name, visibility, site build settings
  entities/                  OfferProject (owner-only RLS), KnowledgeSource + KnowledgeChunk (admin-only)
  functions/                 Deno serverless functions
    offerCoach/              one coaching turn: RAG → InvokeLLM (JSON schema) → merge state → price-floor check
    trademarkSearch/         USPTO knock-out search → risk assessment → saved on the project
    knowledgeAdmin/          admin: ingest book packs / transcripts, list, delete
base44/shared/               backend logic shared by the functions (pure TS, unit-tested), same layout as the other SYWTC apps
  offer_coach.ts             methodology, prompt, response schema, state merge
  pricing.ts                 deterministic pricing math (MFTS Ch.12)
  trademark.ts               USPTO query/parse/risk + manual links + disclaimer
  retrieval.ts, kb.ts        BM25 retrieval over KnowledgeChunk, cached per warm instance
  voice.ts                   SYWTC Coaching Voice Profile
  knowledge.ts, http.ts      ingestion validation, auth/errors/LLM helpers
src/                         React + Vite + Tailwind frontend (SYWTC design system)
tools/build_packs.py         builds the private book knowledge pack (JSON) from the PDFs
tests/                       Vitest unit tests + Deno handler tests (tests/deno)
```

**Security model**
- Private app, invited users only, Google sign-in (same as the other SYWTC apps). Every page requires sign-in (`src/hooks/useCurrentUser.js`).
- Row-level security on `OfferProject` lets a client see only their own projects. Admins can read them for support.
- The book text lives in admin-only entities and is read by functions with the service role. Clients only ever see short citations.
- No secrets are kept in the frontend.
- Client messages and retrieved text are treated as untrusted. The prompts say so explicitly.

## Develop

```bash
npm install
npm test                 # unit tests (add SYWTC_PACK=path/to/offer-pricing-books.json to run grounding checks)
npm run test:functions   # Deno handler tests against a mocked SDK (needs deno)
npm run check:functions  # Deno type-check against the real @base44/sdk types
npm run lint && npm run build
npm run validate:base44  # static check of base44/ against the CLI schemas
```

## Secrets (Base44 → Settings → Secrets, or `base44 secrets set`)

| Secret | Required | Purpose |
|---|---|---|
| `USPTO_TMSEARCH_URL` | optional | Overrides the USPTO Trademark Search JSON endpoint if USPTO moves it |

LLM calls use Base44's built-in `InvokeLLM` integration, which uses the app's credits. No extra key is needed.

## Load the knowledge base (one time, admin)

1. Build the pack locally. The books are **confidential**, so never commit the pack:
   ```bash
   mkdir -p private && pdftotext "SPEAK YOUR WAY TO CASH.pdf" private/sywtc.txt && pdftotext "MFTS.pdf" private/mfts.txt
   python3 tools/build_packs.py private private_knowledge_packs   # → offer-pricing-books.json (~500 passages)
   ```
2. Sign in to the app as an admin. Open **Knowledge**, then **Upload a knowledge pack**, and choose `offer-pricing-books.json`.
3. Optional: add founder voice references there with type *Founder voice reference*, for example YouTube transcripts. The coach then picks them up automatically.

## Base44 and GitHub

This repo is connected to its Base44 app: saved changes in Base44 are pushed here automatically. The workspace
shell (gold rail, buildings artwork, floating Eastern-time clock, Google sign-in) matches the other SYWTC apps.
See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for secrets, knowledge loading and the acceptance-test checklist.
