"""
Doctor Question Generator Router
Generates patient-specific questions for the doctor based on pre-diagnosis results.
"""
import logging
from fastapi import APIRouter, Form, HTTPException

from pipeline.ocr import extract_medical_entities
from models.schemas import DoctorQuestionsResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/rag", tags=["questions"])


@router.post("/questions", response_model=DoctorQuestionsResponse, summary="Generate doctor questions")
async def generate_doctor_questions(
    patient_id: str = Form(...),
    symptoms: str = Form(...),
    possible_conditions: str = Form("", description="Comma-separated possible conditions"),
    red_flags: str = Form("", description="Comma-separated red flags"),
    medications: str = Form("", description="Comma-separated current medications"),
):
    """
    Generate patient-specific doctor questions based on:
    - Possible conditions (1-2 questions per condition to confirm/rule out)
    - Red flags (1 urgent clarifying question per flag)
    - Current medications (interaction-related questions)
    - Standard follow-up questions

    Returns 5-8 questions prioritized by clinical urgency.
    """
    try:
        conditions_list = [c.strip() for c in possible_conditions.split(",") if c.strip()]
        red_flags_list = [r.strip() for r in red_flags.split(",") if r.strip()]
        medications_list = [m.strip() for m in medications.split(",") if m.strip()]

        questions = []
        priority_counter = 0

        # ─── Red Flag Questions (HIGHEST priority) ─────────────────────
        for flag in red_flags_list:
            priority_counter += 1
            questions.append({
                "question": _generate_red_flag_question(flag),
                "category": "red_flag",
                "priority": priority_counter,
                "related_to": flag,
            })

        # ─── Condition-Specific Questions ──────────────────────────────
        for condition in conditions_list[:4]:  # Max 4 conditions
            priority_counter += 1
            condition_questions = _generate_condition_questions(condition)
            for q in condition_questions[:2]:  # Max 2 per condition
                questions.append({
                    "question": q,
                    "category": "condition_assessment",
                    "priority": priority_counter,
                    "related_to": condition,
                })
                priority_counter += 1

        # ─── Medication Questions ──────────────────────────────────────
        for med in medications_list[:3]:
            priority_counter += 1
            questions.append({
                "question": f"Are you experiencing any side effects from {med}? "
                            f"When did you last take this medication?",
                "category": "medication_review",
                "priority": priority_counter,
                "related_to": med,
            })

        # ─── Standard Follow-up Questions ─────────────────────────────
        standard_questions = [
            {
                "question": "Has this symptom changed in intensity or character in the past 7 days?",
                "category": "symptom_timeline",
                "priority": priority_counter + 1,
                "related_to": "general",
            },
            {
                "question": "Have you tried any over-the-counter remedies or home treatments? If so, did they help?",
                "category": "self_treatment",
                "priority": priority_counter + 2,
                "related_to": "general",
            },
            {
                "question": "Is there a family history of similar symptoms or related conditions?",
                "category": "family_history",
                "priority": priority_counter + 3,
                "related_to": "general",
            },
        ]

        # Add standard questions if we haven't hit the max
        for sq in standard_questions:
            if len(questions) < 8:
                questions.append(sq)

        # Sort by priority and cap at 8
        questions.sort(key=lambda x: x["priority"])
        questions = questions[:8]

        logger.info(f"✅ Generated {len(questions)} doctor questions for patient {patient_id}")

        return DoctorQuestionsResponse(
            patient_id=patient_id,
            questions=questions,
            total_questions=len(questions),
        )

    except Exception as e:
        logger.error(f"❌ Question generation failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


def _generate_red_flag_question(flag: str) -> str:
    """Generate an urgent clarifying question for a red flag."""
    flag_lower = flag.lower()

    if "chest pain" in flag_lower:
        return "Can you describe the chest pain? Is it sharp, dull, or pressure-like? Does it radiate to your arm, jaw, or back?"
    elif "breath" in flag_lower:
        return "When does the breathlessness occur — at rest, during activity, or while lying down? Has it worsened recently?"
    elif "bleeding" in flag_lower or "blood" in flag_lower:
        return "Can you describe the bleeding? When did it start, and approximately how much blood have you noticed?"
    elif "fever" in flag_lower:
        return "What was your highest recorded temperature? Have you experienced chills, night sweats, or rigors?"
    elif "confusion" in flag_lower or "consciousness" in flag_lower:
        return "Have there been any episodes of confusion, dizziness, or loss of consciousness? How long did they last?"
    elif "hemoglobin" in flag_lower or "anemia" in flag_lower or "anaemia" in flag_lower:
        return "Have you noticed unusual fatigue, pale skin, or dizziness? Any recent blood loss or heavy menstrual bleeding?"
    elif "sugar" in flag_lower or "glucose" in flag_lower:
        return "Have you been monitoring your blood sugar levels? Any episodes of extreme thirst, frequent urination, or blurred vision?"
    else:
        return f"Regarding '{flag}' — can you provide more details about when this started and how it has progressed?"


def _generate_condition_questions(condition: str) -> list[str]:
    """Generate 1-2 targeted questions for a specific possible condition."""
    condition_lower = condition.lower()

    condition_questions = {
        "anemia": [
            "Have you noticed any unusual fatigue, pale skin, or brittle nails recently?",
            "Have you had any changes in your diet, or any recent blood loss?",
        ],
        "anaemia": [
            "Have you noticed any unusual fatigue, pale skin, or brittle nails recently?",
            "Have you had any changes in your diet, or any recent blood loss?",
        ],
        "iron deficiency": [
            "Do you experience cravings for non-food items (ice, dirt)? This can indicate iron deficiency.",
            "Have you had any recent blood loss, heavy periods, or changes in stool colour?",
        ],
        "diabetes": [
            "Have you experienced increased thirst, frequent urination, or unexplained weight loss?",
            "Do you have a family history of diabetes? What is your typical daily diet like?",
        ],
        "hypertension": [
            "Do you experience regular headaches, especially in the morning?",
            "What is your typical salt intake and exercise routine?",
        ],
        "thyroid": [
            "Have you noticed any changes in weight, energy levels, or sensitivity to temperature?",
            "Do you have any swelling or discomfort in the neck area?",
        ],
        "asthma": [
            "What triggers your breathing difficulties — exercise, allergens, cold air, or stress?",
            "How often do you use your rescue inhaler, and does it provide relief?",
        ],
    }

    # Check for matching condition
    for key, qs in condition_questions.items():
        if key in condition_lower:
            return qs

    # Generic questions for unrecognized conditions
    return [
        f"When did you first notice symptoms related to {condition}?",
        f"Has {condition} been diagnosed previously, or is this a new concern?",
    ]
