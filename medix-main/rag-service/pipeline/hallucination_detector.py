"""
Hallucination Detector — Core Anti-Hallucination Layer
Every LLM output sentence is cross-checked against retrieved evidence
using Natural Language Inference (NLI) or keyword-overlap fallback.
"""
import os
import re
import logging
from typing import Optional

logger = logging.getLogger(__name__)

ENTAILMENT_THRESHOLD = float(os.getenv("ENTAILMENT_THRESHOLD", "0.70"))

# Lazy-loaded NLI pipeline
_nli_pipeline = None


def _get_nli_pipeline():
    """Lazy-load the NLI model for hallucination detection."""
    global _nli_pipeline
    if _nli_pipeline is None:
        try:
            from transformers import pipeline
            # Use a lightweight NLI model — smaller and faster
            model_name = "cross-encoder/nli-deberta-v3-small"
            logger.info(f"🧠 Loading NLI model: {model_name}")
            _nli_pipeline = pipeline(
                "text-classification",
                model=model_name,
                top_k=None,  # Return all labels with scores
            )
            logger.info("✅ NLI model loaded")
        except Exception as e:
            logger.warning(f"⚠️ NLI model not available, using keyword fallback: {e}")
            _nli_pipeline = "fallback"
    return _nli_pipeline


def score_claim(claim: str, evidence_passages: list[dict]) -> dict:
    """
    Score a single claim against all evidence passages using NLI.

    For each claim:
    1. Run NLI against all retrieved evidence passages
    2. If best entailment score < threshold: flag as UNSUPPORTED
    3. Return: {claim, supported, confidence, source_doi, source_journal, pmid}
    """
    nli = _get_nli_pipeline()

    if nli == "fallback" or nli is None:
        return _fallback_score_claim(claim, evidence_passages)

    best_score = 0.0
    best_source = None

    for passage_doc in evidence_passages:
        abstract = passage_doc.get("abstract", "")[:512]
        if not abstract or len(abstract) < 20:
            continue

        try:
            # NLI format: premise [SEP] hypothesis
            input_text = f"{abstract} [SEP] {claim}"
            result = nli(input_text)

            # result is a list of label dicts
            if isinstance(result, list) and len(result) > 0:
                # Handle nested list from top_k=None
                if isinstance(result[0], list):
                    result = result[0]

                for label_score in result:
                    label = label_score.get("label", "").upper()
                    score = label_score.get("score", 0)

                    if label in ["ENTAILMENT", "LABEL_0"] and score > best_score:
                        best_score = score
                        best_source = passage_doc

        except Exception as e:
            logger.warning(f"NLI scoring failed for claim chunk: {e}")
            continue

    return {
        "claim": claim,
        "supported": best_score >= ENTAILMENT_THRESHOLD,
        "confidence": round(best_score, 3),
        "source_doi": best_source.get("doi") if best_source else None,
        "source_journal": best_source.get("journal") if best_source else None,
        "pmid": best_source.get("pmid") if best_source else None,
    }


def _fallback_score_claim(claim: str, evidence_passages: list[dict]) -> dict:
    """
    Fallback hallucination detection using keyword overlap.
    Computes a simple relevance score based on shared medical terms.
    """
    claim_words = set(claim.lower().split())
    # Remove common stop words
    stop_words = {"the", "a", "an", "is", "are", "was", "were", "be", "been",
                  "being", "have", "has", "had", "do", "does", "did", "will",
                  "would", "shall", "should", "may", "might", "must", "can",
                  "could", "to", "of", "in", "for", "on", "with", "at", "by",
                  "from", "and", "or", "not", "this", "that", "it", "as"}
    claim_words -= stop_words

    best_score = 0.0
    best_source = None

    for passage_doc in evidence_passages:
        abstract = passage_doc.get("abstract", "").lower()
        abstract_words = set(abstract.split()) - stop_words

        if not abstract_words:
            continue

        # Overlap ratio
        overlap = len(claim_words & abstract_words)
        if len(claim_words) > 0:
            score = overlap / len(claim_words)
        else:
            score = 0.0

        if score > best_score:
            best_score = score
            best_source = passage_doc

    # Scale the keyword overlap to approximate NLI confidence range
    scaled_score = min(best_score * 1.2, 1.0)  # Slight boost since keyword is conservative

    return {
        "claim": claim,
        "supported": scaled_score >= ENTAILMENT_THRESHOLD,
        "confidence": round(scaled_score, 3),
        "source_doi": best_source.get("doi") if best_source else None,
        "source_journal": best_source.get("journal") if best_source else None,
        "pmid": best_source.get("pmid") if best_source else None,
    }


def validate_summary(summary: str, evidence: list[dict]) -> list[dict]:
    """
    Split a summary into individual sentences, score each one against evidence.
    Returns a list of per-claim validation results.
    """
    if not summary or not evidence:
        return []

    # Split into sentences
    sentences = re.split(r'(?<=[.!?])\s+', summary.strip())
    sentences = [s.strip() for s in sentences if len(s.strip()) > 20]

    logger.info(f"🔍 Validating {len(sentences)} claims against {len(evidence)} evidence sources")

    results = []
    for sentence in sentences:
        result = score_claim(sentence, evidence)
        results.append(result)

    supported_count = sum(1 for r in results if r["supported"])
    logger.info(f"✅ Validation complete: {supported_count}/{len(results)} claims supported")

    return results


def filter_unsupported_claims(
    validated_claims: list[dict],
    threshold: float = None
) -> tuple[list[dict], list[str]]:
    """
    Separate supported and unsupported claims.
    Returns (supported_claims, list_of_unsupported_claim_texts).
    """
    if threshold is None:
        threshold = ENTAILMENT_THRESHOLD

    supported = []
    unsupported_texts = []

    for claim in validated_claims:
        if claim.get("supported", False) and claim.get("confidence", 0) >= threshold:
            supported.append(claim)
        else:
            unsupported_texts.append(claim.get("claim", ""))

    return supported, unsupported_texts
