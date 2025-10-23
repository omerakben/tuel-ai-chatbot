"""Firecrawl Service - Web scraping and crawling integration.

This service provides web scraping and crawling capabilities using Firecrawl API.
Used when chatbot has web_search_provider set to 'firecrawl'.
"""

from typing import Any

import structlog

from app.core.config import settings


logger = structlog.get_logger()

try:
    from firecrawl import Firecrawl

    FIRECRAWL_AVAILABLE = True
except ImportError:
    FIRECRAWL_AVAILABLE = False
    logger.warning(
        "Firecrawl library not installed. Install with: pip install firecrawl-py"
    )


class FirecrawlService:
    """Service for web scraping and crawling using Firecrawl API."""

    def __init__(self):
        if not FIRECRAWL_AVAILABLE:
            raise ImportError(
                "Firecrawl library not available. Install with: pip install firecrawl-py"
            )

        if not settings.FIRECRAWL_API_KEY:
            raise ValueError("FIRECRAWL_API_KEY not configured in environment")

        self.app = Firecrawl(api_key=settings.FIRECRAWL_API_KEY)

    async def scrape_url(self, url: str, include_links: bool = False) -> dict[str, Any]:
        """Scrape a single URL and return the content.

        Args:
            url: URL to scrape
            include_links: Whether to include links in the response

        Returns:
            Dict containing scraped content and metadata
        """
        try:
            logger.info("Scraping URL with Firecrawl", url=url)

            # Use Firecrawl v2 API with formats parameter
            formats = ["markdown"]
            if include_links:
                formats.append("links")

            scrape_result = self.app.scrape(url, formats=formats)

            # Handle the v2 response structure
            if hasattr(scrape_result, "markdown") and scrape_result.markdown:
                metadata = getattr(scrape_result, "metadata", {}) or {}

                return {
                    "success": True,
                    "content": scrape_result.markdown,
                    "title": (
                        metadata.get("title", "")
                        if isinstance(metadata, dict)
                        else getattr(metadata, "title", "")
                    ),
                    "description": (
                        metadata.get("description", "")
                        if isinstance(metadata, dict)
                        else getattr(metadata, "description", "")
                    ),
                    "url": url,
                    "source": "firecrawl",
                }
            error_msg = "Failed to scrape URL - no markdown content returned"
            logger.error("Firecrawl scraping failed", url=url, error=error_msg)
            return {"success": False, "error": error_msg, "url": url}

        except Exception as e:
            logger.error("Error scraping URL with Firecrawl", url=url, error=str(e))
            return {"success": False, "error": str(e), "url": url}

    async def search_web(self, query: str, limit: int = 5) -> dict[str, Any]:
        """Search the web and return results with scraped content.

        Args:
            query: Search query
            limit: Maximum number of results to return

        Returns:
            Dict containing search results with scraped content
        """
        try:
            logger.info("Searching web with Firecrawl", query=query, limit=limit)

            # Use Firecrawl v2 API with options parameter
            search_result = self.app.search(query, options={"limit": limit})

            # Handle the v2 response structure - search returns a list directly
            if search_result and isinstance(search_result, list):
                formatted_results = []
                for result in search_result:
                    # Handle the v2 response structure
                    metadata = getattr(result, "metadata", {}) or {}
                    formatted_results.append(
                        {
                            "title": (
                                metadata.get("title", "")
                                if isinstance(metadata, dict)
                                else getattr(metadata, "title", "")
                            ),
                            "url": getattr(result, "url", "")
                            or metadata.get("sourceURL", ""),
                            "content": getattr(result, "markdown", "")
                            or getattr(result, "content", ""),
                            "description": (
                                metadata.get("description", "")
                                if isinstance(metadata, dict)
                                else getattr(metadata, "description", "")
                            ),
                            "source": "firecrawl",
                        }
                    )

                return {
                    "success": True,
                    "results": formatted_results,
                    "query": query,
                    "total_results": len(formatted_results),
                    "source": "firecrawl",
                }
            error_msg = "No results found"
            logger.error("Firecrawl search failed", query=query, error=error_msg)
            return {"success": False, "error": error_msg, "query": query}

        except Exception as e:
            logger.error(
                "Error searching web with Firecrawl", query=query, error=str(e)
            )
            return {"success": False, "error": str(e), "query": query}

    async def crawl_website(
        self, url: str, max_pages: int = 10, include_paths: list[str] | None = None
    ) -> dict[str, Any]:
        """Crawl a website and return all pages' content.

        Args:
            url: Base URL to crawl
            max_pages: Maximum number of pages to crawl
            include_paths: Specific paths to include in crawling

        Returns:
            Dict containing crawled pages and metadata
        """
        try:
            logger.info("Crawling website with Firecrawl", url=url, max_pages=max_pages)

            # Use Firecrawl v2 API with structured parameters
            crawl_options = {}
            if include_paths:
                crawl_options["includePaths"] = include_paths

            scrape_options = {"formats": ["markdown"]}

            crawl_result = self.app.crawl(
                url,
                limit=max_pages,
                crawl_options=crawl_options if crawl_options else None,
                scrape_options=scrape_options,
            )

            # Handle the v2 response structure - crawl returns a list directly
            if crawl_result and isinstance(crawl_result, list):
                pages = []
                for page in crawl_result:
                    metadata = getattr(page, "metadata", {}) or {}
                    pages.append(
                        {
                            "url": getattr(page, "url", "")
                            or metadata.get("sourceURL", ""),
                            "title": (
                                metadata.get("title", "")
                                if isinstance(metadata, dict)
                                else getattr(metadata, "title", "")
                            ),
                            "content": getattr(page, "markdown", "")
                            or getattr(page, "content", ""),
                            "description": (
                                metadata.get("description", "")
                                if isinstance(metadata, dict)
                                else getattr(metadata, "description", "")
                            ),
                            "source": "firecrawl",
                        }
                    )

                return {
                    "success": True,
                    "pages": pages,
                    "total_pages": len(pages),
                    "base_url": url,
                    "source": "firecrawl",
                }
            error_msg = "Failed to crawl website"
            logger.error("Firecrawl crawling failed", url=url, error=error_msg)
            return {"success": False, "error": error_msg, "url": url}

        except Exception as e:
            logger.error("Error crawling website with Firecrawl", url=url, error=str(e))
            return {"success": False, "error": str(e), "url": url}


# Global instance
_firecrawl_service = None


def get_firecrawl_service() -> FirecrawlService | None:
    """Get the global Firecrawl service instance."""
    global _firecrawl_service

    if not FIRECRAWL_AVAILABLE:
        return None

    if not settings.FIRECRAWL_API_KEY:
        return None

    if _firecrawl_service is None:
        try:
            _firecrawl_service = FirecrawlService()
        except Exception as e:
            logger.error("Failed to initialize Firecrawl service", error=str(e))
            return None

    return _firecrawl_service
