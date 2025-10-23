import { expect, test } from "@playwright/test";

const API_BASE = process.env.E2E_API_BASE || "http://localhost:8001/api/v1";

const shouldSkip = !process.env.E2E_BASE_URL;

const sessionPayload = {
  user: {
    email: "instructor@tuel.ai",
    name: "Instructor",
  },
  backendToken: "test-backend-token",
  tokenType: "bearer",
};

async function mockCommonRoutes(
  page: import("@playwright/test").Page,
  chatbotId: string,
  chatbotPayload: unknown,
  historyPayload: unknown,
) {
  await page.route("**/api/auth/csrf**", (route: import("@playwright/test").Route) =>
    route.fulfill({
      status: 200,
      body: JSON.stringify({ csrfToken: "test" }),
    }),
  );
  await page.route("**/api/auth/session**", (route: import("@playwright/test").Route) =>
    route.fulfill({ status: 200, body: JSON.stringify(sessionPayload) }),
  );
  await page.route(`${API_BASE}/chatbots/${chatbotId}`, (route: import("@playwright/test").Route) =>
    route.fulfill({ status: 200, body: JSON.stringify(chatbotPayload) }),
  );
  await page.route(
    `${API_BASE}/chat/${chatbotId}/history**`,
    (route: import("@playwright/test").Route) =>
      route.fulfill({ status: 200, body: JSON.stringify(historyPayload) }),
  );
}

test.describe("Chat provider UI", () => {
  test.skip(shouldSkip, "E2E_BASE_URL not set; skipping E2E tests");

  const baseHistory = {
    conversation_id: null,
    session_id: "session-1",
    messages: [],
    started_at: null,
    message_count: 0,
  };

  test("displays OpenRouter provider badge and crawling indicator", async ({ page }) => {
    const chatbotId = "openrouter-1";
    const chatbotPayload = {
      id: chatbotId,
      name: "Admissions Assistant",
      instructor_email: "instructor@tuel.ai",
      tone: "professional",
      temperature: 0.7,
      max_tokens: 500,
      citation_style: "APA",
      custom_instructions: null,
      enable_web_search: true,
      web_search_provider: "firecrawl",
      enable_code_interpreter: false,
      ai_provider: "openrouter",
      model: null,
      is_published: true,
      published_at: new Date().toISOString(),
      vector_store_id: "vs_123",
      assistant_id: "asst_123",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      conversationCount: 0,
    };

    await mockCommonRoutes(page, chatbotId, chatbotPayload, baseHistory);

    await page.goto(`/chat/${chatbotId}`);

    await expect(page.getByText("OpenRouter", { exact: true })).toBeVisible();
    await expect(page.getByText("router-default", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Edit Provider" })).toBeVisible();
    await expect(page.getByText("Crawling…", { exact: true })).toBeVisible();
  });

  test("displays OpenAI badge and searching indicator", async ({ page }) => {
    const chatbotId = "openai-1";
    const chatbotPayload = {
      id: chatbotId,
      name: "Orientation Guide",
      instructor_email: "instructor@tuel.ai",
      tone: "friendly",
      temperature: 0.6,
      max_tokens: 400,
      citation_style: "APA",
      custom_instructions: null,
      enable_web_search: true,
      web_search_provider: "openai",
      enable_code_interpreter: true,
      ai_provider: "openai",
      model: "gpt-5-mini",
      is_published: true,
      published_at: new Date().toISOString(),
      vector_store_id: "vs_456",
      assistant_id: "asst_456",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      conversationCount: 3,
    };

    await mockCommonRoutes(page, chatbotId, chatbotPayload, baseHistory);

    await page.goto(`/chat/${chatbotId}`);

    await expect(page.getByText("OpenAI", { exact: true })).toBeVisible();
    await expect(page.getByText("gpt-5-mini", { exact: true })).toBeVisible();
    await expect(page.getByText("Searching…", { exact: true })).toBeVisible();
  });
});
