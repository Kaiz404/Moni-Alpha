package extract

import (
	"encoding/json"
	"strings"
)

// WalletContext is the user's wallet list sent with every request so the
// backend can resolve which wallet a transaction belongs to.
type WalletContext struct {
	ID          string  `json:"id"`
	Name        string  `json:"name"`
	Type        *string `json:"type,omitempty"`
	Currency    *string `json:"currency,omitempty"`
	AccountHint *string `json:"accountHint,omitempty"`
}

// Extraction is a normalized transaction candidate.
type Extraction struct {
	Amount   float64 `json:"amount"`
	Type     string  `json:"type"` // "income" | "expense" | "transfer"
	Currency string  `json:"currency"`
	// Merchant is the shop for text and notifications. For a receipt it is the Shop or note line,
	// the shop's everyday name and what was bought: "Mr DIY: hair treatment, glue gun, hook".
	Merchant *string `json:"merchant"`
	// Description is the receipt's item list ("hair treatment, glue gun, hook") when it has one.
	Description          *string `json:"description"`
	WalletHint           *string `json:"walletHint"`
	CategoryHint         *string `json:"categoryHint"`
	WalletID             *string `json:"walletId"`
	TransferToWalletHint *string `json:"transferToWalletHint"`
	TransferToWalletID   *string `json:"transferToWalletId"`
	Confidence           float64 `json:"confidence"`
	Reasoning            string  `json:"reasoning"`
	// OccurredAt is a local calendar date (YYYY-MM-DD) for text and receipts; null when
	// the input names none. The client falls back to "now" for null, future or over-90-day dates.
	OccurredAt *string `json:"occurredAt"`
	// ItemCount is how many items a receipt lists, receipts only. Omitted when the model
	// gave no usable count, so the field never reaches a client as null or zero.
	ItemCount *int `json:"itemCount,omitempty"`
	// Receipt is the receipt's priced lines and what it adds or takes off, receipts only.
	// Omitted when the model read no priced line and no extra.
	Receipt *Receipt `json:"receipt,omitempty"`
}

// Receipt holds amounts in the receipt's currency, rounded to cents, so a bill can be split by item.
type Receipt struct {
	Lines         []ReceiptLine `json:"lines"`
	Subtotal      *float64      `json:"subtotal,omitempty"`
	Tax           *float64      `json:"tax,omitempty"`
	ServiceCharge *float64      `json:"serviceCharge,omitempty"`
	Discount      *float64      `json:"discount,omitempty"`
	// LinesMatchTotal is false when lines + tax + service charge - discount is far from the total:
	// a line was misread or missed. The lines are kept either way.
	LinesMatchTotal bool `json:"linesMatchTotal"`
}

type ReceiptLine struct {
	Name string `json:"name"`
	// Quantity is the printed quantity; omitted when the receipt prints none.
	Quantity *float64 `json:"quantity,omitempty"`
	// Amount is the line's total price as printed, never the unit price.
	Amount float64 `json:"amount"`
}

// Result is the discriminated union the mobile client consumes.
type Result struct {
	Status     string      `json:"status"` // "ok" | "skipped" | "unavailable"
	Extraction *Extraction `json:"extraction,omitempty"`
	Reason     string      `json:"reason,omitempty"`
}

func OK(e Extraction) Result       { return Result{Status: "ok", Extraction: &e} }
func Skipped(reason string) Result { return Result{Status: "skipped", Reason: reason} }
func Unavailable(reason string) Result {
	return Result{Status: "unavailable", Reason: reason}
}

// DateContext anchors relative dates. Older clients omit it and get no occurredAt.
type DateContext struct {
	// ClientNow is the device's local time as RFC 3339 with its UTC offset.
	ClientNow string `json:"clientNow"`
	// Timezone is the device's IANA zone, e.g. "Asia/Kuala_Lumpur".
	Timezone string `json:"timezone"`
}

type TextRequest struct {
	Text    string          `json:"text" binding:"required"`
	Wallets []WalletContext `json:"wallets"`
	DateContext
}

type ImageRequest struct {
	// ImageBase64 is a raw base64 JPEG/PNG (no data: prefix required).
	ImageBase64 string `json:"imageBase64"`
	// ImageURL is a publicly reachable URL (e.g. Supabase Storage).
	ImageURL string `json:"imageUrl"`
	// ImageURI is the mobile-local URI; kept for tracing only.
	ImageURI    string          `json:"imageUri"`
	UserContext string          `json:"userContext"`
	Wallets     []WalletContext `json:"wallets"`
	DateContext
}

// RawNotification mirrors the mobile RawNotification shape.
type RawNotification struct {
	ID            string `json:"id"`
	App           string `json:"app"`
	PackageName   string `json:"packageName"`
	Title         string `json:"title"`
	TitleBig      string `json:"titleBig"`
	Text          string `json:"text"`
	BigText       string `json:"bigText"`
	SubText       string `json:"subText"`
	SummaryText   string `json:"summaryText"`
	ExtraInfoText string `json:"extraInfoText"`
	Time          string `json:"time"`
	ReceivedAt    string `json:"receivedAt"`
}

// PackageNameForRouting returns the canonical Android package for wallet linking.
func (n RawNotification) PackageNameForRouting() string {
	if p := strings.TrimSpace(n.PackageName); p != "" {
		return p
	}
	return strings.TrimSpace(n.App)
}

// CombinedText joins all textual fields for matching and prompting.
func (n RawNotification) CombinedText() string {
	parts := []string{n.Title, n.TitleBig, n.Text, n.BigText, n.SubText, n.SummaryText, n.ExtraInfoText}
	out := ""
	for _, p := range parts {
		if p == "" {
			continue
		}
		if out != "" {
			out += " "
		}
		out += p
	}
	return out
}

type NotificationRequest struct {
	Notification   RawNotification `json:"notification" binding:"required"`
	Wallets        []WalletContext `json:"wallets"`
	LockedWalletID *string         `json:"lockedWalletId,omitempty"`
}

// llmExtraction matches the snake_case JSON the prompts ask for.
type llmExtraction struct {
	Amount               *float64 `json:"amount"`
	Type                 string   `json:"type"`
	Currency             string   `json:"currency"`
	Merchant             *string  `json:"merchant"`
	Description          *string  `json:"description"`
	WalletID             *string  `json:"wallet_id"`
	WalletHint           *string  `json:"wallet_hint"`
	TransferToWalletID   *string  `json:"transfer_to_wallet_id"`
	TransferToWalletHint *string  `json:"transfer_to_wallet_hint"`
	CategoryHint         *string  `json:"category_hint"`
	Confidence           *float64 `json:"confidence"`
	Reasoning            string   `json:"reasoning"`
	OccurredAt           *string  `json:"occurred_at"`
	// ItemCount stays raw: a typed field would fail the whole receipt on "six" or 6.5.
	ItemCount json.RawMessage `json:"item_count"`
	// Items stays raw for the same reason: a string where the array goes must not fail the receipt.
	Items json.RawMessage `json:"items"`
	// Lines and the extras stay raw too: a misread line or "RM 1.20" must not fail the receipt.
	Lines         json.RawMessage `json:"lines"`
	Subtotal      json.RawMessage `json:"subtotal"`
	Tax           json.RawMessage `json:"tax"`
	ServiceCharge json.RawMessage `json:"service_charge"`
	Discount      json.RawMessage `json:"discount"`
}

// llmNotificationResult matches the notification detection schema.
type llmNotificationResult struct {
	IsTransaction bool     `json:"is_transaction"`
	Reasoning     string   `json:"reasoning"`
	Confidence    *float64 `json:"confidence"`
	Amount        *float64 `json:"amount"`
	Currency      string   `json:"currency"`
	Type          string   `json:"type"`
	Merchant      *string  `json:"merchant"`
	Description   *string  `json:"description"`
	WalletID      *string  `json:"wallet_id"`
	WalletHint    *string  `json:"wallet_hint"`
	CategoryHint  *string  `json:"category_hint"`
}
