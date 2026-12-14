// Package llm is a minimal client for OpenRouter's OpenAI-compatible chat
// completions API with JSON-mode output, tool calling and 429 handling.
package llm

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/kaiz404/moni/backend/internal/tracing"
)

type Client struct {
	apiKey  string
	baseURL string
	http    *http.Client
	// model is the one model every call uses: Model, or the one the eval server compares on the eval
	// suites. reasoningEffort turns reasoning on at that effort; only the eval server sets it.
	model           string
	reasoningEffort string
	// lean drops temperature and parallel_tool_calls, which no ZDR host for some models accepts
	// under require_parameters. Only the eval server sets it.
	lean bool
}

// WithModel returns a client that sends every call to model, with reasoning at effort when it is
// not empty (some models refuse reasoning off). For the eval server only.
func (c *Client) WithModel(model, effort string) *Client {
	out := *c
	out.model, out.reasoningEffort = model, effort
	return &out
}

// WithLeanParams returns a client that sends no temperature and no parallel_tool_calls. For the
// eval server only.
func (c *Client) WithLeanParams() *Client {
	out := *c
	out.lean = true
	return &out
}

func NewClient(apiKey, baseURL string) *Client {
	return &Client{
		apiKey:  apiKey,
		baseURL: strings.TrimRight(baseURL, "/"),
		http:    &http.Client{Timeout: 60 * time.Second},
		model:   Model,
	}
}

// Message content parts for multimodal (vision) requests.
type ContentPart struct {
	Type     string    `json:"type"`
	Text     string    `json:"text,omitempty"`
	ImageURL *ImageURL `json:"image_url,omitempty"`
}

type ImageURL struct {
	URL string `json:"url"`
}

// Message is a chat message. Content must be a string for text-only
// requests or []ContentPart for multimodal requests. An assistant message that called tools
// carries ToolCalls; the "tool" message answering one carries its ToolCallID.
type Message struct {
	Role       string     `json:"role"`
	Content    any        `json:"content"`
	ToolCalls  []ToolCall `json:"tool_calls,omitempty"`
	ToolCallID string     `json:"tool_call_id,omitempty"`
}

// ToolCall is one function call the model asked for. Arguments is the model's JSON, as text.
type ToolCall struct {
	ID       string `json:"id"`
	Type     string `json:"type"`
	Function struct {
		Name      string `json:"name"`
		Arguments string `json:"arguments"`
	} `json:"function"`
}

// NewToolCall builds a function call the way the model sends one.
func NewToolCall(id, name, arguments string) ToolCall {
	call := ToolCall{ID: id, Type: "function"}
	call.Function.Name, call.Function.Arguments = name, arguments
	return call
}

// Completion is the model's turn: text, tool calls, or both.
type Completion struct {
	Content   string
	ToolCalls []ToolCall
}

type chatRequest struct {
	Model          string    `json:"model"`
	Messages       []Message `json:"messages"`
	Temperature    *float64  `json:"temperature,omitempty"`
	MaxTokens      int       `json:"max_tokens,omitempty"`
	ResponseFormat *struct {
		Type string `json:"type"`
	} `json:"response_format,omitempty"`
	Tools             json.RawMessage `json:"tools,omitempty"`
	ToolChoice        string          `json:"tool_choice,omitempty"`
	ParallelToolCalls *bool           `json:"parallel_tool_calls,omitempty"`
	// Reasoning is off: even low effort spent the whole token budget before the JSON in the benchmark.
	Reasoning struct {
		Enabled *bool  `json:"enabled,omitempty"`
		Effort  string `json:"effort,omitempty"`
	} `json:"reasoning"`
	// RequireParameters keeps requests off upstream hosts that would silently ignore JSON mode. ZDR
	// and DataCollection "deny" keep bank alerts, receipts and chat off hosts that store or train
	// on prompts.
	Provider struct {
		RequireParameters bool   `json:"require_parameters"`
		ZDR               bool   `json:"zdr"`
		DataCollection    string `json:"data_collection"`
	} `json:"provider"`
}

type chatResponse struct {
	Choices []struct {
		Message struct {
			Content   string     `json:"content"`
			ToolCalls []ToolCall `json:"tool_calls"`
		} `json:"message"`
		FinishReason string `json:"finish_reason"`
	} `json:"choices"`
	Usage struct {
		PromptTokens     int      `json:"prompt_tokens"`
		CompletionTokens int      `json:"completion_tokens"`
		Cost             *float64 `json:"cost"`
	} `json:"usage"`
	Error *struct {
		Message string `json:"message"`
	} `json:"error"`
}

// ErrTruncated means the model hit max_tokens before finishing its answer.
var ErrTruncated = errors.New("llm: output truncated at max_tokens")

// ErrBadJSON means the model answered but the answer did not parse as JSON.
var ErrBadJSON = errors.New("llm: model returned invalid JSON")

// RateLimitedError signals a 429 with the suggested wait.
type RateLimitedError struct {
	RetryAfter time.Duration
}

func (e *RateLimitedError) Error() string {
	return fmt.Sprintf("llm rate limited, retry after %s", e.RetryAfter)
}

type Options struct {
	// Name labels the call in traces by what it does, e.g. "read-receipt".
	Name        string
	Temperature float64
	MaxTokens   int
	// JSONMode asks for a JSON object response.
	JSONMode bool
	// MaxRetryWait caps how long a single 429 retry may wait; 0 disables
	// the retry entirely (fail fast for latency-sensitive flows).
	MaxRetryWait time.Duration
	// Tools is the OpenAI-style function list. Empty sends none.
	Tools json.RawMessage
	// ToolChoice is "auto", "none" or "required"; empty leaves the provider's default.
	ToolChoice string
	// ParallelToolCalls lets the model ask for several tools in one turn. Sent only with Tools.
	ParallelToolCalls bool
}

// Complete runs one chat completion and returns the raw text content. Output cut
// off at max_tokens is retried once with double the budget.
func (c *Client) Complete(ctx context.Context, messages []Message, opts Options) (string, error) {
	out, err := c.CompleteTurn(ctx, messages, opts)
	return out.Content, err
}

// CompleteTurn is Complete for calls that may answer with tool calls instead of text.
func (c *Client) CompleteTurn(ctx context.Context, messages []Message, opts Options) (Completion, error) {
	out, err := c.completeWithRateLimitRetry(ctx, messages, opts)
	if errors.Is(err, ErrTruncated) && opts.MaxTokens > 0 {
		opts.MaxTokens *= 2
		return c.completeWithRateLimitRetry(ctx, messages, opts)
	}
	return out, err
}

func (c *Client) completeWithRateLimitRetry(ctx context.Context, messages []Message, opts Options) (Completion, error) {
	out, err := c.completeOnce(ctx, messages, opts)
	if err == nil {
		return out, nil
	}
	var rle *RateLimitedError
	if errors.As(err, &rle) && opts.MaxRetryWait > 0 && rle.RetryAfter <= opts.MaxRetryWait {
		select {
		case <-time.After(rle.RetryAfter):
		case <-ctx.Done():
			return Completion{}, ctx.Err()
		}
		return c.completeOnce(ctx, messages, opts)
	}
	return Completion{}, err
}

// completeOnce makes one request, traced as one Langfuse generation.
func (c *Client) completeOnce(ctx context.Context, messages []Message, opts Options) (Completion, error) {
	params := map[string]any{"temperature": opts.Temperature, "max_tokens": opts.MaxTokens, "json_mode": opts.JSONMode}
	if len(opts.Tools) > 0 {
		params["tool_choice"] = opts.ToolChoice
	}
	gen := tracing.StartGeneration(ctx, opts.Name, c.model, params, messages)
	out, usage, err := c.send(ctx, messages, opts)
	var rle *RateLimitedError
	gen.End(traceOutput(out), usage, err, errors.Is(err, ErrTruncated) || errors.As(err, &rle))
	if err != nil {
		return Completion{}, err
	}
	return out, nil
}

// traceOutput is the text a generation shows: the content, then any tool calls as JSON.
func traceOutput(out Completion) string {
	if len(out.ToolCalls) == 0 {
		return out.Content
	}
	calls, _ := json.Marshal(out.ToolCalls)
	return strings.TrimSpace(out.Content + "\n" + string(calls))
}

func (c *Client) send(ctx context.Context, messages []Message, opts Options) (Completion, tracing.Usage, error) {
	var usage tracing.Usage
	reqBody := chatRequest{
		Model:     c.model,
		Messages:  messages,
		MaxTokens: opts.MaxTokens,
	}
	if !c.lean {
		temperature := opts.Temperature
		reqBody.Temperature = &temperature
	}
	if c.reasoningEffort != "" {
		reqBody.Reasoning.Effort = c.reasoningEffort
	} else {
		off := false
		reqBody.Reasoning.Enabled = &off
	}
	reqBody.Provider.RequireParameters = true
	reqBody.Provider.ZDR = true
	reqBody.Provider.DataCollection = "deny"
	if opts.JSONMode {
		reqBody.ResponseFormat = &struct {
			Type string `json:"type"`
		}{Type: "json_object"}
	}
	if len(opts.Tools) > 0 {
		reqBody.Tools = opts.Tools
		reqBody.ToolChoice = opts.ToolChoice
		if !c.lean {
			parallel := opts.ParallelToolCalls
			reqBody.ParallelToolCalls = &parallel
		}
	}

	payload, err := json.Marshal(reqBody)
	if err != nil {
		return Completion{}, usage, err
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost,
		c.baseURL+"/chat/completions", bytes.NewReader(payload))
	if err != nil {
		return Completion{}, usage, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+c.apiKey)

	res, err := c.http.Do(req)
	if err != nil {
		return Completion{}, usage, err
	}
	defer res.Body.Close()

	body, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return Completion{}, usage, err
	}

	if res.StatusCode == http.StatusTooManyRequests {
		wait := 10 * time.Second
		if s := res.Header.Get("retry-after"); s != "" {
			if secs, err := strconv.Atoi(s); err == nil {
				wait = time.Duration(secs) * time.Second
			}
		}
		return Completion{}, usage, &RateLimitedError{RetryAfter: wait}
	}
	if res.StatusCode != http.StatusOK {
		var parsed chatResponse
		if json.Unmarshal(body, &parsed) == nil && parsed.Error != nil {
			// Some hosts validate JSON mode themselves and refuse their own unparseable output with a 400.
			if opts.JSONMode && res.StatusCode == http.StatusBadRequest && strings.Contains(parsed.Error.Message, "generate JSON") {
				return Completion{}, usage, fmt.Errorf("%w: llm %d: %s", ErrBadJSON, res.StatusCode, parsed.Error.Message)
			}
			return Completion{}, usage, fmt.Errorf("llm %d: %s", res.StatusCode, parsed.Error.Message)
		}
		return Completion{}, usage, fmt.Errorf("llm %d: %s", res.StatusCode, truncate(string(body), 200))
	}

	var parsed chatResponse
	if err := json.Unmarshal(body, &parsed); err != nil {
		return Completion{}, usage, fmt.Errorf("llm: invalid response body: %w", err)
	}
	usage = tracing.Usage{InputTokens: parsed.Usage.PromptTokens, OutputTokens: parsed.Usage.CompletionTokens, Cost: parsed.Usage.Cost}
	if len(parsed.Choices) == 0 {
		return Completion{}, usage, fmt.Errorf("llm: empty choices")
	}
	msg := parsed.Choices[0].Message
	out := Completion{Content: msg.Content, ToolCalls: msg.ToolCalls}
	if parsed.Choices[0].FinishReason == "length" {
		return out, usage, ErrTruncated
	}
	return out, usage, nil
}

// CompleteJSON runs a completion in JSON mode and unmarshals the result
// into out. Strips markdown fences if the model added them anyway.
func (c *Client) CompleteJSON(ctx context.Context, messages []Message, opts Options, out any) error {
	opts.JSONMode = true
	content, err := c.Complete(ctx, messages, opts)
	if err != nil {
		return err
	}
	cleaned := ExtractJSON(content)
	if err := json.Unmarshal([]byte(cleaned), out); err != nil {
		return fmt.Errorf("%w: %w", ErrBadJSON, err)
	}
	return nil
}

// ExtractJSON pulls the first JSON object out of model output, tolerating
// markdown fences and stray prose.
func ExtractJSON(s string) string {
	s = strings.TrimSpace(s)
	if fenced, ok := strings.CutPrefix(s, "```json"); ok {
		s = fenced
	} else if fenced, ok := strings.CutPrefix(s, "```"); ok {
		s = fenced
	}
	s = strings.TrimSuffix(strings.TrimSpace(s), "```")
	start := strings.IndexByte(s, '{')
	end := strings.LastIndexByte(s, '}')
	if start >= 0 && end > start {
		return s[start : end+1]
	}
	return s
}

func truncate(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n] + "…"
}
