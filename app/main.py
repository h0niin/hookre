from contextlib import asynccontextmanager

from fastapi import FastAPI

from app import storage
from app.routes import router


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    await storage.close()


def create_app() -> FastAPI:
    app = FastAPI(title="Webhook Inspector", lifespan=lifespan)
    app.include_router(router)

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
