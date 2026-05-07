"""
Pydantic request/response models for the RAG pre-diagnosis API.
"""
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


# ─── Request Models ───────────────────────────────────────────────

class IngestRequest(BaseModel):
    """Request body for PDF ingestion (form-data fields)."""
    patient_id: str = Field(..., description="Patient's Pulse ID")
    document_type: Optional[str] = Field(
        "other",
        description="Type of document: lab-report, prescription, discharge-summary, imaging, consultation, other"
    )


class PreDiagnosisRequest(BaseModel):
    """Request body for pre-diagnosis generation."""
    patient_id: str = Field(..., description="Patient's Pulse ID")
    symptoms: str = Field(..., description="Free-text symptom description from the patient")
    record_ids: Optional[list[str]] = Field(
        default=None,
        description="Specific medical record IDs to include. If empty, uses all patient records."
    )


# ─── Response Models ──────────────────────────────────────────────

class ExtractedEntity(BaseModel):
    """Structured medical entity extracted from a document."""
    medications: list[str] = []
    conditions: list[str] = []
    labs: dict = {}
    allergies: list[str] = []
    vitals: dict = {}


class IngestResponse(BaseModel):
    """Response after ingesting a medical PDF."""
    patient_id: str
    record_id: str
    entities: ExtractedEntity
    document_type: str
    section_classification: str
    status: str = "indexed"


class ValidatedClaim(BaseModel):
    """A single claim from the LLM output with verification metadata."""
    claim: str
    supported: bool
    confidence: float = Field(..., ge=0.0, le=1.0)
    source_doi: Optional[str] = None
    source_journal: Optional[str] = None
    pmid: Optional[str] = None


class EvidenceSource(BaseModel):
    """A PubMed source used as evidence."""
    pmid: str
    title: str
    abstract: str
    journal: str
    year: str
    doi: Optional[str] = None
    url: str
    relevance_score: float = 0.0


class PossibleCondition(BaseModel):
    """A possible condition identified by the RAG system."""
    condition: str
    reasoning: str


class PreDiagnosisResponse(BaseModel):
    """Full pre-diagnosis response with citation-verified claims."""
    patient_id: str
    summary: str
    possible_conditions: list[PossibleCondition] = []
    red_flags: list[str] = []
    doctor_questions: list[str] = []
    recommended_tests: list[str] = []
    drug_interactions: list[str] = []
    validated_claims: list[ValidatedClaim] = []
    unsupported_claims: list[str] = []
    evidence_sources: list[EvidenceSource] = []
    overall_confidence: float = 0.0
    disclaimer: str = "This summary is for doctor review only. It is not a diagnosis."
    generated_at: datetime = Field(default_factory=datetime.utcnow)


class DoctorQuestionsResponse(BaseModel):
    """Targeted doctor questions generated from patient context."""
    patient_id: str
    questions: list[dict] = []  # {question, category, priority}
    total_questions: int = 0
