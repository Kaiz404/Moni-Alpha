package chat

import (
	"bytes"
	_ "embed"
	"encoding/json"
	"math"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Money in Moni chat is written as packages/core glossary.ts formatMoney writes it: the currency's
// symbol with no space ("RM1,116.20", "S$78.40", "₺12.00"), or its code and a space where it has
// no symbol of its own ("CHF 78.40"), U+2212 for a negative, and the currency's decimals ("¥1,234").

const minus = "−"

// Snapshot keys whose numbers are money. Every other number (counts, days, percentages, shares,
// confidence) reaches the model unchanged.
var moneyKeys = map[string]bool{
	"amount":                       true,
	"avgDailyExpenseCurrentMonth":  true,
	"avgDailyExpensePreviousMonth": true,
	"billsTotal":                   true,
	"changeLast30Days":             true,
	"dailyExpense":                 true,
	"expenseCurrentMonthToDate":    true,
	"expensePreviousCalendarMonth": true,
	"expenseTotal":                 true,
	"incomeTotal":                  true,
	"liquid":                       true,
	"net":                          true,
	"spendDiningOutLike":           true,
	"spendGroceryLike":             true,
	"spendOther":                   true,
	"spentTotal":                   true,
	"startBalance":                 true,
	"budgetAmount":                 true,
	"remaining":                    true,
	"low":                          true,
	"likely":                       true,
	"high":                         true,
	"worstCaseAfter":               true,
	"likelyAfter":                  true,
}

// currencies.json is @repo/core's currency table, each code's symbol and decimals, written by
// `pnpm --filter @repo/core gen:currencies` (a test there holds the two together).
//
//go:embed currencies.json
var currenciesJSON []byte

type currency struct {
	Code     string `json:"code"`
	Symbol   string `json:"symbol"`
	Decimals int    `json:"decimals"`
}

var currencyTable = func() map[string]currency {
	var rows []currency
	if err := json.Unmarshal(currenciesJSON, &rows); err != nil {
		panic("chat: currencies.json: " + err.Error())
	}
	out := make(map[string]currency, len(rows))
	for _, row := range rows {
		out[row.Code] = row
	}
	return out
}()

// currencyOf is the table's row for a code, any case; a code it lacks reads as itself, with two decimals.
func currencyOf(code string) currency {
	code = strings.ToUpper(strings.TrimSpace(code))
	if c, ok := currencyTable[code]; ok {
		return c
	}
	return currency{Code: code, Symbol: code, Decimals: 2}
}

func formatMoney(value float64, code string) string {
	c := currencyOf(code)
	magnitude := math.Abs(value)
	if c.Decimals == 0 {
		magnitude = math.Round(magnitude)
	}
	digits := strconv.FormatFloat(magnitude, 'f', c.Decimals, 64)
	sign := ""
	if value < 0 && strings.Trim(digits, "0.") != "" {
		sign = minus
	}
	if c.Symbol == c.Code {
		return sign + c.Code + " " + groupThousands(digits)
	}
	return sign + c.Symbol + groupThousands(digits)
}

// FormatMinor writes a minor-unit amount the glossary way, to the cent, or to the unit in yen.
func FormatMinor(minor int64, currency string) string {
	return formatMoney(float64(minor)/100, currency)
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

// snapshotCurrencies are the codes the snapshot has a block for, in order.
func snapshotCurrencies(raw json.RawMessage) []string {
	var snapshot struct {
		Currencies map[string]json.RawMessage `json:"currencies"`
	}
	if json.Unmarshal(raw, &snapshot) != nil {
		return nil
	}
	codes := make([]string, 0, len(snapshot.Currencies))
	for code := range snapshot.Currencies {
		codes = append(codes, strings.ToUpper(code))
	}
	slices.Sort(codes)
	return codes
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
		f, err := v.Float64()
		if moneyKeys[key] && err == nil {
			return formatMoney(f, currency)
		}
	}
	return node
}

const replyNumber = `\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?`

// A ringgit amount written the model's or the user's way, in any case: "MYR 365.10", "rm 42", "RM-45.90", "-RM45.90",
// "1500 MYR", "4,500 ringgit". Groups 1 to 3 are the prefix form (sign, inner sign, number),
// groups 4 and 5 the suffix form (sign, number).
var ringgitAmount = regexp.MustCompile(
	`([-–−]?)\b(?i:MYR|RM) ?([-–−]?)(` + replyNumber + `)(?: ?(?i:MYR)\b)?` +
		`|([-–−]?)\b(` + replyNumber + `) ?(?i:MYR|ringgit)\b`,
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

// An amount as the app writes it, "RM1,116.20" (sign aside), or with an ISO code, spaced or not:
// "SGD 78.40", "CHF78.40". Group 1 is the code, empty for ringgit; group 2 the number; group 3 a
// percent sign, which makes it a rate ("USD 13.8%").
var appAmount = regexp.MustCompile(`(?:\bRM|\b([A-Z]{3}) ?)(` + replyNumber + `)\b( ?%)?`)

// symbolCurrency maps each symbol packages/core glossary.ts currencySymbol prints, other than RM
// (appAmount reads it), to its code. Tool results write money this way, so the check must read it
// too; a currency with no symbol of its own prints its code ("CHF78.40"), which appAmount reads.
var symbolCurrency = func() map[string]string {
	out := map[string]string{}
	for code, c := range currencyTable {
		if c.Symbol != code && c.Symbol != "RM" {
			out[c.Symbol] = code
		}
	}
	return out
}()

// symbolAmount is an amount after one of those symbols, the longest first so "CA$" is never "A$".
// Groups as in appAmount.
var symbolAmount = func() *regexp.Regexp {
	symbols := make([]string, 0, len(symbolCurrency))
	for symbol := range symbolCurrency {
		symbols = append(symbols, symbol)
	}
	slices.SortFunc(symbols, func(a, b string) int {
		if n := len(b) - len(a); n != 0 {
			return n
		}
		return strings.Compare(a, b)
	})
	quoted := make([]string, len(symbols))
	for i, symbol := range symbols {
		quoted[i] = regexp.QuoteMeta(symbol)
	}
	return regexp.MustCompile(`(` + strings.Join(quoted, "|") + `)(` + replyNumber + `)\b( ?%)?`)
}()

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

// quotedAmount is one amount in a text and the words it was written as.
type quotedAmount struct {
	key    moneyKey
	quoted string
}

// quotedAmounts reads every amount in text. A symbol that starts with a letter counts only at the
// start of a word, so "CA$50" is never read as A$50.
func quotedAmounts(text string) []quotedAmount {
	var out []quotedAmount
	read := func(m []int, currency string) {
		if m[6] >= 0 {
			return
		}
		value, err := strconv.ParseFloat(strings.ReplaceAll(text[m[4]:m[5]], ",", ""), 64)
		if err != nil {
			return
		}
		out = append(out, quotedAmount{moneyKey{currency, int64(math.Round(value * 100))}, text[m[0]:m[5]]})
	}
	for _, m := range appAmount.FindAllStringSubmatchIndex(text, -1) {
		currency := "MYR"
		if m[2] >= 0 {
			currency = text[m[2]:m[3]]
		}
		read(m, currency)
	}
	for _, m := range symbolAmount.FindAllStringSubmatchIndex(text, -1) {
		before, _ := utf8.DecodeLastRuneInString(text[:m[0]])
		first, _ := utf8.DecodeRuneInString(text[m[2]:])
		if m[0] > 0 && unicode.IsLetter(before) && unicode.IsLetter(first) {
			continue
		}
		read(m, symbolCurrency[text[m[2]:m[3]]])
	}
	return out
}

func amountsIn(text string) []moneyKey {
	var out []moneyKey
	for _, a := range quotedAmounts(text) {
		out = append(out, a.key)
	}
	return out
}

// bareNumber is a number with no currency on it, read once every amount is cut from the text.
var bareNumber = regexp.MustCompile(`(?:^|[^\w.,])(` + replyNumber + `)\b( ?%)?`)

// UserWords is a user's message as a grounding source. Ringgit written any way ("rm 300", "300
// ringgit") reads as the glossary writes it, and a bare number ("can I afford 300?") stands for
// that amount in each of the given currencies.
func UserWords(text string, currencies []string) string {
	text = GlossaryReply(text)
	rest := appAmount.ReplaceAllString(symbolAmount.ReplaceAllString(text, " "), " ")
	var b strings.Builder
	b.WriteString(text)
	for _, m := range bareNumber.FindAllStringSubmatch(rest, -1) {
		value, err := strconv.ParseFloat(strings.ReplaceAll(m[1], ",", ""), 64)
		if m[2] != "" || err != nil {
			continue
		}
		for _, currency := range currencies {
			b.WriteString("\n" + formatMoney(value, currency))
		}
	}
	return b.String()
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
	for _, a := range quotedAmounts(reply) {
		if !known[a.key] && (commonCurrencies[a.key.currency] || currencies[a.key.currency]) {
			missing = append(missing, strings.TrimSpace(a.quoted))
		}
	}
	return missing
}
