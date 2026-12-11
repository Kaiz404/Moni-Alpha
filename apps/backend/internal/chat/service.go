package chat

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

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
		Reply:   clamp(GlossaryReply(reply), 2000),
		ModelID: llm.Model,
	}
}

func clamp(s string, max int) string {
	runes := []rune(s)
	if len(runes) <= max {
		return s
	}
	return string(runes[:max-1]) + "…"
}

// ValidateSnapshot ensures the snapshot JSON is parseable before sending to the model.
func ValidateSnapshot(raw json.RawMessage) error {
	var m map[string]json.RawMessage
	if err := json.Unmarshal(raw, &m); err != nil {
		return fmt.Errorf("invalid snapshot: %w", err)
	}
	return nil
}
