import tempfile
from datetime import UTC, datetime
from pathlib import Path

import aiofiles
import structlog
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.auth import get_chatbot_access_token, require_instructor_access
from app.db.models.chatbot import Chatbot, ChatbotFile
from app.db.session import get_db
from app.models.auth import AccessToken
from app.models.chatbot import FileInfo, FileList
from app.services.openai_service import OpenAIService


router = APIRouter()
logger = structlog.get_logger()

# Initialize OpenAI service
openai_service = OpenAIService()


def _utcnow() -> datetime:
    return datetime.now(UTC)


# Allowed file types and max size (expanded based on OpenAI support)
ALLOWED_EXTENSIONS = {
    # Documents
    ".pdf",
    ".docx",
    ".doc",
    ".txt",
    ".md",
    ".rtf",
    # Code files
    ".py",
    ".js",
    ".java",
    ".cpp",
    ".c",
    ".html",
    ".css",
    ".json",
    ".xml",
    ".yaml",
    ".yml",
    # Data files
    ".csv",
    ".tsv",
}
MAX_FILE_SIZE = 512 * 1024 * 1024  # 512MB (OpenAI limit)


@router.post(
    "/{chatbot_id}/files", response_model=FileInfo, status_code=status.HTTP_201_CREATED
)
async def upload_file(
    chatbot_id: str,
    file: UploadFile = File(...),
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """Upload a file to a chatbot's vector store."""
    # Verify chatbot exists
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    # Check ownership - only owner or admin can upload files
    if not access.is_admin and chatbot.instructor_email != access.instructor_email:
        raise HTTPException(status_code=403, detail="Access denied")

    # Check if chatbot supports file uploads (currently only OpenAI)
    if not chatbot.vector_store_id:
        ai_provider = getattr(chatbot, "ai_provider", "openai").lower()
        logger.info(
            "Chatbot lacks vector_store_id",
            chatbot_id=chatbot_id,
            ai_provider=ai_provider,
            vector_store_id=chatbot.vector_store_id,
        )
        if ai_provider != "openai":
            raise HTTPException(
                status_code=400,
                detail="File uploads are currently only supported for OpenAI chatbots. "
                f"Your chatbot uses '{ai_provider}' provider which doesn't support file uploads yet.",
            )

        raise HTTPException(
            status_code=400, detail="Chatbot vector store not initialized"
        )

    # Validate file
    original_filename = Path(file.filename or "uploaded_file")
    file_extension = original_filename.suffix.lower()
    if file_extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"File type {file_extension} not allowed. Allowed types: {', '.join(ALLOWED_EXTENSIONS)}",
        )

    # Check file size
    content = await file.read()
    file_size = len(content)
    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"File size {file_size} exceeds maximum allowed size of {MAX_FILE_SIZE} bytes",
        )

    # Save file temporarily
    temp_dir = Path(tempfile.gettempdir()) / "chatbot_uploads"
    temp_dir.mkdir(parents=True, exist_ok=True)
    temp_path = temp_dir / f"{chatbot_id}_{original_filename.name}"

    try:
        async with aiofiles.open(temp_path, "wb") as f:
            await f.write(content)

        # Upload to OpenAI vector store
        openai_file_id = await openai_service.upload_file_to_vector_store(
            chatbot.vector_store_id, str(temp_path)
        )

        # Save to database
        db_file = ChatbotFile(
            chatbot_id=chatbot_id,
            file_name=file.filename,
            file_type=file_extension,
            file_size=file_size,
            openai_file_id=openai_file_id,
        )
        db.add(db_file)
        db.commit()
        db.refresh(db_file)

        # Clean up temp file
        temp_path.unlink(missing_ok=True)

        # Auto-publish the chatbot after successful file upload
        if not chatbot.is_published:
            chatbot.is_published = True
            chatbot.published_at = _utcnow()
            chatbot.updated_at = _utcnow()
            db.commit()
            db.refresh(chatbot)
            logger.info(
                "Auto-published chatbot after file upload", chatbot_id=chatbot_id
            )

        logger.info(
            "File uploaded",
            chatbot_id=chatbot_id,
            filename=file.filename,
            file_id=str(db_file.id),
        )

        return FileInfo.from_orm(db_file)

    except Exception as exc:
        # Clean up on error
        temp_path.unlink(missing_ok=True)
        db.rollback()
        logger.exception("Error uploading file", error=str(exc))
        raise HTTPException(status_code=500, detail="Failed to upload file")


@router.get("/{chatbot_id}/files", response_model=FileList)
async def list_files(
    chatbot_id: str,
    access: AccessToken | None = Depends(get_chatbot_access_token),
    db: Session = Depends(get_db),
):
    """List all files for a chatbot."""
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

    files = db.query(ChatbotFile).filter(ChatbotFile.chatbot_id == chatbot_id).all()

    return FileList(files=[FileInfo.from_orm(f) for f in files], total=len(files))


@router.post(
    "/{chatbot_id}/files/batch",
    response_model=list[FileInfo],
    status_code=status.HTTP_201_CREATED,
)
async def upload_files_batch(
    chatbot_id: str,
    files: list[UploadFile] = File(...),
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """Upload multiple files to a chatbot's vector store in batch."""
    # Verify chatbot exists
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
    if not chatbot:
        raise HTTPException(status_code=404, detail="Chatbot not found")

    # Check ownership - only owner or admin can upload files
    if not access.is_admin and chatbot.instructor_email != access.instructor_email:
        raise HTTPException(status_code=403, detail="Access denied")

    # Check if chatbot supports file uploads (currently only OpenAI)
    if not chatbot.vector_store_id:
        ai_provider = getattr(chatbot, "ai_provider", "openai").lower()
        if ai_provider != "openai":
            raise HTTPException(
                status_code=400,
                detail=f"File uploads are currently only supported for OpenAI chatbots. "
                f"Your chatbot uses '{ai_provider}' provider which doesn't support file uploads yet.",
            )
        raise HTTPException(
            status_code=400, detail="Chatbot vector store not initialized"
        )

    # Check file count limit
    existing_files_count = (
        db.query(ChatbotFile).filter(ChatbotFile.chatbot_id == chatbot_id).count()
    )
    if existing_files_count + len(files) > 10000:  # OpenAI limit
        raise HTTPException(
            status_code=400,
            detail=f"File limit exceeded. Maximum 10,000 files per chatbot. Current: {existing_files_count}",
        )

    uploaded_files = []
    temp_paths = []
    metadata_list = []

    try:
        # Process all files first
        temp_dir = Path(tempfile.gettempdir()) / "chatbot_uploads"
        temp_dir.mkdir(parents=True, exist_ok=True)

        for file in files:
            # Validate file
            original_filename = Path(file.filename or "uploaded_file")
            file_extension = original_filename.suffix.lower()
            if file_extension not in ALLOWED_EXTENSIONS:
                raise HTTPException(
                    status_code=400,
                    detail=f"File type {file_extension} not allowed for {file.filename}",
                )

            # Read and check size
            content = await file.read()
            file_size = len(content)
            if file_size > MAX_FILE_SIZE:
                raise HTTPException(
                    status_code=400,
                    detail=f"File {file.filename} exceeds maximum size of {MAX_FILE_SIZE} bytes",
                )

            # Save temporarily
            temp_path = temp_dir / f"{chatbot_id}_{original_filename.name}"

            async with aiofiles.open(temp_path, "wb") as f:
                await f.write(content)

            temp_paths.append(temp_path)
            metadata_list.append(
                {
                    "chatbot_id": str(chatbot_id),
                    "original_filename": file.filename,
                    "file_type": file_extension,
                    "file_size": file_size,
                    "uploaded_at": _utcnow().isoformat(),
                }
            )

        # Upload all files individually (batch method not available yet)
        openai_file_ids = []
        for temp_path in temp_paths:
            try:
                file_id = await openai_service.upload_file_to_vector_store(
                    chatbot.vector_store_id, str(temp_path)
                )
                openai_file_ids.append(file_id)
            except Exception as exc:  # pragma: no cover - telemetry logged
                logger.error(
                    "Failed to upload temporary file",
                    temp_path=str(temp_path),
                    error=str(exc),
                )
                openai_file_ids.append(None)

        # Save successful uploads to database
        for _idx, (file_id, file, metadata) in enumerate(
            zip(openai_file_ids, files, metadata_list, strict=True)
        ):
            if file_id:  # Only save successful uploads
                db_file = ChatbotFile(
                    chatbot_id=chatbot_id,
                    file_name=file.filename,
                    file_type=metadata["file_type"],
                    file_size=metadata["file_size"],
                    openai_file_id=file_id,
                    file_metadata=metadata,
                )
                db.add(db_file)
                uploaded_files.append(db_file)

        db.commit()

        # Refresh all objects
        for db_file in uploaded_files:
            db.refresh(db_file)

        # Auto-publish the chatbot after successful batch file upload
        if (
            not chatbot.is_published and uploaded_files
        ):  # Only if files were actually uploaded
            chatbot.is_published = True
            chatbot.published_at = _utcnow()
            chatbot.updated_at = _utcnow()
            db.commit()
            db.refresh(chatbot)
            logger.info(
                "Auto-published chatbot after batch file upload", chatbot_id=chatbot_id
            )

        logger.info(
            "Batch files uploaded",
            chatbot_id=chatbot_id,
            uploaded_count=len(uploaded_files),
            total_attempted=len(files),
        )

        return [FileInfo.from_orm(f) for f in uploaded_files]

    except Exception as exc:
        db.rollback()
        logger.exception("Error uploading batch files", error=str(exc))
        raise HTTPException(status_code=500, detail=f"Failed to upload files: {exc!s}")
    finally:
        # Clean up temp files
        for temp_path in temp_paths:
            temp_path.unlink(missing_ok=True)


@router.delete("/{chatbot_id}/files/{file_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_file(
    chatbot_id: str,
    file_id: str,
    access: AccessToken = Depends(require_instructor_access),
    db: Session = Depends(get_db),
):
    """Delete a file from a chatbot's vector store."""
    # Get file record
    file_record = (
        db.query(ChatbotFile)
        .filter(ChatbotFile.id == file_id, ChatbotFile.chatbot_id == chatbot_id)
        .first()
    )

    if not file_record:
        raise HTTPException(status_code=404, detail="File not found")

    # Get chatbot
    chatbot = db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()

    # Check ownership - only owner or admin can delete files
    if not access.is_admin and chatbot.instructor_email != access.instructor_email:
        raise HTTPException(status_code=403, detail="Access denied")

    # Delete from OpenAI
    try:
        if chatbot.vector_store_id and file_record.openai_file_id:
            # Delete from vector store
            openai_service.client.beta.vector_stores.files.delete(
                vector_store_id=chatbot.vector_store_id,
                file_id=file_record.openai_file_id,
            )
            # Delete the file itself
            openai_service.client.files.delete(file_record.openai_file_id)
    except Exception as e:
        logger.error("Error deleting from OpenAI", error=str(e))

    # Delete from database
    db.delete(file_record)
    db.commit()

    logger.info("File deleted", chatbot_id=chatbot_id, file_id=file_id)
