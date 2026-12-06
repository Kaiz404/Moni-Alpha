package llm

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"
)

func TestExtractJSON(t *testing.T) {
	cases := []struct {
		in   string
		want string
	}{
		{`{"a":1}`, `{"a":1}`},
		{"```json\n{\"a\":1}\n```", `{"a":1}`},
		{"```\n{\"a\":1}\n```", `{"a":1}`},
		{"Here is the result: {\"a\":1} hope it helps", `{"a":1}`},
	}
	for _, c := range cases {
		if got := ExtractJSON(c.in); got != c.want {
			t.Errorf("ExtractJSON(%q) = %q, want %q", c.in, got, c.want)
		}
	}
}

func fakeLLM(t *testing.T, content string, status int) *httptest.Server {
	t.Helper()
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/chat/completions" {
			t.Errorf("unexpected path %s", r.URL.Path)
		}
		if status != http.StatusOK {
			w.WriteHeader(status)
			return
		}
		resp := map[string]any{
			"choices": []map[string]any{
				{"message": map[string]any{"content": content}},
			},
		}
		json.NewEncoder(w).Encode(resp)
	}))
}

func TestCompleteJSON(t *testing.T) {
	srv := fakeLLM(t, `{"amount": 12.5, "type": "expense"}`, http.StatusOK)
	defer srv.Close()

	client := NewClient("test-key", srv.URL)
	var out struct {
		Amount float64 `json:"amount"`
		Type   string  `json:"type"`
	}
	err := client.CompleteJSON(context.Background(),
		[]Message{{Role: "user", Content: "hi"}},
		Options{Model: Model}, &out)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if out.Amount != 12.5 || out.Type != "expense" {
		t.Fatalf("unexpected output: %+v", out)
	}
}

func TestCompleteJSONAsksOpenRouterForJSONWithoutReasoning(t *testing.T) {
	var received map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if err := json.NewDecoder(r.Body).Decode(&received); err != nil {
			t.Fatalf("decode request: %v", err)
		}
		json.NewEncoder(w).Encode(map[string]any{
			"choices": []map[string]any{{"message": map[string]any{"content": `{"amount": 12.5}`}}},
		})
	}))
	defer srv.Close()

	var out struct {
		Amount float64 `json:"amount"`
	}
	err := NewClient("test-key", srv.URL).CompleteJSON(context.Background(),
		[]Message{{Role: "user", Content: "Return JSON."}}, Options{Model: Model}, &out)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	got, _ := json.Marshal(map[string]any{
		"model": received["model"], "response_format": received["response_format"],
		"reasoning": received["reasoning"], "provider": received["provider"],
	})
	want := `{"model":"deepseek/deepseek-v4.1-flash-1017","provider":{"data_collection":"deny","require_parameters":true,"zdr":true},"reasoning":{"enabled":false},"response_format":{"type":"json_object"}}`
	if string(got) != want {
		t.Fatalf("request = %s, want %s", got, want)
	}
}

func TestRateLimitedNoRetryWindow(t *testing.T) {
	srv := fakeLLM(t, "", http.StatusTooManyRequests)
	defer srv.Close()

	client := NewClient("test-key", srv.URL)
	_, err := client.Complete(context.Background(),
		[]Message{{Role: "user", Content: "hi"}},
		Options{Model: Model}) // MaxRetryWait 0 => fail fast
	if err == nil {
		t.Fatal("expected rate limit error")
	}
	if _, ok := err.(*RateLimitedError); !ok {
		t.Fatalf("expected RateLimitedError, got %T: %v", err, err)
	}
}

func TestTruncatedOutputRetriesOnceWithDoubleBudget(t *testing.T) {
	var budgets []float64
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var req map[string]any
		json.NewDecoder(r.Body).Decode(&req)
		budgets = append(budgets, req["max_tokens"].(float64))
		choice := map[string]any{"message": map[string]any{"content": `{"reply":"cut`}, "finish_reason": "length"}
		if len(budgets) == 2 {
			choice = map[string]any{"message": map[string]any{"content": `{"reply":"done"}`}, "finish_reason": "stop"}
		}
		json.NewEncoder(w).Encode(map[string]any{"choices": []any{choice}})
	}))
	defer srv.Close()

	var out struct {
		Reply string `json:"reply"`
	}
	err := NewClient("test-key", srv.URL).CompleteJSON(context.Background(),
		[]Message{{Role: "user", Content: "hi"}}, Options{Model: Model, MaxTokens: 900}, &out)
	if err != nil || out.Reply != "done" {
		t.Fatalf("got %+v, %v", out, err)
	}
	if len(budgets) != 2 || budgets[0] != 900 || budgets[1] != 1800 {
		t.Fatalf("max_tokens per call = %v, want [900 1800]", budgets)
	}
}

func TestTruncatedTwiceReturnsErrTruncated(t *testing.T) {
	calls := 0
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		json.NewEncoder(w).Encode(map[string]any{"choices": []any{
			map[string]any{"message": map[string]any{"content": `{"reply":"cut`}, "finish_reason": "length"},
		}})
	}))
	defer srv.Close()

	_, err := NewClient("test-key", srv.URL).Complete(context.Background(),
		[]Message{{Role: "user", Content: "hi"}}, Options{Model: Model, MaxTokens: 100})
	if !errors.Is(err, ErrTruncated) || calls != 2 {
		t.Fatalf("got %v after %d calls, want ErrTruncated after 2", err, calls)
	}
}

func TestWithModelSwapsTheModelAndSetsReasoningEffort(t *testing.T) {
	var received map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		json.NewDecoder(r.Body).Decode(&received)
		json.NewEncoder(w).Encode(map[string]any{
			"choices": []map[string]any{{"message": map[string]any{"content": `{"amount": 1}`}}},
		})
	}))
	defer srv.Close()

	var out map[string]any
	client := NewClient("test-key", srv.URL).WithModel("z-ai/glm-5.3-flash", "minimal")
	if err := client.CompleteJSON(context.Background(), []Message{{Role: "user", Content: "x"}}, Options{Model: Model}, &out); err != nil {
		t.Fatal(err)
	}
	got, _ := json.Marshal(map[string]any{"model": received["model"], "reasoning": received["reasoning"]})
	if want := `{"model":"z-ai/glm-5.3-flash","reasoning":{"effort":"minimal"}}`; string(got) != want {
		t.Fatalf("request = %s, want %s", got, want)
	}
}

func TestCompleteTurnSendsToolsAndReadsToolCalls(t *testing.T) {
	var received map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		json.NewDecoder(r.Body).Decode(&received)
		w.Write([]byte(`{"choices":[{"message":{"content":"","tool_calls":[
			{"id":"call_1","type":"function","function":{"name":"get_debts","arguments":"{}"}},
			{"id":"call_2","type":"function","function":{"name":"forecast","arguments":"{\"currency\":\"MYR\"}"}}
		]},"finish_reason":"tool_calls"}]}`))
	}))
	defer srv.Close()

	messages := []Message{
		{Role: "system", Content: "sys"},
		{Role: "user", Content: "who owes me?"},
		{Role: "assistant", ToolCalls: []ToolCall{NewToolCall("call_0", "get_context", "{}")}},
		{Role: "tool", ToolCallID: "call_0", Content: `{"today":"2026-12-06"}`},
	}
	out, err := NewClient("test-key", srv.URL).CompleteTurn(context.Background(), messages, Options{
		Model:             Model,
		Tools:             json.RawMessage(`[{"type":"function","function":{"name":"get_debts","parameters":{"type":"object"}}}]`),
		ToolChoice:        "auto",
		ParallelToolCalls: true,
	})
	if err != nil {
		t.Fatal(err)
	}
	if want := []ToolCall{NewToolCall("call_1", "get_debts", "{}"), NewToolCall("call_2", "forecast", `{"currency":"MYR"}`)}; !reflect.DeepEqual(out.ToolCalls, want) {
		t.Fatalf("tool calls %+v, want %+v", out.ToolCalls, want)
	}

	got, _ := json.Marshal(map[string]any{
		"messages": received["messages"], "tools": received["tools"], "tool_choice": received["tool_choice"],
		"parallel_tool_calls": received["parallel_tool_calls"], "provider": received["provider"],
		"response_format": received["response_format"],
	})
	want := `{"messages":[{"content":"sys","role":"system"},{"content":"who owes me?","role":"user"},` +
		`{"content":null,"role":"assistant","tool_calls":[{"function":{"arguments":"{}","name":"get_context"},"id":"call_0","type":"function"}]},` +
		`{"content":"{\"today\":\"2026-12-06\"}","role":"tool","tool_call_id":"call_0"}],` +
		`"parallel_tool_calls":true,"provider":{"data_collection":"deny","require_parameters":true,"zdr":true},"response_format":null,` +
		`"tool_choice":"auto","tools":[{"function":{"name":"get_debts","parameters":{"type":"object"}},"type":"function"}]}`
	if string(got) != want {
		t.Fatalf("request =\n%s\nwant\n%s", got, want)
	}
}

func TestCompleteWithoutToolsSendsNoToolFields(t *testing.T) {
	var received map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		json.NewDecoder(r.Body).Decode(&received)
		w.Write([]byte(`{"choices":[{"message":{"content":"hi"},"finish_reason":"stop"}]}`))
	}))
	defer srv.Close()

	if _, err := NewClient("test-key", srv.URL).Complete(context.Background(), []Message{{Role: "user", Content: "x"}}, Options{Model: Model, ToolChoice: "auto"}); err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{"tools", "tool_choice", "parallel_tool_calls"} {
		if _, ok := received[key]; ok {
			t.Errorf("sent %s without tools", key)
		}
	}
}

func TestLeanParamsDropTemperatureAndParallelToolCallsOnly(t *testing.T) {
	var received map[string]any
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		received = nil
		json.NewDecoder(r.Body).Decode(&received)
		w.Write([]byte(`{"choices":[{"message":{"content":"hi"},"finish_reason":"stop"}]}`))
	}))
	defer srv.Close()

	opts := Options{
		Model:             Model,
		Temperature:       0.3,
		Tools:             json.RawMessage(`[{"type":"function","function":{"name":"get_debts","parameters":{"type":"object"}}}]`),
		ToolChoice:        "auto",
		ParallelToolCalls: true,
	}
	shape := func(client *Client) string {
		if _, err := client.CompleteTurn(context.Background(), []Message{{Role: "user", Content: "x"}}, opts); err != nil {
			t.Fatal(err)
		}
		got, _ := json.Marshal(map[string]any{
			"temperature": received["temperature"], "parallel_tool_calls": received["parallel_tool_calls"],
			"provider": received["provider"], "reasoning": received["reasoning"],
		})
		return string(got)
	}

	client := NewClient("test-key", srv.URL)
	if got, want := shape(client), `{"parallel_tool_calls":true,"provider":{"data_collection":"deny","require_parameters":true,"zdr":true},"reasoning":{"enabled":false},"temperature":0.3}`; got != want {
		t.Fatalf("production request = %s, want %s", got, want)
	}
	if got, want := shape(client.WithLeanParams()), `{"parallel_tool_calls":null,"provider":{"data_collection":"deny","require_parameters":true,"zdr":true},"reasoning":{"enabled":false},"temperature":null}`; got != want {
		t.Fatalf("lean request = %s, want %s", got, want)
	}
	for _, key := range []string{"temperature", "parallel_tool_calls"} {
		if _, ok := received[key]; ok {
			t.Errorf("lean request sent %s", key)
		}
	}
}
