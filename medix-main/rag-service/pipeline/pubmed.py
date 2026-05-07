"""
PubMed Live Retrieval Module
Queries NCBI's E-utilities API to retrieve relevant medical abstracts.
"""
import os
import logging
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

PUBMED_SEARCH = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi"
PUBMED_FETCH = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi"
PUBMED_SUMMARY = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi"


async def search_pubmed(query: str, max_results: int = 10) -> list[dict]:
    """
    Search PubMed for relevant articles and return metadata + abstracts.

    1. POST to esearch with query → get PMIDs
    2. POST to efetch with PMIDs → get abstracts + metadata
    3. Return list of {pmid, title, abstract, doi, journal, year, url}
    """
    api_key = os.getenv("NCBI_API_KEY", "")

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            # Step 1: Search for PMIDs
            search_params = {
                "db": "pubmed",
                "term": query,
                "retmax": max_results,
                "retmode": "json",
                "sort": "relevance",
            }
            if api_key:
                search_params["api_key"] = api_key

            search_resp = await client.get(PUBMED_SEARCH, params=search_params)
            search_resp.raise_for_status()
            search_data = search_resp.json()

            pmids = search_data.get("esearchresult", {}).get("idlist", [])
            if not pmids:
                logger.warning(f"PubMed returned 0 results for query: {query[:100]}")
                return []

            logger.info(f"🔍 PubMed found {len(pmids)} articles for: {query[:80]}")

            # Step 2: Fetch summaries for the PMIDs
            summary_params = {
                "db": "pubmed",
                "id": ",".join(pmids),
                "retmode": "json",
            }
            if api_key:
                summary_params["api_key"] = api_key

            summary_resp = await client.get(PUBMED_SUMMARY, params=summary_params)
            summary_resp.raise_for_status()
            summary_data = summary_resp.json()

            # Step 3: Fetch abstracts via efetch (XML format — PubMed doesn't support JSON for abstracts)
            fetch_params = {
                "db": "pubmed",
                "id": ",".join(pmids),
                "rettype": "abstract",
                "retmode": "text",
            }
            if api_key:
                fetch_params["api_key"] = api_key

            fetch_resp = await client.get(PUBMED_FETCH, params=fetch_params)
            fetch_resp.raise_for_status()
            abstracts_text = fetch_resp.text

            # Parse individual abstracts (separated by double newlines with PMID headers)
            abstract_blocks = _parse_abstract_blocks(abstracts_text, pmids)

            # Step 4: Combine metadata + abstracts into structured results
            results = []
            uid_data = summary_data.get("result", {})

            for pmid in pmids:
                article = uid_data.get(pmid, {})
                if not article or isinstance(article, str):
                    continue

                # Extract DOI from article IDs
                doi = ""
                article_ids = article.get("articleids", [])
                for aid in article_ids:
                    if aid.get("idtype") == "doi":
                        doi = aid.get("value", "")
                        break

                result = {
                    "pmid": pmid,
                    "title": article.get("title", "Untitled"),
                    "abstract": abstract_blocks.get(pmid, "Abstract not available"),
                    "journal": article.get("fulljournalname", article.get("source", "Unknown Journal")),
                    "year": article.get("pubdate", "Unknown")[:4],
                    "doi": doi,
                    "url": f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
                    "authors": _format_authors(article.get("authors", [])),
                }
                results.append(result)

            logger.info(f"✅ Retrieved {len(results)} PubMed articles with abstracts")
            return results

    except httpx.HTTPStatusError as e:
        logger.error(f"❌ PubMed API HTTP error: {e.response.status_code}")
        return []
    except Exception as e:
        logger.error(f"❌ PubMed search failed: {e}")
        return []


def _parse_abstract_blocks(text: str, pmids: list[str]) -> dict[str, str]:
    """
    Parse the plain-text abstract response from efetch into per-PMID blocks.
    """
    blocks = {}

    # Split on double newlines that precede a new entry number
    entries = text.strip().split("\n\n")
    current_pmid_idx = 0

    combined_text = ""
    for entry in entries:
        entry = entry.strip()
        if not entry:
            continue

        # Check if this is a new article (starts with a number followed by period)
        if entry and entry[0].isdigit() and "." in entry[:5]:
            # Save previous block
            if current_pmid_idx > 0 and current_pmid_idx <= len(pmids):
                blocks[pmids[current_pmid_idx - 1]] = combined_text.strip()
            combined_text = entry
            current_pmid_idx += 1
        else:
            combined_text += "\n\n" + entry

    # Save last block
    if current_pmid_idx > 0 and current_pmid_idx <= len(pmids):
        blocks[pmids[current_pmid_idx - 1]] = combined_text.strip()

    return blocks


def _format_authors(authors: list[dict]) -> str:
    """Format author list into a readable string."""
    if not authors:
        return "Unknown Authors"
    names = [a.get("name", "") for a in authors[:3]]
    result = ", ".join(names)
    if len(authors) > 3:
        result += f" et al. ({len(authors)} authors)"
    return result


def build_pubmed_queries(entities: dict, symptoms: str) -> list[str]:
    """
    Generate targeted PubMed search queries from extracted entities + symptoms.
    Returns 3–5 focused queries for maximum relevance.
    """
    queries = []

    # Query 1: Symptoms + conditions (primary query)
    conditions = entities.get("conditions", [])
    if symptoms and conditions:
        queries.append(f"{symptoms} {' '.join(conditions[:2])}")
    elif symptoms:
        queries.append(symptoms)

    # Query 2: Conditions + lab abnormalities
    labs = entities.get("labs", {})
    if conditions and labs:
        lab_terms = " ".join(f"{k} {v}" for k, v in list(labs.items())[:3])
        queries.append(f"{' '.join(conditions[:2])} {lab_terms}")

    # Query 3: Medications + conditions (drug interaction focus)
    medications = entities.get("medications", [])
    if medications:
        queries.append(f"{' '.join(medications[:3])} drug interaction treatment")

    # Query 4: Condition-specific treatment (clinical guidance)
    if conditions:
        for condition in conditions[:2]:
            queries.append(f"{condition} treatment guidelines evidence-based")

    # Query 5: Symptoms-only (broad net)
    if symptoms and len(queries) < 5:
        # Extract key symptom words
        symptom_words = [w for w in symptoms.split() if len(w) > 3][:5]
        queries.append(f"{' '.join(symptom_words)} clinical presentation diagnosis")

    # Cap at 5 queries
    return queries[:5]
