"""
RAG Configuration - Centralized settings for indexer and retriever
"""
import os
from pathlib import Path

# Paths
DATA_DIR = Path(__file__).parent.parent / "data"
CHROMA_DIR = Path(__file__).parent.parent / "chroma_db"
COLLECTION_NAME = "drone_handbook"

# Models
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "text-embedding-3-small")
LLM_MODEL = os.getenv("LLM_MODEL", "gpt-5.2-2025-12-11")

# Chunking
CHUNK_SIZE = 512
CHUNK_OVERLAP = 50
