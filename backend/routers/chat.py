import json
import httpx
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import List, Optional
from decouple import config

from auth import get_current_user
from models import User

router = APIRouter(prefix="/chat", tags=["chat"])

OLLAMA_BASE_URL = config("OLLAMA_BASE_URL", default="http://localhost:11434")
OLLAMA_MODEL = config("OLLAMA_MODEL", default="llama3.2")


class ChatMessage(BaseModel):
    role: str  # "user" | "assistant" | "system"
    content: str


class ChatRequest(BaseModel):
    messages: List[ChatMessage]
    selected_text: Optional[str] = None


def build_system_prompt(selected_text: Optional[str]) -> str:
    base = (
        "You are an AI tutor helping a student understand their document. "
        "Be concise, clear, and educational. Format your answers in plain text."
    )
    if selected_text and selected_text.strip():
        return (
            base
            + f'\n\nThe user has selected this passage from their document:\n"""\n{selected_text.strip()}\n"""\n'
            "Use it as context when answering their question."
        )
    return base


@router.post("/stream")
async def chat_stream(
    request: ChatRequest,
    current_user: User = Depends(get_current_user),
):
    """Stream chat response from Ollama token by token via SSE."""

    ollama_messages = [
        {"role": "system", "content": build_system_prompt(request.selected_text)}
    ] + [{"role": m.role, "content": m.content} for m in request.messages]

    async def generate():
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                async with client.stream(
                    "POST",
                    f"{OLLAMA_BASE_URL}/api/chat",
                    json={"model": OLLAMA_MODEL, "messages": ollama_messages, "stream": True},
                ) as response:
                    if response.status_code != 200:
                        body = await response.aread()
                        yield f"data: {json.dumps({'error': f'Ollama returned {response.status_code}: {body.decode()}'})}\n\n"
                        return

                    async for line in response.aiter_lines():
                        if not line:
                            continue
                        try:
                            data = json.loads(line)
                        except json.JSONDecodeError:
                            continue

                        if data.get("done"):
                            yield f"data: {json.dumps({'done': True})}\n\n"
                            return

                        token = data.get("message", {}).get("content", "")
                        if token:
                            yield f"data: {json.dumps({'token': token})}\n\n"

        except httpx.ConnectError:
            yield (
                f"data: {json.dumps({'error': 'Cannot connect to Ollama. Make sure Ollama is running: ollama serve'})}\n\n"
            )
        except Exception as exc:
            yield f"data: {json.dumps({'error': str(exc)})}\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/models")
async def list_models(current_user: User = Depends(get_current_user)):
    """Return the list of locally available Ollama models."""
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(f"{OLLAMA_BASE_URL}/api/tags")
            if resp.status_code == 200:
                names = [m["name"] for m in resp.json().get("models", [])]
                return {"models": names, "current": OLLAMA_MODEL}
    except Exception:
        pass
    return {"models": [], "current": OLLAMA_MODEL}
