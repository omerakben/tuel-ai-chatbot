"""Shared access API endpoints for students accessing chatbots via share links."""

import structlog
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.db.models.chatbot import Chatbot
from app.db.session import get_db
from app.models.chatbot import ChatbotResponse


router = APIRouter()
logger = structlog.get_logger()


@router.get("/{chatbot_id}", response_model=ChatbotResponse)
async def get_shared_chatbot(
    chatbot_id: str,
    access_token: str = Query(..., alias="accessToken"),
    db: Session = Depends(get_db),
):
    """Get chatbot details for shared access.

    Requires a valid share access token that matches the chatbot.
    """
    # Manually validate the share access token
    from app.core.auth import decode_access_token

    try:
        payload = decode_access_token(access_token)
        token_type = payload.get("type")
        token_chatbot_id = payload.get("chatbot_id")

        # Verify this is a share token for the requested chatbot
        if token_type != "share" or token_chatbot_id != chatbot_id:
            logger.warning(
                "Invalid share access attempt",
                requested_chatbot=chatbot_id,
                token_chatbot=token_chatbot_id,
                token_type=token_type,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied to this chatbot",
            )
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Error validating share token", error=str(e))
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid access token"
        )

    # Get the chatbot
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    if not chatbot.is_published:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This chatbot is no longer available",
        )

    logger.info(
        "Shared chatbot accessed", chatbot_id=chatbot_id, chatbot_name=chatbot.name
    )

    response = ChatbotResponse.from_orm(chatbot)
    response.conversation_count = len(chatbot.conversations)
    return response
