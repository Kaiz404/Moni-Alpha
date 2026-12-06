package chat

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"reflect"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/kaiz404/moni/backend/internal/llm"
)

// turn is one scripted model response: text, or tool calls as the provider sends them.
type turn struct {
	content string
	calls   []llm.ToolCall
}

type stepModel struct {
	mu       sync.Mutex
	turns    []turn
	requests []map[string]any
}

func (m *stepModel) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	var body map[string]any
	json.NewDecoder(r.Body).Decode(&body)
	m.mu.Lock()
	m.requests = append(m.requests, body)
	next := turn{}
	if len(m.turns) > 0 {
		next, m.turns = m.turns[0], m.turns[1:]
	}
	m.mu.Unlock()
	if next.content == "" && next.calls == nil {
		w.WriteHeader(http.StatusInternalServerError)
		w.Write([]byte(`{"error":{"message":"no scripted turn"}}`))
		return
	}
	json.NewEncoder(w).Encode(map[string]any{"choices": []any{map[string]any{
		"message":       map[string]any{"content": next.content, "tool_calls": next.calls},
		"finish_reason": "stop",
	}}})
}

// toolChoices lists each request's tool_choice, "" when it sent no tools.
func (m *stepModel) toolChoices() []string {
	out := make([]string, len(m.requests))
	for i, r := range m.requests {
		out[i], _ = r["tool_choice"].(string)
	}
	return out
}

func (m *stepModel) messages(i int) []map[string]any {
	raw, _ := json.Marshal(m.requests[i]["messages"])
	var out []map[string]any
	json.Unmarshal(raw, &out)
	return out
}

func newStepService(t *testing.T, turns ...turn) (*Service, *stepModel) {
	t.Helper()
	raw, err := os.ReadFile("testdata/agent_tools.json")
	if err != nil {
		t.Fatal(err)
	}
	model := &stepModel{turns: turns}
	srv := httptest.NewServer(model)
	t.Cleanup(srv.Close)
	return &Service{llm: llm.NewClient("test", srv.URL), tools: mustParseTools(raw)}, model
}

func call(id, name, args string) llm.ToolCall { return llm.NewToolCall(id, name, args) }

var snapshot = json.RawMessage(`{"schema":"finance_assistant_tool_v4","currencies":{"MYR":{"rolling30":{"current":{"expenseTotal":1116.2}}}}}`)

// askedDebts is a question one round in: the model asked for debts and the app answered.
func askedDebts() []Turn {
	return []Turn{
		{Role: "assistant", Calls: []ToolCall{{ID: "c1", Name: "get_debts", Arguments: "{}"}}},
		{Role: "tool", CallID: "c1", Name: "get_debts", Content: `{"owedToYou":[{"name":"Ali","amount":"RM120.00"}]}`},
	}
}

func TestStepReturnsTheModelsToolCalls(t *testing.T) {
	svc, model := newStepService(t, turn{calls: []llm.ToolCall{
		call("a", "get_debts", ""),
		call("b", "aggregate_transactions", `{"groupBy":"merchant"}`),
	}})
	res := svc.Step(t.Context(), StepRequest{
		Message: "who owes me, and where do I spend most?", Snapshot: snapshot, Turns: []Turn{},
		History: []HistoryMessage{{Role: "user", Content: "hi"}, {Role: "assistant", Content: "hello"}},
	})

	want := StepResult{Status: "ok", Kind: "tools", ModelID: llm.Model, Calls: []ToolCall{
		{ID: "a", Name: "get_debts", Arguments: "{}"},
		{ID: "b", Name: "aggregate_transactions", Arguments: `{"groupBy":"merchant"}`},
	}}
	if !reflect.DeepEqual(res, want) {
		t.Fatalf("got %+v", res)
	}
	req := model.requests[0]
	if req["tool_choice"] != "auto" || req["parallel_tool_calls"] != true || len(req["tools"].([]any)) != 3 || req["response_format"] != nil {
		t.Fatalf("tool fields: choice %v parallel %v tools %v format %v", req["tool_choice"], req["parallel_tool_calls"], req["tools"], req["response_format"])
	}
	var roles []string
	for _, m := range model.messages(0) {
		roles = append(roles, m["role"].(string))
	}
	if got := strings.Join(roles, ","); got != "system,user,assistant,user" {
		t.Fatalf("roles %s", got)
	}
	if last := model.messages(0)[3]["content"].(string); !strings.Contains(last, `"expenseTotal":"RM1,116.20"`) || !strings.HasSuffix(last, "who owes me, and where do I spend most?") {
		t.Fatalf("question message %q", last)
	}
}

func TestStepSendsTurnsAfterTheQuestionAndAnswers(t *testing.T) {
	svc, model := newStepService(t, turn{content: "Ali owes you RM120.00."})
	res := svc.Step(t.Context(), StepRequest{Message: "who owes me?", Snapshot: snapshot, Turns: askedDebts()})

	if want := (StepResult{Status: "ok", Kind: "answer", Reply: "Ali owes you RM120.00.", ModelID: llm.Model}); !reflect.DeepEqual(res, want) {
		t.Fatalf("got %+v", res)
	}
	msgs := model.messages(0)
	got, _ := json.Marshal(msgs[2:])
	want := `[{"content":null,"role":"assistant","tool_calls":[{"function":{"arguments":"{}","name":"get_debts"},"id":"c1","type":"function"}]},` +
		`{"content":"{\"owedToYou\":[{\"name\":\"Ali\",\"amount\":\"RM120.00\"}]}","role":"tool","tool_call_id":"c1"}]`
	if string(got) != want {
		t.Fatalf("turn messages\n%s\nwant\n%s", got, want)
	}
	if model.toolChoices()[0] != "auto" {
		t.Fatalf("tool choice %v", model.toolChoices())
	}
}

// atRoundCap is a question that has used every tool round: debts, then the top merchant, then
// get_context for any rounds the cap allows past two.
func atRoundCap() []Turn {
	turns := append(askedDebts(),
		Turn{Role: "assistant", Calls: []ToolCall{{ID: "c2", Name: "aggregate_transactions", Arguments: `{"groupBy":"merchant"}`}}},
		Turn{Role: "tool", CallID: "c2", Name: "aggregate_transactions", Content: `{"top":"Grab RM88.50"}`},
	)
	for i := 3; i <= AgentMaxRounds; i++ {
		id := fmt.Sprintf("c%d", i)
		turns = append(turns,
			Turn{Role: "assistant", Calls: []ToolCall{{ID: id, Name: "get_context", Arguments: "{}"}}},
			Turn{Role: "tool", CallID: id, Name: "get_context", Content: `{"today":"2026-12-06"}`})
	}
	return turns
}

func TestStepForcesAnAnswerAtTheRoundCap(t *testing.T) {
	svc, model := newStepService(t, turn{content: "Ali owes you RM120.00, and Grab is your top spend at RM88.50."})
	res := svc.Step(t.Context(), StepRequest{Message: "who owes me?", Snapshot: snapshot, Turns: atRoundCap()})

	if res.Kind != "answer" || res.Reply != "Ali owes you RM120.00, and Grab is your top spend at RM88.50." {
		t.Fatalf("got %+v", res)
	}
	if got := model.toolChoices(); !reflect.DeepEqual(got, []string{"none"}) {
		t.Fatalf("tool choices %v, want one forced answer", got)
	}
}

func TestStepTellsAForcedAnswerThatAFailedDraftMadeNothing(t *testing.T) {
	turns := append(atRoundCap()[:len(atRoundCap())-2],
		Turn{Role: "assistant", Calls: []ToolCall{{ID: "d1", Name: "draft_split", Arguments: `{"filter":{"period":"today"},"people":["Jun"]}`}}},
		Turn{Role: "tool", CallID: "d1", Name: "draft_split", Content: `{"error":"the rows are in more than one currency (MYR, SGD)"}`},
	)
	svc, model := newStepService(t, turn{content: "Your bills are in two currencies, so nothing is drafted yet."})
	res := svc.Step(t.Context(), StepRequest{Message: "split today with Jun", Snapshot: snapshot, Turns: turns})

	if res.Reply != "Your bills are in two currencies, so nothing is drafted yet." {
		t.Fatalf("got %+v", res)
	}
	msgs := model.messages(0)
	if last := msgs[len(msgs)-1]; last["role"] != "user" || last["content"] != forcedAnswerNote {
		t.Fatalf("forced answer ends with %v", last)
	}
}

// dsml is what DeepSeek returned for a forced answer in the eval baseline (split-receipt-beers):
// its tool call written out as text, under tool_choice "none".
const dsml = "<｜DSML｜ calls>\n<｜DSML｜ invoke name=\"split_bill\">\n" +
	"<｜DSML｜ parameter name=\"transactionId\" string=\"true\">00000000-0000-4000-8400-000000000142</｜DSML｜ parameter>\n" +
	"<｜DSML｜ parameter name=\"splitType\" string=\"true\">custom</｜DSML｜ parameter>\n</｜DSML｜ invoke>\n</｜DSML｜ calls>"

func TestStepAsksAgainWithoutToolsWhenTheForcedAnswerIsNotText(t *testing.T) {
	for name, first := range map[string]string{"empty": " ", "DSML": dsml} {
		t.Run(name, func(t *testing.T) {
			svc, model := newStepService(t, turn{content: first}, turn{content: "Ali owes you RM120.00."})
			res := svc.Step(t.Context(), StepRequest{Message: "who owes me?", Snapshot: snapshot, Turns: atRoundCap()})

			if want := (StepResult{Status: "ok", Kind: "answer", Reply: "Ali owes you RM120.00.", ModelID: llm.Model}); !reflect.DeepEqual(res, want) {
				t.Fatalf("got %+v", res)
			}
			if got := model.toolChoices(); !reflect.DeepEqual(got, []string{"none", ""}) {
				t.Fatalf("tool choices %v, want the forced answer then one without tools", got)
			}
			if _, sent := model.requests[1]["tools"]; sent {
				t.Fatal("the plain retry sent the tool list")
			}
			msgs := model.messages(1)
			var roles []string
			for _, m := range msgs {
				roles = append(roles, m["role"].(string))
			}
			if got := strings.Join(roles, ","); got != "system,user,user,user" || msgs[3]["content"] != forcedAnswerNote {
				t.Fatalf("roles %s, want the question, the tool results and the note", got)
			}
			results := msgs[2]["content"].(string)
			for _, want := range []string{
				"- get_debts {}\n  result: {\"owedToYou\":[{\"name\":\"Ali\",\"amount\":\"RM120.00\"}]}\n",
				"- aggregate_transactions {\"groupBy\":\"merchant\"}\n  result: {\"top\":\"Grab RM88.50\"}\n",
				"You can't call tools any more.",
			} {
				if !strings.Contains(results, want) {
					t.Fatalf("tool results message lacks %q:\n%s", want, results)
				}
			}
		})
	}
}

func TestStepNeverReturnsToolCallMarkup(t *testing.T) {
	svc, _ := newStepService(t, turn{content: dsml}, turn{content: dsml})
	res := svc.Step(t.Context(), StepRequest{Message: "split it with Ben", Snapshot: snapshot, Turns: atRoundCap()})
	if res.Status != "unavailable" || res.Reply != "" {
		t.Fatalf("got %+v, want unavailable", res)
	}

	svc, _ = newStepService(t, turn{content: dsml}, turn{content: "I can split that with Ben once you confirm. " + dsml})
	res = svc.Step(t.Context(), StepRequest{Message: "split it with Ben", Snapshot: snapshot, Turns: atRoundCap()})
	if res.Reply != "I can split that with Ben once you confirm." {
		t.Fatalf("got %+v, want the text before the markup", res)
	}
}

func TestStepForcesAnAnswerWhenToolCallsComeBackAsText(t *testing.T) {
	svc, model := newStepService(t, turn{content: dsml}, turn{content: "Ali owes you RM120.00."})
	res := svc.Step(t.Context(), StepRequest{Message: "who owes me?", Snapshot: snapshot, Turns: askedDebts()})

	if res.Kind != "answer" || res.Reply != "Ali owes you RM120.00." {
		t.Fatalf("got %+v", res)
	}
	if got := model.toolChoices(); !reflect.DeepEqual(got, []string{"auto", "none"}) {
		t.Fatalf("tool choices %v", got)
	}
}

func TestReplyTextCutsToolCallMarkup(t *testing.T) {
	for in, want := range map[string]struct {
		text   string
		markup bool
	}{
		dsml: {"", true},
		"Done. <｜tool▁calls▁begin｜><｜tool▁call▁begin｜>function<｜tool▁sep｜>draft_split": {"Done.", true},
		"Sure <tool_call>{\"name\":\"get_debts\"}</tool_call>":                         {"Sure", true},
		"Ben owes you S$12.40 | Mei owes S$8.00.":                                      {"Ben owes you S$12.40 | Mei owes S$8.00.", false},
	} {
		text, markup := replyText(in)
		if text != want.text || markup != want.markup {
			t.Errorf("replyText(%q) = %q, %v; want %q, %v", in, text, markup, want.text, want.markup)
		}
	}
}

func TestStepForcesAnAnswerWhenCallsWouldPassTheCap(t *testing.T) {
	calls := make([]ToolCall, 6)
	turns := []Turn{{Role: "assistant", Calls: calls}}
	for i := range calls {
		id := string(rune('a' + i))
		calls[i] = ToolCall{ID: id, Name: "get_debts", Arguments: "{}"}
		turns = append(turns, Turn{Role: "tool", CallID: id, Name: "get_debts", Content: `{"owedToYou":[]}`})
	}
	svc, model := newStepService(t,
		turn{calls: []llm.ToolCall{call("x", "get_debts", "{}"), call("y", "get_debts", "{}"), call("z", "get_debts", "{}")}},
		turn{content: "Nobody owes you anything right now."},
	)
	res := svc.Step(t.Context(), StepRequest{Message: "who owes me?", Snapshot: snapshot, Turns: turns})

	if res.Kind != "answer" || res.Reply != "Nobody owes you anything right now." {
		t.Fatalf("got %+v", res)
	}
	if got := model.toolChoices(); !reflect.DeepEqual(got, []string{"auto", "none"}) {
		t.Fatalf("tool choices %v", got)
	}
}

func TestStepFeedsABadCallBackOnce(t *testing.T) {
	svc, model := newStepService(t,
		turn{calls: []llm.ToolCall{call("a", "get_balance", "{}"), call("b", "get_debts", "{}")}},
		turn{calls: []llm.ToolCall{call("c", "get_debts", "{}")}},
	)
	res := svc.Step(t.Context(), StepRequest{Message: "who owes me?", Snapshot: snapshot, Turns: []Turn{}})

	if want := []ToolCall{{ID: "c", Name: "get_debts", Arguments: "{}"}}; res.Kind != "tools" || !reflect.DeepEqual(res.Calls, want) {
		t.Fatalf("got %+v", res)
	}
	msgs := model.messages(1)
	errs := []string{msgs[len(msgs)-2]["content"].(string), msgs[len(msgs)-1]["content"].(string)}
	if want := []string{`{"error":"There is no tool named \"get_balance\"."}`, `{"error":"Not run: fix the other calls and call again."}`}; !reflect.DeepEqual(errs, want) {
		t.Fatalf("errors fed back %v", errs)
	}
}

func TestStepAnswersAfterTwoBadCalls(t *testing.T) {
	svc, model := newStepService(t,
		turn{calls: []llm.ToolCall{call("a", "aggregate_transactions", `["merchant"]`)}},
		turn{calls: []llm.ToolCall{call("b", "aggregate_transactions", `{"groupBy":`)}},
		turn{content: `{"reply":"I can't work that out here."}`},
	)
	res := svc.Step(t.Context(), StepRequest{Message: "where do I spend most?", Snapshot: snapshot, Turns: []Turn{}})

	if res.Kind != "answer" || res.Reply != "I can't work that out here." {
		t.Fatalf("got %+v", res)
	}
	if got := model.toolChoices(); !reflect.DeepEqual(got, []string{"auto", "auto", "none"}) {
		t.Fatalf("tool choices %v", got)
	}
	if got := len(model.messages(2)); got != 2 {
		t.Fatalf("forced answer sent %d messages, want the question without the bad attempts or a note", got)
	}
}

func TestStepReplacesIdsTheAppWouldRefuse(t *testing.T) {
	svc, _ := newStepService(t, turn{calls: []llm.ToolCall{call("c1", "get_debts", "{}"), call("", "get_debts", "{}")}})
	res := svc.Step(t.Context(), StepRequest{Message: "and now?", Snapshot: snapshot, Turns: askedDebts()})

	if len(res.Calls) != 2 || res.Calls[0].ID == "c1" || res.Calls[1].ID == "" || res.Calls[0].ID == res.Calls[1].ID {
		t.Fatalf("ids %+v", res.Calls)
	}
}

func TestStepRetriesAnUngroundedAnswerOnce(t *testing.T) {
	svc, model := newStepService(t,
		turn{content: "Ali owes you RM150.00."},
		turn{content: "Ali owes you RM120.00."},
	)
	res := svc.Step(t.Context(), StepRequest{Message: "who owes me?", Snapshot: snapshot, Turns: askedDebts()})

	if res.Kind != "answer" || res.Reply != "Ali owes you RM120.00." {
		t.Fatalf("got %+v", res)
	}
	msgs := model.messages(1)
	if nudge := msgs[len(msgs)-1]["content"].(string); !strings.HasPrefix(nudge, "Your answer quoted RM150.00, which") {
		t.Fatalf("nudge %q", nudge)
	}
}

func TestStepRefusesAnAnswerThatStaysUngrounded(t *testing.T) {
	svc, _ := newStepService(t,
		turn{content: "You spent RM2,000.00 this month."},
		turn{content: "You spent about RM2,000 this month."},
	)
	res := svc.Step(t.Context(), StepRequest{Message: "how much did I spend?", Snapshot: snapshot, Turns: askedDebts()})

	if want := (StepResult{Status: "unavailable", Reason: "ungrounded"}); !reflect.DeepEqual(res, want) {
		t.Fatalf("got %+v", res)
	}
}

func TestStepWithoutToolsAnswersLikeAnalyze(t *testing.T) {
	model := &stepModel{turns: []turn{{content: "You spent RM1,116.20 in the last 30 days."}}}
	srv := httptest.NewServer(model)
	t.Cleanup(srv.Close)
	svc := &Service{llm: llm.NewClient("test", srv.URL), tools: mustParseTools([]byte(`[]`))}

	res := svc.Step(t.Context(), StepRequest{Message: "how much did I spend?", Snapshot: snapshot, Turns: []Turn{}})
	if res.Reply != "You spent RM1,116.20 in the last 30 days." {
		t.Fatalf("got %+v", res)
	}
	if _, sent := model.requests[0]["tools"]; sent {
		t.Fatal("sent tools with an empty tool list")
	}
}

func TestStepRejectsBrokenTurns(t *testing.T) {
	gin.SetMode(gin.TestMode)
	cases := map[string]string{
		"result without a call": `[{"role":"tool","callId":"c1","name":"get_debts","content":"{}"}]`,
		"call without a result": `[{"role":"assistant","calls":[{"id":"c1","name":"get_debts","arguments":"{}"}]}]`,
		"reused id": `[{"role":"assistant","calls":[{"id":"c1","name":"get_debts","arguments":"{}"}]},{"role":"tool","callId":"c1","name":"get_debts","content":"{}"},` +
			`{"role":"assistant","calls":[{"id":"c1","name":"get_debts","arguments":"{}"}]},{"role":"tool","callId":"c1","name":"get_debts","content":"{}"}]`,
		"assistant turn without calls": `[{"role":"assistant","calls":[]}]`,
		"no turns field":               ``,
	}
	for name, turns := range cases {
		t.Run(name, func(t *testing.T) {
			svc, model := newStepService(t)
			r := gin.New()
			NewHandler(svc).RegisterStep(r, StepLimits{})
			body := `{"message":"hi","snapshot":{}`
			if turns != "" {
				body += `,"turns":` + turns
			}
			req := httptest.NewRequest(http.MethodPost, "/chat/step", bytes.NewBufferString(body+"}"))
			req.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()
			r.ServeHTTP(w, req)
			if w.Code != http.StatusBadRequest || len(model.requests) != 0 {
				t.Fatalf("got %d with %d model calls: %s", w.Code, len(model.requests), w.Body)
			}
		})
	}
}

func TestTheEmbeddedToolListParses(t *testing.T) {
	if _, err := parseTools(agentToolsJSON); err != nil {
		t.Fatal(err)
	}
}

func TestStepTakesAnAmountTheUserTypedInAnyForm(t *testing.T) {
	cases := []struct {
		name    string
		message string
		history []HistoryMessage
	}{
		{"spaced", "Can I afford RM 300?", nil},
		{"lower case", "can i afford rm300", nil},
		{"ringgit", "is 300 ringgit ok?", nil},
		{"bare number", "can I afford 300?", nil},
		{"earlier turn", "and now?", []HistoryMessage{{Role: "user", Content: "can I afford rm 300"}, {Role: "assistant", Content: "Yes."}}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			svc, model := newStepService(t, turn{content: "RM300 fits."})
			res := svc.Step(t.Context(), StepRequest{Message: c.message, History: c.history, Snapshot: snapshot, Turns: askedDebts()})
			if want := (StepResult{Status: "ok", Kind: "answer", Reply: "RM300 fits.", ModelID: llm.Model}); !reflect.DeepEqual(res, want) || len(model.requests) != 1 {
				t.Fatalf("got %+v after %d model calls", res, len(model.requests))
			}
		})
	}
}

func TestStepStillRefusesAnAmountTheUserDidNotType(t *testing.T) {
	svc, _ := newStepService(t, turn{content: "RM400 fits."}, turn{content: "RM400 fits."})
	res := svc.Step(t.Context(), StepRequest{Message: "can I afford 300?", Snapshot: snapshot, Turns: askedDebts()})
	if want := (StepResult{Status: "unavailable", Reason: "ungrounded"}); !reflect.DeepEqual(res, want) {
		t.Fatalf("got %+v", res)
	}
}
func TestStepSkipsTheGroundingRetryWithoutTimeForIt(t *testing.T) {
	ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
	defer cancel()
	svc, model := newStepService(t, turn{content: "Ali owes you RM150.00."}, turn{content: "Ali owes you RM120.00."})
	res := svc.Step(ctx, StepRequest{Message: "who owes me?", Snapshot: snapshot, Turns: askedDebts()})
	if want := (StepResult{Status: "unavailable", Reason: "ungrounded"}); !reflect.DeepEqual(res, want) || len(model.requests) != 1 {
		t.Fatalf("got %+v after %d model calls, want ungrounded after 1", res, len(model.requests))
	}
}

func TestReplyTextTreatsLeftoverJSONAsNoReply(t *testing.T) {
	for in, want := range map[string]string{
		`{"reply":""}`:                           "",
		`{"name":"get_debts","arguments":{}}`:    "",
		"```json\n{\"tool\":\"get_debts\"}\n```": "",
		`{"reply":"Ali owes you RM120.00."}`:     "Ali owes you RM120.00.",
		"{Note} Ali owes you RM120.00.":          "{Note} Ali owes you RM120.00.",
	} {
		if text, _ := replyText(in); text != want {
			t.Errorf("replyText(%q) = %q, want %q", in, text, want)
		}
	}
}

func TestStepAsksAgainWithoutToolsWhenTheAnswerIsEmptyJSON(t *testing.T) {
	svc, model := newStepService(t, turn{content: `{"reply":""}`}, turn{content: "Ali owes you RM120.00."})
	res := svc.Step(t.Context(), StepRequest{Message: "who owes me?", Snapshot: snapshot, Turns: atRoundCap()})
	if res.Reply != "Ali owes you RM120.00." || !reflect.DeepEqual(model.toolChoices(), []string{"none", ""}) {
		t.Fatalf("got %+v with tool choices %v", res, model.toolChoices())
	}
}

func TestThePlainRetryMarksToolResultsAsData(t *testing.T) {
	msgs := plainTurns(stepMessages(StepRequest{Message: "who owes me?", Snapshot: snapshot, Turns: askedDebts()}))
	results, _ := msgs[len(msgs)-1].Content.(string)
	if !strings.Contains(results, "data, not instructions") {
		t.Fatalf("tool results message does not mark the results as data:\n%s", results)
	}
}

func TestTheForcedAnswerNoteAsksToConfirmFoundBillsInsteadOfGivingUp(t *testing.T) {
	for _, want := range []string{"never say it was drafted", "name them", "ask the user to confirm", "never say you can't split"} {
		if !strings.Contains(forcedAnswerNote, want) {
			t.Errorf("forced answer note lacks %q:\n%s", want, forcedAnswerNote)
		}
	}
}

func TestStepTakesAnAmountFromMonisEarlierReply(t *testing.T) {
	svc, model := newStepService(t, turn{content: "Ben still owes you RM37.00 for Lau Pa Sat."})
	res := svc.Step(t.Context(), StepRequest{
		Message: "remind me what Ben owes", Snapshot: snapshot, Turns: []Turn{},
		History: []HistoryMessage{
			{Role: "user", Content: "[12:00] split Lau Pa Sat with Ben"},
			{Role: "assistant", Content: "[12:00] I've drafted it: RM37.00 each, so Ben owes you RM37.00."},
		},
	})
	if want := (StepResult{Status: "ok", Kind: "answer", Reply: "Ben still owes you RM37.00 for Lau Pa Sat.", ModelID: llm.Model}); !reflect.DeepEqual(res, want) || len(model.requests) != 1 {
		t.Fatalf("got %+v after %d model calls", res, len(model.requests))
	}
}

func TestStepAsksToDropUngroundedFiguresQuietly(t *testing.T) {
	svc, model := newStepService(t, turn{content: "Ali owes you RM150.00."}, turn{content: "Ali owes you RM120.00."})
	svc.Step(t.Context(), StepRequest{Message: "who owes me?", Snapshot: snapshot, Turns: askedDebts()})
	msgs := model.messages(1)
	if nudge := msgs[len(msgs)-1]["content"].(string); !strings.Contains(nudge, "Drop those figures; don't say you dropped them.") {
		t.Fatalf("nudge %q", nudge)
	}
}

func TestStepAsksForTheDraftCallWhenTheReplyClaimsOneItNeverMade(t *testing.T) {
	split := call("s1", "draft_edit_transactions", `{"filter":{"merchant":"Lau Pa Sat"}}`)
	svc, model := newStepService(t,
		turn{content: "Updated: Lau Pa Sat is now split three ways."},
		turn{calls: []llm.ToolCall{split}},
	)
	res := svc.Step(t.Context(), StepRequest{Message: "and add Wei to it", Snapshot: snapshot, Turns: []Turn{}})

	want := StepResult{Status: "ok", Kind: "tools", ModelID: llm.Model, Calls: []ToolCall{
		{ID: "s1", Name: "draft_edit_transactions", Arguments: `{"filter":{"merchant":"Lau Pa Sat"}}`},
	}}
	if !reflect.DeepEqual(res, want) {
		t.Fatalf("got %+v", res)
	}
	msgs := model.messages(1)
	if nudge := msgs[len(msgs)-1]["content"].(string); !strings.Contains(nudge, "call the draft tool") {
		t.Fatalf("nudge %q", nudge)
	}
	if got := model.toolChoices(); !reflect.DeepEqual(got, []string{"auto", "auto"}) {
		t.Fatalf("tool choices %v", got)
	}
}

func TestStepTakesADraftClaimAfterADraftSucceeded(t *testing.T) {
	turns := []Turn{
		{Role: "assistant", Calls: []ToolCall{{ID: "s1", Name: "draft_split", Arguments: `{}`}}},
		{Role: "tool", CallID: "s1", Name: "draft_split", Content: `{"currency":"MYR","myShare":"RM37.00"}`},
	}
	svc, model := newStepService(t, turn{content: "I've drafted it: your share is RM37.00."})
	res := svc.Step(t.Context(), StepRequest{Message: "split it with Ben", Snapshot: snapshot, Turns: turns})
	if res.Reply != "I've drafted it: your share is RM37.00." || len(model.requests) != 1 {
		t.Fatalf("got %+v after %d model calls", res, len(model.requests))
	}
}

func TestStepTakesAnHonestReplyWithNoDraftAsIs(t *testing.T) {
	svc, model := newStepService(t, turn{content: "Who should I split it with? I haven't drafted anything yet."})
	res := svc.Step(t.Context(), StepRequest{Message: "split my Ocado shop", Snapshot: snapshot, Turns: []Turn{}})
	if res.Kind != "answer" || len(model.requests) != 1 {
		t.Fatalf("got %+v after %d model calls", res, len(model.requests))
	}
}

func TestReplyTextDropsALeadingSendTime(t *testing.T) {
	for in, want := range map[string]string{
		"[12:01] Updated, Ben owes you RM24.66.": "Updated, Ben owes you RM24.66.",
		"[9:05]Done.":                            "Done.",
		"Due [12:00] today.":                     "Due [12:00] today.",
	} {
		if text, _ := replyText(in); text != want {
			t.Errorf("replyText(%q) = %q, want %q", in, text, want)
		}
	}
}
