package extract

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"regexp"
	"strings"
	"time"

	"github.com/kaiz404/moni/backend/internal/llm"
)

type Service struct {
	llm   *llm.Client
	model string
}

func NewService(client *llm.Client) *Service {
	return &Service{llm: client, model: llm.Model}
}

const defaultCurrency = "USD"

type currencyMode int

const (
	currencyFromWallet currencyMode = iota
	currencyFromLLM
)

func walletPreamble(wallets []WalletContext) string {
	return FormatWalletsForPrompt(wallets) + "\n\n"
}

var ianaZone = regexp.MustCompile(`^[A-Za-z0-9_+\-/]{1,64}$`)

// todayLine anchors relative dates ("yesterday", "last Friday") to the device's own day.
// Empty for clients that send no clock, so the model returns no occurred_at.
func todayLine(dc DateContext) string {
	now, err := time.Parse(time.RFC3339, strings.TrimSpace(dc.ClientNow))
	if err != nil {
		return ""
	}
	line := "TODAY: " + now.Format("2006-01-02 (Monday)")
	if tz := strings.TrimSpace(dc.Timezone); ianaZone.MatchString(tz) {
		line += ", timezone " + tz
	}
	return line + "\n\n"
}

func occurredAt(raw *string, dc DateContext) *string {
	if raw == nil || todayLine(dc) == "" {
		return nil
	}
	date, err := time.Parse(time.DateOnly, strings.TrimSpace(*raw))
	if err != nil {
		return nil
	}
	s := date.Format(time.DateOnly)
	return &s
}

// maxReceiptItems bounds the count: a longer receipt is a misread, not a shopping trip.
const maxReceiptItems = 200

// itemCount keeps a whole number from 1 to maxReceiptItems; anything else means no count.
func itemCount(raw json.RawMessage) *int {
	var n float64
	if err := json.Unmarshal(raw, &n); err != nil {
		return nil
	}
	if n < 1 || n > maxReceiptItems || n != math.Trunc(n) {
		return nil
	}
	count := int(n)
	return &count
}

// receiptItems keeps the model's item names, lowercased; anything but an array of strings means none.
func receiptItems(raw json.RawMessage) []string {
	var items []string
	if json.Unmarshal(raw, &items) != nil {
		return nil
	}
	var out []string
	for _, item := range items {
		if name := strings.ToLower(strings.TrimSpace(item)); name != "" {
			out = append(out, name)
		}
	}
	return out
}

// maxNoteItems keeps the receipt's note to a glance; the rest reads as "and 3 more".
// promptItems is the most the receipt prompt lets the model list.
const (
	maxNoteItems = 4
	promptItems  = 5
)

// receiptNote is the Shop or note line: the shop, then what was bought. The printed item count
// only adds to the list when the model hit its cap: below it, the count's extra lines are
// discounts and points that the prompt tells the model to leave out.
func receiptNote(shop *string, items []string, count *int) *string {
	if len(items) == 0 {
		return shop
	}
	shown := items[:min(len(items), maxNoteItems)]
	note := strings.Join(shown, ", ")
	total := len(items)
	if count != nil && len(items) >= promptItems && *count > total {
		total = *count
	}
	if rest := total - len(shown); rest > 0 {
		note += fmt.Sprintf(" and %d more", rest)
	}
	if shop != nil {
		note = strings.TrimSpace(*shop) + ": " + note
	}
	return &note
}

// FromText extracts a transaction from free-form user text.
// Live UX flow: one retry, no long 429 waits.
func (s *Service) FromText(ctx context.Context, req TextRequest) Result {
	messages := []llm.Message{
		{Role: "system", Content: textExtractionPrompt},
		{Role: "user", Content: walletPreamble(req.Wallets) + todayLine(req.DateContext) + req.Text},
	}

	var out llmExtraction
	err := s.llm.CompleteJSON(ctx, messages,
		llm.Options{Name: "extract-transaction", Model: s.model, Temperature: 0.2, MaxTokens: 768, MaxRetryWait: 3 * time.Second},
		&out,
	)
	if err != nil && !errors.Is(err, llm.ErrTruncated) {
		// JSON-mode output is occasionally unparseable; one retry.
		err = s.llm.CompleteJSON(ctx, messages,
			llm.Options{Name: "extract-transaction", Model: s.model, Temperature: 0.2, MaxTokens: 768},
			&out,
		)
	}
	if err != nil {
		return Unavailable("Text extraction failed: " + err.Error())
	}
	if out.Amount == nil || *out.Amount <= 0 {
		return Skipped("No transaction amount found in text")
	}

	ex := s.finalize(out, req.Wallets, req.Text, 0.85, nil, currencyFromWallet, false)
	ex.OccurredAt = occurredAt(out.OccurredAt, req.DateContext)
	return OK(ex)
}

// imageURL is the image as the model receives it: the public URL, else a data URI.
func (r ImageRequest) imageURL() string {
	if url := strings.TrimSpace(r.ImageURL); url != "" {
		return url
	}
	if r.ImageBase64 == "" || strings.HasPrefix(r.ImageBase64, "data:") {
		return r.ImageBase64
	}
	return "data:image/jpeg;base64," + r.ImageBase64
}

// FromImage extracts a transaction from a receipt image. Accepts a public
// URL (preferred) or base64 payload.
func (s *Service) FromImage(ctx context.Context, req ImageRequest) Result {
	imageURL := req.imageURL()
	if imageURL == "" {
		return Skipped("No image data provided — upload the receipt or include base64")
	}

	userText := todayLine(req.DateContext) + "Extract the transaction from this receipt."
	if strings.TrimSpace(req.UserContext) != "" {
		userText += "\nUser message: " + req.UserContext
	}

	messages := []llm.Message{
		{Role: "user", Content: []llm.ContentPart{
			{Type: "text", Text: receiptExtractionPrompt + "\n\n" + userText},
			{Type: "image_url", ImageURL: &llm.ImageURL{URL: imageURL}},
		}},
	}

	var out llmExtraction
	err := s.llm.CompleteJSON(ctx, messages,
		llm.Options{
			Name:         "read-receipt",
			Model:        s.model,
			Temperature:  0.1,
			MaxTokens:    4096,
			MaxRetryWait: 5 * time.Second,
		},
		&out,
	)
	if err != nil {
		return Unavailable("Receipt extraction failed: " + err.Error())
	}
	if out.Amount == nil || *out.Amount <= 0 {
		return Skipped("Could not read a payable amount from the receipt")
	}

	ex := s.finalize(out, req.Wallets, req.UserContext, 0.8, nil, currencyFromWallet, true)
	ex.OccurredAt = occurredAt(out.OccurredAt, req.DateContext)
	ex.ItemCount = itemCount(out.ItemCount)
	ex.Receipt = receiptDetails(out, ex.Amount)
	if items := receiptItems(out.Items); len(items) > 0 {
		list := strings.Join(items, ", ")
		ex.Description = &list
		ex.Merchant = receiptNote(ex.Merchant, items, ex.ItemCount)
	}
	return OK(ex)
}

// FromNotification classifies and extracts a transaction from an Android
// notification. Not latency-sensitive: allows longer 429 waits.
func (s *Service) FromNotification(ctx context.Context, req NotificationRequest) Result {
	combined := req.Notification.CombinedText()
	if strings.TrimSpace(combined) == "" {
		return Skipped("Empty notification")
	}

	// One-time codes often quote the amount they authorize ("TAC ... for a transfer of RM 300"),
	// and the model has classified them as payments despite the prompt.
	if isOneTimeCode(combined) {
		return Skipped("One-time code, not a transaction")
	}

	user := walletPreamble(req.Wallets) + "App: " + req.Notification.PackageNameForRouting() + "\nNotification: " + combined
	messages := []llm.Message{
		{Role: "system", Content: notificationDetectionPrompt},
		{Role: "user", Content: user},
	}
	opts := llm.Options{Name: "classify-notification", Model: s.model, Temperature: 0, MaxTokens: 512, MaxRetryWait: 30 * time.Second}

	var out llmNotificationResult
	err := s.llm.CompleteJSON(ctx, messages, opts, &out)
	if err != nil && !errors.Is(err, llm.ErrTruncated) {
		// JSON-mode output is occasionally unparseable; one retry.
		out = llmNotificationResult{}
		err = s.llm.CompleteJSON(ctx, messages, opts, &out)
	}
	if err != nil {
		return Unavailable("Notification analysis failed: " + err.Error())
	}
	if !out.IsTransaction {
		reason := out.Reasoning
		if reason == "" {
			reason = "Not a financial transaction"
		}
		return Skipped(reason)
	}
	if out.Amount == nil || *out.Amount <= 0 {
		return Skipped("Notification classified as transaction but no amount extracted")
	}

	ex := llmExtraction{
		Amount:       out.Amount,
		Type:         out.Type,
		Currency:     out.Currency,
		Merchant:     out.Merchant,
		Description:  out.Description,
		WalletID:     out.WalletID,
		WalletHint:   out.WalletHint,
		CategoryHint: out.CategoryHint,
		Confidence:   out.Confidence,
		Reasoning:    out.Reasoning,
	}
	extraCtx := req.Notification.PackageNameForRouting() + " " + combined
	return OK(s.finalize(ex, req.Wallets, extraCtx, 0.7, req.LockedWalletID, currencyFromLLM, false))
}

// finalize normalizes LLM output and resolves the wallet.
func (s *Service) finalize(
	out llmExtraction,
	wallets []WalletContext,
	extraContext string,
	defaultConfidence float64,
	lockedWalletID *string,
	currMode currencyMode,
	skipWalletInference bool,
) Extraction {
	txType := strings.ToLower(strings.TrimSpace(out.Type))
	if txType != "income" && txType != "expense" && txType != "transfer" {
		txType = "expense"
	}

	confidence := defaultConfidence
	if out.Confidence != nil && *out.Confidence > 0 && *out.Confidence <= 1 {
		confidence = *out.Confidence
	}

	reasoning := strings.TrimSpace(out.Reasoning)
	if reasoning == "" {
		reasoning = "Extracted by Moni AI backend"
	}

	var walletID *string
	if skipWalletInference {
		walletID = nil
	} else {
		walletID = ResolveWalletWithLock(wallets, lockedWalletID, out.WalletID, out.WalletHint, extraContext)
	}

	var transferToWalletID *string
	transferHint := emptyToNil(out.TransferToWalletHint)
	if txType == "transfer" && !skipWalletInference {
		transferToWalletID = ResolveWallet(wallets, out.TransferToWalletID, transferHint, "")
		if walletID != nil && transferToWalletID != nil && *walletID == *transferToWalletID {
			transferToWalletID = nil
		}
	}

	merchant := emptyToNil(out.Merchant)
	categoryHint := emptyToNil(out.CategoryHint)
	if txType == "transfer" {
		merchant = nil
		categoryHint = nil
	}

	currency := resolveCurrency(currMode, out.Currency, wallets, walletID)

	return Extraction{
		Amount:               *out.Amount,
		Type:                 txType,
		Currency:             currency,
		Merchant:             merchant,
		Description:          emptyToNil(out.Description),
		WalletHint:           emptyToNil(out.WalletHint),
		CategoryHint:         categoryHint,
		WalletID:             walletID,
		TransferToWalletHint: transferHint,
		TransferToWalletID:   transferToWalletID,
		Confidence:           confidence,
		Reasoning:            reasoning,
	}
}

func resolveCurrency(mode currencyMode, llmCurrency string, wallets []WalletContext, walletID *string) string {
	if mode == currencyFromWallet {
		if c := CurrencyForWallet(wallets, walletID); c != "" {
			return c
		}
		return defaultCurrency
	}

	currency := strings.ToUpper(strings.TrimSpace(llmCurrency))
	if len(currency) == 3 {
		return currency
	}
	if c := CurrencyForWallet(wallets, walletID); c != "" {
		return c
	}
	return defaultCurrency
}

func emptyToNil(s *string) *string {
	if s == nil || strings.TrimSpace(*s) == "" {
		return nil
	}
	return s
}
