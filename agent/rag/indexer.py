"""
PDF Indexer - Parse PDF and create vector index with Chroma
"""
import os
from pathlib import Path

from llama_index.core import (
    VectorStoreIndex,
    StorageContext,
    Settings,
    SimpleDirectoryReader,
)
from llama_index.core.node_parser import SentenceSplitter
from llama_index.vector_stores.chroma import ChromaVectorStore
from llama_index.embeddings.openai import OpenAIEmbedding
import chromadb

# Paths
DATA_DIR = Path(__file__).parent.parent / "data"
CHROMA_DIR = Path(__file__).parent.parent / "chroma_db"
COLLECTION_NAME = "drone_handbook"


def create_index(pdf_path: str = None, force_reindex: bool = False) -> VectorStoreIndex:
    """
    Create or load the vector index from PDF documents.

    Args:
        pdf_path: Optional path to a specific PDF. If None, loads all PDFs from data/
        force_reindex: If True, delete existing collection and reindex all PDFs

    Returns:
        VectorStoreIndex ready for querying
    """
    # Ensure data directory exists
    DATA_DIR.mkdir(exist_ok=True)
    CHROMA_DIR.mkdir(exist_ok=True)

    # Configure settings
    Settings.embed_model = OpenAIEmbedding(model="text-embedding-3-small")

    # Initialize Chroma
    chroma_client = chromadb.PersistentClient(path=str(CHROMA_DIR))

    # Force reindex: delete existing collection
    if force_reindex:
        try:
            chroma_client.delete_collection(COLLECTION_NAME)
            print("Deleted existing collection for reindex")
        except Exception:
            pass  # Collection doesn't exist

    # Check if collection already exists
    try:
        collection = chroma_client.get_collection(COLLECTION_NAME)
        print(f"Found existing collection with {collection.count()} documents")

        # Load existing index
        vector_store = ChromaVectorStore(chroma_collection=collection)
        storage_context = StorageContext.from_defaults(vector_store=vector_store)
        index = VectorStoreIndex.from_vector_store(
            vector_store=vector_store,
            storage_context=storage_context,
        )
        return index

    except Exception:
        print("Creating new collection...")

    # Create new collection
    collection = chroma_client.create_collection(COLLECTION_NAME)
    vector_store = ChromaVectorStore(chroma_collection=collection)
    storage_context = StorageContext.from_defaults(vector_store=vector_store)

    # Load documents
    if pdf_path:
        documents = SimpleDirectoryReader(input_files=[pdf_path]).load_data()
    else:
        # Load all PDFs from data directory
        if not any(DATA_DIR.glob("*.pdf")):
            print(f"No PDF files found in {DATA_DIR}")
            print("Please add a PDF file to the data/ directory and run again.")
            # Create empty index for now
            index = VectorStoreIndex.from_documents(
                [],
                storage_context=storage_context,
            )
            return index

        documents = SimpleDirectoryReader(str(DATA_DIR), required_exts=[".pdf"]).load_data()

    print(f"Loaded {len(documents)} document chunks from PDF(s)")

    # Parse into smaller chunks with metadata
    parser = SentenceSplitter(
        chunk_size=512,
        chunk_overlap=50,
    )
    nodes = parser.get_nodes_from_documents(documents, show_progress=True)

    print(f"Created {len(nodes)} nodes for indexing")

    # Create index
    index = VectorStoreIndex(
        nodes,
        storage_context=storage_context,
        show_progress=True,
    )

    print(f"Index created with {collection.count()} vectors")
    return index


def get_or_create_index() -> VectorStoreIndex:
    """
    Get existing index or create a new one.

    Returns:
        VectorStoreIndex ready for querying
    """
    return create_index()


if __name__ == "__main__":
    # Run indexing when called directly
    print("Creating/updating drone handbook index...")
    index = create_index()
    print("Done!")
