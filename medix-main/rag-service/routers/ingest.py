"""
Ingest Router — PDF Upload + Entity Extraction
Handles medical document ingestion into the RAG pipeline.
"""
import logging
from fastapi import APIRouter, UploadFile, File, Form, HTTPException

from pipeline.ocr import (
    extract_text_from_pdf,
    extract_text_from_image,
    extract_medical_entities,
    classify_document_section,
)
from pipeline.faiss_index import get_vector_index
from models.schemas import IngestResponse, ExtractedEntity

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/rag", tags=["ingestion"])


@router.post("/ingest", response_model=IngestResponse, summary="Upload PDF report + extract entities")
async def ingest_report(
    patient_id: str = Form(..., description="Patient's Pulse ID"),
    document_type: str = Form("other", description="Document type classification"),
    pdf_file: UploadFile = File(..., description="Medical report PDF or image"),
):
    """
    Ingest a medical document:
    1. Extract text via OCR
    2. Extract medical entities (medications, conditions, labs, allergies)
    3. Classify document section type
    4. Index into FAISS vector store for retrieval
    """
    try:
        file_bytes = await pdf_file.read()
        filename = pdf_file.filename or "unknown"
        content_type = pdf_file.content_type or ""

        logger.info(f"📬 Ingesting document for patient {patient_id}: {filename} ({content_type})")

        # Step 1: Extract text
        if "pdf" in content_type.lower() or filename.lower().endswith(".pdf"):
            extracted_text = extract_text_from_pdf(file_bytes)
        else:
            extracted_text = extract_text_from_image(file_bytes)

        if not extracted_text or len(extracted_text) < 10:
            logger.warning(f"⚠️ Low-quality OCR output for {filename}")
            extracted_text = f"[Low quality extraction from {filename}]"

        # Step 2: Extract medical entities
        entities = extract_medical_entities(extracted_text)

        # Step 3: Classify document section
        section = classify_document_section(extracted_text)
        logger.info(f"📋 Document classified as: {section}")

        # Step 4: Index into FAISS
        vector_index = get_vector_index()
        doc_entry = {
            "patient_id": patient_id,
            "text": extracted_text[:5000],
            "document_type": document_type,
            "section": section,
            "filename": filename,
            "abstract": extracted_text[:1000],  # For FAISS embedding
        }
        vector_index.add_documents([doc_entry])

        # Build response
        entity_model = ExtractedEntity(
            medications=entities.get("medications", []),
            conditions=entities.get("conditions", []),
            labs=entities.get("labs", {}),
            allergies=entities.get("allergies", []),
            vitals=entities.get("vitals", {}),
        )

        logger.info(f"✅ Ingestion complete for patient {patient_id}: "
                     f"{len(entity_model.medications)} meds, {len(entity_model.conditions)} conditions")

        return IngestResponse(
            patient_id=patient_id,
            record_id=f"rag-{patient_id}-{hash(filename) % 100000}",
            entities=entity_model,
            document_type=document_type,
            section_classification=section,
            status="indexed",
        )

    except Exception as e:
        logger.error(f"❌ Ingestion failed: {e}")
        raise HTTPException(status_code=500, detail=f"Ingestion failed: {str(e)}")


@router.post("/ingest-text", summary="Ingest raw text (for existing records)")
async def ingest_text(
    patient_id: str = Form(...),
    text: str = Form(..., description="Raw medical text to ingest"),
    document_type: str = Form("other"),
):
    """
    Ingest pre-extracted text directly (e.g., from existing AI-processed records).
    Useful for feeding existing medix records into the RAG pipeline.
    """
    try:
        entities = extract_medical_entities(text)
        section = classify_document_section(text)

        # Index into FAISS
        vector_index = get_vector_index()
        vector_index.add_documents([{
            "patient_id": patient_id,
            "text": text[:5000],
            "document_type": document_type,
            "section": section,
            "abstract": text[:1000],
        }])

        entity_model = ExtractedEntity(
            medications=entities.get("medications", []),
            conditions=entities.get("conditions", []),
            labs=entities.get("labs", {}),
            allergies=entities.get("allergies", []),
            vitals=entities.get("vitals", {}),
        )

        return IngestResponse(
            patient_id=patient_id,
            record_id=f"rag-text-{patient_id}-{hash(text[:100]) % 100000}",
            entities=entity_model,
            document_type=document_type,
            section_classification=section,
            status="indexed",
        )

    except Exception as e:
        logger.error(f"❌ Text ingestion failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))
