package chat

import "encoding/json"

type HistoryMessage struct {
	Role    string `json:"role" binding:"required,oneof=user assistant"`
	Content string `json:"content" binding:"required,max=4000"`
}

type AnalyzeRequest struct {
	Message  string           `json:"message" binding:"required,min=1,max=2000"`
	Snapshot json.RawMessage  `json:"snapshot" binding:"required"`
	History  []HistoryMessage `json:"history,omitempty" binding:"max=12,dive"`
	// The voice the user picked for Moni. Empty or unknown means friendly, so older and newer
	// clients both keep working.
	Tone string `json:"tone,omitempty" binding:"max=32"`
}

type AnalyzeResult struct {
	Status  string `json:"status"` // "ok" | "unavailable"
	Reply   string `json:"reply,omitempty"`
	ModelID string `json:"modelId,omitempty"`
	Reason  string `json:"reason,omitempty"`
}

// Agentic Ask Moni, POST /v1/chat/step. Mirrors packages/types/src/chat-agent.ts.

// AgentMaxRounds and AgentMaxCalls cap one question: tool rounds, and tool calls across them.
const (
	AgentMaxRounds = 2
	AgentMaxCalls  = 8
)

type ToolCall struct {
	ID   string `json:"id" binding:"required,max=128"`
	Name string `json:"name" binding:"required,max=64"`
	// Arguments is the model's JSON arguments, as text.
	Arguments string `json:"arguments" binding:"max=8000"`
}

// Turn is one step of the question so far: the model's tool calls (role assistant) or the
// app's result for one of them (role tool).
type Turn struct {
	Role    string     `json:"role" binding:"required,oneof=assistant tool"`
	Calls   []ToolCall `json:"calls,omitempty" binding:"max=8,dive"`
	CallID  string     `json:"callId,omitempty" binding:"max=128"`
	Name    string     `json:"name,omitempty" binding:"max=64"`
	Content string     `json:"content,omitempty" binding:"max=12000"`
}

type StepRequest struct {
	Message  string           `json:"message" binding:"required,min=1,max=2000"`
	Snapshot json.RawMessage  `json:"snapshot" binding:"required"`
	History  []HistoryMessage `json:"history,omitempty" binding:"max=12,dive"`
	Tone     string           `json:"tone,omitempty" binding:"max=32"`
	Turns    []Turn           `json:"turns" binding:"required,max=20,dive"`
}

type StepResult struct {
	Status  string     `json:"status"`         // "ok" | "unavailable"
	Kind    string     `json:"kind,omitempty"` // "answer" | "tools" when ok
	Reply   string     `json:"reply,omitempty"`
	Calls   []ToolCall `json:"calls,omitempty"`
	ModelID string     `json:"modelId,omitempty"`
	Reason  string     `json:"reason,omitempty"`
}
