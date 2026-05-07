"""
Pre-Diagnosis Router — RAG Query + LLM Synthesis + Hallucination Detection
The main endpoint that orchestrates the full RAG pipeline.
"""
import logging
from datetime import datetime
from fastapi import APIRouter, Form, HTTPException

from pipeline.ocr import extract_medical_entities
from pipeline.pubmed import search_pubmed, build_pubmed_queries
from pipeline.faiss_index import get_vector_index
from pipeline.reranker import rerank_documents
from pipeline.synthesizer import synthesize_prediagnosis
from pipeline.hallucination_detector import validate_summary, filter_unsupported_claims
from models.schemas import PreDiagnosisResponse, ValidatedClaim, EvidenceSource, PossibleCondition
from models.confidence import compute_overall_confidence

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/rag", tags=["prediagnosis"])


@router.post("/prediagnosis", response_model=PreDiagnosisResponse, summary="Generate RAG pre-diagnosis")
async def get_prediagnosis(
    patient_id: str = Form(..., description="Patient's Pulse ID"),
    symptoms: str = Form(..., description="Free-text symptom description"),
    extracted_text: str = Form("", description="Optional: pre-extracted text from patient records"),
):
    """
    Full RAG pre-diagnosis pipeline:
    1. Load/extract patient entities
    2. Build targeted PubMed queries
    3. Retrieve evidence from PubMed + FAISS
    4. Re-rank for clinical relevance
    5. Synthesize with grounded LLM
    6. Validate claims with hallucination detector
    7. Return citation-tagged response
    """
    try:
        logger.info(f"🏥 Starting pre-diagnosis for patient {patient_id}")
        logger.info(f"📝 Symptoms: {symptoms[:200]}")

        # Step 1: Extract/load patient entities
        patient_context = extracted_text or ""
        entities = extract_medical_entities(f"{symptoms} {patient_context}")
        logger.info(f"🔬 Extracted entities: {len(entities.get('conditions', []))} conditions, "
                     f"{len(entities.get('medications', []))} medications")

        # Step 2: Build targeted PubMed queries
        queries = build_pubmed_queries(entities, symptoms)
        logger.info(f"🔍 Generated {len(queries)} PubMed queries")

        # Step 3: Retrieve evidence from PubMed (live API)
        all_evidence = []
        seen_pmids = set()

        for query in queries:
            results = await search_pubmed(query, max_results=5)
            for result in results:
                pmid = result.get("pmid", "")
                if pmid and pmid not in seen_pmids:
                    seen_pmids.add(pmid)
                    all_evidence.append(result)

        logger.info(f"📚 Retrieved {len(all_evidence)} unique PubMed articles")

        # Also search the FAISS index for any patient-specific indexed documents
        vector_index = get_vector_index()
        faiss_results = vector_index.search(symptoms, top_k=3)
        for fr in faiss_results:
            if fr.get("patient_id") == patient_id:
                # Include patient's own records as context
                patient_context += "\n" + fr.get("text", "")

        # Step 4: Re-rank evidence for clinical relevance
        full_query = f"Patient symptoms: {symptoms}. Conditions: {', '.join(entities.get('conditions', []))}. Medications: {', '.join(entities.get('medications', []))}"
        ranked_evidence = rerank_documents(full_query, all_evidence, top_n=5)
        logger.info(f"🔄 Re-ranked to top {len(ranked_evidence)} evidence sources")

        # Step 5: Synthesize with grounded LLM
        synthesis = await synthesize_prediagnosis(
            patient_context=patient_context,
            symptoms=symptoms,
            entities=entities,
            evidence_passages=ranked_evidence,
        )
        logger.info("🧠 LLM synthesis complete")

        # Step 6: Validate claims with hallucination detector
        validated_claims_raw = validate_summary(
            synthesis.get("summary", ""),
            ranked_evidence,
        )

        # Filter unsupported claims
        supported_claims, unsupported_texts = filter_unsupported_claims(validated_claims_raw)

        # Step 7: Build response
        validated_claims = [
            ValidatedClaim(
                claim=c["claim"],
                supported=c["supported"],
                confidence=c["confidence"],
                source_doi=c.get("source_doi"),
                source_journal=c.get("source_journal"),
                pmid=c.get("pmid"),
            )
            for c in supported_claims
        ]

        evidence_sources = [
            EvidenceSource(
                pmid=e.get("pmid", ""),
                title=e.get("title", ""),
                abstract=e.get("abstract", "")[:500],
                journal=e.get("journal", ""),
                year=e.get("year", ""),
                doi=e.get("doi"),
                url=e.get("url", ""),
                relevance_score=e.get("relevance_score", 0.0),
            )
            for e in ranked_evidence
        ]

        possible_conditions = [
            PossibleCondition(
                condition=c.get("condition", ""),
                reasoning=c.get("reasoning", ""),
            )
            for c in synthesis.get("possible_conditions", [])
        ]

        overall_confidence = compute_overall_confidence(
            [c.dict() if hasattr(c, 'dict') else c for c in validated_claims_raw]
        )

        response = PreDiagnosisResponse(
            patient_id=patient_id,
            summary=synthesis.get("summary", ""),
            possible_conditions=possible_conditions,
            red_flags=synthesis.get("red_flags", []),
            doctor_questions=synthesis.get("doctor_questions", []),
            recommended_tests=synthesis.get("recommended_tests", []),
            drug_interactions=synthesis.get("drug_interactions", []),
            validated_claims=validated_claims,
            unsupported_claims=unsupported_texts,
            evidence_sources=evidence_sources,
            overall_confidence=overall_confidence,
            disclaimer="This summary is for doctor review only. It is not a diagnosis.",
            generated_at=datetime.utcnow(),
        )

        logger.info(f"✅ Pre-diagnosis complete for patient {patient_id}. "
                     f"Confidence: {overall_confidence:.2f}, "
                     f"Claims: {len(validated_claims)} supported, {len(unsupported_texts)} removed")

        return response

    except Exception as e:
        logger.error(f"❌ Pre-diagnosis failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Pre-diagnosis generation failed: {str(e)}")
