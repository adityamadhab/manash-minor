from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router as api_router
from app.core.config import get_settings
from app.core.logging_config import setup_logging
from app.core.security import InMemoryRateLimiterMiddleware, RequestSizeLimitMiddleware
from app.database.session import Base, engine
from app.services.predictor import predictor_service

settings = get_settings()
setup_logging(settings.LOG_LEVEL)
logger = logging.getLogger("mailguard.app")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing database tables...")
    Base.metadata.create_all(bind=engine)
    logger.info("Loading ML artifacts...")
    predictor_service.load_artifacts()
    yield
    logger.info("Shutting down MailGuard AI backend.")


def create_app() -> FastAPI:
    app = FastAPI(
        title="MailGuard AI API",
        description="Intelligent Email Spam Detection Powered by Machine Learning & Explainable NLP",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )
    app.add_middleware(RequestSizeLimitMiddleware, max_bytes=settings.MAX_REQUEST_BODY_BYTES)
    app.add_middleware(
        InMemoryRateLimiterMiddleware,
        max_requests=settings.RATE_LIMIT_REQUESTS,
        window_seconds=settings.RATE_LIMIT_WINDOW_SECONDS,
    )

    app.include_router(api_router)

    @app.get("/")
    def root():
        return {
            "service": settings.APP_NAME,
            "docs": "/docs",
            "health": "/api/health",
        }

    return app


app = create_app()
