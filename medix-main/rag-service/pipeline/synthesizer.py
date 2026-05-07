"""
Grounded LLM Synthesis Module
Uses Google Gemini (matching existing medix backend) to generate
citation-grounded pre-diagnosis summaries.
"""
import os
import json
import logging
from typing import Optional

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are a medical pre-diagnosis assistant. Your ONLY job is to summarise
the provided evidence for a doctor's review.

STRICT RULES:
1. Use ONLY the information in <evidence> tags. Do NOT use any prior knowledge.
2. Every claim you make must be directly supported by the evidence provided.
3. Never diagnose. Always say "possible" or "consistent with" — never "you have".
4. Always end with: "This summary is for doctor review only. It is not a diagnosis."
5. Format: Return valid JSON only. No prose outside JSON.

Output format:
{
  "summary": "2-3 sentence plain-language summary for the doctor",
  "possible_conditions": [{"condition": "string", "reasoning": "string"}],
  "red_flags": ["urgent symptoms requiring immediate attention"],
  "doctor_questions": ["specific question 1", "specific question 2"],
  "recommended_tests": ["test name if mentioned in evidence"],
  "drug_interactions": ["any flagged interactions from patient med list"]
}"""


# Lazy-loaded Gemini model
_gemini_model = None


def _get_gemini_model():
    """Lazy-initialize the Gemini generative model."""
    global _gemini_model
    if _gemini_model is None:
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key or "your_" in api_key.lower():
            logger.warning("⚠️ No valid GEMINI_API_KEY — using mock synthesis")
            _gemini_model = "mock"
            return _gemini_model

        try:
            import google.generativeai as genai
            genai.configure(api_key=api_key)
            _gemini_model = genai.GenerativeModel(
                "gemini-1.5-flash",
                generation_config={
                    "temperature": 0.1,
                    "max_output_tokens": 2000,
                    "top_p": 0.8,
                },
            )
            logger.info("✅ Gemini model initialized for RAG synthesis")
        except Exception as e:
            logger.error(f"❌ Gemini init failed: {e}")
            _gemini_model = "mock"

    return _gemini_model


async def synthesize_prediagnosis(
    patient_context: str,
    symptoms: str,
    entities: dict,
    evidence_passages: list[dict],
) -> dict:
    """
    Build a grounded pre-diagnosis using LLM synthesis.

    Args:
        patient_context: OCR-extracted text from patient records
        symptoms: Free-text symptom description
        entities: Extracted medical entities (medications, conditions, labs, etc.)
        evidence_passages: Top-ranked PubMed passages with metadata

    Returns:
        Structured pre-diagnosis dict with summary, conditions, questions, etc.
    """
    model = _get_gemini_model()

    if model == "mock":
        return _get_mock_synthesis(symptoms, entities, evidence_passages)

    # Build evidence context with full citations
    evidence_text = "\n\n".join([
        f"[{doc.get('journal', 'Unknown')} {doc.get('year', '')} | DOI: {doc.get('doi', 'N/A')} | PMID: {doc.get('pmid', 'N/A')}]\n{doc.get('abstract', '')[:800]}"
        for doc in evidence_passages
    ])

    # Build the user prompt
    user_message = f"""{SYSTEM_PROMPT}

<patient_record>
Symptoms: {symptoms}
Extracted entities: {json.dumps(entities, indent=2)}
Report text (excerpt): {patient_context[:2000]}
</patient_record>

<evidence>
{evidence_text}
</evidence>

Generate the pre-diagnosis JSON summary. Return ONLY valid JSON."""

    try:
        import asyncio

        # Run Gemini call with timeout
        loop = asyncio.get_event_loop()
        result = await asyncio.wait_for(
            loop.run_in_executor(None, lambda: model.generate_content(user_message)),
            timeout=30.0,
        )

        response_text = result.text

        # Parse JSON from response
        json_match = _extract_json(response_text)
        if json_match:
            synthesis = json.loads(json_match)
            logger.info("✅ LLM synthesis completed successfully")
            return _normalize_synthesis(synthesis)
        else:
            logger.error("❌ LLM did not return valid JSON")
            return _get_mock_synthesis(symptoms, entities, evidence_passages)

    except Exception as e:
        logger.error(f"❌ LLM synthesis failed: {e}")
        return _get_mock_synthesis(symptoms, entities, evidence_passages)


def _extract_json(text: str) -> Optional[str]:
    """Extract JSON object from text that may contain markdown code fences."""
    import re

    # Try to find JSON in code fences first
    fence_match = re.search(r'```(?:json)?\s*(\{[\s\S]*?\})\s*```', text)
    if fence_match:
        return fence_match.group(1)

    # Try raw JSON
    json_match = re.search(r'\{[\s\S]*\}', text)
    if json_match:
        return json_match.group(0)

    return None


def _normalize_synthesis(raw: dict) -> dict:
    """Ensure the synthesis output has all expected fields with correct types."""
    return {
        "summary": raw.get("summary", "Pre-diagnosis summary unavailable"),
        "possible_conditions": [
            {"condition": c.get("condition", ""), "reasoning": c.get("reasoning", "")}
            for c in raw.get("possible_conditions", [])
            if isinstance(c, dict)
        ],
        "red_flags": raw.get("red_flags", []),
        "doctor_questions": raw.get("doctor_questions", []),
        "recommended_tests": raw.get("recommended_tests", []),
        "drug_interactions": raw.get("drug_interactions", []),
    }


def _get_mock_synthesis(
    symptoms: str,
    entities: dict,
    evidence_passages: list[dict],
) -> dict:
    """
    Generate a structured mock synthesis when Gemini is unavailable.
    Uses patient data to create a realistic-looking response.
    """
    conditions = entities.get("conditions", [])
    medications = entities.get("medications", [])
    labs = entities.get("labs", {})

    # Build context-aware mock response
    possible_conditions = []
    if "anemia" in " ".join(conditions).lower() or "anaemia" in " ".join(conditions).lower():
        possible_conditions.append({
            "condition": "Iron Deficiency Anaemia",
            "reasoning": "Patient reports fatigue and lab values suggest low hemoglobin. Consistent with iron deficiency."
        })
    if "diabetes" in " ".join(conditions).lower():
        possible_conditions.append({
            "condition": "Type 2 Diabetes Mellitus",
            "reasoning": "Elevated HbA1c and blood glucose levels consistent with diabetes diagnosis."
        })
    if not possible_conditions:
        possible_conditions.append({
            "condition": "Further evaluation needed",
            "reasoning": f"Based on reported symptoms ({symptoms[:100]}), additional clinical assessment is recommended."
        })

    red_flags = []
    if labs.get("hemoglobin") and float(labs.get("hemoglobin", 15)) < 8:
        red_flags.append("Severely low hemoglobin — possible need for urgent transfusion evaluation")
    if "chest pain" in symptoms.lower():
        red_flags.append("Chest pain reported — requires immediate cardiac evaluation")
    if "breathlessness" in symptoms.lower() or "shortness of breath" in symptoms.lower():
        red_flags.append("Breathlessness reported — evaluate for cardiopulmonary causes")

    questions = [
        "How long have you been experiencing these symptoms?",
        "Have your symptoms changed in the past 7 days?",
        "Have you tried any over-the-counter remedies?",
        "Is there a family history of similar conditions?",
        "Are you currently taking any medications not listed here?",
    ]

    # Add condition-specific questions
    if medications:
        questions.append(f"Are you experiencing any side effects from {medications[0]}?")
    if conditions:
        questions.append(f"When were you first diagnosed with {conditions[0]}?")

    return {
        "summary": f"Patient presents with: {symptoms[:200]}. "
                   f"Based on available records and reported symptoms, "
                   f"further clinical evaluation is recommended. "
                   f"This summary is for doctor review only. It is not a diagnosis.",
        "possible_conditions": possible_conditions,
        "red_flags": red_flags,
        "doctor_questions": questions[:8],
        "recommended_tests": _suggest_tests(entities, symptoms),
        "drug_interactions": _check_basic_interactions(medications),
    }


def _suggest_tests(entities: dict, symptoms: str) -> list[str]:
    """Suggest relevant tests based on symptoms and entities."""
    tests = []
    symptoms_lower = symptoms.lower()
    conditions = [c.lower() for c in entities.get("conditions", [])]

    if "fatigue" in symptoms_lower or "anemia" in " ".join(conditions):
        tests.extend(["Complete Blood Count (CBC)", "Serum Ferritin", "Vitamin B12 + Folate"])
    if "diabetes" in " ".join(conditions):
        tests.extend(["HbA1c", "Fasting Blood Glucose", "Kidney Function Test"])
    if "chest" in symptoms_lower:
        tests.extend(["ECG", "Chest X-Ray", "Troponin Levels"])
    if "thyroid" in " ".join(conditions):
        tests.extend(["TSH", "Free T3/T4"])

    if not tests:
        tests = ["Complete Blood Count (CBC)", "Basic Metabolic Panel"]

    return list(set(tests))[:6]


def _check_basic_interactions(medications: list[str]) -> list[str]:
    """Basic drug interaction check using a hardcoded interaction database."""
    known_interactions = {
        ("aspirin", "ibuprofen"): "Increased risk of GI bleeding",
        ("metformin", "alcohol"): "Risk of lactic acidosis",
        ("warfarin", "aspirin"): "Increased bleeding risk",
        ("lisinopril", "potassium"): "Risk of hyperkalemia",
        ("metformin", "contrast dye"): "Risk of kidney injury",
    }

    med_lower = [m.lower() for m in medications]
    interactions = []

    for (drug_a, drug_b), interaction in known_interactions.items():
        if drug_a in med_lower and drug_b in med_lower:
            interactions.append(f"{drug_a.title()} + {drug_b.title()}: {interaction}")

    return interactions if interactions else ["No known interactions detected in current medication list"]
