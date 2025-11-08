# Production Readiness TODO

**Last Analysis:** November 7, 2025
**Current Status:** ⚠️ NOT READY FOR PRODUCTION - Critical security and scalability issues identified
**Target:** Complete Priority 1 items before production deployment

---

## 📊 Overview

- **Total Issues:** 31 identified
- **Critical (P1):** 9 items - MUST FIX before production
- **High (P2):** 7 items - Fix before scaling to 100+ users
- **Medium (P3):** 10 items - Improve maintainability
- **Low (P4):** 5 items - Future enhancements

**Test Coverage:** ~20% (Target: 70%+)
**Estimated Effort:** 6-8 weeks for production readiness

---

## 🚨 Priority 1: Critical (Security/Data Loss)

**Timeline:** Complete before ANY production deployment
**Risk:** Data breach, system compromise, data loss

### Security: Authentication & Secrets

- [ ] **Enforce strong SECRET_KEY in production**
  - File: `chatbot-backend/app/core/config.py`
  - Issue: Allows weak default `"your-secret-key-here-change-in-production"`
  - Fix: Add startup validation rejecting defaults and keys <32 chars
  - Risk: Token forgery, session hijacking

  ```python
  # Add to Settings.__post_init__()
  if is_production and (not self.SECRET_KEY or self.SECRET_KEY == "your-secret-key-here"):
      raise ValueError("SECRET_KEY must be set in production")
  if is_production and len(self.SECRET_KEY) < 32:
      raise ValueError("SECRET_KEY must be at least 32 characters")
  ```

- [ ] **Remove AUTH secret fallback**
  - File: `chatbot-backend/app/core/auth.py` (lines 19-21)
  - Issue: Falls back to `"your-secret-key-here-change-in-production"` if settings missing
  - Fix: Remove fallback entirely - fail fast if missing
  - Risk: Silent use of known weak key

  ```python
  # Replace with:
  SECRET_KEY = settings.SECRET_KEY
  if not SECRET_KEY:
      raise RuntimeError("SECRET_KEY environment variable required")
  ```

- [ ] **Reject default ADMIN_PASSWORD**
  - File: `chatbot-backend/app/core/config.py` (line 99-100)
  - Issue: Default password `"changeme"` allowed in production
  - Fix: Add validation check in `__post_init__()`
  - Risk: Trivial admin account compromise

  ```python
  if is_production and self.ADMIN_PASSWORD == "changeme":
      raise ValueError("ADMIN_PASSWORD must be changed in production")
  ```

- [ ] **Validate ENCRYPTION_KEY presence**
  - File: `chatbot-backend/app/core/config.py`
  - Issue: User API keys may be stored unencrypted if key missing
  - Fix: Add production validation
  - Risk: API keys exposed in database

  ```python
  if is_production and not self.ENCRYPTION_KEY:
      raise ValueError("ENCRYPTION_KEY required in production")
  ```

### Security: Input Validation

- [ ] **Add request body size limits**
  - File: `chatbot-backend/app/main.py`
  - Issue: No global limit on request body size
  - Fix: Add middleware limiting to 10MB
  - Risk: DoS via large payloads

  ```python
  from fastapi.middleware.trustedhost import TrustedHostMiddleware
  app.add_middleware(
      LimitUploadSize,
      max_upload_size=10 * 1024 * 1024  # 10MB
  )
  ```

- [ ] **Sanitize URLs for web crawling**
  - File: `chatbot-backend/app/api/v1/chatbots.py`
  - Issue: No validation before passing URLs to Firecrawl
  - Fix: Block internal IPs, localhost, metadata endpoints
  - Risk: SSRF vulnerability (Server-Side Request Forgery)

  ```python
  BLOCKED_HOSTS = {"localhost", "127.0.0.1", "0.0.0.0", "169.254.169.254"}

  def validate_url(url: str):
      parsed = urlparse(url)
      if parsed.hostname in BLOCKED_HOSTS:
          raise ValueError("Internal URLs not allowed")
      if parsed.scheme not in ("http", "https"):
          raise ValueError("Only HTTP/HTTPS allowed")
  ```

- [ ] **Restrict CORS methods/headers**
  - File: `chatbot-backend/app/main.py` (lines 122-127)
  - Issue: `allow_methods=["*"]` and `allow_headers=["*"]` too permissive
  - Fix: Whitelist specific methods and headers
  - Risk: Unauthorized cross-origin requests

  ```python
  allow_methods=["GET", "POST", "PUT", "DELETE"],
  allow_headers=["Content-Type", "Authorization", "X-Session-ID"],
  ```

### Database & Infrastructure

- [ ] **Mandate PostgreSQL in production**
  - File: `chatbot-backend/app/core/config.py` (line 80)
  - Issue: Defaults to SQLite which has concurrency/scaling limits
  - Fix: Add startup check rejecting SQLite in production
  - Risk: Data corruption, poor performance, file locking

  ```python
  if is_production and not self.DATABASE_URL.startswith("postgresql://"):
      raise ValueError("PostgreSQL required in production (not SQLite)")
  ```

- [ ] **Add per-user file upload quota**
  - File: `chatbot-backend/app/api/v1/files.py`
  - Issue: 10MB per file but no per-user total limit
  - Fix: Track total storage per user, enforce quota
  - Risk: Storage exhaustion attack

---

## ⚡ Priority 2: High (Performance/Stability)

**Timeline:** Complete before scaling to 100+ concurrent users
**Risk:** Service degradation, timeouts, inconsistent state

### Caching & State Management

- [ ] **Migrate to Redis distributed cache**
  - File: `chatbot-backend/app/core/chatbot_cache.py`
  - Issue: In-memory dict cache not shared across instances
  - Fix: Implement Redis-backed cache with same interface
  - Impact: Cache misses, inconsistent state in multi-instance deployments

  ```python
  import redis.asyncio as redis

  cache_client = redis.from_url(settings.REDIS_URL, decode_responses=True)

  async def get_chatbot_cached(db: Session, chatbot_id: str):
      key = f"chatbot:{chatbot_id}"
      cached = await cache_client.get(key)
      if cached:
          return json.loads(cached)
      # ... fetch from DB and cache
  ```

- [ ] **Migrate agent storage to Redis**
  - File: `chatbot-backend/app/api/v1/chatbots.py` (line 24)
  - Issue: In-memory dict loses state on restart
  - Fix: Use Redis hash structure for agent storage
  - Impact: Lost agent state on deployment/restart

### API Performance

- [ ] **Add pagination to message history**
  - File: `chatbot-backend/app/api/v1/chat.py`
  - File: `chatbot-frontend/src/hooks/use-chat.ts` (lines 73-105)
  - Issue: Loads entire conversation history without limit
  - Fix: Implement cursor-based pagination (50 messages per page)
  - Impact: Memory exhaustion with long conversations (1000+ messages)

  ```python
  @router.get("/{chatbot_id}/history")
  async def get_history(
      cursor: str | None = None,
      limit: int = Query(50, le=100),
  ):
      query = query.order_by(Message.created_at.desc())
      if cursor:
          query = query.filter(Message.id < cursor)
      messages = query.limit(limit).all()
      next_cursor = messages[-1].id if len(messages) == limit else None
      return {"messages": messages, "next_cursor": next_cursor}
  ```

- [ ] **Optimize chatbot listing with eager loading**
  - File: `chatbot-backend/app/api/v1/chatbots.py` (line 128)
  - Issue: N+1 queries when accessing relationships
  - Fix: Use `joinedload()` for files/urls relationships
  - Impact: Multiple DB queries per chatbot in list

  ```python
  from sqlalchemy.orm import joinedload

  chatbots = db.query(Chatbot)\
      .options(joinedload(Chatbot.files))\
      .options(joinedload(Chatbot.urls))\
      .offset(skip).limit(limit).all()
  ```

### Resilience & Reliability

- [ ] **Implement circuit breaker for OpenAI**
  - File: `chatbot-backend/app/services/openai_service.py`
  - Issue: No circuit breaker - all requests wait for timeout if provider down
  - Fix: Add PyBreaker circuit breaker pattern
  - Impact: Cascading failures, resource exhaustion

  ```python
  from pybreaker import CircuitBreaker

  openai_breaker = CircuitBreaker(
      fail_max=5,
      timeout_duration=60,
      expected_exception=(OpenAIError, APITimeoutError)
  )

  @openai_breaker
  async def call_openai_api(...):
      return await openai_client.chat.completions.create(...)
  ```

- [ ] **Add background job queue (Celery)**
  - Files: `chatbot-backend/app/services/openai_service.py`, `app/api/v1/files.py`
  - Issue: File uploads and vector store operations block HTTP requests
  - Fix: Implement Celery with Redis broker for async processing
  - Impact: Request timeouts on large file uploads (5MB+)

  ```python
  # New: app/tasks/vector_store.py
  from celery import Celery

  celery_app = Celery('tasks', broker=settings.REDIS_URL)

  @celery_app.task(bind=True, max_retries=3)
  def upload_files_async(self, chatbot_id, file_paths):
      try:
          openai_service.upload_files_to_vector_store(...)
      except Exception as exc:
          raise self.retry(exc=exc, countdown=60)
  ```

- [ ] **Add health check for dependencies**
  - File: `chatbot-backend/app/main.py` (line 148)
  - Issue: Health check only returns static response
  - Fix: Check database, Redis, OpenAI connectivity
  - Impact: Deploy unhealthy instances without detection

  ```python
  @app.get("/health")
  async def health_check(db: Session = Depends(get_db)):
      checks = {
          "database": await check_db_connection(db),
          "redis": await check_redis_connection(),
          "openai": await check_openai_api(),
      }
      all_healthy = all(checks.values())
      status_code = 200 if all_healthy else 503
      return JSONResponse(status_code=status_code, content=checks)
  ```

### Security (Additional)

- [ ] **Move share tokens to headers only**
  - File: `chatbot-frontend/src/lib/api.ts` (line 94)
  - Issue: Tokens in URL query params leak to logs/history
  - Fix: Use `X-Share-Token` header exclusively
  - Impact: Token exposure in server logs, browser history

---

## 🔧 Priority 3: Medium (Maintainability)

**Timeline:** Next 2-3 sprints
**Risk:** Technical debt, difficult debugging, slow development

### Code Quality

- [ ] **Replace generic exception handling**
  - Files: 20+ locations with `except Exception`
  - Issue: Loses error context, makes debugging difficult
  - Fix: Define specific exception hierarchy, catch specifically
  - Impact: Lost debugging information, poor error messages

  ```python
  # Define specific exceptions
  class ChatbotException(Exception): pass
  class ProviderError(ChatbotException): pass
  class RateLimitError(ChatbotException): pass

  # Use specific handling
  try:
      result = await provider.generate(...)
  except OpenAIError as exc:
      logger.exception("OpenAI error", chatbot_id=id)
      raise HTTPException(status_code=502, detail="OpenAI unavailable")
  except RateLimitError as exc:
      raise HTTPException(status_code=429, detail="Rate limit exceeded")
  ```

- [ ] **Extract repository layer**
  - File: `chatbot-backend/app/api/v1/chatbots.py`
  - Issue: Database queries mixed with HTTP handling
  - Fix: Create repository pattern for data access
  - Impact: Hard to test, poor separation of concerns

  ```python
  # New: app/repositories/chatbot_repository.py
  class ChatbotRepository:
      def __init__(self, db: Session):
          self.db = db

      def get_by_id(self, chatbot_id: str) -> Chatbot | None:
          return self.db.query(Chatbot).filter(Chatbot.id == chatbot_id).first()
  ```

- [ ] **Extract service layer**
  - File: `chatbot-backend/app/api/v1/chatbots.py`
  - Issue: Business logic in API route handlers
  - Fix: Create service classes for business operations
  - Impact: Hard to reuse logic, difficult testing

  ```python
  # New: app/services/chatbot_service.py
  class ChatbotService:
      def publish_chatbot(self, chatbot_id: str, instructor_email: str) -> Chatbot:
          chatbot = self.repo.get_by_id(chatbot_id)
          if chatbot.instructor_email != instructor_email:
              raise PermissionError()
          chatbot.is_published = True
          return self.repo.save(chatbot)
  ```

- [ ] **Standardize error response format**
  - Files: All API endpoints
  - Issue: Inconsistent error formats across endpoints
  - Fix: Create `ErrorResponse` model, add exception handler
  - Impact: Poor API client experience

  ```python
  class ErrorResponse(BaseModel):
      error: str
      detail: str
      timestamp: datetime
      request_id: str

  @app.exception_handler(ChatbotException)
  async def chatbot_exception_handler(request, exc):
      return JSONResponse(
          status_code=exc.status_code,
          content=ErrorResponse(...).model_dump()
      )
  ```

### Testing

- [ ] **Add authentication flow tests**
  - New file: `chatbot-backend/tests/test_auth_security.py`
  - Coverage: OAuth flow, JWT validation, share token access
  - Current: No auth tests exist

  ```python
  def test_weak_secret_key_rejected_in_production():
      with patch.dict(os.environ, {"ENVIRONMENT": "production", "SECRET_KEY": "short"}):
          with pytest.raises(ValueError):
              Settings().__post_init__()
  ```

- [ ] **Add integration tests for chat flow**
  - New file: `chatbot-backend/tests/integration/test_chat_flow.py`
  - Coverage: Message → Provider → Response streaming
  - Current: No integration tests

- [ ] **Add file upload tests**
  - New file: `chatbot-backend/tests/test_file_operations.py`
  - Coverage: Upload → Vector store → Search
  - Current: No file handling tests

- [ ] **Increase test coverage to 70%+**
  - Current: ~20% estimated
  - Target: 70% line coverage minimum
  - Focus: Core business logic, auth, AI provider routing

### Frontend Improvements

- [ ] **Remove localStorage for sensitive data**
  - File: `chatbot-frontend/src/lib/api.ts`, `src/hooks/use-chat.ts`
  - Issue: Session tokens in localStorage vulnerable to XSS
  - Fix: Use httpOnly cookies exclusively
  - Impact: XSS could steal tokens

- [ ] **Add Content Security Policy**
  - File: `chatbot-frontend/next.config.ts`
  - Issue: No CSP headers to prevent XSS
  - Fix: Add strict CSP via Next.js headers
  - Impact: XSS vulnerability if scripts injected

  ```typescript
  async headers() {
    return [{
      source: '/(.*)',
      headers: [
        {
          key: 'Content-Security-Policy',
          value: "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline';"
        }
      ]
    }]
  }
  ```

### Dependency Management

- [ ] **Fix axios version**
  - File: `chatbot-frontend/package.json`
  - Issue: Version `^1.11.0` likely typo (should be 1.7.x)
  - Fix: Update to correct latest version
  - Impact: May not install correctly

- [ ] **Migrate from python-jose to PyJWT**
  - File: `chatbot-backend/pyproject.toml` (line 23)
  - Issue: `python-jose` unmaintained since 2021
  - Fix: Migrate to actively maintained `PyJWT`
  - Impact: Security updates not available

- [ ] **Evaluate next-auth beta stability**
  - File: `chatbot-frontend/package.json`
  - Issue: Using beta version `^5.0.0-beta.29` in production
  - Fix: Monitor for stable release, plan migration
  - Impact: Breaking changes without notice

---

## 🎯 Priority 4: Low (Nice to Have)

**Timeline:** Future roadmap (6+ months)
**Risk:** Minor UX issues, code quality

### Frontend Enhancements

- [ ] **Add global state management**
  - Consider: Zustand or Redux Toolkit
  - Benefit: Eliminate prop drilling, better DevTools

- [ ] **Add Storybook for component documentation**
  - Benefit: Visual component testing, design system

### Backend Enhancements

- [ ] **Add API versioning strategy**
  - Implement: `/api/v2` path for breaking changes
  - Benefit: Backward compatibility for clients

- [ ] **Add distributed tracing correlation IDs**
  - Enhance OpenTelemetry with request correlation
  - Benefit: Better debugging across services

- [ ] **Add custom metrics dashboards**
  - Track: AI provider latency, token usage, error rates
  - Benefit: Proactive monitoring

---

## 📈 Testing Checklist

### Before Starting Development

- [ ] Run full test suite: `cd chatbot-backend && pytest -v`
- [ ] Check test coverage: `pytest --cov=app --cov-report=html`
- [ ] Run linting: `ruff check .`
- [ ] Run type checking: `mypy`
- [ ] Check for dead code: `cd chatbot-frontend && npm run dead-code`

### During Development

- [ ] Add tests for new features (TDD when possible)
- [ ] Maintain test coverage above 70%
- [ ] Run tests locally before committing

### Before Deployment

- [ ] All CI checks passing
- [ ] Manual smoke test on staging environment
- [ ] Load testing with 100+ concurrent users
- [ ] Security scan: `pip-audit` and dependency check
- [ ] Database migration dry-run on production snapshot

---

## 🚀 Deployment Readiness Gates

### Gate 1: Security Hardening (Required for ANY deployment)

- [ ] All Priority 1 security items completed
- [ ] Security audit passed
- [ ] Secrets rotation procedure documented
- [ ] Incident response plan created

### Gate 2: Stability (Required for >100 users)

- [ ] All Priority 2 performance items completed
- [ ] Load testing passed (100+ concurrent users)
- [ ] Circuit breakers tested under failure scenarios
- [ ] Monitoring and alerting configured

### Gate 3: Production Ready (Required for public launch)

- [ ] Test coverage >70%
- [ ] All Priority 3 maintainability items completed
- [ ] Documentation complete (API, deployment, runbooks)
- [ ] Disaster recovery tested

---

## 📝 Notes

### Estimated Timeline

- **Priority 1 (Critical):** 1-2 weeks (2 engineers)
- **Priority 2 (High):** 3-4 weeks (2 engineers)
- **Priority 3 (Medium):** 4-6 weeks (1-2 engineers)
- **Total to Production Ready:** 8-12 weeks

### Team Recommendations

- Assign security items to senior engineer
- Pair programming for repository/service layer refactor
- Dedicated QA for test coverage expansion
- DevOps support for Redis/PostgreSQL migration

### Risk Mitigation

- Feature flags for all major changes
- Canary deployments for new releases
- Automated rollback procedures
- Comprehensive logging for debugging

---

**Next Steps:**

1. Review this TODO with team
2. Prioritize based on business needs
3. Create sprint tasks from Priority 1 items
4. Set up production environment (PostgreSQL, Redis)
5. Begin security hardening immediately
