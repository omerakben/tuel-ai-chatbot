"""OpenAI Service - The primary service for OpenAI integration.

This service implements the OpenAI APIs:
1. Responses API (client.responses) - Primary API for chat with tools
   including web search
2. Vector Stores API (client.vector_stores) - For document storage and retrieval
3. Assistants API (client.beta.assistants) - As fallback when needed
"""

import asyncio
import tempfile
import time
from collections.abc import Callable
from datetime import UTC, datetime
from functools import wraps
from pathlib import Path
from typing import Any, TypeVar

import structlog
from openai import APIConnectionError, APITimeoutError, OpenAI, RateLimitError

from app.core.config import settings
from app.core.telemetry import record_ai_request, record_token_usage


logger = structlog.get_logger()

# Type variable for generic retry decorator
T = TypeVar("T")


def retry_with_exponential_backoff(
    max_retries: int = 3,
    base_delay: float = 1.0,
    max_delay: float = 60.0,
    exponential_base: float = 2.0,
) -> Callable[[Callable[..., T]], Callable[..., T]]:
    """Retry decorator with exponential backoff for OpenAI API calls.

    Args:
        max_retries: Maximum number of retry attempts (default: 3)
        base_delay: Initial delay in seconds (default: 1.0)
        max_delay: Maximum delay in seconds (default: 60.0)
        exponential_base: Base for exponential backoff (default: 2.0)

    Retries on:
        - RateLimitError (429)
        - APIConnectionError (network issues)
        - APITimeoutError (timeout issues)
    """

    def decorator(func: Callable[..., T]) -> Callable[..., T]:
        @wraps(func)
        async def async_wrapper(*args: Any, **kwargs: Any) -> T:
            last_exception: Exception | None = None

            for attempt in range(max_retries + 1):
                try:
                    return await func(*args, **kwargs)

                except (RateLimitError, APIConnectionError, APITimeoutError) as e:
                    last_exception = e

                    if attempt == max_retries:
                        logger.error(
                            "Max retries exceeded for OpenAI API call",
                            function=func.__name__,
                            attempt=attempt + 1,
                            max_retries=max_retries,
                            error=str(e),
                        )
                        raise

                    # Calculate delay with exponential backoff
                    delay = min(base_delay * (exponential_base**attempt), max_delay)

                    logger.warning(
                        "Retrying OpenAI API call after error",
                        function=func.__name__,
                        attempt=attempt + 1,
                        max_retries=max_retries,
                        error_type=type(e).__name__,
                        error=str(e),
                        retry_delay=delay,
                    )

                    await asyncio.sleep(delay)

                except Exception as e:
                    # Don't retry on other exceptions
                    logger.error(
                        "Non-retryable error in OpenAI API call",
                        function=func.__name__,
                        error_type=type(e).__name__,
                        error=str(e),
                    )
                    raise

            # This should never be reached but satisfies type checker
            raise last_exception or RuntimeError("Retry logic error")

        @wraps(func)
        def sync_wrapper(*args: Any, **kwargs: Any) -> T:
            last_exception: Exception | None = None

            for attempt in range(max_retries + 1):
                try:
                    return func(*args, **kwargs)

                except (RateLimitError, APIConnectionError, APITimeoutError) as e:
                    last_exception = e

                    if attempt == max_retries:
                        logger.error(
                            "Max retries exceeded for OpenAI API call",
                            function=func.__name__,
                            attempt=attempt + 1,
                            max_retries=max_retries,
                            error=str(e),
                        )
                        raise

                    delay = min(base_delay * (exponential_base**attempt), max_delay)

                    logger.warning(
                        "Retrying OpenAI API call after error",
                        function=func.__name__,
                        attempt=attempt + 1,
                        max_retries=max_retries,
                        error_type=type(e).__name__,
                        error=str(e),
                        retry_delay=delay,
                    )

                    time.sleep(delay)

                except Exception as e:
                    logger.error(
                        "Non-retryable error in OpenAI API call",
                        function=func.__name__,
                        error_type=type(e).__name__,
                        error=str(e),
                    )
                    raise

            raise last_exception or RuntimeError("Retry logic error")

        # Return appropriate wrapper based on whether function is async
        if asyncio.iscoroutinefunction(func):
            return async_wrapper  # type: ignore
        return sync_wrapper  # type: ignore

    return decorator


def _utc_iso_now() -> str:
    return datetime.now(UTC).isoformat()


_ASSISTANT_MODEL_FALLBACKS = {
    # GPT model mappings
    "gpt-5-mini": "gpt-4o-mini",
    "gpt-5-nano": "gpt-4o-mini",
    # Gemini model fallbacks (use compatible OpenAI models for assistants)
    "gemini-2.5-flash": "gpt-4o-mini",
    "gemini-1.5-pro": "gpt-4o",
    "gemini-1.5-flash": "gpt-4o-mini",
    "gemini-pro": "gpt-4o",
    # OpenRouter model fallbacks (use compatible OpenAI models for assistants)
    "anthropic/claude-3-sonnet": "gpt-4o",
    "anthropic/claude-3-haiku": "gpt-4o-mini",
    "openai/gpt-4": "gpt-4o",
    "openai/gpt-3.5-turbo": "gpt-4o-mini",
    "meta-llama/llama-3-8b": "gpt-4o-mini",
    "meta-llama/llama-3-70b": "gpt-4o",
}

# Models that don't support temperature parameter in Responses API
_MODELS_WITHOUT_TEMPERATURE = {
    "gpt-5-mini",
    "gpt-5-nano",  # Also potentially problematic
}


def _model_supports_temperature(model: str) -> bool:
    """Check if a model supports the temperature parameter in Responses API."""
    return model not in _MODELS_WITHOUT_TEMPERATURE


def _coerce_assistant_model(model: str) -> str:
    """Map requested model to one supported by the Assistants API."""
    fallback_model = _ASSISTANT_MODEL_FALLBACKS.get(model, model)
    if fallback_model != model:
        logger.info(
            "Using OpenAI model fallback for assistant",
            requested_model=model,
            assistant_model=fallback_model,
        )
    return fallback_model


class OpenAIService:
    """Service using the OpenAI APIs including vector stores."""

    def __init__(self):
        # Only pass organization if it's properly configured (not a placeholder)
        org_id = None
        if (
            settings.OPENAI_ORG_ID
            and not settings.OPENAI_ORG_ID.startswith("org-YOUR-")
            and settings.OPENAI_ORG_ID != "org-YOUR-ORG-ID"
            and len(settings.OPENAI_ORG_ID) > 10
        ):
            org_id = settings.OPENAI_ORG_ID

        self.client = OpenAI(api_key=settings.OPENAI_API_KEY, organization=org_id)

    async def create_vector_store(self, chatbot_config: dict) -> str:
        """Create a vector store for the chatbot.

        Returns:
            str: vector_store_id
        """
        try:
            # Create a vector store using the SDK
            vector_store = self.client.vector_stores.create(
                name=f"{chatbot_config['name']} - Vector Store",
                metadata={
                    "chatbot_id": chatbot_config["id"],
                    "chatbot_name": chatbot_config["name"],
                    "created_at": _utc_iso_now(),
                    "course": chatbot_config.get("course", ""),
                    "department": chatbot_config.get("department", ""),
                },
            )

            logger.info(
                "Created vector store for chatbot",
                chatbot_id=chatbot_config["id"],
                vector_store_id=vector_store.id,
            )

            return vector_store.id

        except Exception as e:
            logger.error("Error creating vector store", error=str(e))
            raise

    async def upload_file_to_vector_store(
        self, vector_store_id: str, file_path: str
    ) -> str:
        """Upload a file to a vector store.

        Returns:
            str: file_id
        """
        file_location = Path(file_path)

        try:
            # First upload the file
            with file_location.open("rb") as file:
                uploaded_file = self.client.files.create(
                    file=file, purpose="assistants"
                )

            # Then add it to the vector store
            self.client.vector_stores.files.create(
                vector_store_id=vector_store_id, file_id=uploaded_file.id
            )

            logger.info(
                "File uploaded to vector store",
                vector_store_id=vector_store_id,
                file_id=uploaded_file.id,
            )

            return uploaded_file.id

        except Exception as e:
            logger.error("Error uploading file to vector store", error=str(e))
            raise

    async def upload_text_to_vector_store(
        self,
        vector_store_id: str,
        content: str,
        filename: str,
        metadata: dict[str, Any] | None = None,  # noqa: ARG002
    ) -> str:
        """Upload text content directly to a vector store.

        Args:
            vector_store_id: The vector store ID
            content: The text content to upload
            filename: Name for the file (e.g., "example.com_content.txt")
            metadata: Optional metadata to attach to the file

        Returns:
            str: file_id
        """
        try:
            # Create a temporary file with the content
            with tempfile.NamedTemporaryFile(
                mode="w", suffix=".txt", delete=False
            ) as tmp_file:
                tmp_file.write(content)
                tmp_path = Path(tmp_file.name)

            try:
                # Upload the temporary file
                file_id = await self.upload_file_to_vector_store(
                    vector_store_id, str(tmp_path)
                )

                logger.info(
                    "Text content uploaded to vector store",
                    vector_store_id=vector_store_id,
                    file_id=file_id,
                    filename=filename,
                    content_length=len(content),
                )

                return file_id

            finally:
                # Clean up the temporary file
                tmp_path.unlink(missing_ok=True)

        except Exception as e:
            logger.error("Error uploading text to vector store", error=str(e))
            raise

    async def search_vector_store(
        self, vector_store_id: str, query: str, max_results: int = 10
    ) -> dict[str, Any]:
        """Search a vector store for relevant content using the new Vector Store Search API."""
        try:
            # Perform semantic search using the new API
            logger.info(
                "Searching vector store",
                vector_store_id=vector_store_id,
                query=query[:100] + "..." if len(query) > 100 else query,
            )

            results = self.client.vector_stores.search(
                vector_store_id=vector_store_id,
                query=query,
                max_num_results=max_results,
            )

            logger.info(
                "Vector store search completed",
                results_count=len(results.data) if hasattr(results, "data") else 0,
            )

            return {
                "query": query,
                "results": results.data if hasattr(results, "data") else [],
                "total": len(results.data) if hasattr(results, "data") else 0,
                "success": True,
            }

        except Exception as e:
            logger.error("Error searching vector store", error=str(e))
            return {
                "query": query,
                "results": [],
                "total": 0,
                "success": False,
                "error": str(e),
            }

    async def get_vector_store_stats(self, vector_store_id: str) -> dict[str, Any]:
        """Get statistics about a vector store including file count and status."""
        try:
            # Get vector store details
            vector_store = self.client.vector_stores.retrieve(vector_store_id)

            # Get file count from vector store
            files_list = self.client.vector_stores.files.list(
                vector_store_id=vector_store_id
            )

            # Access file_counts properly
            file_counts = getattr(vector_store, "file_counts", None)
            total_files = getattr(file_counts, "total", 0) if file_counts else 0

            stats = {
                "vector_store_id": vector_store_id,
                "name": getattr(vector_store, "name", "Unknown"),
                "status": getattr(vector_store, "status", "unknown"),
                "file_count": total_files,
                "usage_bytes": getattr(vector_store, "usage_bytes", 0),
                "created_at": getattr(vector_store, "created_at", None),
                "last_active_at": getattr(vector_store, "last_active_at", None),
                "files": (
                    [
                        {
                            "id": f.id,
                            "status": getattr(f, "status", "unknown"),
                            "created_at": getattr(f, "created_at", None),
                        }
                        for f in files_list.data
                    ]
                    if hasattr(files_list, "data")
                    else []
                ),
            }

            logger.info(
                "Retrieved vector store stats",
                vector_store_id=vector_store_id,
                file_count=stats["file_count"],
            )

            return stats

        except Exception as e:
            logger.error("Error getting vector store stats", error=str(e))
            raise

    async def create_assistant_with_vector_store(
        self, chatbot_config: dict, vector_store_id: str
    ) -> str:
        """Create an assistant configured to use a vector store."""
        try:
            model = chatbot_config.get("model", settings.OPENAI_MODEL)
            assistant_model = _coerce_assistant_model(model)

            # Create assistant with file_search tool
            instructions = f"""You are {chatbot_config['name']}, a helpful AI assistant powered by Tuel AI.

CORE RESPONSIBILITIES:
- Provide accurate information based on uploaded documents in vector store {vector_store_id}
- Always cite specific sources when referencing documents
- Encourage users to verify critical information with official sources
- Maintain a {chatbot_config.get('tone', 'professional')} tone
- Response length should be {chatbot_config.get('response_length', 'moderate')}

CITATION REQUIREMENTS:
- Use {chatbot_config.get('citation_style', 'APA')} format for citations
- Include page numbers when available
- Provide document titles and dates

CONTEXT:
{chatbot_config.get('custom_instructions', '')}"""

            assistant = self.client.beta.assistants.create(
                name=chatbot_config["name"],
                instructions=instructions,
                tools=[{"type": "file_search"}],
                model=assistant_model,
                temperature=chatbot_config.get("temperature", 0.7),
                tool_resources={"file_search": {"vector_store_ids": [vector_store_id]}},
            )

            logger.info(
                "Created assistant with vector store",
                assistant_id=assistant.id,
                vector_store_id=vector_store_id,
            )

            return assistant.id

        except Exception as e:
            logger.error("Error creating assistant", error=str(e))
            raise

    @retry_with_exponential_backoff(max_retries=3, base_delay=1.0, max_delay=30.0)
    async def process_with_responses_api(
        self,
        input_text: str,
        chatbot_config: dict,
        vector_store_ids: list[str] | None = None,
        enable_web_search: bool = False,
        web_search_provider: str = "openai",
    ) -> dict:
        """Process user input using OpenAI's Responses API with web search capabilities.

        Args:
            input_text: User input text
            chatbot_config: Chatbot configuration
            vector_store_ids: List of vector store IDs for file search
            enable_web_search: Whether to enable web search
            web_search_provider: Provider for web search ("openai" or "firecrawl")
        """
        try:
            # Check if responses API is available in the SDK
            if hasattr(self.client, "responses") and hasattr(
                self.client.responses, "create"
            ):
                logger.info(
                    "Using OpenAI Responses API",
                    enable_web_search=enable_web_search,
                    web_search_provider=web_search_provider,
                )

                # Build tools array
                tools = []

                # Add file search if vector stores provided
                if vector_store_ids:
                    tools.append(
                        {
                            "type": "file_search",
                            "vector_store_ids": vector_store_ids,  # Responses API expects this at root level
                        }
                    )
                    logger.info(
                        "Added file_search tool", vector_store_ids=vector_store_ids
                    )

                # Add web search tools if enabled
                if enable_web_search:
                    if web_search_provider == "openai":
                        tools.append({"type": "web_search"})
                        logger.info("Added web_search tool")
                    elif web_search_provider == "firecrawl":
                        # Add custom function tools for Firecrawl (Responses API format)
                        tools.extend(
                            [
                                {
                                    "type": "function",
                                    "name": "firecrawl_scrape_url",
                                    "description": "Scrape content from a specific URL using Firecrawl. Use this for detailed content extraction from known URLs.",
                                    "parameters": {
                                        "type": "object",
                                        "properties": {
                                            "url": {
                                                "type": "string",
                                                "description": "The URL to scrape",
                                            },
                                            "formats": {
                                                "type": "array",
                                                "items": {
                                                    "type": "string",
                                                    "enum": [
                                                        "markdown",
                                                        "html",
                                                        "text",
                                                    ],
                                                },
                                                "description": "Output formats for the scraped content",
                                                "default": ["markdown"],
                                            },
                                        },
                                        "required": ["url"],
                                    },
                                },
                                {
                                    "type": "function",
                                    "name": "firecrawl_search_web",
                                    "description": "Search the web using Firecrawl and get results with full content. Use this for general web searches when you need comprehensive results.",
                                    "parameters": {
                                        "type": "object",
                                        "properties": {
                                            "query": {
                                                "type": "string",
                                                "description": "The search query",
                                            },
                                            "limit": {
                                                "type": "integer",
                                                "description": "Maximum number of results to return",
                                                "default": 5,
                                            },
                                        },
                                        "required": ["query"],
                                    },
                                },
                                {
                                    "type": "function",
                                    "name": "firecrawl_crawl_website",
                                    "description": "Crawl multiple pages from a website using Firecrawl. Use this for comprehensive site exploration and content mapping.",
                                    "parameters": {
                                        "type": "object",
                                        "properties": {
                                            "url": {
                                                "type": "string",
                                                "description": "The base URL to start crawling from",
                                            },
                                            "max_pages": {
                                                "type": "integer",
                                                "description": "Maximum number of pages to crawl",
                                                "default": 10,
                                            },
                                            "include_paths": {
                                                "type": "array",
                                                "items": {"type": "string"},
                                                "description": "Specific paths to include in crawling",
                                            },
                                        },
                                        "required": ["url"],
                                    },
                                },
                            ]
                        )
                        logger.info("Added Firecrawl function tools")
                    elif web_search_provider == "all":
                        # Add both OpenAI and Firecrawl tools for maximum flexibility
                        tools.append({"type": "web_search"})
                        tools.extend(
                            [
                                {
                                    "type": "function",
                                    "name": "firecrawl_scrape_url",
                                    "description": "Scrape content from a specific URL using Firecrawl. Use this for detailed content extraction from known URLs.",
                                    "parameters": {
                                        "type": "object",
                                        "properties": {
                                            "url": {
                                                "type": "string",
                                                "description": "The URL to scrape",
                                            },
                                            "formats": {
                                                "type": "array",
                                                "items": {
                                                    "type": "string",
                                                    "enum": [
                                                        "markdown",
                                                        "html",
                                                        "text",
                                                    ],
                                                },
                                                "description": "Output formats for the scraped content",
                                                "default": ["markdown"],
                                            },
                                        },
                                        "required": ["url"],
                                    },
                                },
                                {
                                    "type": "function",
                                    "name": "firecrawl_search_web",
                                    "description": "Search the web using Firecrawl and get results with full content. Use this for general web searches when you need comprehensive results.",
                                    "parameters": {
                                        "type": "object",
                                        "properties": {
                                            "query": {
                                                "type": "string",
                                                "description": "The search query",
                                            },
                                            "limit": {
                                                "type": "integer",
                                                "description": "Maximum number of results to return",
                                                "default": 5,
                                            },
                                        },
                                        "required": ["query"],
                                    },
                                },
                                {
                                    "type": "function",
                                    "name": "firecrawl_crawl_website",
                                    "description": "Crawl multiple pages from a website using Firecrawl. Use this for comprehensive site exploration and content mapping.",
                                    "parameters": {
                                        "type": "object",
                                        "properties": {
                                            "url": {
                                                "type": "string",
                                                "description": "The base URL to start crawling from",
                                            },
                                            "max_pages": {
                                                "type": "integer",
                                                "description": "Maximum number of pages to crawl",
                                                "default": 10,
                                            },
                                            "include_paths": {
                                                "type": "array",
                                                "items": {"type": "string"},
                                                "description": "Specific paths to include in crawling",
                                            },
                                        },
                                        "required": ["url"],
                                    },
                                },
                            ]
                        )
                        logger.info("Added both OpenAI and Firecrawl web tools")

                # Build request
                request_data = {
                    "model": chatbot_config.get("model", settings.OPENAI_MODEL),
                    "input": input_text,
                }

                # Add tools if any
                if tools:
                    request_data["tools"] = tools

                    # Force web search if enabled and using OpenAI
                    if enable_web_search and web_search_provider in ["openai", "all"]:
                        request_data["tool_choice"] = {"type": "web_search"}
                        logger.info("Forcing web search with tool_choice")

                # Add temperature if specified and supported by the model
                model = request_data["model"]
                if "temperature" in chatbot_config and _model_supports_temperature(
                    model
                ):
                    request_data["temperature"] = chatbot_config["temperature"]
                    logger.debug(
                        "Added temperature parameter",
                        temperature=chatbot_config["temperature"],
                    )
                elif "temperature" in chatbot_config:
                    logger.warning(
                        "Temperature parameter not supported by model",
                        model=model,
                        temperature=chatbot_config["temperature"],
                    )

                # Add instructions if provided
                if chatbot_config.get("custom_instructions"):
                    instructions = f"""You are {chatbot_config['name']}, a helpful AI assistant powered by Tuel AI.

CORE RESPONSIBILITIES:
- Provide accurate information based on uploaded documents and web search results
- Always cite specific sources when referencing documents or web content
- Maintain a {chatbot_config.get('tone', 'professional')} tone
- Response length should be {chatbot_config.get('response_length', 'moderate')}

CITATION REQUIREMENTS:
- Use {chatbot_config.get('citation_style', 'APA')} format for citations
- Include page numbers when available for documents
- Provide URLs and titles for web sources
- Always distinguish between document sources and web sources

COURSE CONTEXT:
{chatbot_config.get('custom_instructions', '')}"""
                    request_data["instructions"] = instructions

                logger.info(
                    "Creating response with Responses API",
                    model=request_data["model"],
                    tools=[tool["type"] for tool in tools],
                    tool_choice=request_data.get("tool_choice"),
                    input_length=len(input_text),
                )

                # Create response
                logger.info("Calling client.responses.create...")
                start_time = time.time()
                model = request_data["model"]

                try:
                    response = self.client.responses.create(**request_data)

                    # Record telemetry metrics for successful response
                    duration = time.time() - start_time
                    record_ai_request("openai", model, duration, success=True)

                    # Record token usage if available
                    if hasattr(response, "usage") and response.usage:
                        record_token_usage(
                            provider="openai",
                            model=model,
                            prompt_tokens=getattr(response.usage, "prompt_tokens", 0),
                            completion_tokens=getattr(
                                response.usage, "completion_tokens", 0
                            ),
                        )

                except Exception as e:
                    # Record failed request
                    duration = time.time() - start_time
                    record_ai_request("openai", model, duration, success=False)
                    raise e

                logger.info(
                    "Response received",
                    response_type=type(response).__name__,
                    has_output_text=hasattr(response, "output_text"),
                    has_output=hasattr(response, "output"),
                )

                # Check if the response contains function calls
                output_items = getattr(response, "output", [])
                function_calls = []

                # Look for function calls in the output
                for item in output_items:
                    if hasattr(item, "type") and item.type == "function_call":
                        function_calls.append(
                            {
                                "id": item.id,
                                "call_id": item.call_id,
                                "name": item.name,
                                "arguments": item.arguments,
                            }
                        )

                # If there are function calls, execute them and get final response
                if function_calls and (web_search_provider in ("firecrawl", "all")):
                    logger.info("Processing function calls", count=len(function_calls))

                    # Execute function calls
                    function_results = []
                    for func_call in function_calls:
                        result = await self._execute_firecrawl_function(
                            func_call["name"],
                            func_call["arguments"],
                            vector_store_ids=vector_store_ids,
                            store_in_vector_store=(
                                web_search_provider == "all"
                            ),  # Store only when using "all" mode
                        )
                        function_results.append(
                            {
                                "type": "function_call_output",
                                "call_id": func_call["call_id"],
                                "output": str(result),
                            }
                        )

                    # Create new input with original message and function results
                    new_input = [{"role": "user", "content": input_text}]
                    # Add function calls to input
                    for func_call in function_calls:
                        new_input.append(
                            {
                                "type": "function_call",
                                "id": func_call["id"],
                                "call_id": func_call["call_id"],
                                "name": func_call["name"],
                                "arguments": func_call["arguments"],
                            }
                        )
                    # Add function results
                    new_input.extend(function_results)

                    # Get final response with function call results
                    final_request = request_data.copy()
                    final_request["input"] = new_input

                    response = self.client.responses.create(**final_request)

                # Extract content from response
                output_text = getattr(response, "output_text", "")
                output_items = getattr(response, "output", [])

                # Process citations and sources based on actual response structure
                sources = []
                citations = []

                # Debug: Log response structure
                logger.info(
                    "Processing response structure",
                    has_output_text=bool(output_text),
                    output_items_count=len(output_items) if output_items else 0,
                    output_items_types=(
                        [type(item).__name__ for item in output_items]
                        if output_items
                        else []
                    ),
                )

                # Extract sources from output items (matching direct API test structure)
                if output_items:
                    for item in output_items:
                        logger.info(
                            "Processing output item",
                            item_type=type(item).__name__,
                            has_content=hasattr(item, "content"),
                            item_attrs=[
                                attr for attr in dir(item) if not attr.startswith("_")
                            ],
                        )

                        # Handle message items with content
                        if hasattr(item, "content") and item.content:
                            # Content can be a list or single item
                            content_items = (
                                item.content
                                if isinstance(item.content, list)
                                else [item.content]
                            )

                            for content in content_items:
                                logger.info(
                                    "Processing content item",
                                    content_type=type(content).__name__,
                                    has_annotations=hasattr(content, "annotations"),
                                    content_attrs=[
                                        attr
                                        for attr in dir(content)
                                        if not attr.startswith("_")
                                    ],
                                )

                                if (
                                    hasattr(content, "annotations")
                                    and content.annotations
                                ):
                                    for annotation in content.annotations:
                                        logger.info(
                                            "Processing annotation",
                                            annotation_type=type(annotation).__name__,
                                            annotation_attrs=[
                                                attr
                                                for attr in dir(annotation)
                                                if not attr.startswith("_")
                                            ],
                                        )

                                        # Handle URL citations (web search results)
                                        if (
                                            hasattr(annotation, "type")
                                            and annotation.type == "url_citation"
                                        ):
                                            citations.append(
                                                {
                                                    "url": getattr(
                                                        annotation, "url", ""
                                                    ),
                                                    "title": getattr(
                                                        annotation, "title", ""
                                                    ),
                                                    "type": "web",
                                                }
                                            )
                                            logger.info(
                                                "Added web citation",
                                                url=getattr(annotation, "url", ""),
                                            )

                                        # Handle file citations (document search results)
                                        elif (
                                            hasattr(annotation, "type")
                                            and annotation.type == "file_citation"
                                        ):
                                            sources.append(
                                                {
                                                    "file_id": getattr(
                                                        annotation, "file_id", ""
                                                    ),
                                                    "quote": getattr(
                                                        annotation, "quote", ""
                                                    ),
                                                    "type": "document",
                                                }
                                            )
                                            logger.info(
                                                "Added document citation",
                                                file_id=getattr(
                                                    annotation, "file_id", ""
                                                ),
                                            )

                all_sources = sources + citations
                logger.info(
                    "Source extraction complete",
                    document_sources=len(sources),
                    web_citations=len(citations),
                    total_sources=len(all_sources),
                )

                return {
                    "response": output_text,
                    "output_text": output_text,
                    "sources": all_sources,  # Use processed sources
                    "usage": getattr(response, "usage", {}),
                    "model": getattr(response, "model", request_data["model"]),
                    "api_used": "responses",
                    "success": True,
                }
            logger.warning(
                "Responses API not available in SDK, falling back to assistants",
                has_responses=hasattr(self.client, "responses"),
                has_create=(
                    hasattr(self.client.responses, "create")
                    if hasattr(self.client, "responses")
                    else False
                ),
            )
            return await self.process_with_assistant_fallback(
                input_text, chatbot_config, vector_store_ids
            )

        except Exception as e:
            logger.error(
                "Error using Responses API",
                error=str(e),
                error_type=type(e).__name__,
                enable_web_search=enable_web_search,
                web_search_provider=web_search_provider,
            )
            # Fallback to assistants API
            return await self.process_with_assistant_fallback(
                input_text, chatbot_config, vector_store_ids
            )

    async def process_with_assistant_fallback(
        self,
        input_text: str,
        chatbot_config: dict,
        vector_store_ids: list[str] | None = None,
    ) -> dict[str, Any]:
        """Fallback method using Assistants API when Responses API is not available."""
        try:
            # Use existing assistant if available
            assistant_id = chatbot_config.get("assistant_id")
            if assistant_id and vector_store_ids:
                result = await self.process_with_assistant(
                    assistant_id, input_text, None
                )
                result["api_used"] = "assistants_fallback"
                return result
            return {
                "error": "No assistant available and Responses API unavailable",
                "api_used": "none",
                "success": False,
            }
        except Exception as e:
            logger.error("Error in assistant fallback", error=str(e))
            return {
                "error": str(e),
                "api_used": "assistants_fallback",
                "success": False,
            }

    async def process_with_direct_rag(
        self,
        input_text: str,
        chatbot_config: dict,
        vector_store_ids: list[str] | None = None,
    ) -> dict[str, Any]:
        """Process input using direct RAG approach: search vector store + generate response.

        This is a fallback when both Responses API and Assistants API are not working properly.
        """
        try:
            if not vector_store_ids:
                return {
                    "error": "No vector store IDs provided for RAG",
                    "api_used": "direct_rag",
                    "success": False,
                }

            logger.info("Using direct RAG approach", vector_store_ids=vector_store_ids)

            # Search all vector stores for relevant content
            all_search_results = []
            for vs_id in vector_store_ids:
                search_result = await self.search_vector_store(
                    vs_id, input_text, max_results=5
                )
                if search_result.get("success") and search_result.get("results"):
                    all_search_results.extend(search_result["results"])

            if not all_search_results:
                logger.warning("No search results found in vector stores")
                context = "No relevant documents found."
            else:
                logger.info("Found search results", count=len(all_search_results))
                # Build context from search results
                context_parts = []
                for i, result in enumerate(
                    all_search_results[:10]
                ):  # Limit to top 10 results
                    content = getattr(result, "content", "") or str(result)
                    if content:
                        context_parts.append(f"[Source {i+1}]: {content[:500]}...")

                context = "\n\n".join(context_parts)

            # Generate response using regular chat completion with context
            system_prompt = f"""You are {chatbot_config['name']}, a helpful AI assistant powered by Tuel AI.

CORE RESPONSIBILITIES:
- Provide accurate information based on the provided documents
- Always cite specific sources when referencing documents
- Maintain a {chatbot_config.get('tone', 'professional')} tone
- Response length should be {chatbot_config.get('response_length', 'moderate')}

CITATION REQUIREMENTS:
- Use {chatbot_config.get('citation_style', 'APA')} format for citations
- Reference sources by their [Source X] number
- Include relevant quotes when appropriate

COURSE CONTEXT:
{chatbot_config.get('custom_instructions', '')}

AVAILABLE COURSE MATERIALS:
{context}"""

            # Use regular chat completion
            start_time = time.time()
            model = chatbot_config.get("model", settings.OPENAI_MODEL)

            try:
                response = self.client.chat.completions.create(
                    model=model,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": input_text},
                    ],
                    temperature=chatbot_config.get("temperature", 0.7),
                    max_tokens=chatbot_config.get("max_tokens", 1000),
                )

                # Record telemetry metrics
                duration = time.time() - start_time
                record_ai_request("openai", model, duration, success=True)

                # Record token usage if available
                if hasattr(response, "usage") and response.usage:
                    record_token_usage(
                        provider="openai",
                        model=model,
                        prompt_tokens=response.usage.prompt_tokens,
                        completion_tokens=response.usage.completion_tokens,
                    )

            except Exception as e:
                # Record failed request
                duration = time.time() - start_time
                record_ai_request("openai", model, duration, success=False)
                raise e

            response_text = response.choices[0].message.content

            # Extract source references from the response
            sources = []
            import re

            source_matches = re.findall(r"\[Source (\d+)\]", response_text)
            for match in source_matches:
                source_num = int(match) - 1
                if 0 <= source_num < len(all_search_results):
                    result = all_search_results[source_num]
                    sources.append(
                        {
                            "file_id": getattr(
                                result, "file_id", f"source_{source_num}"
                            ),
                            "quote": (
                                str(result)[:200] + "..."
                                if len(str(result)) > 200
                                else str(result)
                            ),
                            "type": "document",
                        }
                    )

            logger.info(
                "Direct RAG response completed",
                response_length=len(response_text),
                sources_count=len(sources),
            )

            return {
                "response": response_text,
                "sources": sources,
                "api_used": "direct_rag",
                "success": True,
            }

        except Exception as e:
            logger.error("Error in direct RAG processing", error=str(e))
            return {"error": str(e), "api_used": "direct_rag", "success": False}

    async def _execute_firecrawl_function(
        self,
        function_name: str,
        arguments: str,
        vector_store_ids: list[str] | None = None,
        store_in_vector_store: bool = False,
    ) -> dict[str, Any]:
        """Execute a Firecrawl function call with the provided arguments."""
        try:
            import json

            from app.services.firecrawl_service import FirecrawlService

            # Parse arguments
            args = json.loads(arguments)
            firecrawl_service = FirecrawlService()

            if function_name == "firecrawl_scrape_url":
                url = args.get("url")
                formats = args.get("formats", ["markdown"])
                include_links = "links" in formats if formats else False

                logger.info(
                    "Executing firecrawl_scrape_url",
                    url=url,
                    include_links=include_links,
                )
                result = await firecrawl_service.scrape_url(
                    url, include_links=include_links
                )

                # Store in vector store if requested and successful
                if store_in_vector_store and result.get("success") and vector_store_ids:
                    try:
                        content = f"""URL: {url}
Title: {result.get('title', 'No title')}
Description: {result.get('description', '')}

Content:
{result.get('content', '')}"""

                        filename = f"websearch_{url.replace('https://', '').replace('http://', '').replace('/', '_')}.txt"
                        await self.upload_text_to_vector_store(
                            vector_store_ids[0],
                            content,
                            filename,
                            metadata={
                                "source": "web_search",
                                "url": url,
                                "title": result.get("title", ""),
                                "searched_at": _utc_iso_now(),
                            },
                        )
                        logger.info(f"Stored web search result in vector store: {url}")
                    except Exception as e:
                        logger.error(
                            f"Failed to store web search result in vector store: {e!s}"
                        )

                return {
                    "success": result.get("success", True),
                    "url": url,
                    "content": result.get("content", ""),
                    "title": result.get("title", ""),
                    "description": result.get("description", ""),
                    "format": formats[0] if formats else "markdown",
                }

            if function_name == "firecrawl_search_web":
                query = args.get("query")
                limit = args.get("limit", 5)

                logger.info("Executing firecrawl_search_web", query=query, limit=limit)
                result = await firecrawl_service.search_web(query, limit=limit)

                # Handle the actual service response structure
                if result.get("success"):
                    formatted_results = []
                    for i, search_result in enumerate(
                        result.get("results", [])[:limit]
                    ):
                        formatted_results.append(
                            {
                                "title": search_result.get("title", ""),
                                "url": search_result.get("url", ""),
                                "content": (
                                    search_result.get("content", "")[:1000] + "..."
                                    if len(search_result.get("content", "")) > 1000
                                    else search_result.get("content", "")
                                ),
                                "rank": i + 1,
                            }
                        )

                    # Store top search results in vector store if requested
                    if store_in_vector_store and vector_store_ids:
                        for i, search_result in enumerate(
                            result.get("results", [])[:3]
                        ):  # Store top 3 results
                            try:
                                content = f"""URL: {search_result.get('url', '')}
Title: {search_result.get('title', 'No title')}
Description: {search_result.get('description', '')}

Content:
{search_result.get('content', '')}"""

                                filename = f"websearch_q_{query.replace(' ', '_')}_result_{i+1}.txt"
                                await self.upload_text_to_vector_store(
                                    vector_store_ids[0],
                                    content,
                                    filename,
                                    metadata={
                                        "source": "web_search",
                                        "query": query,
                                        "url": search_result.get("url", ""),
                                        "title": search_result.get("title", ""),
                                        "rank": i + 1,
                                        "searched_at": _utc_iso_now(),
                                    },
                                )
                                logger.info(
                                    f"Stored web search result {i+1} in vector store"
                                )
                            except Exception as e:
                                logger.error(
                                    f"Failed to store web search result {i+1} in vector store: {e!s}"
                                )

                    return {
                        "success": True,
                        "query": query,
                        "results": formatted_results,
                        "total_results": len(formatted_results),
                    }
                return {
                    "success": False,
                    "query": query,
                    "error": result.get("error", "Search failed"),
                }

            if function_name == "firecrawl_crawl_website":
                url = args.get("url")
                max_pages = args.get("max_pages", 10)
                include_paths = args.get("include_paths", [])

                logger.info(
                    "Executing firecrawl_crawl_website", url=url, max_pages=max_pages
                )
                result = await firecrawl_service.crawl_website(
                    url, max_pages=max_pages, include_paths=include_paths
                )

                # Handle the actual service response structure
                if result.get("success"):
                    pages = []
                    for page in result.get("pages", [])[:max_pages]:
                        pages.append(
                            {
                                "url": page.get("url", ""),
                                "title": page.get("title", ""),
                                "content": (
                                    page.get("content", "")[:800] + "..."
                                    if len(page.get("content", "")) > 800
                                    else page.get("content", "")
                                ),
                            }
                        )

                    return {
                        "success": True,
                        "base_url": url,
                        "pages_crawled": len(pages),
                        "pages": pages,
                    }
                return {
                    "success": False,
                    "base_url": url,
                    "error": result.get("error", "Crawl failed"),
                }

            logger.error("Unknown function name", function_name=function_name)
            return {"success": False, "error": f"Unknown function: {function_name}"}

        except Exception as e:
            logger.error(
                "Error executing firecrawl function",
                function_name=function_name,
                error=str(e),
            )
            return {"success": False, "error": str(e)}

    @retry_with_exponential_backoff(max_retries=3, base_delay=1.0, max_delay=30.0)
    async def process_with_assistant(
        self, assistant_id: str, message: str, thread_id: str | None = None
    ) -> dict[str, Any]:
        """Process a message using an assistant (fallback)."""
        try:
            logger.info(
                "Processing with assistant",
                assistant_id=assistant_id,
                thread_id=thread_id,
                message_preview=(
                    message[:100] + "..." if len(message) > 100 else message
                ),
            )

            # Create or retrieve thread
            if thread_id:
                thread = self.client.beta.threads.retrieve(thread_id)
                logger.info("Retrieved existing thread", thread_id=thread_id)
            else:
                thread = self.client.beta.threads.create()
                logger.info("Created new thread", thread_id=thread.id)

            # Add message
            self.client.beta.threads.messages.create(
                thread_id=thread.id, role="user", content=message
            )
            logger.info("Added message to thread", thread_id=thread.id)

            # Run assistant
            run = self.client.beta.threads.runs.create(
                thread_id=thread.id, assistant_id=assistant_id
            )
            logger.info("Started assistant run", thread_id=thread.id, run_id=run.id)

            # Wait for completion
            import time

            while run.status in ["queued", "in_progress"]:
                time.sleep(0.5)
                run = self.client.beta.threads.runs.retrieve(
                    thread_id=thread.id, run_id=run.id
                )
                logger.debug("Run status", status=run.status, run_id=run.id)

            logger.info("Run completed", status=run.status, run_id=run.id)

            if run.status == "completed":
                # Get response
                messages = self.client.beta.threads.messages.list(
                    thread_id=thread.id, order="desc", limit=1
                )

                assistant_message = messages.data[0]
                response_text = ""
                sources = []

                for content in assistant_message.content:
                    if content.type == "text":
                        response_text = content.text.value

                        # Extract sources
                        if hasattr(content.text, "annotations"):
                            logger.info(
                                "Found annotations", count=len(content.text.annotations)
                            )
                            for annotation in content.text.annotations:
                                if annotation.type == "file_citation":
                                    try:
                                        # Get file details
                                        cited_file = self.client.files.retrieve(
                                            annotation.file_citation.file_id
                                        )
                                        sources.append(
                                            {
                                                "file_id": annotation.file_citation.file_id,
                                                "file_name": cited_file.filename,
                                                "quote": getattr(
                                                    annotation.file_citation,
                                                    "quote",
                                                    None,
                                                ),
                                            }
                                        )
                                        logger.info(
                                            "Added source",
                                            file_id=annotation.file_citation.file_id,
                                            filename=cited_file.filename,
                                        )
                                    except Exception as e:
                                        logger.error(
                                            "Error retrieving file details",
                                            file_id=annotation.file_citation.file_id,
                                            error=str(e),
                                        )
                                        sources.append(
                                            {
                                                "file_id": annotation.file_citation.file_id,
                                                "quote": getattr(
                                                    annotation.file_citation,
                                                    "quote",
                                                    None,
                                                ),
                                            }
                                        )
                        else:
                            logger.info("No annotations found in response")

                logger.info(
                    "Assistant response completed",
                    response_length=len(response_text),
                    sources_count=len(sources),
                )

                return {
                    "response": response_text,
                    "sources": sources,
                    "thread_id": thread.id,
                    "api_used": "assistants",
                    "success": True,
                }
            logger.error("Assistant run failed", status=run.status, run_id=run.id)
            raise Exception(f"Assistant run failed: {run.status}")

        except Exception as e:
            logger.error("Error processing with assistant", error=str(e))
            raise

    def _build_system_prompt(self, chatbot_config: dict) -> str:
        """Build system prompt for the chatbot."""
        return f"""You are {chatbot_config['name']}, a helpful AI assistant powered by Tuel AI.

CORE RESPONSIBILITIES:
- Provide accurate information based on the provided documents
- Always cite specific sources when referencing documents
- Maintain a {chatbot_config.get('tone', 'professional')} tone
- Response length should be {chatbot_config.get('response_length', 'moderate')}

CITATION REQUIREMENTS:
- Use {chatbot_config.get('citation_style', 'APA')} format for citations
- Reference sources by their [Source X] number
- Include relevant quotes when appropriate

COURSE CONTEXT:
{chatbot_config.get('custom_instructions', '')}"""

    def process_with_responses_api_streaming(
        self,
        input_text: str,
        chatbot_config: dict,
        vector_store_ids: list[str] | None = None,
        enable_web_search: bool = False,
        web_search_provider: str = "openai",
    ):
        """Process user input using the Responses API with true streaming support.

        This method implements proper Responses API streaming as documented in OpenAI's
        streaming guide, handling semantic events for text and function calls.
        """
        try:
            # Build the input message
            input_messages = [
                {
                    "role": "system",
                    "content": self._build_system_prompt(chatbot_config),
                },
                {"role": "user", "content": input_text},
            ]

            # Build tools configuration
            tools = []
            tool_choice = "auto"

            # Add file search tool if vector stores provided
            if vector_store_ids:
                tools.append(
                    {
                        "type": "file_search",
                        "vector_store_ids": vector_store_ids,  # Responses API expects this at root level
                    }
                )

            # Add web search tool if enabled
            if enable_web_search:
                if web_search_provider == "openai":
                    tools.append({"type": "web_search"})
                    # Force web search tool when enabled
                    tool_choice = "required"
                elif web_search_provider == "firecrawl":
                    # For Firecrawl, we need to use the non-streaming approach
                    # since function tools aren't supported in streaming yet
                    logger.warning(
                        "Firecrawl web search not supported in streaming mode, falling back to non-streaming"
                    )
                    raise Exception("Firecrawl requires non-streaming mode")

            logger.info(
                "Streaming request configuration",
                tools_count=len(tools),
                tool_choice=tool_choice,
                has_vector_stores=bool(vector_store_ids),
            )

            # Create streaming response
            model = chatbot_config.get("model", settings.OPENAI_MODEL)
            request_params = {
                "model": model,
                "input": input_messages,
                "tools": tools if tools else None,
                "tool_choice": tool_choice if tools else None,
                "stream": True,  # Enable streaming
            }

            # Add temperature only if supported by the model
            if _model_supports_temperature(model):
                request_params["temperature"] = chatbot_config.get("temperature", 0.7)
                logger.debug(
                    "Added temperature parameter for streaming",
                    temperature=request_params["temperature"],
                )
            else:
                logger.warning(
                    "Temperature parameter not supported by model in streaming mode",
                    model=model,
                )

            stream = self.client.responses.create(**request_params)

            # Process streaming events
            response_text = ""
            sources = []
            function_calls = {}

            for event in stream:
                event_type = getattr(event, "type", None)

                # Handle annotation events for source extraction
                if event_type and "annotation" in event_type:
                    annotation = getattr(event, "annotation", None)
                    if annotation:
                        self._process_annotation_for_sources(annotation, sources)

                if event_type == "response.created":
                    logger.info(
                        "Stream created",
                        response_id=getattr(event, "response_id", None),
                    )
                    yield {
                        "type": "stream_start",
                        "response_id": getattr(event, "response_id", None),
                    }

                elif event_type == "response.output_text.delta":
                    # Text content streaming
                    delta = getattr(event, "delta", "")
                    if delta:
                        response_text += delta
                        yield {"type": "content", "content": delta}

                elif event_type == "response.output_item.added":
                    # Function call started
                    item = getattr(event, "item", None)
                    if item and hasattr(item, "type") and item.type == "function_call":
                        func_id = getattr(item, "id", None)
                        if func_id:
                            function_calls[func_id] = {
                                "name": getattr(item, "name", ""),
                                "arguments": "",
                                "id": func_id,
                            }
                            logger.info(
                                "Function call started",
                                name=getattr(item, "name", ""),
                                func_id=func_id,
                            )

                elif event_type == "response.function_call_arguments.delta":
                    # Function arguments streaming
                    item_id = getattr(event, "item_id", None)
                    delta = getattr(event, "delta", "")
                    if item_id in function_calls:
                        function_calls[item_id]["arguments"] += delta

                elif event_type == "response.function_call_arguments.done":
                    # Function call arguments complete
                    item_id = getattr(event, "item_id", None)
                    arguments = getattr(event, "arguments", "")
                    if item_id in function_calls:
                        function_calls[item_id]["arguments"] = arguments
                        func_call = function_calls[item_id]
                        logger.info(
                            "Function call completed",
                            name=func_call["name"],
                            arguments=arguments[:100],
                        )

                elif event_type == "response.output_text_annotation.added":
                    # Handle annotations (citations/sources)
                    annotation = getattr(event, "annotation", None)
                    if annotation:
                        self._process_annotation_for_sources(annotation, sources)
                        logger.info(
                            "Processing annotation",
                            annotation_type=getattr(annotation, "type", "unknown"),
                        )

                elif event_type == "response.completed":
                    logger.info("Stream completed successfully")

                    # If no sources found from annotations, try parsing from response text
                    if not sources and response_text:
                        extracted_sources = self._extract_sources_from_text(
                            response_text
                        )
                        sources = extracted_sources
                        logger.info(
                            "Extracted sources from response text",
                            sources_found=len(sources),
                        )

                    yield {
                        "type": "stream_end",
                        "response": response_text,
                        "sources": sources,
                    }
                    break

                elif event_type == "error":
                    error_msg = getattr(event, "error", {}).get(
                        "message", "Unknown error"
                    )
                    logger.error("Streaming error", error=error_msg)
                    yield {"type": "error", "error": error_msg}
                    break

            logger.info(
                "Responses API streaming completed",
                response_length=len(response_text),
                sources_count=len(sources),
            )

            return {
                "success": True,
                "output_text": response_text,
                "sources": sources,
                "api_used": "responses_streaming",
            }

        except Exception as e:
            logger.error("Error in Responses API streaming", error=str(e))
            raise

    def _extract_sources_from_text(self, text: str) -> list[dict]:
        """Extract web search sources from OpenAI citation format in response text."""
        import re

        sources = []

        try:
            # Pattern to match OpenAI web search citations: [domain.com](url?utm_source=openai)
            citation_pattern = r"\[([^\]]+)\]\(([^)]*utm_source=openai[^)]*)\)"
            matches = re.findall(citation_pattern, text)

            seen_urls = set()
            for title, url in matches:
                if url not in seen_urls:
                    sources.append(
                        {
                            "type": "web_search",
                            "title": title,
                            "url": url,
                            "snippet": f"Web search result from {title}",
                        }
                    )
                    seen_urls.add(url)

            logger.info(f"Extracted {len(sources)} sources from text citations")
            return sources

        except Exception as e:
            logger.error("Error extracting sources from text", error=str(e))
            return []

    def _process_annotation_for_sources(self, annotation, sources: list):
        """Process annotation and extract source information."""
        try:
            annotation_type = getattr(annotation, "type", None)

            # Handle web search (URL) citations
            if annotation_type == "url_citation":
                url = getattr(annotation, "url", "")
                title = getattr(annotation, "title", "Web Search Result")
                start_index = getattr(annotation, "start_index", 0)
                end_index = getattr(annotation, "end_index", 0)

                source = {
                    "type": "web_search",
                    "title": title,
                    "url": url,
                    "snippet": f"Citation from position {start_index}-{end_index}",
                }
                sources.append(source)

            # Handle file citations
            elif annotation_type == "file_citation" or hasattr(
                annotation, "file_citation"
            ):
                file_citation = getattr(annotation, "file_citation", annotation)
                if file_citation:
                    file_id = getattr(file_citation, "file_id", None)
                    if file_id:
                        try:
                            # Try to get file details
                            cited_file = self.client.files.retrieve(file_id)
                            sources.append(
                                {
                                    "type": "file_citation",
                                    "file_id": file_id,
                                    "file_name": cited_file.filename,
                                    "quote": getattr(file_citation, "quote", None),
                                }
                            )
                        except Exception as e:
                            logger.error(
                                "Error retrieving file details",
                                file_id=file_id,
                                error=str(e),
                            )
                            sources.append(
                                {
                                    "type": "file_citation",
                                    "file_id": file_id,
                                    "quote": getattr(file_citation, "quote", None),
                                }
                            )

        except Exception as e:
            logger.error("Error processing annotation", error=str(e))
