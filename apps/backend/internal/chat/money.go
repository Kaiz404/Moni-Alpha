package chat

import (
	"bytes"
	"encoding/json"
	"math"
	"regexp"
	"strconv"
	"strings"
)

// Money in Moni chat follows docs/redesign/glossary.md: "RM1,116.20" with no space, U+2212 for a
// negative, whole ringgit rounded toward zero for forward-looking numbers. Other currencies keep
// their ISO code ("SGD 78.40") so two dollar currencies never read alike in one reply.

const minus = "−"

type rounding int

const (
	cents rounding = iota
	wholeUnits
)

// Snapshot keys whose numbers are money, by how the glossary rounds them. Every other number
// (counts, days, percentages, shares, confidence) reaches the model unchanged.
var moneyKeys = map[string]rounding{
	"amount":                       cents,
	"avgDailyExpenseCurrentMonth":  cents,
	"avgDailyExpensePreviousMonth": cents,
	"billsTotal":                   cents,
	"changeLast30Days":             cents,
	"dailyExpense":                 cents,
	"expenseCurrentMonthToDate":    cents,
	"expensePreviousCalendarMonth": cents,
	"expenseTotal":                 cents,
	"incomeTotal":                  cents,
	"liquid":                       cents,
	"net":                          cents,
	"spendDiningOutLike":           cents,
	"spendGroceryLike":             cents,
	"spendOther":                   cents,
	"spentTotal":                   cents,
	"startBalance":                 cents,
	"budgetAmount":                 wholeUnits,
	"remaining":                    wholeUnits,
	"low":                          wholeUnits,
	"likely":                       wholeUnits,
	"high":                         wholeUnits,
	"worstCaseAfter":               wholeUnits,
	"likelyAfter":                  wholeUnits,
}

func formatMoney(value float64, currency string, r rounding) string {
	magnitude := math.Abs(value)
	var digits string
	if r == wholeUnits {
		digits = strconv.FormatFloat(math.Floor(magnitude), 'f', 0, 64)
	} else {
		digits = strconv.FormatFloat(magnitude, 'f', 2, 64)
	}
	sign := ""
	if value < 0 && strings.Trim(digits, "0.") != "" {
		sign = minus
	}
	if currency == "MYR" {
		return sign + "RM" + groupThousands(digits)
	}
	return sign + currency + " " + groupThousands(digits)
}

// FormatMinor writes a minor-unit amount the glossary way, to the cent.
func FormatMinor(minor int64, currency string) string {
	return formatMoney(float64(minor)/100, currency, cents)
}

func groupThousands(digits string) string {
	whole, fraction, hasFraction := strings.Cut(digits, ".")
	var b strings.Builder
	for i, d := range whole {
		if i > 0 && (len(whole)-i)%3 == 0 {
			b.WriteByte(',')
		}
		b.WriteRune(d)
	}
	if hasFraction {
		b.WriteString("." + fraction)
	}
	return b.String()
}

// modelSnapshot rewrites every amount under snapshot.currencies.<code> as the glossary string the
// reply should quote, so the model copies "RM365.10" instead of choosing its own currency format.
// A snapshot without that shape passes through untouched.
func modelSnapshot(raw json.RawMessage) json.RawMessage {
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	var snapshot map[string]any
	if err := dec.Decode(&snapshot); err != nil {
		return raw
	}
	currencies, ok := snapshot["currencies"].(map[string]any)
	if !ok {
		return raw
	}
	for code, block := range currencies {
		currencies[code] = formatAmounts(block, strings.ToUpper(code), "")
	}
	var out bytes.Buffer
	enc := json.NewEncoder(&out)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(snapshot); err != nil {
		return raw
	}
	return bytes.TrimSpace(out.Bytes())
}

func formatAmounts(node any, currency, key string) any {
	switch v := node.(type) {
	case map[string]any:
		for k, child := range v {
			v[k] = formatAmounts(child, currency, k)
		}
	case []any:
		for i, child := range v {
			v[i] = formatAmounts(child, currency, key)
		}
	case json.Number:
		r, isMoney := moneyKeys[key]
		f, err := v.Float64()
		if isMoney && err == nil {
			return formatMoney(f, currency, r)
		}
	}
	return node
}

const replyNumber = `\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?`

// A ringgit amount written the model's way: "MYR 365.10", "RM 42", "RM-45.90", "-RM45.90",
// "1500 MYR", "4,500 ringgit". Groups 1 to 3 are the prefix form (sign, inner sign, number),
// groups 4 and 5 the suffix form (sign, number).
var ringgitAmount = regexp.MustCompile(
	`([-–−]?)\b(?:MYR|RM) ?([-–−]?)(` + replyNumber + `)(?: ?MYR\b)?` +
		`|([-–−]?)\b(` + replyNumber + `) ?(?:MYR|ringgit)\b`,
)

// GlossaryReply rewrites the ringgit amounts a reply still writes its own way to the glossary
// form. A dash glued to the word before it ("RM5-RM9") is a range, not a minus. Other currencies
// are left as written.
func GlossaryReply(reply string) string {
	var b strings.Builder
	last := 0
	for _, loc := range ringgitAmount.FindAllStringSubmatchIndex(reply, -1) {
		group := func(i int) string {
			if loc[2*i] < 0 {
				return ""
			}
			return reply[loc[2*i]:loc[2*i+1]]
		}
		sign, number, negative := group(1), group(3), group(2) != ""
		if number == "" {
			sign, number = group(4), group(5)
		}
		b.WriteString(reply[last:loc[0]])
		if sign != "" {
			if loc[0] == 0 || strings.ContainsAny(reply[loc[0]-1:loc[0]], " \t\n(") {
				negative = true
			} else {
				b.WriteString(sign)
			}
		}
		if negative {
			b.WriteString(minus)
		}
		b.WriteString("RM" + groupThousands(strings.ReplaceAll(number, ",", "")))
		last = loc[1]
	}
	b.WriteString(reply[last:])
	out := bareMYR.ReplaceAllString(b.String(), "ringgit")
	return signAfterDirection.ReplaceAllString(out, "$1 ")
}

var (
	// "MYR" left as a word once every amount reads RM ("your MYR balance", "In MYR, ...").
	bareMYR = regexp.MustCompile(`\bMYR\b`)
	// A word that already gives the direction makes the minus a double negative: "down −SGD 78.40".
	signAfterDirection = regexp.MustCompile(`\b(down|short|over|by) ` + minus)
)

// An amount as the app writes it: "RM1,116.20" (sign aside) or "SGD 78.40". Group 1 is the ISO
// code, empty for ringgit; group 2 the number.
var appAmount = regexp.MustCompile(`(?:\bRM|\b([A-Z]{3}) )(` + replyNumber + `)\b(?:[^%]|$)`)

// The app's own symbols (packages/core glossary.ts currencySymbol): "S$78.40", "US$120.00", "€9.50".
// Tool results write money this way, so the check must read it too.
var symbolAmount = regexp.MustCompile(`(US\$|S\$|B\$|A\$|C\$|NZ\$|HK\$|€|£|¥|₹|฿|₱|₩)(` + replyNumber + `)\b(?:[^%]|$)`)

var symbolCurrency = map[string]string{
	"US$": "USD", "S$": "SGD", "B$": "BND", "A$": "AUD", "C$": "CAD", "NZ$": "NZD", "HK$": "HKD",
	"€": "EUR", "£": "GBP", "¥": "JPY", "₹": "INR", "฿": "THB", "₱": "PHP", "₩": "KRW",
}

// Codes checked even when no source mentions them, so an invented "USD 40" is caught. Other
// three-letter words before a number ("EPF 500") count only when a source uses them as money.
var commonCurrencies = map[string]bool{
	"AUD": true, "BND": true, "CAD": true, "CHF": true, "CNY": true, "EUR": true, "GBP": true, "HKD": true, "IDR": true,
	"INR": true, "JPY": true, "KRW": true, "MYR": true, "NZD": true, "PHP": true, "SGD": true, "THB": true, "TWD": true,
	"USD": true, "VND": true,
}

type moneyKey struct {
	currency string
	cents    int64
}

func amountsIn(text string) []moneyKey {
	var out []moneyKey
	for _, m := range appAmount.FindAllStringSubmatch(text, -1) {
		currency := m[1]
		if currency == "" {
			currency = "MYR"
		}
		out = appendAmount(out, currency, m[2])
	}
	for _, m := range symbolAmount.FindAllStringSubmatch(text, -1) {
		out = appendAmount(out, symbolCurrency[m[1]], m[2])
	}
	return out
}

func appendAmount(out []moneyKey, currency, number string) []moneyKey {
	value, err := strconv.ParseFloat(strings.ReplaceAll(number, ",", ""), 64)
	if err != nil {
		return out
	}
	return append(out, moneyKey{currency, int64(math.Round(value * 100))})
}

// UngroundedAmounts lists the amounts in reply that no source states, sign aside: "down RM45.90"
// quotes "−RM45.90" faithfully, and "RM600" matches "RM600.00".
func UngroundedAmounts(reply string, sources ...string) []string {
	known := map[moneyKey]bool{}
	currencies := map[string]bool{}
	for _, source := range sources {
		for _, k := range amountsIn(source) {
			known[k] = true
			currencies[k.currency] = true
		}
	}
	var missing []string
	check := func(quoted string) {
		k := amountsIn(quoted)
		if len(k) == 0 || known[k[0]] || !(commonCurrencies[k[0].currency] || currencies[k[0].currency]) {
			return
		}
		missing = append(missing, strings.TrimSpace(quoted))
	}
	for _, m := range appAmount.FindAllStringSubmatchIndex(reply, -1) {
		check(reply[m[0]:m[5]])
	}
	for _, m := range symbolAmount.FindAllStringSubmatchIndex(reply, -1) {
		check(reply[m[0]:m[5]])
	}
	return missing
}
