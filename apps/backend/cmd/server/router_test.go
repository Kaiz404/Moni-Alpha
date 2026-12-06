package main

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/kaiz404/moni/backend/internal/auth"
	"github.com/kaiz404/moni/backend/internal/auth/authtest"
	"github.com/kaiz404/moni/backend/internal/llm"
	"github.com/kaiz404/moni/backend/internal/places"
)

// llmReply is one scripted response from the fake OpenRouter server.
type llmReply struct {
	status  int
	content string
}

func ok(content string) llmReply { return llmReply{http.StatusOK, content} }

// fakeLLM plays scripted replies in order and records every request it receives.
type fakeLLM struct {
	mu       sync.Mutex
	replies  []llmReply
	requests []map[string]any
	headers  []http.Header
}

func (f *fakeLLM) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	json.NewDecoder(r.Body).Decode(&body)

	f.mu.Lock()
	f.requests = append(f.requests, body)
	f.headers = append(f.headers, r.Header.Clone())
	reply := llmReply{http.StatusInternalServerError, ""}
	if len(f.replies) > 0 {
		reply, f.replies = f.replies[0], f.replies[1:]
	}
	f.mu.Unlock()

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(reply.status)
	if reply.status != http.StatusOK {
		json.NewEncoder(w).Encode(map[string]any{"error": map[string]string{"message": reply.content}})
		return
	}
	json.NewEncoder(w).Encode(map[string]any{
		"choices": []any{map[string]any{"message": map[string]string{"content": reply.content}}},
		"usage":   map[string]any{"prompt_tokens": 120, "completion_tokens": 30, "cost": 0.0002},
	})
}

func (f *fakeLLM) models() []string {
	out := make([]string, len(f.requests))
	for i, req := range f.requests {
		out[i], _ = req["model"].(string)
	}
	return out
}

// promptText joins every text the backend sent to the model, for asserting what it saw.
func (f *fakeLLM) promptText(i int) string {
	raw, _ := json.Marshal(f.requests[i]["messages"])
	return string(raw)
}

type testServer struct {
	handler http.Handler
	llm     *fakeLLM
	token   func(sub string) string
	// tokenWith signs a token for user-1 that carries these claims.
	tokenWith func(claims map[string]any) string
}

func newTestServer(t *testing.T, limiter *auth.RateLimiter, replies ...llmReply) *testServer {
	t.Helper()
	gin.SetMode(gin.TestMode)
	gin.DefaultWriter = io.Discard
	priv, jwks := authtest.KeyAndJWKS(t)
	verifier, err := auth.NewVerifier(context.Background(), jwks.URL)
	if err != nil {
		t.Fatal(err)
	}
	fake := &fakeLLM{replies: replies}
	llmSrv := httptest.NewServer(fake)
	t.Cleanup(llmSrv.Close)
	if limiter == nil {
		limiter = auth.NewRateLimiter(600, 100)
	}
	return &testServer{
		handler: newRouter(verifier, limiter, auth.NewRateLimiter(6000, 1000), llm.NewClient("test-key", llmSrv.URL), noPlaces(), nil),
		llm:     fake,
		token: func(sub string) string {
			return authtest.SignToken(t, priv, sub, time.Now().Add(time.Hour))
		},
		tokenWith: func(claims map[string]any) string {
			return authtest.SignTokenWithClaims(t, priv, "user-1", time.Now().Add(time.Hour), claims)
		},
	}
}

// call sends body (a JSON string or any marshalable value) and decodes the JSON response.
func (s *testServer) call(t *testing.T, method, path, token string, body any) (int, http.Header, map[string]any) {
	t.Helper()
	var payload []byte
	switch b := body.(type) {
	case nil:
	case string:
		payload = []byte(b)
	default:
		payload, _ = json.Marshal(b)
	}
	req := httptest.NewRequest(method, path, bytes.NewReader(payload))
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	s.handler.ServeHTTP(rec, req)
	var out map[string]any
	json.Unmarshal(rec.Body.Bytes(), &out)
	return rec.Code, rec.Header(), out
}

func (s *testServer) post(t *testing.T, path string, body any) (int, map[string]any) {
	t.Helper()
	code, _, out := s.call(t, http.MethodPost, path, s.token("user-1"), body)
	return code, out
}

func extraction(t *testing.T, res map[string]any) map[string]any {
	t.Helper()
	ex, _ := res["extraction"].(map[string]any)
	if ex == nil {
		t.Fatalf("expected an extraction, got %v", res)
	}
	return ex
}

var wallets = []map[string]any{
	{"id": "w-maybank", "name": "Maybank", "type": "bank", "currency": "MYR"},
	{"id": "w-tng", "name": "Touch n Go", "type": "ewallet", "currency": "MYR"},
}

var v1Routes = []string{"/v1/extract/text", "/v1/extract/image", "/v1/extract/notification", "/v1/chat/analyze", "/v1/chat/step", "/v1/budget/suggest", "/v1/places/autocomplete", "/v1/places/details"}

func noPlaces() *places.Handler { return places.NewHandler(nil, 0, 0, time.Now) }

func TestHealthNeedsNoToken(t *testing.T) {
	s := newTestServer(t, nil)
	for _, path := range []string{"/health", "/healthz"} {
		code, _, body := s.call(t, http.MethodGet, path, "", nil)
		if code != http.StatusOK || body["status"] != "ok" || body["authKeys"] != "loaded" {
			t.Fatalf("%s: got %d %v", path, code, body)
		}
	}
}

func TestRoutesWithTheJWKSUnreachable(t *testing.T) {
	gin.SetMode(gin.TestMode)
	gin.DefaultWriter = io.Discard
	dead := httptest.NewServer(http.NotFoundHandler())
	url := dead.URL
	dead.Close()
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	verifier, err := auth.NewVerifier(ctx, url)
	if err != nil {
		t.Fatalf("NewVerifier: %v", err)
	}
	fake := &fakeLLM{}
	llmSrv := httptest.NewServer(fake)
	t.Cleanup(llmSrv.Close)
	h := newRouter(verifier, auth.NewRateLimiter(600, 100), auth.NewRateLimiter(600, 100), llm.NewClient("test-key", llmSrv.URL), noPlaces(), nil)
	priv, _ := authtest.KeyAndJWKS(t)
	token := authtest.SignToken(t, priv, "user-1", time.Now().Add(time.Hour))

	health := httptest.NewRecorder()
	h.ServeHTTP(health, httptest.NewRequest(http.MethodGet, "/healthz", nil))
	if health.Code != http.StatusOK || health.Body.String() != `{"authKeys":"loading","status":"ok"}` {
		t.Fatalf("healthz: got %d %s", health.Code, health.Body)
	}

	for _, route := range v1Routes {
		req := httptest.NewRequest(http.MethodPost, route, strings.NewReader(`{}`))
		req.Header.Set("Authorization", "Bearer "+token)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		if rec.Code != http.StatusServiceUnavailable || rec.Header().Get("Retry-After") != "30" {
			t.Fatalf("%s: got %d, Retry-After %q: %s", route, rec.Code, rec.Header().Get("Retry-After"), rec.Body)
		}
		want := `{"details":{"retryAfterSeconds":30},"error":"Auth keys are not loaded yet"}`
		if rec.Body.String() != want {
			t.Fatalf("%s: body %s", route, rec.Body)
		}
	}
	if len(fake.requests) != 0 {
		t.Fatalf("%d requests reached the model without a verified token", len(fake.requests))
	}
}

func TestV1RoutesRejectMissingOrInvalidTokens(t *testing.T) {
	s := newTestServer(t, nil)
	priv, _ := authtest.KeyAndJWKS(t)
	foreign := authtest.SignToken(t, priv, "user-1", time.Now().Add(time.Hour))

	for _, route := range v1Routes {
		for name, token := range map[string]string{"missing": "", "garbage": "not-a-jwt", "foreign key": foreign} {
			code, _, body := s.call(t, http.MethodPost, route, token, `{}`)
			if code != http.StatusUnauthorized || body["error"] == nil {
				t.Errorf("%s %s token: got %d %v", route, name, code, body)
			}
		}
	}
	if len(s.llm.requests) != 0 {
		t.Fatalf("unauthenticated requests reached the provider: %d", len(s.llm.requests))
	}
}

var aiRoutes = []string{"/v1/extract/text", "/v1/extract/image", "/v1/extract/notification", "/v1/chat/analyze", "/v1/chat/step", "/v1/budget/suggest"}

func TestAIRoutesRefuseATokenThatTurnedAIOff(t *testing.T) {
	s := newTestServer(t, nil)
	refused := s.tokenWith(map[string]any{"ai_consent": false})
	for _, route := range aiRoutes {
		code, _, body := s.call(t, http.MethodPost, route, refused, `{"message":"hi","text":"lunch 12"}`)
		if code != http.StatusForbidden || body["error"] != "Moni's AI is turned off for this account" {
			t.Errorf("%s: got %d %v", route, code, body)
		}
		if details, _ := body["details"].(map[string]any); details["reason"] != "consent" {
			t.Errorf("%s: details %v, want reason consent", route, body["details"])
		}
	}
	if len(s.llm.requests) != 0 {
		t.Fatalf("%d requests reached the provider with AI turned off", len(s.llm.requests))
	}
}

func TestAIRoutesServeAGivenOrUnstatedConsent(t *testing.T) {
	otp := notificationBody("OTP 551203 for your RM 89.90 purchase. Don't share it.")
	for name, claims := range map[string]map[string]any{
		"given":         {"ai_consent": true},
		"unstated":      nil,
		"not a boolean": {"ai_consent": "false"},
	} {
		s := newTestServer(t, nil)
		code, _, body := s.call(t, http.MethodPost, "/v1/extract/notification", s.tokenWith(claims), otp)
		if code != http.StatusOK || body["status"] != "skipped" {
			t.Errorf("%s: got %d %v", name, code, body)
		}
	}
}

func TestPlacesIgnoreTheAIConsentClaim(t *testing.T) {
	s := newTestServer(t, nil)
	refused := s.tokenWith(map[string]any{"ai_consent": false})
	code, _, body := s.call(t, http.MethodPost, "/v1/places/autocomplete", refused, `{}`)
	if code == http.StatusForbidden {
		t.Fatalf("places refused a token with AI off: %v", body)
	}
}

func TestInvalidBodiesReturn400WithoutCallingProvider(t *testing.T) {
	s := newTestServer(t, nil)
	cases := []struct{ route, body string }{
		{"/v1/extract/text", `{}`},
		{"/v1/extract/text", `{"text":`},
		{"/v1/chat/analyze", `{"snapshot":{}}`},
		{"/v1/chat/analyze", `{"message":"` + strings.Repeat("a", 2001) + `","snapshot":{}}`},
		{"/v1/chat/analyze", `{"message":"hi","snapshot":[1,2]}`},
		{"/v1/chat/analyze", `{"message":"hi","snapshot":{},"history":[{"role":"system","content":"x"}]}`},
		{"/v1/chat/step", `{"message":"hi","snapshot":{}}`},
		{"/v1/chat/step", `{"message":"hi","snapshot":{},"turns":[{"role":"tool","callId":"c1","name":"get_debts","content":"{}"}]}`},
		{"/v1/chat/step", `{"message":"hi","snapshot":{},"turns":[{"role":"user","content":"x"}]}`},
		{"/v1/budget/suggest", `{}`},
		{"/v1/budget/suggest", `{"category":null,"currency":"MYR","months":[{"month":"August","spentMinor":1}],"answers":[]}`},
	}
	for _, c := range cases {
		code, body := s.post(t, c.route, c.body)
		if code != http.StatusBadRequest || body["error"] == nil {
			t.Errorf("%s %.40s: got %d %v", c.route, c.body, code, body)
		}
	}
	if len(s.llm.requests) != 0 {
		t.Fatalf("invalid requests reached the provider: %d", len(s.llm.requests))
	}
}

func TestExtractTextReturnsWalletResolvedExtraction(t *testing.T) {
	s := newTestServer(t, nil, ok(`{"amount":12.5,"type":"expense","merchant":"FamilyMart","description":"Lunch",
		"wallet_id":"w-maybank","category_hint":"food","confidence":0.92,"reasoning":"paid by card"}`))

	code, res := s.post(t, "/v1/extract/text", map[string]any{"text": "lunch at familymart 12.50 maybank", "wallets": wallets})
	if code != http.StatusOK || res["status"] != "ok" {
		t.Fatalf("got %d %v", code, res)
	}
	ex := extraction(t, res)
	want := map[string]any{"amount": 12.5, "type": "expense", "merchant": "FamilyMart", "walletId": "w-maybank",
		"currency": "MYR", "categoryHint": "food", "confidence": 0.92}
	for k, v := range want {
		if ex[k] != v {
			t.Errorf("%s = %v, want %v", k, ex[k], v)
		}
	}
	if got := s.llm.models(); len(got) != 1 || got[0] != llm.Model {
		t.Errorf("models = %v, want [%s]", got, llm.Model)
	}
	if !strings.Contains(s.llm.promptText(0), "w-maybank") {
		t.Error("prompt did not include the wallet list")
	}
	if auth := s.llm.headers[0].Get("Authorization"); auth != "Bearer test-key" {
		t.Errorf("provider Authorization = %q", auth)
	}
}

func TestExtractTextResolvesDatesAgainstTheClientClock(t *testing.T) {
	reply := `{"amount":15,"type":"expense","merchant":"Grab","occurred_at":"2026-10-11","confidence":0.9,"reasoning":"ride"}`
	s := newTestServer(t, nil, ok(reply))
	_, res := s.post(t, "/v1/extract/text", map[string]any{
		"text": "grab 15 yesterday", "wallets": wallets,
		"clientNow": "2026-10-12T00:30:00+08:00", "timezone": "Asia/Kuala_Lumpur",
	})
	if ex := extraction(t, res); ex["occurredAt"] != "2026-10-11" {
		t.Fatalf("occurredAt = %v, want 2026-10-11", ex["occurredAt"])
	}
	if prompt := s.llm.promptText(0); !strings.Contains(prompt, "TODAY: 2026-10-12 (Monday), timezone Asia/Kuala_Lumpur") {
		t.Fatalf("prompt lacks the device's local day: %s", prompt)
	}
}

func TestExtractTextWithoutClientClockReturnsNoDate(t *testing.T) {
	for name, reply := range map[string]string{
		"old client":   `{"amount":15,"type":"expense","occurred_at":"2026-10-11","reasoning":"ride"}`,
		"invalid date": `{"amount":15,"type":"expense","occurred_at":"last friday","reasoning":"ride"}`,
	} {
		t.Run(name, func(t *testing.T) {
			s := newTestServer(t, nil, ok(reply))
			body := map[string]any{"text": "grab 15 yesterday", "wallets": wallets}
			if name == "invalid date" {
				body["clientNow"] = "2026-10-12T09:00:00+08:00"
			}
			_, res := s.post(t, "/v1/extract/text", body)
			if ex := extraction(t, res); ex["occurredAt"] != nil {
				t.Fatalf("occurredAt = %v, want null", ex["occurredAt"])
			}
			if name == "old client" && strings.Contains(s.llm.promptText(0), "TODAY: 20") {
				t.Fatal("prompt claims a TODAY the client never sent")
			}
		})
	}
}

func TestExtractTextRetriesOnce(t *testing.T) {
	s := newTestServer(t, nil,
		llmReply{http.StatusInternalServerError, "overloaded"},
		ok(`{"amount":8,"type":"expense","merchant":"Grab","confidence":0.8,"reasoning":"ride"}`))

	_, res := s.post(t, "/v1/extract/text", map[string]any{"text": "grab 8", "wallets": wallets})
	if res["status"] != "ok" {
		t.Fatalf("got %v", res)
	}
	if got := s.llm.models(); len(got) != 2 {
		t.Fatalf("models = %v, want one retry", got)
	}
}

func TestExtractTextUnavailableWhenProviderRejectsTheKey(t *testing.T) {
	invalid := llmReply{http.StatusUnauthorized, "Invalid API Key"}
	s := newTestServer(t, nil, invalid, invalid)

	code, res := s.post(t, "/v1/extract/text", map[string]any{"text": "lunch 12", "wallets": wallets})
	if code != http.StatusOK || res["status"] != "unavailable" {
		t.Fatalf("got %d %v", code, res)
	}
	if reason, _ := res["reason"].(string); !strings.Contains(reason, "Invalid API Key") {
		t.Fatalf("reason %q does not surface the provider error", reason)
	}
}

func TestExtractTextSkippedWithoutAmount(t *testing.T) {
	s := newTestServer(t, nil, ok(`{"amount":null,"type":"expense","reasoning":"no amount"}`))
	_, res := s.post(t, "/v1/extract/text", map[string]any{"text": "had lunch", "wallets": wallets})
	if res["status"] != "skipped" {
		t.Fatalf("got %v", res)
	}
}

func TestExtractImageSendsVisionRequest(t *testing.T) {
	receipt := `{"amount":12.5,"type":"expense","merchant":"FamilyMart KLCC","category_hint":"groceries","confidence":0.9,"reasoning":"total"}`
	for name, body := range map[string]map[string]any{
		"base64": {"imageBase64": "aGVsbG8=", "wallets": wallets},
		"url":    {"imageUrl": "https://example.com/r.jpg", "wallets": wallets},
	} {
		t.Run(name, func(t *testing.T) {
			s := newTestServer(t, nil, ok(receipt))
			_, res := s.post(t, "/v1/extract/image", body)
			if ex := extraction(t, res); ex["amount"] != 12.5 || ex["merchant"] != "FamilyMart KLCC" {
				t.Fatalf("got %v", ex)
			}
			if got := s.llm.models(); len(got) != 1 || got[0] != llm.Model {
				t.Fatalf("models = %v", got)
			}
			wantURL := "data:image/jpeg;base64,aGVsbG8="
			if name == "url" {
				wantURL = "https://example.com/r.jpg"
			}
			if !strings.Contains(s.llm.promptText(0), wantURL) {
				t.Fatalf("image_url %q not sent", wantURL)
			}
		})
	}
}

func TestExtractImageWithoutImageIsSkipped(t *testing.T) {
	s := newTestServer(t, nil)
	_, res := s.post(t, "/v1/extract/image", map[string]any{"wallets": wallets})
	if res["status"] != "skipped" || len(s.llm.requests) != 0 {
		t.Fatalf("got %v with %d provider calls", res, len(s.llm.requests))
	}
}

func notificationBody(text string) map[string]any {
	return map[string]any{
		"notification": map[string]any{"packageName": "com.maybank2u.life", "title": "Maybank2u", "text": text},
		"wallets":      wallets,
	}
}

func TestExtractNotificationUsesCurrencyFromNotification(t *testing.T) {
	s := newTestServer(t, nil, ok(`{"is_transaction":true,"amount":45,"currency":"SGD","type":"expense",
		"merchant":"Changi Shop","confidence":0.9,"reasoning":"card purchase"}`))

	body := notificationBody("Card purchase of SGD 45.00 at Changi Shop")
	body["lockedWalletId"] = "w-maybank"
	_, res := s.post(t, "/v1/extract/notification", body)
	ex := extraction(t, res)
	if ex["currency"] != "SGD" || ex["walletId"] != "w-maybank" || ex["amount"] != 45.0 {
		t.Fatalf("got %v", ex)
	}
	if !strings.Contains(s.llm.promptText(0), "com.maybank2u.life") {
		t.Error("prompt did not include the source app")
	}
}

func TestExtractNotificationSkipsNonTransactions(t *testing.T) {
	s := newTestServer(t, nil, ok(`{"is_transaction":false,"reasoning":"balance snapshot"}`))
	_, res := s.post(t, "/v1/extract/notification", notificationBody("Your available balance is RM 1,204.50"))
	if res["status"] != "skipped" || res["reason"] != "balance snapshot" {
		t.Fatalf("got %v", res)
	}
}

func TestExtractNotificationSkipsOneTimeCodesWithoutCallingProvider(t *testing.T) {
	s := newTestServer(t, nil)
	for _, text := range []string{
		"Your TAC is 482913 for a transfer of RM 300.00. Do not share this code with anyone.",
		"Maybank2u Secure TAC: approve RM 1,250.00 to ALI BIN ABU",
		"OTP 551203 for your RM 89.90 purchase. Don't share it.",
		"Kod pengesahan anda 774410 untuk RM 50.00. Jangan kongsi kod ini.",
	} {
		_, res := s.post(t, "/v1/extract/notification", notificationBody(text))
		if res["status"] != "skipped" {
			t.Errorf("%q: got %v", text, res)
		}
	}
	if len(s.llm.requests) != 0 {
		t.Fatalf("one-time codes reached the provider: %d", len(s.llm.requests))
	}
}

func TestExtractNotificationKeepsPurchasesThatMentionContact(t *testing.T) {
	s := newTestServer(t, nil, ok(`{"is_transaction":true,"amount":23.9,"currency":"MYR","type":"expense","confidence":0.9,"reasoning":"card"}`))
	_, res := s.post(t, "/v1/extract/notification",
		notificationBody("Card purchase RM 23.90 at FamilyMart. Contact 1300-88-6688 if this was not you."))
	if res["status"] != "ok" {
		t.Fatalf("got %v", res)
	}
}

func TestExtractNotificationRetriesOnce(t *testing.T) {
	s := newTestServer(t, nil,
		llmReply{http.StatusBadRequest, "Failed to generate JSON. Please adjust your prompt."},
		ok(`{"is_transaction":true,"amount":15,"currency":"MYR","type":"income","confidence":0.9,"reasoning":"received"}`))
	_, res := s.post(t, "/v1/extract/notification", notificationBody("ALI BIN ABU has transferred RM 15.00 to you."))
	if ex := extraction(t, res); ex["amount"] != 15.0 || ex["type"] != "income" {
		t.Fatalf("got %v", ex)
	}
	if got := s.llm.models(); len(got) != 2 {
		t.Fatalf("models = %v, want one retry", got)
	}
}

func TestExtractNotificationWithoutTextSkipsProvider(t *testing.T) {
	s := newTestServer(t, nil)
	_, res := s.post(t, "/v1/extract/notification", map[string]any{
		"notification": map[string]any{"packageName": "com.maybank2u.life"}, "wallets": wallets,
	})
	if res["status"] != "skipped" || len(s.llm.requests) != 0 {
		t.Fatalf("got %v with %d provider calls", res, len(s.llm.requests))
	}
}

func TestChatAnalyzeRepliesWithHistory(t *testing.T) {
	s := newTestServer(t, nil, ok(`{"reply":"You spent RM 420 on food this month."}`))
	_, res := s.post(t, "/v1/chat/analyze", map[string]any{
		"message":  "how much on food?",
		"snapshot": map[string]any{"currency": "MYR", "food": 420},
		"history":  []map[string]string{{"role": "user", "content": "hi"}, {"role": "assistant", "content": "hello"}},
	})
	if res["status"] != "ok" || res["reply"] != "You spent RM420 on food this month." || res["modelId"] != llm.Model {
		t.Fatalf("got %v", res)
	}
	if msgs, _ := s.llm.requests[0]["messages"].([]any); len(msgs) != 4 {
		t.Fatalf("sent %d messages, want system + 2 history + question", len(msgs))
	}
}

func TestChatAnalyzeUnavailableWhenProviderFails(t *testing.T) {
	s := newTestServer(t, nil, llmReply{http.StatusInternalServerError, "down"})
	code, res := s.post(t, "/v1/chat/analyze", map[string]any{"message": "hi", "snapshot": map[string]any{}})
	if code != http.StatusOK || res["status"] != "unavailable" {
		t.Fatalf("got %d %v", code, res)
	}
}

func TestBudgetSuggestAsksQuestionsThenSuggests(t *testing.T) {
	s := newTestServer(t, nil,
		ok(`{"questions":[{"text":"How often do you eat out?","choices":["Most days","Rarely"]}]}`),
		ok(`{"amount":452.7,"note":"About 22 meals out at RM 15."}`),
		llmReply{http.StatusInternalServerError, "down"},
	)
	body := map[string]any{"category": "Food & Dining", "currency": "MYR", "months": []any{}, "answers": []any{}}

	code, res := s.post(t, "/v1/budget/suggest", body)
	questions, _ := json.Marshal(res["questions"])
	if code != http.StatusOK || res["step"] != "questions" ||
		string(questions) != `[{"choices":["Most days","Rarely"],"text":"How often do you eat out?"}]` {
		t.Fatalf("questions: got %d %v", code, res)
	}

	body["answers"] = []map[string]string{{"question": "How often do you eat out?", "answer": "Most days"}}
	code, res = s.post(t, "/v1/budget/suggest", body)
	if code != http.StatusOK || res["step"] != "suggestion" || res["amountMinor"] != float64(45200) ||
		res["note"] != "About 22 meals out at RM15." || res["modelId"] != llm.Model {
		t.Fatalf("suggestion: got %d %v", code, res)
	}

	code, res = s.post(t, "/v1/budget/suggest", body)
	if code != http.StatusOK || res["status"] != "unavailable" {
		t.Fatalf("provider failure: got %d %v", code, res)
	}
}

func TestRateLimitIsPerUser(t *testing.T) {
	s := newTestServer(t, auth.NewRateLimiter(1, 2))
	body := `{"message":"hi","snapshot":{}}`
	alice, bob := s.token("alice"), s.token("bob")

	for i := 0; i < 2; i++ {
		if code, _, _ := s.call(t, http.MethodPost, "/v1/chat/analyze", alice, body); code == http.StatusTooManyRequests {
			t.Fatalf("request %d limited inside the burst", i+1)
		}
	}
	code, headers, res := s.call(t, http.MethodPost, "/v1/chat/analyze", alice, body)
	if code != http.StatusTooManyRequests || headers.Get("Retry-After") != "10" || res["error"] == nil {
		t.Fatalf("third request: got %d %v", code, res)
	}
	if code, _, _ := s.call(t, http.MethodPost, "/v1/chat/analyze", bob, body); code == http.StatusTooManyRequests {
		t.Fatal("another user was limited by alice's budget")
	}
}

// stepFollowUp is a step one tool round into a question.
var stepFollowUp = `{"message":"who owes me?","snapshot":{},"turns":[` +
	`{"role":"assistant","calls":[{"id":"c1","name":"get_debts","arguments":"{}"}]},` +
	`{"role":"tool","callId":"c1","name":"get_debts","content":"{\"owedToYou\":[]}"}]}`

func TestChatStepCountsAQuestionOnceAgainstTheAILimit(t *testing.T) {
	replies := make([]llmReply, 6)
	for i := range replies {
		replies[i] = ok("Nobody owes you anything.")
	}
	s := newTestServer(t, auth.NewRateLimiter(1, 1), replies...)
	alice := s.token("alice")
	first := `{"message":"who owes me?","snapshot":{},"turns":[]}`

	if code, _, res := s.call(t, http.MethodPost, "/v1/chat/step", alice, first); code != http.StatusOK || res["kind"] != "answer" {
		t.Fatalf("first step: got %d %v", code, res)
	}
	for i := 0; i < 3; i++ {
		if code, _, res := s.call(t, http.MethodPost, "/v1/chat/step", alice, stepFollowUp); code != http.StatusOK {
			t.Fatalf("follow-up %d: got %d %v", i+1, code, res)
		}
	}
	if code, headers, _ := s.call(t, http.MethodPost, "/v1/chat/step", alice, first); code != http.StatusTooManyRequests || headers.Get("Retry-After") != "10" {
		t.Fatalf("second question: got %d", code)
	}
	if code, _, _ := s.call(t, http.MethodPost, "/v1/chat/analyze", alice, `{"message":"hi","snapshot":{}}`); code != http.StatusTooManyRequests {
		t.Fatalf("analyze after a question: got %d, want the shared limit spent", code)
	}
	if len(s.llm.requests) != 4 {
		t.Fatalf("%d model calls, want 4", len(s.llm.requests))
	}
}

func TestChatStepRefusesAFollowUpNoQuestionPaidFor(t *testing.T) {
	s := newTestServer(t, nil, ok("Nobody owes you anything."))
	code, headers, _ := s.call(t, http.MethodPost, "/v1/chat/step", s.token("alice"), stepFollowUp)
	if code != http.StatusTooManyRequests || headers.Get("Retry-After") != "10" {
		t.Fatalf("forged follow-up: got %d", code)
	}
	if len(s.llm.requests) != 0 {
		t.Fatalf("%d model calls for a refused step", len(s.llm.requests))
	}
}

func TestChatStepFollowUpsSpendOnlyWhatAQuestionGranted(t *testing.T) {
	replies := make([]llmReply, 5)
	for i := range replies {
		replies[i] = ok("Nobody owes you anything.")
	}
	s := newTestServer(t, nil, replies...)
	alice, bob := s.token("alice"), s.token("bob")
	if code, _, res := s.call(t, http.MethodPost, "/v1/chat/step", alice, `{"message":"who owes me?","snapshot":{},"turns":[]}`); code != http.StatusOK {
		t.Fatalf("question: got %d %v", code, res)
	}
	if code, _, _ := s.call(t, http.MethodPost, "/v1/chat/step", bob, stepFollowUp); code != http.StatusTooManyRequests {
		t.Fatalf("bob spent alice's follow-ups: got %d", code)
	}
	for i := 0; i < 3; i++ {
		if code, _, res := s.call(t, http.MethodPost, "/v1/chat/step", alice, stepFollowUp); code != http.StatusOK {
			t.Fatalf("follow-up %d: got %d %v", i+1, code, res)
		}
	}
	if code, _, _ := s.call(t, http.MethodPost, "/v1/chat/step", alice, stepFollowUp); code != http.StatusTooManyRequests {
		t.Fatalf("a fourth follow-up: got %d", code)
	}
}

func TestChatStepBodyIsCappedAtOneMebibyte(t *testing.T) {
	s := newTestServer(t, nil)
	big := `{"message":"hi","snapshot":{"pad":"` + strings.Repeat("a", 1<<20) + `"},"turns":[]}`
	code, _, res := s.call(t, http.MethodPost, "/v1/chat/step", s.token("user-1"), big)
	if code != http.StatusRequestEntityTooLarge || res["error"] == nil {
		t.Fatalf("got %d %v", code, res)
	}
}

func newLimitedServer(t *testing.T, user, ip *auth.RateLimiter) http.Handler {
	t.Helper()
	gin.SetMode(gin.TestMode)
	gin.DefaultWriter = io.Discard
	_, jwks := authtest.KeyAndJWKS(t)
	verifier, err := auth.NewVerifier(context.Background(), jwks.URL)
	if err != nil {
		t.Fatal(err)
	}
	return newRouter(verifier, user, ip, llm.NewClient("test-key", "http://127.0.0.1:0"), noPlaces(), nil)
}

func TestTheWebOriginPassesPreflightBeforeAuth(t *testing.T) {
	gin.SetMode(gin.TestMode)
	gin.DefaultWriter = io.Discard
	_, jwks := authtest.KeyAndJWKS(t)
	verifier, err := auth.NewVerifier(context.Background(), jwks.URL)
	if err != nil {
		t.Fatal(err)
	}
	h := newRouter(verifier, auth.NewRateLimiter(600, 100), auth.NewRateLimiter(600, 100), llm.NewClient("test-key", "http://127.0.0.1:0"), noPlaces(), []string{"http://localhost:3000"})

	for _, route := range v1Routes {
		req := httptest.NewRequest(http.MethodOptions, route, nil)
		req.Header.Set("Origin", "http://localhost:3000")
		req.Header.Set("Access-Control-Request-Method", "POST")
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		if rec.Code != http.StatusNoContent || rec.Header().Get("Access-Control-Allow-Origin") != "http://localhost:3000" {
			t.Fatalf("preflight %s: got %d, allow-origin %q", route, rec.Code, rec.Header().Get("Access-Control-Allow-Origin"))
		}
	}

	req := httptest.NewRequest(http.MethodPost, "/v1/extract/text", strings.NewReader(`{}`))
	req.Header.Set("Origin", "http://localhost:3000")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	if rec.Code != http.StatusUnauthorized || rec.Header().Get("Access-Control-Allow-Origin") != "http://localhost:3000" {
		t.Fatalf("unsigned call: got %d, allow-origin %q; the browser must be able to read the 401", rec.Code, rec.Header().Get("Access-Control-Allow-Origin"))
	}
}

func TestOversizeBodyIs413(t *testing.T) {
	s := newTestServer(t, nil)
	big := `{"message":"` + strings.Repeat("a", maxBodyBytes) + `"}`
	code, _, res := s.call(t, http.MethodPost, "/v1/chat/analyze", s.token("user-1"), big)
	if code != http.StatusRequestEntityTooLarge || res["error"] == nil {
		t.Fatalf("got %d %v", code, res)
	}
}

func TestIPLimitRunsBeforeAuthAndIgnoresSpoofedXFF(t *testing.T) {
	h := newLimitedServer(t, auth.NewRateLimiter(600, 100), auth.NewRateLimiter(1, 2))
	send := func(xff string) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, "/v1/chat/analyze", strings.NewReader("{}"))
		req.Header.Set("X-Forwarded-For", xff)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec
	}
	for i, xff := range []string{"1.1.1.1, 203.0.113.7", "2.2.2.2, 203.0.113.7"} {
		if rec := send(xff); rec.Code != http.StatusUnauthorized {
			t.Fatalf("request %d: got %d, want 401 inside the burst", i+1, rec.Code)
		}
	}
	rec := send("3.3.3.3, 203.0.113.7")
	if rec.Code != http.StatusTooManyRequests || rec.Header().Get("Retry-After") != "10" || !strings.Contains(rec.Body.String(), `"error"`) {
		t.Fatalf("got %d %s", rec.Code, rec.Body.String())
	}
	if rec := send("3.3.3.3, 198.51.100.9"); rec.Code != http.StatusUnauthorized {
		t.Fatalf("a different client IP was limited: %d", rec.Code)
	}
}

func TestHealthzIsNotRateLimited(t *testing.T) {
	h := newLimitedServer(t, auth.NewRateLimiter(600, 100), auth.NewRateLimiter(1, 1))
	for i := 0; i < 5; i++ {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/healthz", nil))
		if rec.Code != http.StatusOK {
			t.Fatalf("request %d: got %d", i+1, rec.Code)
		}
	}
}
