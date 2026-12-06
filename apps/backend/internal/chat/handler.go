package chat

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"github.com/kaiz404/moni/backend/internal/tracing"
)

type Handler struct {
	svc *Service
}

func NewHandler(svc *Service) *Handler {
	return &Handler{svc: svc}
}

func (h *Handler) Register(r gin.IRoutes) {
	r.POST("/chat/analyze", h.analyze)
}

// StepLimits spend the per-user budget of a step, writing the 429 when it is spent. A question
// counts once, against Question, and an admitted one grants AgentMaxRounds follow-up steps (tool
// results), which only FollowUps can pay for. A nil limit admits everything.
type StepLimits struct {
	Question  func(*gin.Context) bool
	FollowUps FollowUpCredit
}

// FollowUpCredit is the follow-up steps a user's admitted questions have paid for.
type FollowUpCredit interface {
	Grant(c *gin.Context, n int)
	Spend(c *gin.Context) bool
}

// RegisterStep adds POST /chat/step. Its group must not apply the per-user AI limit itself, since
// only the handler can tell a question from a follow-up.
func (h *Handler) RegisterStep(r gin.IRoutes, limits StepLimits) {
	r.POST("/chat/step", func(c *gin.Context) { h.step(c, limits) })
}

// admit spends a step's budget: a question from the AI limit, a follow-up from its question's grant.
func (limits StepLimits) admit(c *gin.Context, followUp bool) bool {
	if followUp {
		return limits.FollowUps == nil || limits.FollowUps.Spend(c)
	}
	if limits.Question != nil && !limits.Question(c) {
		return false
	}
	if limits.FollowUps != nil {
		limits.FollowUps.Grant(c, AgentMaxRounds)
	}
	return true
}

func (h *Handler) step(c *gin.Context, limits StepLimits) {
	var req StepRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body", "details": err.Error()})
		return
	}
	if err := ValidateSnapshot(req.Snapshot); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid snapshot", "details": err.Error()})
		return
	}
	if err := ValidateTurns(req.Turns); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid turns", "details": err.Error()})
		return
	}
	if !limits.admit(c, len(req.Turns) > 0) {
		return
	}
	ctx := c.Request.Context()
	tracing.ObservationType(ctx, "agent")
	res := h.svc.Step(ctx, req)
	rounds, _ := progress(req.Turns)
	tracing.Metadata(ctx, map[string]string{"round": strconv.Itoa(rounds), "kind": res.Kind})
	tracing.Record(ctx, req, res, res.Status, res.Reason)
	c.JSON(http.StatusOK, res)
}

func (h *Handler) analyze(c *gin.Context) {
	var req AnalyzeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request body", "details": err.Error()})
		return
	}
	if err := ValidateSnapshot(req.Snapshot); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid snapshot", "details": err.Error()})
		return
	}
	ctx := c.Request.Context()
	res := h.svc.Analyze(ctx, req)
	tracing.Record(ctx, req, res, res.Status, res.Reason)
	c.JSON(http.StatusOK, res)
}
