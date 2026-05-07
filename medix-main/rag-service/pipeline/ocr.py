"""
OCR + Text Extraction Pipeline
Extracts text from medical PDFs and images using Tesseract OCR.
Falls back to basic text extraction if Tesseract is unavailable.
"""
import io
import re
import logging
from typing import Optional

logger = logging.getLogger(__name__)

# Try importing OCR dependencies — graceful fallback if unavailable
try:
    import pytesseract
    from PIL import Image
    HAS_TESSERACT = True
except ImportError:
    HAS_TESSERACT = False
    logger.warning("pytesseract/Pillow not available — OCR will use fallback mode")

try:
    from pdf2image import convert_from_bytes
    HAS_PDF2IMAGE = True
except ImportError:
    HAS_PDF2IMAGE = False
    logger.warning("pdf2image not available — PDF OCR will use fallback mode")


def extract_text_from_image(image_bytes: bytes) -> str:
    """Extract text from an image using Tesseract OCR."""
    if not HAS_TESSERACT:
        return "[Image OCR unavailable — Tesseract not installed]"

    try:
        image = Image.open(io.BytesIO(image_bytes))
        text = pytesseract.image_to_string(image, lang="eng")
        logger.info(f"✅ OCR extracted {len(text)} characters from image")
        return text.strip()
    except Exception as e:
        logger.error(f"❌ Image OCR failed: {e}")
        return f"[OCR extraction failed: {str(e)}]"


def extract_text_from_pdf(pdf_bytes: bytes) -> str:
    """
    Extract text from a PDF by converting pages to images then running OCR.
    Falls back to basic byte-string extraction if pdf2image is unavailable.
    """
    if not HAS_PDF2IMAGE or not HAS_TESSERACT:
        # Fallback: try to extract raw text from PDF bytes
        return _fallback_pdf_text(pdf_bytes)

    try:
        images = convert_from_bytes(pdf_bytes, dpi=300)
        all_text = []

        for i, page_image in enumerate(images):
            page_text = pytesseract.image_to_string(page_image, lang="eng")
            all_text.append(f"--- Page {i + 1} ---\n{page_text.strip()}")
            logger.info(f"📄 OCR Page {i + 1}: {len(page_text)} chars")

        full_text = "\n\n".join(all_text)
        logger.info(f"✅ PDF OCR completed: {len(full_text)} total characters across {len(images)} pages")
        return full_text

    except Exception as e:
        logger.error(f"❌ PDF OCR failed: {e}")
        return _fallback_pdf_text(pdf_bytes)


def _fallback_pdf_text(pdf_bytes: bytes) -> str:
    """Last-resort text extraction from PDF bytes using regex on raw content."""
    try:
        raw = pdf_bytes.decode("latin-1", errors="ignore")
        # Extract text between parentheses in PDF streams (crude but functional)
        text_fragments = re.findall(r'\(([^)]+)\)', raw)
        extracted = " ".join(text_fragments)
        if len(extracted) > 50:
            logger.info(f"📄 Fallback PDF extraction got {len(extracted)} chars")
            return extracted[:10000]  # Cap to prevent overwhelming downstream
        return "[PDF text extraction unavailable — please install poppler-utils and pdf2image]"
    except Exception:
        return "[PDF text extraction failed]"


def classify_document_section(text: str) -> str:
    """
    Classify a medical document into one of:
    lab_report, prescription, discharge_summary, radiology, vaccination, other.
    Uses keyword-based heuristics.
    """
    text_lower = text.lower()

    section_keywords = {
        "lab_report": [
            "cbc", "complete blood count", "hemoglobin", "hba1c", "glucose",
            "cholesterol", "triglycerides", "creatinine", "bilirubin", "albumin",
            "wbc", "rbc", "platelet", "serum", "urine test", "blood test",
            "lab report", "pathology", "hematology", "reference range",
        ],
        "prescription": [
            "rx", "prescription", "sig:", "dispense", "refill", "dosage",
            "tablet", "capsule", "mg twice", "mg daily", "before meals",
            "after meals", "prescribed by",
        ],
        "discharge_summary": [
            "discharge summary", "admitted on", "discharged on", "hospital stay",
            "chief complaint", "history of present illness", "discharge diagnosis",
            "discharge instructions", "follow-up",
        ],
        "radiology": [
            "x-ray", "xray", "mri", "ct scan", "ultrasound", "echocardiogram",
            "impression:", "findings:", "radiology report", "imaging",
            "mammogram", "fluoroscopy",
        ],
        "vaccination": [
            "vaccine", "vaccination", "immunization", "dose 1", "dose 2",
            "booster", "covishield", "covaxin", "pfizer", "moderna",
        ],
    }

    scores = {}
    for section, keywords in section_keywords.items():
        score = sum(1 for kw in keywords if kw in text_lower)
        scores[section] = score

    best_section = max(scores, key=scores.get)
    if scores[best_section] == 0:
        return "other"

    return best_section


def extract_medical_entities(text: str) -> dict:
    """
    Extract structured medical entities from text using spaCy NLP.
    Falls back to keyword-based extraction if spaCy model is unavailable.
    """
    entities = {
        "medications": [],
        "conditions": [],
        "labs": {},
        "allergies": [],
        "vitals": {},
    }

    # Try spaCy first
    try:
        import spacy
        try:
            nlp = spacy.load("en_core_sci_md")  # scispaCy biomedical model
        except OSError:
            try:
                nlp = spacy.load("en_core_web_sm")  # fallback to general English
            except OSError:
                logger.warning("No spaCy model available — using keyword extraction")
                return _keyword_entity_extraction(text)

        doc = nlp(text[:10000])  # Cap text to avoid memory issues

        for ent in doc.ents:
            label = ent.label_.upper()
            if label in ["CHEMICAL", "SIMPLE_CHEMICAL", "ORG"]:
                if len(ent.text) > 2:
                    entities["medications"].append(ent.text)
            elif label in ["DISEASE", "DISORDER", "CONDITION"]:
                entities["conditions"].append(ent.text)

        # Deduplicate
        entities["medications"] = list(set(entities["medications"]))
        entities["conditions"] = list(set(entities["conditions"]))

    except ImportError:
        logger.warning("spaCy not available — using keyword extraction")
        return _keyword_entity_extraction(text)

    # Supplement with keyword-based lab value extraction
    entities["labs"] = _extract_lab_values(text)
    entities["allergies"] = _extract_allergies(text)
    entities["vitals"] = _extract_vitals(text)

    return entities


def _keyword_entity_extraction(text: str) -> dict:
    """Fallback entity extraction using regex and keyword matching."""
    entities = {
        "medications": [],
        "conditions": [],
        "labs": _extract_lab_values(text),
        "allergies": _extract_allergies(text),
        "vitals": _extract_vitals(text),
    }

    # Common medications pattern (word followed by dosage)
    med_pattern = r'\b([A-Z][a-z]+(?:in|ol|ide|ine|ate|one|am|il|fen))\s*(\d+\s*(?:mg|mcg|ml|g))?'
    meds = re.findall(med_pattern, text)
    entities["medications"] = list(set(m[0] for m in meds if len(m[0]) > 3))

    # Common conditions
    condition_keywords = [
        "diabetes", "hypertension", "anemia", "anaemia", "asthma", "copd",
        "thyroid", "arthritis", "cancer", "hepatitis", "malaria", "dengue",
        "tuberculosis", "pneumonia", "bronchitis", "gastritis",
    ]
    text_lower = text.lower()
    entities["conditions"] = [c for c in condition_keywords if c in text_lower]

    return entities


def _extract_lab_values(text: str) -> dict:
    """Extract common lab values using regex patterns."""
    labs = {}
    patterns = {
        "hemoglobin": r'(?:h[ae]moglobin|hb|hgb)\s*[:\-]?\s*([\d.]+)\s*(?:g/dl|g/l)?',
        "wbc": r'(?:wbc|white blood cells?|leucocytes?)\s*[:\-]?\s*([\d.]+)',
        "rbc": r'(?:rbc|red blood cells?|erythrocytes?)\s*[:\-]?\s*([\d.]+)',
        "platelets": r'(?:platelets?|plt)\s*[:\-]?\s*([\d.]+)',
        "hba1c": r'(?:hba1c|glycated h[ae]moglobin)\s*[:\-]?\s*([\d.]+)\s*%?',
        "glucose": r'(?:glucose|blood sugar|fbs|fasting glucose)\s*[:\-]?\s*([\d.]+)',
        "creatinine": r'(?:creatinine|creat)\s*[:\-]?\s*([\d.]+)',
        "cholesterol": r'(?:total cholesterol|cholesterol)\s*[:\-]?\s*([\d.]+)',
    }

    text_lower = text.lower()
    for lab_name, pattern in patterns.items():
        match = re.search(pattern, text_lower)
        if match:
            try:
                labs[lab_name] = float(match.group(1))
            except ValueError:
                labs[lab_name] = match.group(1)

    return labs


def _extract_allergies(text: str) -> list[str]:
    """Extract allergies from text."""
    allergies = []
    text_lower = text.lower()

    # Look for allergy section
    allergy_section = re.search(
        r'(?:allergies?|allergic to|known allergies?)\s*[:\-]?\s*([^\n.]+)',
        text_lower
    )
    if allergy_section:
        items = re.split(r'[,;/]', allergy_section.group(1))
        allergies = [a.strip().title() for a in items if len(a.strip()) > 2]

    # Check for common allergens
    common_allergens = ["penicillin", "sulfa", "aspirin", "ibuprofen", "latex", "peanut"]
    for allergen in common_allergens:
        if allergen in text_lower and allergen.title() not in allergies:
            allergies.append(allergen.title())

    return allergies


def _extract_vitals(text: str) -> dict:
    """Extract vital signs from text."""
    vitals = {}
    text_lower = text.lower()

    bp_match = re.search(r'(?:bp|blood pressure)\s*[:\-]?\s*(\d{2,3})\s*/\s*(\d{2,3})', text_lower)
    if bp_match:
        vitals["blood_pressure"] = f"{bp_match.group(1)}/{bp_match.group(2)}"

    hr_match = re.search(r'(?:heart rate|pulse|hr)\s*[:\-]?\s*(\d{2,3})\s*(?:bpm)?', text_lower)
    if hr_match:
        vitals["heart_rate"] = int(hr_match.group(1))

    temp_match = re.search(r'(?:temperature|temp)\s*[:\-]?\s*([\d.]+)\s*(?:°?[fc])?', text_lower)
    if temp_match:
        vitals["temperature"] = float(temp_match.group(1))

    spo2_match = re.search(r'(?:spo2|oxygen saturation|o2 sat)\s*[:\-]?\s*([\d.]+)\s*%?', text_lower)
    if spo2_match:
        vitals["spo2"] = float(spo2_match.group(1))

    return vitals
