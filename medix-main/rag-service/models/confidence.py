"""
Per-claim confidence scoring module.
Computes overall confidence from individual claim scores.
"""
from typing import Optional


def compute_overall_confidence(validated_claims: list[dict]) -> float:
    """
    Compute the overall confidence score for a pre-diagnosis.
    Only counts supported claims. Returns 0.0 if no supported claims exist.
    """
    supported = [c for c in validated_claims if c.get("supported", False)]
    if not supported:
        return 0.0
    return round(sum(c["confidence"] for c in supported) / len(supported), 3)


def confidence_badge(score: float) -> str:
    """
    Map a confidence score to a UI badge color.
    GREEN  ≥ 0.85  — high confidence
    YELLOW 0.70–0.84 — moderate confidence
    REMOVED < 0.70  — claim should not be shown
    """
    if score >= 0.85:
        return "GREEN"
    elif score >= 0.70:
        return "YELLOW"
    else:
        return "REMOVED"


def filter_claims(validated_claims: list[dict], threshold: float = 0.70) -> tuple[list[dict], list[str]]:
    """
    Split claims into supported (≥ threshold) and unsupported (< threshold).
    Returns (supported_claims, unsupported_claim_texts).
    """
    supported = []
    unsupported = []

    for claim in validated_claims:
        if claim.get("supported", False) and claim.get("confidence", 0) >= threshold:
            claim["badge"] = confidence_badge(claim["confidence"])
            supported.append(claim)
        else:
            unsupported.append(claim.get("claim", "Unknown claim"))

    return supported, unsupported
