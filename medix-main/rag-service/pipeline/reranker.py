"""
Cross-Encoder Re-ranker
Re-ranks retrieved PubMed documents for clinical relevance.
Uses a cross-encoder model for pairwise relevance scoring.
Falls back to keyword-overlap scoring if model is unavailable.
"""
import logging
from datetime import datetime

logger = logging.getLogger(__name__)

# Lazy-load cross-encoder model
_reranker = None


def _get_reranker():
    """Lazy-load the cross-encoder model."""
    global _reranker
    if _reranker is None:
        try:
            from sentence_transformers import CrossEncoder
            model_name = "cross-encoder/ms-marco-MiniLM-L-6-v2"
            logger.info(f"🔄 Loading re-ranker model: {model_name}")
            _reranker = CrossEncoder(model_name)
            logger.info("✅ Re-ranker model loaded")
        except Exception as e:
            logger.warning(f"⚠️ Cross-encoder not available, using fallback: {e}")
            _reranker = "fallback"
    return _reranker


def rerank_documents(
    query: str,
    documents: list[dict],
    top_n: int = 5,
    recency_weight: float = 0.1,
) -> list[dict]:
    """
    Re-rank retrieved documents against the patient query.

    Args:
        query: Full patient context (symptoms + entities)
        documents: List of PubMed results with 'abstract' field
        top_n: Number of top results to return
        recency_weight: Weight to penalise old papers (>10 years)

    Returns:
        Top-N most relevant documents with relevance_score field.
    """
    if not documents:
        return []

    reranker = _get_reranker()

    if reranker == "fallback" or reranker is None:
        return _fallback_rerank(query, documents, top_n)

    try:
        # Build query-document pairs for cross-encoder
        pairs = []
        for doc in documents:
            abstract = doc.get("abstract", "")[:512]  # Cap for performance
            pairs.append((query, abstract))

        # Score all pairs
        scores = reranker.predict(pairs)

        # Apply recency penalty
        current_year = datetime.now().year
        adjusted_scores = []
        for score, doc in zip(scores, documents):
            year = _parse_year(doc.get("year", ""))
            age_years = current_year - year if year else 0

            # Penalise papers > 10 years old
            recency_penalty = 0
            if age_years > 10:
                recency_penalty = recency_weight * (age_years - 10) / 10

            adjusted_score = float(score) - recency_penalty
            adjusted_scores.append((adjusted_score, doc))

        # Sort by adjusted score (descending)
        ranked = sorted(adjusted_scores, key=lambda x: x[0], reverse=True)

        results = []
        for score, doc in ranked[:top_n]:
            doc_copy = doc.copy()
            doc_copy["relevance_score"] = round(score, 4)
            results.append(doc_copy)

        logger.info(f"🔄 Re-ranked {len(documents)} docs → top {len(results)}")
        return results

    except Exception as e:
        logger.error(f"❌ Re-ranking failed: {e}")
        return _fallback_rerank(query, documents, top_n)


def _fallback_rerank(query: str, documents: list[dict], top_n: int) -> list[dict]:
    """
    Fallback re-ranking using keyword overlap scoring.
    Used when cross-encoder model is unavailable.
    """
    query_words = set(query.lower().split())

    scored = []
    for doc in documents:
        abstract = doc.get("abstract", "").lower()
        abstract_words = set(abstract.split())

        # Jaccard-like overlap
        overlap = len(query_words & abstract_words)
        total = len(query_words | abstract_words) or 1
        score = overlap / total

        doc_copy = doc.copy()
        doc_copy["relevance_score"] = round(score, 4)
        scored.append(doc_copy)

    # Sort by score
    scored.sort(key=lambda x: x["relevance_score"], reverse=True)

    logger.info(f"🔄 Fallback re-ranked {len(documents)} docs → top {min(top_n, len(scored))}")
    return scored[:top_n]


def _parse_year(year_str: str) -> int:
    """Parse a year string, returning 0 on failure."""
    try:
        return int(str(year_str)[:4])
    except (ValueError, TypeError):
        return 0
