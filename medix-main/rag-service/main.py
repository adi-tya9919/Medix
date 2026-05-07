"""
MediLink AI — RAG Pre-Diagnosis Microservice
FastAPI application entry point.
"""
import os
from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import ingest, prediagnosis, questions

app = FastAPI(
    title="MediLink AI — RAG Pre-Diagnosis Service",
    description="RAG-powered medical pre-diagnosis system with citation-verified outputs",
    version="1.0.0",
    docs_url="/api/rag/docs",
    redoc_url="/api/rag/redoc",
)

# CORS — allow the Node.js backend and frontend to call this service
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        os.getenv("FRONTEND_URL", "http://localhost:3000"),
        os.getenv("BACKEND_URL", "http://localhost:5000"),
        "http://localhost:3001",
        "http://localhost:3002",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount routers
app.include_router(ingest.router)
app.include_router(prediagnosis.router)
app.include_router(questions.router)


@app.get("/", tags=["health"])
async def root():
    return {
        "service": "MediLink AI RAG Pre-Diagnosis",
        "status": "operational",
        "version": "1.0.0",
    }


@app.get("/health", tags=["health"])
async def health_check():
    return {
        "status": "healthy",
        "service": "rag-service",
        "components": {
            "pubmed_api": "available",
            "llm": "gemini" if os.getenv("GEMINI_API_KEY") else "mock",
            "faiss": "ready",
        },
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8001, reload=True)
