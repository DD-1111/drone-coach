"""
RAG Retriever - Query the drone handbook index
"""
from typing import Optional

from llama_index.core import Settings
from llama_index.llms.openai import OpenAI
from llama_index.embeddings.openai import OpenAIEmbedding

from .indexer import get_or_create_index

# Global index instance (lazy loaded)
_index = None



def _get_index():
    """Get or create the index (singleton pattern)"""
    global _index
    if _index is None:
        # Configure LLM for query synthesis
        Settings.llm = OpenAI(model="gpt-5.2-2025-12-11", temperature=0.1)
        Settings.embed_model = OpenAIEmbedding(model="text-embedding-3-small")
        _index = get_or_create_index()
    return _index


def reload_index():
    """Force reload of the index (e.g. after new file added)"""
    global _index
    print("Reloading index...")
    _index = None
    # Force re-initialization
    _get_index()
    print("Index reloaded.")



def query_book(question: str, top_k: int = 3) -> str:
    """
    Query the drone handbook for relevant information.

    Args:
        question: The question to answer from the handbook
        top_k: Number of relevant chunks to retrieve

    Returns:
        Answer string synthesized from relevant handbook sections
    """
    try:
        index = _get_index()

        # Create query engine
        query_engine = index.as_query_engine(
            similarity_top_k=top_k,
            response_mode="compact",  # Synthesize a concise response
        )

        # Execute query
        response = query_engine.query(question)

        # Return the response text
        return str(response)

    except Exception as e:
        print(f"RAG query error: {e}")
        return f"Unable to retrieve information: {str(e)}"


def retrieve_chunks(question: str, top_k: int = 5) -> list[dict]:
    """
    Retrieve raw chunks without synthesis (for debugging).

    Args:
        question: The question to search for
        top_k: Number of chunks to retrieve

    Returns:
        List of chunk dictionaries with text and metadata
    """
    try:
        index = _get_index()

        # Use retriever directly
        retriever = index.as_retriever(similarity_top_k=top_k)
        nodes = retriever.retrieve(question)

        return [
            {
                "text": node.node.get_content(),
                "score": node.score,
                "metadata": node.node.metadata,
            }
            for node in nodes
        ]

    except Exception as e:
        print(f"Retrieval error: {e}")
        return []


if __name__ == "__main__":
    # Test the retriever
    import sys

    if len(sys.argv) > 1:
        question = " ".join(sys.argv[1:])
    else:
        question = "How do I perform a safe landing?"

    print(f"Question: {question}\n")
    print("Answer:")
    print(query_book(question))
