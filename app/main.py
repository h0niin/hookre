from fastapi import FastAPI

app = FastAPI(title="Inspctr")

@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}