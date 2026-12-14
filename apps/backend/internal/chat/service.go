package chat

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"
	"unicode/utf16"

	"github.com/kaiz404/moni/backend/internal/llm"
)

type Service struct {
	llm   *llm.Client
	tools toolList
}

func NewService(client *llm.Client) *Service {
	return &Service{llm: client, tools: mustParseTools(agentToolsJSON)}
}

func (s *Service) Analyze(ctx context.Context, req AnalyzeRequest) AnalyzeResult {
	if len(strings.TrimSpace(req.Message)) == 0 {
		return AnalyzeResult{Status: "unavailable", Reason: "Message is required"}
	}

	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()

	messages := conversation(systemPrompt(req.Tone), req.History, req.Snapshot, req.Message)

	var out struct {
		Reply string `json:"reply"`
	}
	err := s.llm.CompleteJSON(ctx, messages,
		llm.Options{Name: "answer-question", Temperature: 0.35, MaxTokens: 900, MaxRetryWait: 10 * time.Second},
		&out,
	)
	if err != nil {
		return AnalyzeResult{Status: "unavailable", Reason: "Analysis failed: " + err.Error()}
	}

	reply := strings.TrimSpace(out.Reply)
	if reply == "" {
		return AnalyzeResult{Status: "unavailable", Reason: "Analysis returned empty reply"}
	}

	return AnalyzeResult{
		Status:  "ok",
		Reply:   Clamp(GlossaryReply(reply), 2000),
		ModelID: llm.Model,
	}
}

// Clamp keeps s within max UTF-16 code units, the length Zod's max() checks on the client.
func Clamp(s string, max int) string {
	if utf16Len(s) <= max {
		return s
	}
	var b strings.Builder
	n := 0
	for _, r := range s {
		w := utf16.RuneLen(r)
		if n+w > max-1 {
			break
		}
		b.WriteRune(r)
		n += w
	}
	return b.String() + "…"
}

func utf16Len(s string) int {
	n := 0
	for _, r := range s {
		n += utf16.RuneLen(r)
	}
	return n
}

// ValidateSnapshot ensures the snapshot JSON is parseable before sending to the model.
func ValidateSnapshot(raw json.RawMessage) error {
	var m map[string]json.RawMessage
	if err := json.Unmarshal(raw, &m); err != nil {
		return fmt.Errorf("invalid snapshot: %w", err)
	}
	return nil
}
