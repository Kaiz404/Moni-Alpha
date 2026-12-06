package extract

import (
	"encoding/json"
	"math"
	"strings"
	"unicode/utf8"
)

// maxReceiptLines bounds the lines kept; the prompt asks for the same cap.
const maxReceiptLines = 60

// maxLineName matches the longest item label a split takes.
const maxLineName = 120

type llmReceiptLine struct {
	Name     string          `json:"name"`
	Quantity json.RawMessage `json:"quantity"`
	Amount   json.RawMessage `json:"amount"`
}

// cents rounds a money amount to two decimals, so every client can read it as minor units.
func cents(v float64) float64 { return math.Round(v*100) / 100 }

// amount reads a money amount the model wrote, rounded to cents and made positive with sign;
// anything else means none.
func amount(raw json.RawMessage, sign func(float64) float64) *float64 {
	var n float64
	if json.Unmarshal(raw, &n) != nil || math.IsNaN(n) || math.IsInf(n, 0) {
		return nil
	}
	n = cents(sign(n))
	if n <= 0 {
		return nil
	}
	return &n
}

func asWritten(n float64) float64 { return n }

// positiveAmount keeps a number above zero.
func positiveAmount(raw json.RawMessage) *float64 { return amount(raw, asWritten) }

// discountAmount is how much came off, whichever sign the model wrote it with.
func discountAmount(raw json.RawMessage) *float64 { return amount(raw, math.Abs) }

func receiptLines(raw json.RawMessage) []ReceiptLine {
	lines := []ReceiptLine{}
	var parsed []json.RawMessage
	if json.Unmarshal(raw, &parsed) != nil {
		return lines
	}
	for _, item := range parsed {
		var l llmReceiptLine
		if json.Unmarshal(item, &l) != nil {
			continue
		}
		name := strings.Join(strings.Fields(l.Name), " ")
		amount := positiveAmount(l.Amount)
		if name == "" || amount == nil {
			continue
		}
		if utf8.RuneCountInString(name) > maxLineName {
			name = strings.TrimSpace(string([]rune(name)[:maxLineName]))
		}
		var quantity *float64
		var q float64
		if json.Unmarshal(l.Quantity, &q) == nil && q > 0 && q < 10000 {
			quantity = &q
		}
		lines = append(lines, ReceiptLine{Name: name, Quantity: quantity, Amount: *amount})
		if len(lines) == maxReceiptLines {
			break
		}
	}
	return lines
}

// linesTolerance is how far the lines may sit from the total before they count as misread: a cent
// of tax rounding per line plus 5 sen of cash rounding, never less than 10 cents.
func linesTolerance(lines int) float64 { return math.Max(0.10, 0.01*float64(lines)+0.05) }

// receiptDetails reads the lines and the extras. Nil when the model read neither.
func receiptDetails(out llmExtraction, total float64) *Receipt {
	r := Receipt{
		Lines:         receiptLines(out.Lines),
		Subtotal:      positiveAmount(out.Subtotal),
		Tax:           positiveAmount(out.Tax),
		ServiceCharge: positiveAmount(out.ServiceCharge),
		Discount:      discountAmount(out.Discount),
	}
	if len(r.Lines) == 0 && r.Subtotal == nil && r.Tax == nil && r.ServiceCharge == nil && r.Discount == nil {
		return nil
	}
	if len(r.Lines) > 0 {
		sum := 0.0
		for _, l := range r.Lines {
			sum += l.Amount
		}
		for _, extra := range []*float64{r.Tax, r.ServiceCharge} {
			if extra != nil {
				sum += *extra
			}
		}
		if r.Discount != nil {
			sum -= *r.Discount
		}
		r.LinesMatchTotal = math.Abs(cents(sum)-total) <= linesTolerance(len(r.Lines))
	}
	return &r
}
