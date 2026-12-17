from fastapi import APIRouter, HTTPException, Request, Response

from app import storage

router = APIRouter()


@router.post("/api/hooks", status_code=201)
async def create_hook() -> dict:
    return storage.create_hook()
