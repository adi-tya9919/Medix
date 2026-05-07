# MediLink AI — RAG Pre-Diagnosis Upgrade Prompt
## For: github.com/garvitsahni/medix (CareChain Passport → MediLink AI)

---

## CONTEXT

You are upgrading an existing medical records platform called **medix / CareChain Passport** into a full **RAG-powered pre-diagnosis system** called **MediLink AI**. The existing repo has:
- Health ID + QR Code generation
- PDF/scan upload to IPFS/S3
- Patient record display dashboard
- Basic emergency access view
- Blockchain access log (Hyperledger)
- React.js frontend + Node.js/Express backend + PostgreSQL

You must add a new **RAG Pre-Diagnosis Layer** on top of this without breaking existing functionality.

---

## THE CORE PROBLEM YOU ARE SOLVING

> Doctors are overworked. Build a system where users can upload medical reports (PDFs) and describe their symptoms. Use RAG (Retrieval-Augmented Generation) to cross-reference the data with verified medical journals (PubMed, UpToDate) to provide a pre-diagnosis summary and a list of specific questions for the doctor.
>
> **Primary Objective: Solve AI Hallucination in Medicine.**
> Every AI claim must be sourced from a cited, verified journal. No fabrications. Zero unsourced outputs.

---

## ARCHITECTURE TO BUILD

### New Service: Python FastAPI RAG Microservice

Add a new `rag-service/` directory alongside the existing Express backend. This is a standalone Python FastAPI microservice that the Node.js backend calls via HTTP.

```
medix/
├── backend/           # existing Node.js Express (keep as-is)
├── frontend/          # existing React.js (extend with new UI)
├── rag-service/       # NEW — Python FastAPI RAG microservice
│   ├── main.py
│   ├── requirements.txt
│   ├── routers/
│   │   ├── ingest.py       # PDF OCR + entity extraction
│   │   ├── prediagnosis.py # RAG query + LLM synthesis
│   │   └── questions.py    # Doctor question generator
│   ├── pipeline/
│   │   ├── ocr.py          # Tesseract + LayoutParser
│   │   ├── nlp.py          # spaCy + BERT entity extraction
│   │   ├── embedder.py     # BERT sentence embeddings
│   │   ├── faiss_index.py  # FAISS vector store manager
│   │   ├── pubmed.py       # PubMed API retrieval
│   │   ├── reranker.py     # Cross-encoder re-ranker
│   │   ├── synthesizer.py  # Grounded LLM synthesis
│   │   └── hallucination_detector.py  # NLI cross-check
│   └── models/
│       ├── schemas.py      # Pydantic request/response models
│       └── confidence.py   # Per-claim confidence scorer
```

---

## STEP-BY-STEP IMPLEMENTATION

### STEP 1 — PDF Ingestion Pipeline (`rag-service/pipeline/ocr.py`)

Build an OCR and entity extraction pipeline that processes any medical PDF:

```python
# Install: pip install pytesseract layoutparser spacy transformers torch
# python -m spacy download en_core_sci_md  (scispaCy biomedical model)

import pytesseract
from PIL import Image
import layoutparser as lp
import spacy
from transformers import pipeline as hf_pipeline

# Load biomedical NLP model
nlp = spacy.load("en_core_sci_md")

def extract_text_from_pdf(pdf_bytes: bytes) -> str:
    """
    1. Convert PDF pages to images (pdf2image)
    2. Run Tesseract OCR on each page
    3. Use LayoutParser to detect tables, forms, headings
    4. Return structured text preserving section labels
    """
    ...

def extract_medical_entities(text: str) -> dict:
    """
    Use scispaCy to extract:
    - Medications (with dosage)
    - Diagnoses / conditions
    - Lab values (CBC, HbA1c, etc.)
    - Allergies
    - Vitals
    Returns structured JSON: { medications: [], conditions: [], labs: {}, allergies: [] }
    """
    doc = nlp(text)
    entities = {"medications": [], "conditions": [], "labs": {}, "allergies": []}
    for ent in doc.ents:
        if ent.label_ in ["CHEMICAL", "SIMPLE_CHEMICAL"]:
            entities["medications"].append(ent.text)
        elif ent.label_ in ["DISEASE", "DISORDER"]:
            entities["conditions"].append(ent.text)
    return entities
```

**Section classifier**: After OCR, classify each section as one of: `lab_report`, `prescription`, `discharge_summary`, `radiology`, `vaccination`. This drives which PubMed queries to generate.

---

### STEP 2 — FAISS Vector Index (`rag-service/pipeline/faiss_index.py`)

```python
# Install: pip install faiss-cpu sentence-transformers

from sentence_transformers import SentenceTransformer
import faiss
import numpy as np

EMBEDDING_MODEL = "pritamdeka/S-PubMedBert-MS-MARCO"  # biomedical BERT

class MedicalVectorIndex:
    def __init__(self, index_path: str):
        self.model = SentenceTransformer(EMBEDDING_MODEL)
        self.index = faiss.read_index(index_path)  # pre-built PubMed index
        self.metadata = []  # list of {pmid, title, abstract, doi, journal, year}

    def embed(self, text: str) -> np.ndarray:
        return self.model.encode([text], normalize_embeddings=True)

    def search(self, query: str, top_k: int = 10) -> list[dict]:
        vec = self.embed(query)
        distances, indices = self.index.search(vec, top_k)
        return [self.metadata[i] for i in indices[0] if i != -1]
```

**PubMed Index Building** (run once, offline):
```python
# rag-service/scripts/build_pubmed_index.py
# Use NCBI E-utilities API (free, no key needed for low volume)
# Fetch abstracts for medical categories: cardiology, haematology, endocrinology, etc.
# Encode with PubMedBERT, store in FAISS flat index
# Target: 100K–500K curated abstracts (full 33M requires GPU + large disk)
```

For hackathon/MVP: Use PubMed live API (real-time) instead of pre-built index. Build index incrementally.

---

### STEP 3 — PubMed Live Retrieval (`rag-service/pipeline/pubmed.py`)

```python
import httpx

PUBMED_SEARCH = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi"
PUBMED_FETCH  = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi"

async def search_pubmed(query: str, max_results: int = 10) -> list[dict]:
    """
    1. POST to esearch with query → get PMIDs
    2. POST to efetch with PMIDs → get abstracts + metadata
    3. Return list of {pmid, title, abstract, doi, journal, year, url}
    Uses: retmode=json, db=pubmed
    Add NCBI API key via env var NCBI_API_KEY for higher rate limits (10 req/s vs 3)
    """
    params = {
        "db": "pubmed", "term": query, "retmax": max_results,
        "retmode": "json", "api_key": os.getenv("NCBI_API_KEY", "")
    }
    async with httpx.AsyncClient() as client:
        search_resp = await client.get(PUBMED_SEARCH, params=params)
        pmids = search_resp.json()["esearchresult"]["idlist"]
        # then efetch abstracts...
    return results

def build_pubmed_queries(entities: dict, symptoms: str) -> list[str]:
    """
    Generate targeted PubMed queries from extracted entities + symptoms.
    Example: ["iron deficiency anaemia fatigue", "CBC low haemoglobin treatment"]
    Max 3–5 focused queries per patient input.
    """
    ...
```

---

### STEP 4 — Cross-Encoder Re-ranker (`rag-service/pipeline/reranker.py`)

```python
from sentence_transformers import CrossEncoder

RERANKER_MODEL = "cross-encoder/ms-marco-MiniLM-L-6-v2"

class MedicalReranker:
    def __init__(self):
        self.model = CrossEncoder(RERANKER_MODEL)

    def rerank(self, query: str, documents: list[dict], top_n: int = 5) -> list[dict]:
        """
        Score each retrieved document against the full patient query.
        Filter for clinical relevance + recency (penalise papers > 10 years old).
        Return top_n most relevant.
        """
        pairs = [(query, doc["abstract"]) for doc in documents]
        scores = self.model.predict(pairs)
        ranked = sorted(zip(scores, documents), reverse=True)
        return [doc for _, doc in ranked[:top_n]]
```

---

### STEP 5 — Hallucination Detector (`rag-service/pipeline/hallucination_detector.py`)

This is the **core anti-hallucination layer**. Every LLM output sentence is cross-checked against retrieved evidence using Natural Language Inference (NLI):

```python
from transformers import pipeline

NLI_MODEL = "microsoft/BiomedNLI-PubMedBERT-large-unchecked"  
# Alternative: "cross-encoder/nli-deberta-v3-small"

class HallucinationDetector:
    def __init__(self):
        self.nli = pipeline("text-classification", model=NLI_MODEL)

    def score_claim(self, claim: str, evidence_passages: list[str]) -> dict:
        """
        For each sentence in LLM output:
        1. Run NLI against all retrieved evidence passages
        2. If best score < ENTAILMENT_THRESHOLD (0.7): flag as UNSUPPORTED
        3. Return: { claim, supported: bool, confidence: float, source_doi: str }
        """
        best_score = 0
        best_source = None
        for passage_doc in evidence_passages:
            result = self.nli(f"{passage_doc['abstract'][:512]} [SEP] {claim}")
            if result[0]["label"] == "ENTAILMENT" and result[0]["score"] > best_score:
                best_score = result[0]["score"]
                best_source = passage_doc
        return {
            "claim": claim,
            "supported": best_score >= 0.70,
            "confidence": round(best_score, 3),
            "source_doi": best_source["doi"] if best_source else None,
            "source_journal": best_source["journal"] if best_source else None,
            "pmid": best_source["pmid"] if best_source else None,
        }

    def validate_summary(self, summary: str, evidence: list[dict]) -> list[dict]:
        """Split summary into sentences, score each, return claim-by-claim validation."""
        import re
        sentences = re.split(r'(?<=[.!?])\s+', summary.strip())
        return [self.score_claim(s, evidence) for s in sentences if len(s) > 20]
```

**Rule**: If ANY claim has `supported: false`, that claim is removed from the output or flagged with a ⚠️ badge in the UI. The system never shows an unsupported claim to the doctor.

---

### STEP 6 — LLM Synthesis (`rag-service/pipeline/synthesizer.py`)

```python
import anthropic  # or openai

SYSTEM_PROMPT = """You are a medical pre-diagnosis assistant. Your ONLY job is to summarise
the provided evidence for a doctor's review. 

STRICT RULES:
1. Use ONLY the information in <evidence> tags. Do NOT use any prior knowledge.
2. Every claim you make must be directly supported by the evidence provided.
3. Never diagnose. Always say "possible" or "consistent with" not "you have".
4. Always end with: "This summary is for doctor review only. It is not a diagnosis."
5. Format: Return valid JSON only. No prose outside JSON.

Output format:
{
  "summary": "2-3 sentence plain-language summary for the doctor",
  "possible_conditions": [{"condition": str, "reasoning": str}],
  "red_flags": ["urgent symptoms requiring immediate attention"],
  "doctor_questions": ["specific question 1", ...],  // 5-8 targeted questions
  "recommended_tests": ["test name if mentioned in evidence"],
  "drug_interactions": ["any flagged interactions from patient med list"]
}"""

async def synthesize_prediagnosis(
    patient_context: str,
    symptoms: str,
    entities: dict,
    evidence_passages: list[dict]
) -> dict:
    """
    Build a context window from:
    - Patient extracted entities (from OCR)
    - Described symptoms
    - Top retrieved PubMed passages
    Call LLM with SYSTEM_PROMPT, return JSON output.
    """
    evidence_text = "\n\n".join([
        f"[{doc['journal']} {doc['year']} | DOI: {doc['doi']}]\n{doc['abstract']}"
        for doc in evidence_passages
    ])

    user_message = f"""
<patient_record>
Symptoms: {symptoms}
Extracted entities: {entities}
Report text: {patient_context[:2000]}
</patient_record>

<evidence>
{evidence_text}
</evidence>

Generate the pre-diagnosis JSON summary."""

    client = anthropic.Anthropic()
    response = client.messages.create(
        model="claude-opus-4-5",
        max_tokens=1500,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": user_message}]
    )
    return json.loads(response.content[0].text)
```

---

### STEP 7 — FastAPI Routes (`rag-service/routers/prediagnosis.py`)

```python
from fastapi import APIRouter, UploadFile, File, Form
from pydantic import BaseModel

router = APIRouter(prefix="/api/rag", tags=["prediagnosis"])

class PreDiagnosisResponse(BaseModel):
    patient_id: str
    summary: str
    possible_conditions: list[dict]
    red_flags: list[str]
    doctor_questions: list[str]
    validated_claims: list[dict]   # each claim with confidence + DOI
    unsupported_claims: list[str]  # removed from display, logged for audit
    evidence_sources: list[dict]   # full citation list
    overall_confidence: float      # mean confidence across claims

@router.post("/ingest", summary="Upload PDF report + extract entities")
async def ingest_report(
    patient_id: str = Form(...),
    pdf_file: UploadFile = File(...),
):
    pdf_bytes = await pdf_file.read()
    text = extract_text_from_pdf(pdf_bytes)
    entities = extract_medical_entities(text)
    # store in PostgreSQL + embed into FAISS
    return {"patient_id": patient_id, "entities": entities, "status": "indexed"}

@router.post("/prediagnosis", response_model=PreDiagnosisResponse)
async def get_prediagnosis(
    patient_id: str = Form(...),
    symptoms: str = Form(...),
):
    # 1. Load patient entities from DB
    # 2. Build PubMed queries
    # 3. Retrieve + rerank evidence
    # 4. Synthesize with LLM
    # 5. Validate with hallucination detector
    # 6. Return citation-tagged response
    ...
```

---

### STEP 8 — Node.js Backend Extension

Add these routes to the existing Express backend to proxy to the RAG microservice:

```javascript
// routes/rag.js
const RAG_SERVICE_URL = process.env.RAG_SERVICE_URL || 'http://localhost:8001';

router.post('/upload-and-ingest', authenticate, async (req, res) => {
  // Forward multipart PDF to FastAPI /api/rag/ingest
  // Store ingestion result in PostgreSQL (patient_reports table)
});

router.post('/prediagnosis', authenticate, async (req, res) => {
  // Forward to FastAPI /api/rag/prediagnosis
  // Log request in Hyperledger audit trail
  // Return structured response to frontend
});
```

Add to PostgreSQL schema:
```sql
CREATE TABLE patient_rag_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID REFERENCES patients(id),
  symptoms TEXT,
  report_hash TEXT,
  prediagnosis_json JSONB,
  overall_confidence FLOAT,
  evidence_sources JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE rag_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES patient_rag_sessions(id),
  claim TEXT,
  supported BOOLEAN,
  confidence FLOAT,
  source_doi TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);
```

---

### STEP 9 — React Frontend Extensions

Add these components to the existing React app:

**A. `SymptomIntakeForm.jsx`** — Free-text symptom input + PDF upload
```jsx
// Multi-step form:
// Step 1: "Describe your symptoms in your own words" (textarea, no dropdowns)
// Step 2: Upload PDFs (lab reports, prescriptions, scans)
// Step 3: Review extracted entities (editable, patient can correct OCR errors)
// Submit → triggers RAG pipeline
```

**B. `PreDiagnosisBrief.jsx`** — Doctor-facing output panel
```jsx
// Show:
// - Summary (2-3 sentences)
// - Possible conditions (each with reasoning)
// - Red flags (highlighted in red if any)
// - Doctor questions list (numbered, copyable)
// - Per-claim confidence badges: GREEN ≥0.85 | YELLOW 0.70-0.84 | removed if <0.70
// - Expandable citation list (journal, year, DOI link to PubMed)
// - Disclaimer banner: "AI pre-diagnosis for doctor review only"
```

**C. `EvidencePanel.jsx`** — Cited sources sidebar
```jsx
// Collapsible panel listing all PubMed sources used
// Each source: Title | Journal | Year | DOI link | Relevance score
// "View on PubMed" link opens abstract in new tab
```

---

### STEP 10 — Doctor Question Generator Logic

The doctor question list must be **specific to this patient**, not generic. Generation logic:

```
For each possible_condition in prediagnosis output:
  Generate 1-2 questions the doctor should ask to confirm/rule out
  
For each red_flag:
  Generate 1 urgent clarifying question

For each medication in patient_entities:
  If interaction detected: generate 1 drug-specific question

Always add:
  - "Has this symptom changed in the past [X] days?"
  - "Have you tried any over-the-counter remedies?"

Total: 5-8 questions, prioritized by clinical urgency
```

---

## ENVIRONMENT VARIABLES TO ADD

```env
# RAG Service
NCBI_API_KEY=your_pubmed_api_key          # free at ncbi.nlm.nih.gov/account
ANTHROPIC_API_KEY=your_key                 # or OPENAI_API_KEY
RAG_SERVICE_URL=http://localhost:8001
FAISS_INDEX_PATH=/data/pubmed_faiss.index
ENTAILMENT_THRESHOLD=0.70

# Existing (keep)
DATABASE_URL=postgresql://...
AWS_S3_BUCKET=...
JWT_SECRET=...
```

---

## REQUIREMENTS FILES

**`rag-service/requirements.txt`**:
```
fastapi==0.111.0
uvicorn==0.30.0
httpx==0.27.0
pytesseract==0.3.13
pdf2image==1.17.0
layoutparser==0.3.4
spacy==3.7.4
scispacy==0.5.4
https://s3-us-west-2.amazonaws.com/ai2-s2-scispacy/releases/v0.5.4/en_core_sci_md-0.5.4.tar.gz
sentence-transformers==3.0.1
faiss-cpu==1.8.0
transformers==4.42.0
torch==2.3.0
anthropic==0.29.0
python-multipart==0.0.9
pydantic==2.7.4
sqlalchemy==2.0.31
psycopg2-binary==2.9.9
```

---

## ANTI-HALLUCINATION CHECKLIST

Before any output reaches the doctor, verify:

- [ ] Every claim in `summary` maps to a retrieved PubMed abstract
- [ ] NLI confidence ≥ 0.70 for each claim (else remove silently)
- [ ] LLM was given ONLY retrieved context in its prompt (no `knowledge_cutoff` information)
- [ ] `possible_conditions` never uses "you have" — always "consistent with" / "may suggest"
- [ ] Drug interaction flags cross-referenced against DrugBank or RxNorm API (not LLM memory)
- [ ] Disclaimer shown on every output: *"For doctor review only. Not a diagnosis."*
- [ ] All removed/unsupported claims logged to `rag_audit_log` for transparency

---

## DOCKER COMPOSE (add to existing)

```yaml
# docker-compose.yml (extend existing)
services:
  rag-service:
    build: ./rag-service
    ports:
      - "8001:8001"
    environment:
      - NCBI_API_KEY=${NCBI_API_KEY}
      - ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}
      - FAISS_INDEX_PATH=/data/pubmed_faiss.index
      - DATABASE_URL=${DATABASE_URL}
    volumes:
      - pubmed-data:/data
    depends_on:
      - postgres

volumes:
  pubmed-data:
```

---

## HACKATHON MVP SHORTCUTS

If you're building for a hackathon demo (time-constrained):

1. **Skip pre-built FAISS index** — use PubMed live API only (slower but no setup)
2. **Skip NLI model** — use a simpler keyword-overlap confidence score as fallback
3. **Use Claude claude-opus-4-5 via API** — fastest path to grounded synthesis
4. **Mock 3-5 PubMed results** for the demo patient scenario (iron deficiency + fatigue)
5. **Focus UI on the doctor brief output** — that's the most impressive demo screen

---

## TESTING

```bash
# Test the full pipeline with a sample CBC report
curl -X POST http://localhost:8001/api/rag/prediagnosis \
  -F "patient_id=test-001" \
  -F "symptoms=Fatigue, breathlessness, pale skin for 3 weeks. CBC uploaded."

# Expected output:
# - Summary mentioning possible iron-deficiency anaemia
# - 2-3 PubMed citations (PMID + DOI)
# - 6 doctor questions including: "Have you had any recent blood loss?"
# - Confidence scores ≥ 0.80 on main claims
# - Zero unsupported claims
```

---

*Generated for: MediLink AI | HackTU 2026 | Team Romers | Garvit Sahni*
*Based on: medix CareChain Passport + RAG upgrade problem statement*
