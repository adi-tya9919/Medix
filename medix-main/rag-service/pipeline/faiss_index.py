"""
FAISS Vector Index Manager
Manages embeddings and similarity search for medical documents.
Uses sentence-transformers with a biomedical BERT model.
"""
import os
import logging
from typing import Optional

import numpy as np

logger = logging.getLogger(__name__)

# Lazy-load expensive models
_embedder = None
_faiss_index = None
_metadata_store = []

# Biomedical BERT model fine-tuned on PubMed + MS MARCO
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2")
# For production, use: "pritamdeka/S-PubMedBert-MS-MARCO"

FAISS_INDEX_PATH = os.getenv("FAISS_INDEX_PATH", "")


def _get_embedder():
    """Lazy-load the sentence transformer model."""
    global _embedder
    if _embedder is None:
        try:
            from sentence_transformers import SentenceTransformer
            logger.info(f"🧠 Loading embedding model: {EMBEDDING_MODEL}")
            _embedder = SentenceTransformer(EMBEDDING_MODEL)
            logger.info("✅ Embedding model loaded")
        except Exception as e:
            logger.error(f"❌ Failed to load embedding model: {e}")
            _embedder = None
    return _embedder


def embed_text(text: str) -> Optional[np.ndarray]:
    """Generate embedding vector for a text string."""
    embedder = _get_embedder()
    if embedder is None:
        return None
    try:
        return embedder.encode([text], normalize_embeddings=True)[0]
    except Exception as e:
        logger.error(f"❌ Embedding failed: {e}")
        return None


def embed_batch(texts: list[str]) -> Optional[np.ndarray]:
    """Generate embedding vectors for a batch of texts."""
    embedder = _get_embedder()
    if embedder is None:
        return None
    try:
        return embedder.encode(texts, normalize_embeddings=True, show_progress_bar=False)
    except Exception as e:
        logger.error(f"❌ Batch embedding failed: {e}")
        return None


class MedicalVectorIndex:
    """
    FAISS-based vector index for medical documents.
    Supports building, searching, and saving indices.
    """

    def __init__(self, index_path: Optional[str] = None):
        self.index = None
        self.metadata: list[dict] = []
        self.dimension = 384  # MiniLM-L6 output dim; change for PubMedBERT (768)

        if index_path and os.path.exists(index_path):
            self._load_index(index_path)
        else:
            self._create_empty_index()

    def _create_empty_index(self):
        """Create a new empty FAISS index."""
        try:
            import faiss
            self.index = faiss.IndexFlatIP(self.dimension)  # Inner product (cosine sim on normalized vecs)
            logger.info("📦 Created new empty FAISS index")
        except ImportError:
            logger.warning("FAISS not available — vector search will be disabled")
            self.index = None

    def _load_index(self, path: str):
        """Load an existing FAISS index from disk."""
        try:
            import faiss
            self.index = faiss.read_index(path)
            logger.info(f"📦 Loaded FAISS index from {path} ({self.index.ntotal} vectors)")
        except Exception as e:
            logger.error(f"❌ Failed to load FAISS index: {e}")
            self._create_empty_index()

    def add_documents(self, documents: list[dict]):
        """
        Add documents to the index.
        Each document should have an 'abstract' or 'text' field to embed.
        """
        if self.index is None:
            logger.warning("FAISS index not available — skipping document indexing")
            return

        texts = [doc.get("abstract", doc.get("text", "")) for doc in documents]
        embeddings = embed_batch(texts)

        if embeddings is None:
            return

        import faiss
        self.index.add(embeddings.astype(np.float32))
        self.metadata.extend(documents)
        logger.info(f"➕ Added {len(documents)} documents to FAISS index (total: {self.index.ntotal})")

    def search(self, query: str, top_k: int = 10) -> list[dict]:
        """
        Search the index for the most relevant documents.
        Returns list of document metadata sorted by relevance.
        """
        if self.index is None or self.index.ntotal == 0:
            return []

        vec = embed_text(query)
        if vec is None:
            return []

        vec = vec.reshape(1, -1).astype(np.float32)
        distances, indices = self.index.search(vec, min(top_k, self.index.ntotal))

        results = []
        for dist, idx in zip(distances[0], indices[0]):
            if idx != -1 and idx < len(self.metadata):
                result = self.metadata[idx].copy()
                result["relevance_score"] = float(dist)
                results.append(result)

        return results

    def save_index(self, path: str):
        """Save the FAISS index to disk."""
        if self.index is None:
            return
        try:
            import faiss
            os.makedirs(os.path.dirname(path), exist_ok=True)
            faiss.write_index(self.index, path)
            logger.info(f"💾 FAISS index saved to {path}")
        except Exception as e:
            logger.error(f"❌ Failed to save FAISS index: {e}")


# Singleton index instance
_vector_index: Optional[MedicalVectorIndex] = None


def get_vector_index() -> MedicalVectorIndex:
    """Get or create the singleton vector index."""
    global _vector_index
    if _vector_index is None:
        _vector_index = MedicalVectorIndex(FAISS_INDEX_PATH if FAISS_INDEX_PATH else None)
    return _vector_index
