// Package contract holds the AI wire contract to the TypeScript side: the golden fixtures in
// packages/types/fixtures/ai, which @repo/types parses with Zod, decode here into the Go structs.
package contract

import (
	"bytes"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"reflect"
	"slices"
	"strings"
	"testing"

	"github.com/gin-gonic/gin/binding"
	"github.com/kaiz404/moni/backend/internal/budget"
	"github.com/kaiz404/moni/backend/internal/chat"
	"github.com/kaiz404/moni/backend/internal/extract"
	"github.com/kaiz404/moni/backend/internal/places"
)

const fixtureDir = "../../../../packages/types/fixtures/ai"

// shape is the Go struct one fixture decodes into. A request must also pass the handler's binding
// rules; a response must encode back to the fixture exactly, so Go sends what the client parses.
type shape struct {
	target   func() any
	response bool
}

var shapes = map[string]shape{
	"extract-text-request":                   {func() any { return &extract.TextRequest{} }, false},
	"extract-image-request":                  {func() any { return &extract.ImageRequest{} }, false},
	"extract-image-url-request":              {func() any { return &extract.ImageRequest{} }, false},
	"extract-notification-request":           {func() any { return &extract.NotificationRequest{} }, false},
	"extract-result-ok":                      {func() any { return &extract.Result{} }, true},
	"extract-result-skipped":                 {func() any { return &extract.Result{} }, true},
	"extract-result-unavailable":             {func() any { return &extract.Result{} }, true},
	"chat-analyze-request":                   {func() any { return &chat.AnalyzeRequest{} }, false},
	"chat-analyze-result-ok":                 {func() any { return &chat.AnalyzeResult{} }, true},
	"chat-analyze-result-unavailable":        {func() any { return &chat.AnalyzeResult{} }, true},
	"chat-step-request":                      {func() any { return &chat.StepRequest{} }, false},
	"chat-step-result-answer":                {func() any { return &chat.StepResult{} }, true},
	"chat-step-result-tools":                 {func() any { return &chat.StepResult{} }, true},
	"chat-step-result-unavailable":           {func() any { return &chat.StepResult{} }, true},
	"budget-suggest-request":                 {func() any { return &budget.Request{} }, false},
	"budget-suggest-result-questions":        {func() any { return &budget.Result{} }, true},
	"budget-suggest-result-suggestion":       {func() any { return &budget.Result{} }, true},
	"budget-suggest-result-unavailable":      {func() any { return &budget.Result{} }, true},
	"places-autocomplete-request":            {func() any { return &places.AutocompleteRequest{} }, false},
	"places-autocomplete-result-ok":          {func() any { return &places.AutocompleteResult{} }, true},
	"places-autocomplete-result-unavailable": {func() any { return &places.AutocompleteResult{} }, true},
	"places-details-request":                 {func() any { return &places.DetailsRequest{} }, false},
	"places-details-result-ok":               {func() any { return &places.DetailsResult{} }, true},
	"places-details-result-not-found":        {func() any { return &places.DetailsResult{} }, true},
	"places-details-result-unavailable":      {func() any { return &places.DetailsResult{} }, true},
}

func TestEveryFixtureHasAShape(t *testing.T) {
	entries, err := os.ReadDir(fixtureDir)
	if err != nil {
		t.Fatal(err)
	}
	var files, named []string
	for _, e := range entries {
		if name, ok := strings.CutSuffix(e.Name(), ".json"); ok {
			files = append(files, name)
		}
	}
	for name := range shapes {
		named = append(named, name)
	}
	slices.Sort(files)
	slices.Sort(named)
	if !slices.Equal(files, named) {
		t.Fatalf("fixture files %v, shapes %v", files, named)
	}
}

func TestFixturesDecodeStrictly(t *testing.T) {
	for name, s := range shapes {
		t.Run(name, func(t *testing.T) {
			raw, err := os.ReadFile(filepath.Join(fixtureDir, name+".json"))
			if err != nil {
				t.Fatal(err)
			}
			target := s.target()
			dec := json.NewDecoder(bytes.NewReader(raw))
			dec.DisallowUnknownFields()
			if err := dec.Decode(target); err != nil {
				t.Fatalf("decode: %v", err)
			}
			if !s.response {
				if err := binding.Validator.ValidateStruct(target); err != nil {
					t.Fatalf("binding rules refuse it: %v", err)
				}
				return
			}
			encoded, err := json.Marshal(target)
			if err != nil {
				t.Fatal(err)
			}
			var want, got any
			json.Unmarshal(raw, &want)
			json.Unmarshal(encoded, &got)
			if !reflect.DeepEqual(got, want) {
				t.Fatalf("Go encodes\n%s\nthe fixture says\n%s", encoded, raw)
			}
		})
	}
}

// The step caps are enforced on both sides: the app stops sending turns, the backend forces an answer.
func TestStepCapsMatchTheTypeScript(t *testing.T) {
	src, err := os.ReadFile("../../../../packages/types/src/chat-agent.ts")
	if err != nil {
		t.Fatal(err)
	}
	for name, want := range map[string]int{"AGENT_MAX_ROUNDS": chat.AgentMaxRounds, "AGENT_MAX_CALLS": chat.AgentMaxCalls} {
		if line := fmt.Sprintf("export const %s = %d;", name, want); !strings.Contains(string(src), line) {
			t.Errorf("chat-agent.ts lacks %q", line)
		}
	}
	if !strings.Contains(string(src), "turns: z.array(agentTurnSchema).max(2 * AGENT_MAX_ROUNDS + AGENT_MAX_CALLS)") {
		t.Error("chat-agent.ts caps turns some other way; mirror it in StepRequest.Turns")
	}
	field, _ := reflect.TypeOf(chat.StepRequest{}).FieldByName("Turns")
	if want := fmt.Sprintf("max=%d,", 2*chat.AgentMaxRounds+chat.AgentMaxCalls); !strings.Contains(field.Tag.Get("binding"), want) {
		t.Errorf("StepRequest.Turns binding %q, want %s", field.Tag.Get("binding"), want)
	}
}
