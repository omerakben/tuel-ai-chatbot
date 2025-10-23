import secrets
from datetime import UTC, datetime

import structlog
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, HttpUrl
from sqlalchemy.orm import Session

from app.core.auth import get_chatbot_access_token, require_instructor_access
from app.core.chatbot_cache import invalidate_chatbot_cache
from app.db.models.chatbot import Chatbot, ChatbotFile, ChatbotURL
from app.db.session import get_db
from app.models.auth import AccessToken
from app.models.chatbot import ChatbotCreate, ChatbotResponse, ChatbotUpdate
from app.services.openai_service import OpenAIService


router = APIRouter()
logger = structlog.get_logger()

# Initialize OpenAI service
openai_service = OpenAIService()

# In-memory agent storage (in production, use Redis or similar)
agents_cache = {}  # type: ignore


def _utcnow() -> datetime:
    return datetime.now(UTC)


@router.post("/", response_model=ChatbotResponse, status_code=status.HTTP_201_CREATED)
async def create_chatbot(
    chatbot_data: ChatbotCreate,
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """Create a new chatbot with provider-specific resources (Instructor only)."""
    try:
        # Create database record with instructor email
        chatbot_dict = chatbot_data.dict()
        chatbot_dict["instructor_email"] = access.instructor_email
        db_chatbot = Chatbot(**chatbot_dict)
        db.add(db_chatbot)
        db.commit()
        db.refresh(db_chatbot)

        # Only create OpenAI resources when using OpenAI provider
        provider = getattr(chatbot_data, "ai_provider", "openai").lower()

        if provider == "openai":
            # Create vector store first
            vector_store_id = await openai_service.create_vector_store(
                {
                    "id": str(db_chatbot.id),
                    "name": chatbot_data.name,
                    "description": chatbot_data.description
                    or f"Vector store for {chatbot_data.name}",
                    "course": chatbot_data.course_id,
                    "department": chatbot_data.department,
                }
            )

            # Create assistant with vector store
            assistant_id = await openai_service.create_assistant_with_vector_store(
                {
                    "id": str(db_chatbot.id),
                    "name": chatbot_data.name,
                    "description": chatbot_data.description
                    or f"Assistant for {chatbot_data.name}",
                    "model": getattr(chatbot_data, "model", "gpt-4o-mini"),
                    "temperature": chatbot_data.temperature,
                    "tone": chatbot_data.tone,
                    "citation_style": chatbot_data.citation_style,
                    "custom_instructions": chatbot_data.custom_instructions
                    or f"You are {chatbot_data.name}, an AI course assistant.",
                    "course": chatbot_data.course_id,
                    "department": chatbot_data.department,
                },
                vector_store_id,
            )

            # Update with vector store ID and assistant ID
            db_chatbot.vector_store_id = vector_store_id
            db_chatbot.assistant_id = assistant_id

            logger.info(
                "Created chatbot with OpenAI Agent",
                chatbot_id=str(db_chatbot.id),
                provider=provider,
            )
        else:
            # For non-OpenAI providers (gemini, openrouter), skip OpenAI resource creation
            logger.info(
                "Created chatbot with provider",
                chatbot_id=str(db_chatbot.id),
                provider=provider,
            )

        # Auto-publish the chatbot
        db_chatbot.is_published = True
        db_chatbot.published_at = _utcnow()
        db.commit()
        db.refresh(db_chatbot)

        invalidate_chatbot_cache(str(db_chatbot.id))
        return ChatbotResponse.from_orm(db_chatbot)

    except Exception as e:
        db.rollback()
        logger.error("Error creating chatbot", error=str(e))
        raise HTTPException(status_code=500, detail="Failed to create chatbot")


@router.get("/", response_model=list[ChatbotResponse])
async def list_chatbots(
    skip: int = 0,
    limit: int = 100,
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """List chatbots - shows all for admin, owned for instructors."""
    # Check if user is admin
    is_admin = getattr(access, "is_admin", False)

    if is_admin:
        # Admin sees all chatbots
        chatbots = db.query(Chatbot).offset(skip).limit(limit).all()
        logger.info("Admin listing all chatbots", admin_email=access.instructor_email)
    else:
        # Regular instructors see only their own
        chatbots = (
            db.query(Chatbot)
            .filter(Chatbot.instructor_email == access.instructor_email)
            .offset(skip)
            .limit(limit)
            .all()
        )

    # Add conversation count (simplified for now)
    response = []
    for chatbot in chatbots:
        chatbot_dict = ChatbotResponse.from_orm(chatbot).dict()
        chatbot_dict["conversation_count"] = len(chatbot.conversations)
        response.append(ChatbotResponse(**chatbot_dict))

    return response


@router.get("/{chatbot_id}", response_model=ChatbotResponse)
async def get_chatbot(
    chatbot_id: str,
    access: AccessToken | None = Depends(get_chatbot_access_token),
    db: Session = Depends(get_db),
):
    """Get a specific chatbot (requires either instructor or share access)."""
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    # Check access permissions
    if access:
        if access.token_type == "share":
            # Share tokens only work for published chatbots
            if str(chatbot.id) != access.chatbot_id:
                raise HTTPException(status_code=403, detail="Access denied")
            if not chatbot.is_published:
                raise HTTPException(
                    status_code=403, detail="This chatbot is no longer available"
                )
        elif access.token_type == "instructor":
            # Instructors can see their own chatbots regardless of publish status
            if (
                not access.is_admin
                and chatbot.instructor_email != access.instructor_email
            ):
                raise HTTPException(status_code=403, detail="Access denied")
    # No authentication provided - only allow if chatbot is published
    elif not chatbot.is_published:
        raise HTTPException(status_code=401, detail="Authentication required")

    response = ChatbotResponse.from_orm(chatbot)
    response.conversation_count = len(chatbot.conversations)
    return response


@router.put("/{chatbot_id}", response_model=ChatbotResponse)
async def update_chatbot(
    chatbot_id: str,
    chatbot_update: ChatbotUpdate,
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """Update a chatbot (Instructor only)."""
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    # Check ownership - only owner or admin can update
    if not access.is_admin and chatbot.instructor_email != access.instructor_email:
        raise HTTPException(status_code=403, detail="Access denied")

    # Update fields
    update_data = chatbot_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(chatbot, field, value)

    chatbot.updated_at = _utcnow()

    # Recreate agent if key parameters changed
    if any(
        field in update_data
        for field in [
            "name",
            "temperature",
            "custom_instructions",
            "tone",
            "citation_style",
            "enable_web_search",
            "enable_code_interpreter",
        ]
    ):
        try:
            # Note: With the simple service, assistant settings are immutable
            # The configuration would need to be recreated
            logger.info("Chatbot configuration updated", chatbot_id=chatbot_id)
        except Exception as e:
            logger.error("Error updating OpenAI agent", error=str(e))

    db.commit()
    db.refresh(chatbot)

    logger.info("Updated chatbot", chatbot_id=chatbot_id)
    invalidate_chatbot_cache(chatbot_id)
    return ChatbotResponse.from_orm(chatbot)


@router.delete("/{chatbot_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_chatbot(
    chatbot_id: str,
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """Delete a chatbot and its OpenAI resources (Instructor only)."""
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    # Check ownership - only owner or admin can delete
    if not access.is_admin and chatbot.instructor_email != access.instructor_email:
        raise HTTPException(status_code=403, detail="Access denied")

    # Delete OpenAI resources
    try:
        if chatbot.vector_store_id:
            # Note: Vector stores are managed separately in the new API
            logger.info(
                "Vector store cleanup noted", vector_store_id=chatbot.vector_store_id
            )

        # Remove from cache
        if str(chatbot_id) in agents_cache:
            del agents_cache[str(chatbot_id)]

    except Exception as e:
        logger.error("Error deleting OpenAI resources", error=str(e))

    # Delete from database
    db.delete(chatbot)
    db.commit()

    logger.info("Deleted chatbot", chatbot_id=chatbot_id)
    invalidate_chatbot_cache(chatbot_id)


@router.post("/{chatbot_id}/publish", response_model=ChatbotResponse)
async def publish_chatbot(
    chatbot_id: str,
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """Publish a chatbot (Instructor only)."""
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    # Check ownership - only owner or admin can publish
    if not access.is_admin and chatbot.instructor_email != access.instructor_email:
        raise HTTPException(status_code=403, detail="Access denied")

    chatbot.is_published = True
    chatbot.published_at = _utcnow()
    chatbot.updated_at = _utcnow()

    db.commit()
    db.refresh(chatbot)

    logger.info("Published chatbot", chatbot_id=chatbot_id)
    invalidate_chatbot_cache(chatbot_id)
    return ChatbotResponse.from_orm(chatbot)


@router.post("/{chatbot_id}/unpublish", response_model=ChatbotResponse)
async def unpublish_chatbot(
    chatbot_id: str,
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """Unpublish a chatbot (Instructor only)."""
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    # Check ownership - only owner or admin can unpublish
    if not access.is_admin and chatbot.instructor_email != access.instructor_email:
        raise HTTPException(status_code=403, detail="Access denied")

    chatbot.is_published = False
    chatbot.updated_at = _utcnow()

    db.commit()
    db.refresh(chatbot)

    logger.info("Unpublished chatbot", chatbot_id=chatbot_id)
    invalidate_chatbot_cache(chatbot_id)
    return ChatbotResponse.from_orm(chatbot)


# URL Management Models
class URLRequest(BaseModel):
    url: HttpUrl
    auto_crawl: bool = True  # Automatically crawl URL when added


class URLInfo(BaseModel):
    id: str
    url: str
    status: str
    last_crawled: datetime | None = None
    added_at: datetime
    url_metadata: dict | None = None

    model_config = ConfigDict(from_attributes=True)

    @classmethod
    def from_db_model(cls, db_url):
        """Create URLInfo from database model with proper type conversion."""
        return cls(
            id=str(db_url.id),
            url=db_url.url,
            status=db_url.status,
            last_crawled=db_url.last_crawled,
            added_at=db_url.added_at,
            url_metadata=db_url.url_metadata or {},
        )


class URLList(BaseModel):
    urls: list[URLInfo]
    total: int


# URL Management Endpoints
@router.post(
    "/{chatbot_id}/urls", response_model=URLInfo, status_code=status.HTTP_201_CREATED
)
async def add_url_to_chatbot(
    chatbot_id: str,
    url_request: URLRequest,
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """Add a URL to the chatbot's knowledge base."""
    # Verify chatbot exists
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    # Check ownership - only owner or admin can add URLs
    if not access.is_admin and chatbot.instructor_email != access.instructor_email:
        raise HTTPException(status_code=403, detail="Access denied")

    # For OpenAI provider, require vector store. For other providers, allow without vector store
    provider = (chatbot.ai_provider or "openai").lower()
    if provider == "openai" and not chatbot.vector_store_id:
        raise HTTPException(
            status_code=400, detail="Chatbot vector store not initialized"
        )

    # Check if URL already exists
    existing_url = (
        db.query(ChatbotURL)
        .filter(
            ChatbotURL.chatbot_id == chatbot_id, ChatbotURL.url == str(url_request.url)
        )
        .first()
    )
    if existing_url:
        raise HTTPException(status_code=400, detail="URL already exists in chatbot")

    try:
        # Create URL record
        chatbot_url = ChatbotURL(
            chatbot_id=chatbot_id, url=str(url_request.url), status="pending"
        )
        db.add(chatbot_url)
        db.commit()
        db.refresh(chatbot_url)

        logger.info(
            "URL added to chatbot",
            chatbot_id=chatbot_id,
            url_id=str(chatbot_url.id),
            url=str(url_request.url),
            auto_crawl=url_request.auto_crawl,
        )

        # Auto-crawl if requested
        if url_request.auto_crawl:
            from app.services.firecrawl_service import get_firecrawl_service

            firecrawl_service = get_firecrawl_service()
            if firecrawl_service:
                try:
                    # Update status to crawling
                    chatbot_url.status = "crawling"
                    db.commit()

                    # Crawl the URL
                    logger.info(f"Auto-crawling URL: {chatbot_url.url}")
                    result = await firecrawl_service.scrape_url(chatbot_url.url)

                    if result.get("success"):
                        # Prepare content for vector store
                        content = f"""URL: {chatbot_url.url}
Title: {result.get('title', 'No title')}
Description: {result.get('description', '')}

Content:
{result.get('content', '')}"""

                        # Upload to vector store only for OpenAI providers
                        if provider == "openai" and chatbot.vector_store_id:
                            base_url = chatbot_url.url.replace("https://", "")
                            base_url = base_url.replace("http://", "")
                            filename = f"{base_url.replace('/', '_')}.txt"
                            file_id = await openai_service.upload_text_to_vector_store(
                                chatbot.vector_store_id,
                                content,
                                filename,
                                metadata={
                                    "source": "url_crawl",
                                    "url": chatbot_url.url,
                                    "title": result.get("title", ""),
                                    "crawled_at": _utcnow().isoformat(),
                                },
                            )
                        else:
                            # For non-OpenAI providers, we just store the content in metadata
                            file_id = None

                        # Update URL status and metadata
                        chatbot_url.status = "crawled"
                        chatbot_url.last_crawled = _utcnow()
                        url_metadata = {
                            "title": result.get("title", ""),
                            "description": result.get("description", ""),
                            "content_length": len(content),
                        }

                        # Store file_id only if we uploaded to OpenAI
                        if file_id:
                            url_metadata["file_id"] = file_id

                        # For non-OpenAI providers, store the crawled content in metadata
                        # (in production, you might want to store this in a separate table or file system)
                        if provider != "openai":
                            url_metadata["content"] = content

                        chatbot_url.url_metadata = url_metadata
                        db.commit()

                        logger.info(
                            f"Successfully auto-crawled and indexed URL: {chatbot_url.url}"
                        )

                    else:
                        # Update status to failed but don't raise exception
                        chatbot_url.status = "failed"
                        chatbot_url.url_metadata = {
                            "error": result.get("error", "Unknown error")
                        }
                        db.commit()
                        logger.error(
                            f"Failed to auto-crawl URL: {result.get('error', 'Unknown error')}"
                        )

                except Exception as e:
                    # Update status to failed but don't raise exception
                    chatbot_url.status = "failed"
                    chatbot_url.url_metadata = {"error": str(e)}
                    db.commit()
                    logger.error(f"Error auto-crawling URL: {e!s}")
            else:
                logger.warning("Firecrawl service not available for auto-crawl")

        return URLInfo.from_db_model(chatbot_url)

    except Exception as e:
        db.rollback()
        logger.error("Error adding URL to chatbot", error=str(e))
        raise HTTPException(status_code=500, detail="Failed to add URL")


@router.get("/{chatbot_id}/urls", response_model=URLList)
async def list_chatbot_urls(
    chatbot_id: str,
    access: AccessToken | None = Depends(get_chatbot_access_token),
    db: Session = Depends(get_db),
):
    """List all URLs for a chatbot."""
    # Verify chatbot exists
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    # Check access permissions
    if not access:
        raise HTTPException(status_code=401, detail="Authentication required")

    if (access.token_type == "share" and str(chatbot.id) != access.chatbot_id) or (
        access.token_type == "instructor"
        and not access.is_admin
        and chatbot.instructor_email != access.instructor_email
    ):
        raise HTTPException(status_code=403, detail="Access denied")

    urls = db.query(ChatbotURL).filter(ChatbotURL.chatbot_id == chatbot_id).all()

    return URLList(urls=[URLInfo.from_db_model(url) for url in urls], total=len(urls))


@router.delete("/{chatbot_id}/urls/{url_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_chatbot_url(
    chatbot_id: str,
    url_id: str,
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """Delete a URL from the chatbot."""
    # Verify chatbot exists
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    # Check ownership - only owner or admin can delete URLs
    if not access.is_admin and chatbot.instructor_email != access.instructor_email:
        raise HTTPException(status_code=403, detail="Access denied")

    # Find and delete the URL
    chatbot_url = (
        db.query(ChatbotURL)
        .filter(ChatbotURL.chatbot_id == chatbot_id, ChatbotURL.id == url_id)
        .first()
    )
    if not chatbot_url:
        raise HTTPException(status_code=404, detail="URL not found")

    try:
        db.delete(chatbot_url)
        db.commit()

        logger.info(
            "URL deleted from chatbot",
            chatbot_id=chatbot_id,
            url_id=url_id,
            url=chatbot_url.url,
        )

    except Exception as e:
        db.rollback()
        logger.error("Error deleting URL", error=str(e))
        raise HTTPException(status_code=500, detail="Failed to delete URL")


@router.post("/{chatbot_id}/urls/{url_id}/crawl", response_model=URLInfo)
async def crawl_url(chatbot_id: str, url_id: str, db: Session = Depends(get_db)):
    """Crawl a specific URL and add its content to the vector store."""
    from app.services.firecrawl_service import get_firecrawl_service

    # Verify chatbot exists
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    if not chatbot.vector_store_id:
        raise HTTPException(
            status_code=400, detail="Chatbot vector store not initialized"
        )

    # Find the URL
    chatbot_url = (
        db.query(ChatbotURL)
        .filter(ChatbotURL.chatbot_id == chatbot_id, ChatbotURL.id == url_id)
        .first()
    )
    if not chatbot_url:
        raise HTTPException(status_code=404, detail="URL not found")

    # Get Firecrawl service
    firecrawl_service = get_firecrawl_service()
    if not firecrawl_service:
        raise HTTPException(status_code=503, detail="Firecrawl service not available")

    try:
        # Update status to crawling
        chatbot_url.status = "crawling"
        db.commit()

        # Crawl the URL
        logger.info(f"Crawling URL: {chatbot_url.url}")
        result = await firecrawl_service.scrape_url(chatbot_url.url)

        if result.get("success"):
            # Prepare content for vector store
            content = f"""URL: {chatbot_url.url}
Title: {result.get('title', 'No title')}
Description: {result.get('description', '')}

Content:
{result.get('content', '')}"""

            # Upload to vector store
            base_url = chatbot_url.url.replace("https://", "")
            base_url = base_url.replace("http://", "")
            filename = f"{base_url.replace('/', '_')}.txt"
            file_id = await openai_service.upload_text_to_vector_store(
                chatbot.vector_store_id,
                content,
                filename,
                metadata={
                    "source": "url_crawl",
                    "url": chatbot_url.url,
                    "title": result.get("title", ""),
                    "crawled_at": _utcnow().isoformat(),
                },
            )

            # Update URL status and metadata
            chatbot_url.status = "crawled"
            chatbot_url.last_crawled = _utcnow()
            chatbot_url.url_metadata = {
                "title": result.get("title", ""),
                "description": result.get("description", ""),
                "file_id": file_id,
                "content_length": len(content),
            }
            db.commit()

            logger.info(f"Successfully crawled and indexed URL: {chatbot_url.url}")

        else:
            # Update status to failed
            chatbot_url.status = "failed"
            chatbot_url.url_metadata = {"error": result.get("error", "Unknown error")}
            db.commit()

            error_msg = f"Failed to crawl URL: {result.get('error', 'Unknown error')}"
            raise HTTPException(status_code=500, detail=error_msg)

        return URLInfo.from_db_model(chatbot_url)

    except HTTPException:
        raise
    except Exception as e:
        # Update status to failed
        chatbot_url.status = "failed"
        chatbot_url.url_metadata = {"error": str(e)}
        db.rollback()
        db.commit()
        logger.error(f"Error crawling URL: {e!s}")
        raise HTTPException(status_code=500, detail=f"Failed to crawl URL: {e!s}")


@router.post("/{chatbot_id}/urls/crawl-all")
async def crawl_all_pending_urls(chatbot_id: str, db: Session = Depends(get_db)):
    """Crawl all pending URLs for a chatbot."""
    from app.services.firecrawl_service import get_firecrawl_service

    # Verify chatbot exists
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    if not chatbot.vector_store_id:
        raise HTTPException(
            status_code=400, detail="Chatbot vector store not initialized"
        )

    # Get all pending URLs
    pending_urls = (
        db.query(ChatbotURL)
        .filter(ChatbotURL.chatbot_id == chatbot_id, ChatbotURL.status == "pending")
        .all()
    )

    if not pending_urls:
        return {"message": "No pending URLs to crawl", "crawled": 0, "failed": 0}

    # Get Firecrawl service
    firecrawl_service = get_firecrawl_service()
    if not firecrawl_service:
        raise HTTPException(status_code=503, detail="Firecrawl service not available")

    crawled_count = 0
    failed_count = 0

    for chatbot_url in pending_urls:
        try:
            # Update status to crawling
            chatbot_url.status = "crawling"
            db.commit()

            # Crawl the URL
            logger.info(f"Crawling URL: {chatbot_url.url}")
            result = await firecrawl_service.scrape_url(chatbot_url.url)

            if result.get("success"):
                # Prepare content for vector store
                content = f"""URL: {chatbot_url.url}
Title: {result.get('title', 'No title')}
Description: {result.get('description', '')}

Content:
{result.get('content', '')}"""

                # Upload to vector store
                base_url = chatbot_url.url.replace("https://", "")
                base_url = base_url.replace("http://", "")
                filename = f"{base_url.replace('/', '_')}.txt"
                file_id = await openai_service.upload_text_to_vector_store(
                    chatbot.vector_store_id,
                    content,
                    filename,
                    metadata={
                        "source": "url_crawl",
                        "url": chatbot_url.url,
                        "title": result.get("title", ""),
                        "crawled_at": _utcnow().isoformat(),
                    },
                )

                # Update URL status and metadata
                chatbot_url.status = "crawled"
                chatbot_url.last_crawled = _utcnow()
                chatbot_url.url_metadata = {
                    "title": result.get("title", ""),
                    "description": result.get("description", ""),
                    "file_id": file_id,
                    "content_length": len(content),
                }
                db.commit()
                crawled_count += 1

                logger.info(f"Successfully crawled and indexed URL: {chatbot_url.url}")

            else:
                # Update status to failed
                chatbot_url.status = "failed"
                chatbot_url.url_metadata = {
                    "error": result.get("error", "Unknown error")
                }
                db.commit()
                failed_count += 1
                logger.error(
                    f"Failed to crawl URL {chatbot_url.url}: {result.get('error', 'Unknown error')}"
                )

        except Exception as e:
            # Update status to failed
            chatbot_url.status = "failed"
            chatbot_url.url_metadata = {"error": str(e)}
            db.commit()
            failed_count += 1
            logger.error(f"Error crawling URL {chatbot_url.url}: {e!s}")

    return {
        "message": f"Crawled {crawled_count} URLs successfully, {failed_count} failed",
        "crawled": crawled_count,
        "failed": failed_count,
        "total": len(pending_urls),
    }


# Vector Store Stats Endpoint
@router.get("/{chatbot_id}/vector-store/stats")
async def get_vector_store_stats(chatbot_id: str, db: Session = Depends(get_db)):
    """Get statistics about the chatbot's vector store."""
    # Verify chatbot exists
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    if not chatbot.vector_store_id:
        raise HTTPException(
            status_code=400, detail="Chatbot vector store not initialized"
        )

    try:
        stats = await openai_service.get_vector_store_stats(chatbot.vector_store_id)

        # Add database file count
        db_file_count = (
            db.query(ChatbotFile).filter(ChatbotFile.chatbot_id == chatbot_id).count()
        )
        stats["database_file_count"] = db_file_count

        return stats
    except Exception as e:
        logger.error("Error getting vector store stats", error=str(e))
        raise HTTPException(
            status_code=500, detail="Failed to get vector store statistics"
        )


@router.post("/{chatbot_id}/share", response_model=dict)
async def generate_share_link(
    chatbot_id: str,
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """Generate a shareable link for a chatbot (Instructor only)."""
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    # Check ownership - only owner or admin can generate share links
    if not access.is_admin and chatbot.instructor_email != access.instructor_email:
        raise HTTPException(status_code=403, detail="Access denied")

    if not chatbot.is_published:
        raise HTTPException(
            status_code=400, detail="Chatbot must be published before sharing"
        )

    # Generate a unique share token if not already exists
    if not chatbot.share_token:
        # Generate a URL-safe token
        chatbot.share_token = secrets.token_urlsafe(32)
        db.commit()
        db.refresh(chatbot)

    logger.info(
        "Share link generated", chatbot_id=chatbot_id, share_token=chatbot.share_token
    )

    return {
        "share_token": chatbot.share_token,
        "share_url": f"/chat/shared/{chatbot.share_token}",
        "message": "Share link generated successfully",
    }


@router.get("/shared/{share_token}", response_model=ChatbotResponse)
async def get_chatbot_by_share_token(share_token: str, db: Session = Depends(get_db)):
    """Get chatbot details by share token (for shared access)."""
    chatbot = db.query(Chatbot).filter(Chatbot.share_token == share_token).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Invalid share link")

    if not chatbot.is_published:
        raise HTTPException(
            status_code=403, detail="This chatbot is no longer available"
        )

    logger.info(
        "Chatbot accessed via share token",
        share_token=share_token,
        chatbot_id=str(chatbot.id),
    )

    return chatbot


@router.delete("/{chatbot_id}/share")
async def revoke_share_link(
    chatbot_id: str,
    access: AccessToken = Depends(require_instructor_access),  # noqa: ARG001
    db: Session = Depends(get_db),
):
    """Revoke the share link for a chatbot (Instructor only)."""
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    if chatbot.share_token:
        old_token = chatbot.share_token
        chatbot.share_token = None
        db.commit()

        logger.info("Share link revoked", chatbot_id=chatbot_id, old_token=old_token)

        return {"message": "Share link revoked successfully"}
    return {"message": "No share link to revoke"}
