"use strict";

const assert = require("assert").strict;
const fs = require("fs");
const path = require("path");
const ts = require("typescript");

// Load the production TypeScript controller and API client directly without
// introducing a separate test runner or runtime dependency.
require.extensions[".ts"] = (module, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2019,
      esModuleInterop: true,
    },
  });
  module._compile(compiled.outputText, filename);
};

class TestHeaders {
  constructor(initial = {}) {
    this.values = new Map();
    if (initial && typeof initial.forEach === "function") {
      initial.forEach((value, key) => this.set(key, value));
    } else {
      Object.entries(initial).forEach(([key, value]) => this.set(key, value));
    }
  }

  set(name, value) {
    this.values.set(String(name).toLowerCase(), String(value));
  }

  get(name) {
    return this.values.get(String(name).toLowerCase()) || null;
  }

  forEach(callback, thisArg) {
    this.values.forEach((value, key) => callback.call(thisArg, value, key, this));
  }
}

function jsonResponse(payload, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return payload;
    },
  };
}

async function main() {
  global.Headers = TestHeaders;
  const requests = [];
  let operationReads = 0;
  let submittedAnswers = null;

  const pendingInteraction = {
    id: "interaction-invoice-key",
    operation_id: "operation-123",
    conversation_id: "conversation-123",
    contract_version: "1.0",
    title: "Invoice identifier required",
    message: "Please provide one invoice identifier to continue the investigation.",
    fields: [
      {
        name: "invoice_key",
        label: "Invoice identifier",
        description: "Enter one AP invoice number or identifier.",
        input_type: "text",
        required: true,
        max_length: 64,
        options: [],
      },
    ],
    status: "pending",
    created_at: "2026-12-07T14:31:06Z",
    expires_at: "2026-12-07T14:46:06Z",
  };

  const operationResponse = (status, interaction) => ({
    contract_version: "1.0",
    operation: {
      id: "operation-123",
      conversation_id: "conversation-123",
      message_id: "message-123",
      status,
      safe_error_code: null,
      created_at: "2026-12-07T14:31:05Z",
      updated_at: "2026-12-07T14:31:06Z",
    },
    assistant_message: null,
    pending_interaction: interaction,
    result_id: null,
  });

  global.fetch = async (url, init = {}) => {
    requests.push({ url: String(url), init });
    const method = (init.method || "GET").toUpperCase();

    if (method === "GET" && String(url).endsWith("/api/v1/operations/operation-123")) {
      operationReads += 1;
      return jsonResponse(
        operationReads === 1
          ? operationResponse("awaiting_input", pendingInteraction)
          : operationResponse("queued", null),
      );
    }

    if (
      method === "POST" &&
      String(url).endsWith(
        "/api/v1/operations/operation-123/interactions/interaction-invoice-key/responses",
      )
    ) {
      submittedAnswers = JSON.parse(init.body).answers;
      return jsonResponse({
        contract_version: "1.0",
        interaction: { ...pendingInteraction, status: "answered" },
        answer_message_id: "answer-message-123",
        operation_status: "queued",
        duplicate: false,
      }, 202);
    }

    throw new Error(`Unexpected test request: ${method} ${url}`);
  };

  const { ApiClient } = require("../src/components/content/erp/services/api-client.ts");
  const { ConversationController } = require("../src/components/content/erp/controller/conversation-controller.ts");
  const controller = new ConversationController(new ApiClient("http://localhost:8001", null));

  const state = await controller.poll("operation-123");
  assert.equal(state.operation.status, "awaiting_input");
  assert.equal(state.interaction.title, "Invoice identifier required");
  assert.equal(state.interaction.fields.length, 1);
  assert.equal(state.interaction.fields[0].name, "invoice_key");
  assert.equal(state.interaction.fields[0].input_type, "text");
  assert.equal(state.interaction.fields[0].required, true);
  assert.equal(state.interaction.fields[0].max_length, 64);

  const resumed = await controller.answer("operation-123", state.interaction.id, {
    invoice_key: "AP-PRICE-001",
  });
  assert.equal(resumed.status, "queued");
  assert.deepEqual(submittedAnswers, { invoice_key: "AP-PRICE-001" });
  assert.equal(requests.length, 3);
  assert.equal(requests[1].init.method, "POST");
  assert.equal(
    new TestHeaders(requests[1].init.headers).get("Idempotency-Key").startsWith("jet-"),
    true,
  );

  // Guard the actual JET renderer contract: text fields use a required input
  // whose maximum length comes from the backend-owned interaction descriptor.
  const componentPath = path.join(
    __dirname,
    "../src/components/content/index.tsx",
  );
  const componentSource = fs.readFileSync(componentPath, "utf8");
  assert.ok(
    /field\.input_type === "text" && <input[^>]*maxLength=\{field\.max_length\} required=\{field\.required\}/.test(componentSource),
    "JET should render the backend-defined required text field and max length",
  );

  // Rehydrate conversation state directly from the additive operations
  // collection. The controller must not issue per-message operation lookups.
  const conversationDetail = {
    contract_version: "1.0",
    conversation: {
      id: "conversation-123",
      title: "Persistent AP investigation",
      status: "active",
      created_at: "2026-12-07T14:30:00Z",
      updated_at: "2026-12-07T14:31:06Z",
    },
    messages: [{
      id: "message-123",
      conversation_id: "conversation-123",
      role: "user",
      content: "Help me investigate an AP invoice.",
      created_at: "2026-12-07T14:31:05Z",
      sequence: 1,
    }],
    operations: [{
      operation: {
        id: "operation-123",
        conversation_id: "conversation-123",
        message_id: "message-123",
        status: "awaiting_input",
        safe_error_code: null,
        created_at: "2026-12-07T14:31:05Z",
        updated_at: "2026-12-07T14:31:06Z",
      },
      assistant_message: null,
      pending_interaction: pendingInteraction,
      result_id: null,
    }],
  };
  let detailRequests = 0;
  global.fetch = async (url) => {
    detailRequests += 1;
    assert.ok(String(url).endsWith("/api/v1/conversations/conversation-123"));
    return jsonResponse(conversationDetail);
  };
  const restored = await controller.load("conversation-123");
  assert.equal(detailRequests, 1);
  assert.equal(restored.latestOperation.id, "operation-123");
  assert.equal(restored.latestOperation.status, "awaiting_input");
  assert.equal(restored.interaction.id, "interaction-invoice-key");
  assert.equal(restored.result, null);

  process.stdout.write("PASS: invoice identifier interaction and conversation rehydration lifecycle\\n");
}



async function testContinuationTransport() {
  const { ApiClient } = require("../src/components/content/erp/services/api-client.ts");
  const calls = [];
  global.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    return jsonResponse({
      contract_version: "1.0",
      message: { id: "msg-followup", conversation_id: "conv-1", role: "user", content: "Follow up", created_at: "2026-12-07T15:00:00Z", sequence: 4 },
      operation: { id: "op-followup", conversation_id: "conv-1", message_id: "msg-followup", status: "queued", safe_error_code: null, created_at: "2026-12-07T15:00:00Z", updated_at: "2026-12-07T15:00:00Z" },
      duplicate: false
    }, 202);
  };
  const api = new ApiClient("http://localhost:8000", null);
  await api.continueFromResult("op-source", "result-1", ["record-A", "record-B"], "Explain pending approval", "jet-test-key");
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/api\/v1\/operations\/op-source\/continuations$/);
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    result_id: "result-1",
    selected_record_ids: ["record-A", "record-B"],
    instruction: "Explain pending approval"
  });
  assert.equal(new TestHeaders(calls[0].init.headers).get("Idempotency-Key"), "jet-test-key");
  assert.equal(JSON.stringify(calls[0].init.body).includes("invoice_number"), false);
  assert.deepEqual(Object.keys(JSON.parse(calls[0].init.body)).sort(), ["instruction", "result_id", "selected_record_ids"]);
  assert.ok(!JSON.parse(calls[0].init.body).records, "Continuation must not send browser-owned record contents.");
}

async function testClientFactorySecurity() {
  const { createApiClient } = require("../src/components/content/erp/services/client-factory.ts");
  global.window = { ERP_AGENT_CONFIG: { apiBaseUrl: "http://127.0.0.1:8000", authMode: "none" } };
  assert.ok(createApiClient());
  global.window = { ERP_AGENT_CONFIG: { apiBaseUrl: "http://api.example.com", authMode: "none" } };
  assert.throws(() => createApiClient(), /loopback/);
  global.window = { ERP_AGENT_CONFIG: { apiBaseUrl: "https://user:pass@example.com", authMode: "required" }, ERP_AGENT_ACCESS_TOKEN_PROVIDER: { getAccessToken: async () => "token" } };
  assert.throws(() => createApiClient(), /credentials/);
  global.window = { ERP_AGENT_CONFIG: { apiBaseUrl: "https://api.example.com", authMode: "required" }, ERP_AGENT_ACCESS_TOKEN_PROVIDER: { getAccessToken: async () => "token" } };
  assert.ok(createApiClient());
}

async function testDynamicInputValidationGuards() {
  const componentPath = path.join(__dirname, "../src/components/content/index.tsx");
  const source = fs.readFileSync(componentPath, "utf8");
  assert.match(source, /field\.min_length != null && value\.length < field\.min_length/,
    "Text fields must enforce backend-provided minimum length");
  assert.match(source, /new RegExp\("\^\(\?:\" \+ field\.pattern \+ "\)\$"\)/,
    "Text fields must apply the backend-provided full-match pattern");
  assert.match(source, /field\.minimum_inclusive === false/,
    "Numeric fields must honor exclusive lower bounds");
  assert.match(source, /field\.maximum_inclusive === false/,
    "Numeric fields must honor exclusive upper bounds");
  assert.match(source, /field\.precision != null/,
    "Numeric fields must enforce declared decimal precision");
  assert.match(source, /field\.min_selections \?\? \(field\.required \? 1 : 0\)/,
    "Multi-select fields must enforce declared minimum selection count");
  assert.match(source, /field\.max_selections \?\? 100/,
    "Multi-select fields must enforce declared maximum selection count");
  assert.match(source, /field\.timezone_policy === "forbidden" \? raw : new Date\(raw\)\.toISOString\(\)/,
    "Datetime input must preserve the backend timezone policy");
  assert.match(source, /field\.default_value !== undefined && field\.default_value !== null/,
    "Confirmation fields must initialize explicit backend defaults");
  assert.match(source, /field\.integer_only && !Number\.isInteger\(value\)/);
  assert.match(source, /field\.allow_same_day_range === false \? value\.start_date >= value\.end_date : value\.start_date > value\.end_date/);
  assert.match(source, /field\.options\.some\(\(option\) => option\.value === value\)/);
  assert.match(source, /Select no more than 10 records/);
  assert.match(source, /operation\.status === "failed" \|\| operation\.status === "expired"/);
  assert.match(source, /client\.continueFromResult\(operation\.id,\s*result\.result_id,\s*selectedRecordIds,\s*continuationInstruction\.trim\(\)\)/);
  assert.match(source, /LOCAL MOCK API/);
  assert.match(source, /erp-operation-terminal/);
  assert.match(source, /authMode === "none"/);
  assert.match(source, /const \[continuationExpanded, setContinuationExpanded\] = useState\(false\)/,
    "Continuation controls must be collapsed by default");
  assert.match(source, /const \[technicalDetailsExpanded, setTechnicalDetailsExpanded\] = useState\(false\)/,
    "Technical details must be collapsed by default");
  assert.match(source, /continuationExpanded && <div class="erp-continuation-panel"/,
    "Continuation form must render only when explicitly expanded");
  assert.match(source, /technicalDetailsExpanded && <section class="erp-technical-details"/,
    "Technical details must render only when explicitly expanded");
  assert.match(source, /interaction && interaction\.status === "pending" && <InteractionRenderer/,
    "Clarification UI must appear only for a backend pending interaction");
  assert.match(source, /selectable=\{continuationExpanded\}/,
    "Record selection controls must stay hidden until continuation is requested");
  assert.match(source, /setContinuationExpanded\(false\);\s*setTechnicalDetailsExpanded\(false\);/,
    "Disclosure panels must reset when a different result is loaded");
  assert.match(source, /aria-expanded=\{continuationExpanded\}/);
  assert.match(source, /aria-expanded=\{technicalDetailsExpanded\}/);
  assert.match(source, /message\.id === latestAssistantMessageId && message\.role === "assistant" && result && normalizeMessageText\(displayMessageContent\(message\.content\)\) === normalizeMessageText\(result\.summary\)/,
    "An assistant message identical to the result summary must not be rendered twice");
  assert.match(source, /function normalizeMessageText\(content: string\): string/);
  assert.match(source, /erp-context-action-primary/,
    "Continue with records must have primary visual emphasis");
  assert.match(source, /erp-context-action-secondary/,
    "Technical details must have secondary visual emphasis");
  assert.match(source, /The backend revalidates selected records and reloads their details/,
    "Continuation copy must make backend revalidation explicit");
  assert.match(source, /messages\.filter\(\(message\) => !\(message\.id === latestAssistantMessageId && message\.role === "assistant" && result/,
    "Only duplicate assistant/result summaries should be suppressed");
  assert.match(source, /role="status" aria-live="polite" aria-label=\{\`Operation status:/,
    "Operation status changes must be announced to assistive technology");
  assert.match(source, /aria-labelledby=\{\`interaction-title-\$\{interaction\.id\}\`\}/,
    "Clarification form must have a programmatic title");
  assert.match(source, /role="alert" aria-live="assertive">\{validation\}/,
    "Clarification validation errors must be announced");
  assert.match(source, /aria-busy=\{loading \|\| submitting\}/,
    "Conversation activity must expose its busy state");
  assert.match(source, /event\.key === "Escape"/,
    "Evidence dialog must support Escape to close");
  assert.match(source, /aria-labelledby="erp-evidence-dialog-title"/,
    "Evidence dialog must have an accessible title");
  assert.match(source, /aria-describedby="erp-composer-hint"/,
    "Composer instructions must be associated with the input");
  assert.match(source, /useRef<HTMLElement \| null>/,
    "Evidence dialog must retain the invoking control for focus restoration");
  assert.match(source, /evidenceReturnFocusRef\.current\.focus\(\)/,
    "Evidence dialog must restore focus to its invoking control");
  assert.match(source, /querySelectorAll<HTMLElement>\('button:not\(\[disabled\]\)/,
    "Evidence dialog must constrain keyboard focus while open");
  const stylesheet = fs.readFileSync(path.join(__dirname, "../src/styles/app.css"), "utf8");
  assert.match(stylesheet, /:focus-visible/,
    "Interactive controls must have a visible keyboard focus style");
  assert.match(stylesheet, /@media\(prefers-reduced-motion:reduce\)/,
    "Nonessential motion must respect reduced-motion preferences");
  assert.match(stylesheet, /@media\(max-width:480px\)/,
    "Conversation workspace must define a narrow-mobile layout");
  assert.match(stylesheet, /\.erp-result-table\{min-width:420px\}/,
    "Narrow result tables must remain scrollable instead of compressing every column");

}


async function runAll() {
  await main();
  await testContinuationTransport();
  await testClientFactorySecurity();
  await testDynamicInputValidationGuards();
  process.stdout.write("PASS: interaction lifecycle, continuation transport, auth guardrails, dynamic validation and contextual UI contracts\\n");
}

runAll().catch((error) => {
  process.stderr.write(`${error.stack || error}\n`);
  process.exitCode = 1;
});
