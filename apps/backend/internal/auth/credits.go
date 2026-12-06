package auth

import (
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

// Credits keeps per-user tokens in memory that one admitted request grants and later requests
// spend, so a cheap route can't be reached without paying for the costly one first. Like
// RateLimiter, it assumes a single instance.
type Credits struct {
	mu      sync.Mutex
	balance map[string]*credit
	max     int
	ttl     time.Duration
}

type credit struct {
	left    int
	expires time.Time
}

// NewCredits holds at most max tokens per user, each grant keeping them for ttl.
func NewCredits(max int, ttl time.Duration) *Credits {
	c := &Credits{balance: map[string]*credit{}, max: max, ttl: ttl}
	go c.cleanupLoop()
	return c
}

// Grant adds n tokens to the caller's balance, up to the cap.
func (c *Credits) Grant(ctx *gin.Context, n int) {
	c.mu.Lock()
	defer c.mu.Unlock()
	key := callerKey(ctx)
	b := c.balance[key]
	if b == nil || time.Now().After(b.expires) {
		b = &credit{}
		c.balance[key] = b
	}
	b.left = min(b.left+n, c.max)
	b.expires = time.Now().Add(c.ttl)
}

// Spend takes one token from the caller's balance. With none left, it writes the 429 and returns
// false.
func (c *Credits) Spend(ctx *gin.Context) bool {
	c.mu.Lock()
	b := c.balance[callerKey(ctx)]
	ok := b != nil && b.left > 0 && time.Now().Before(b.expires)
	if ok {
		b.left--
	}
	c.mu.Unlock()
	if !ok {
		refuse(ctx, aiLimitMessage)
	}
	return ok
}

func (c *Credits) cleanupLoop() {
	ticker := time.NewTicker(5 * time.Minute)
	for range ticker.C {
		c.mu.Lock()
		for key, b := range c.balance {
			if time.Now().After(b.expires) {
				delete(c.balance, key)
			}
		}
		c.mu.Unlock()
	}
}
