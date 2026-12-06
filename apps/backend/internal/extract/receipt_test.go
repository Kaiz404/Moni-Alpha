package extract

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
)

func receiptJSON(t *testing.T, content string) string {
	t.Helper()
	got := readReceipt(t, content)
	if got.Status != "ok" {
		t.Fatalf("status = %q (%s), want ok", got.Status, got.Reason)
	}
	b, err := json.Marshal(got.Extraction.Receipt)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func TestReceiptKeepsEveryPricedLineAndTheExtras(t *testing.T) {
	got := receiptJSON(t, `{"amount":20.13,"merchant":"Kopitiam",
		"lines":[{"name":"Kaya Toast Set","quantity":1,"amount":5.8},{"name":" Laksa ","quantity":null,"amount":7.5},{"name":"Kopi C","amount":1.8},{"name":"Teh Peng","quantity":2,"amount":4.4}],
		"subtotal":19.5,"tax":1.93,"service_charge":1.95,"discount":-3.25}`)
	want := `{"lines":[{"name":"Kaya Toast Set","quantity":1,"amount":5.8},{"name":"Laksa","amount":7.5},{"name":"Kopi C","amount":1.8},{"name":"Teh Peng","quantity":2,"amount":4.4}],"subtotal":19.5,"tax":1.93,"serviceCharge":1.95,"discount":3.25,"linesMatchTotal":true}`
	if got != want {
		t.Fatalf("receipt\n got %s\nwant %s", got, want)
	}
}

func TestReceiptLinesThatMissTheTotalAreKeptAndFlagged(t *testing.T) {
	got := receiptJSON(t, `{"amount":59.04,"lines":[{"name":"Panadol","amount":12.9},{"name":"Sunscreen","amount":30}],"tax":null}`)
	want := `{"lines":[{"name":"Panadol","amount":12.9},{"name":"Sunscreen","amount":30}],"linesMatchTotal":false}`
	if got != want {
		t.Fatalf("receipt\n got %s\nwant %s", got, want)
	}
}

func TestReceiptLinesMatchWithinCashRounding(t *testing.T) {
	got := receiptJSON(t, `{"amount":10.85,"lines":[{"name":"Nasi lemak","amount":6.5},{"name":"Teh tarik","amount":2.3}],"service_charge":0.88,"tax":1.18}`)
	if !strings.HasSuffix(got, `"linesMatchTotal":true}`) {
		t.Fatalf("10.86 against a total of 10.85 should match: %s", got)
	}
}

func TestReceiptDropsLinesItCannotPrice(t *testing.T) {
	got := receiptJSON(t, `{"amount":9,"lines":[
		{"name":"Milo Ais","amount":"RM 4.50"},
		{"name":"","amount":2},
		{"name":"less sugar","amount":0},
		{"name":"Voucher","amount":-1},
		{"name":"Roti canai","quantity":"two","amount":4.499},
		"teh tarik",
		{"name":"Teh tarik","quantity":-1,"amount":4.5}]}`)
	want := `{"lines":[{"name":"Roti canai","amount":4.5},{"name":"Teh tarik","amount":4.5}],"linesMatchTotal":true}`
	if got != want {
		t.Fatalf("receipt\n got %s\nwant %s", got, want)
	}
}

func TestReceiptKeepsTheExtrasWhenLinesAreNotAnArray(t *testing.T) {
	got := receiptJSON(t, `{"amount":24.7,"lines":"see receipt","subtotal":23.3,"tax":1.4}`)
	want := `{"lines":[],"subtotal":23.3,"tax":1.4,"linesMatchTotal":false}`
	if got != want {
		t.Fatalf("receipt\n got %s\nwant %s", got, want)
	}
}

func TestReceiptCapsItsLines(t *testing.T) {
	lines := make([]string, 75)
	for i := range lines {
		lines[i] = `{"name":"Item","amount":1}`
	}
	got := readReceipt(t, `{"amount":75,"lines":[`+strings.Join(lines, ",")+`]}`)
	r := got.Extraction.Receipt
	if len(r.Lines) != 60 || r.LinesMatchTotal {
		t.Fatalf("got %d lines, match %v; want 60 and no match", len(r.Lines), r.LinesMatchTotal)
	}
}

func TestReceiptStaysOffTheWireWithoutLinesOrExtras(t *testing.T) {
	for _, content := range []string{
		`{"amount":18.6}`,
		`{"amount":18.6,"lines":[],"subtotal":null,"tax":0,"service_charge":null,"discount":0}`,
	} {
		b, err := json.Marshal(readReceipt(t, content))
		if err != nil {
			t.Fatal(err)
		}
		if strings.Contains(string(b), `"receipt"`) {
			t.Fatalf("wire has a receipt for %s: %s", content, b)
		}
	}
}

func TestOnlyReceiptsCarryLines(t *testing.T) {
	s := fakeModel(t, `{"amount":12,"lines":[{"name":"Lunch","amount":12}]}`)
	got := s.FromText(context.Background(), TextRequest{Text: "lunch 12"})
	if got.Status != "ok" || got.Extraction.Receipt != nil {
		t.Fatalf("text: status %q, extraction %+v, want ok and no receipt", got.Status, got.Extraction)
	}
}

func TestReceiptLinesFarFromALargeTotalAreFlagged(t *testing.T) {
	got := receiptJSON(t, `{"amount":500,"lines":[{"name":"Fridge","amount":450},{"name":"Delivery","amount":46}]}`)
	if !strings.HasSuffix(got, `"linesMatchTotal":false}`) {
		t.Fatalf("496.00 against a total of 500.00 is a misread line: %s", got)
	}
}

func TestReceiptToleranceGrowsACentPerLine(t *testing.T) {
	lines := make([]string, 20)
	for i := range lines {
		lines[i] = `{"name":"Item","amount":1.01}`
	}
	got := receiptJSON(t, `{"amount":20,"lines":[`+strings.Join(lines, ",")+`]}`)
	if !strings.HasSuffix(got, `"linesMatchTotal":true}`) {
		t.Fatalf("20 lines a cent over each should match: %s", got)
	}
}
