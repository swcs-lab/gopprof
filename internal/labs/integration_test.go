//go:build integration

package labs

import (
	"github.com/atharvamhaske/gofunc/internal/experiment"
	"strings"
	"testing"
)

func TestExecutableCatalog(t *testing.T) {
	all, err := All()
	if err != nil {
		t.Fatal(err)
	}
	for _, lab := range all {
		t.Run(lab.ID, func(t *testing.T) {
			for _, variant := range []string{"minimal", "production", "broken"} {
				source, err := Source(lab.ID, variant, nil)
				if err != nil {
					t.Fatal(err)
				}
				mode := "run"
				var command []string
				if variant == "broken" {
					command = []string{"go", "build", "."}
				}
				r, err := experiment.Run(t.Context(), experiment.Request{Source: source, Mode: mode, Command: command, TimeoutMS: 60000})
				if err != nil {
					t.Fatal(err)
				}
				if r.Error != "" {
					t.Fatalf("%s: %s\n%s", variant, r.Error, r.Output)
				}
			}
		})
	}
}

func TestNewPatternBehavior(t *testing.T) {
	cases := []struct{ id, variant, want string }{
		{"circuit-breaker", "minimal", "result circuit open"},
		{"circuit-breaker", "production", "parallel probe circuit open"},
		{"circuit-breaker", "broken", "result dependency unavailable"},
		{"saga", "minimal", "remaining reservation false remaining charge false"},
		{"saga", "production", "remaining reservation false remaining charge true"},
		{"saga", "broken", "remaining reservation true remaining charge true"},
		{"retry-backoff", "minimal", "result <nil> attempts 3"},
		{"retry-backoff", "production", "result context canceled attempts 0"},
		{"retry-backoff", "broken", "result <nil> attempts 3"},
		{"bulkhead", "minimal", "healthy completed"},
		{"bulkhead", "production", "healthy burst rejected"},
		{"bulkhead", "broken", "healthy rejected"},
		{"strategy", "minimal", "largest 6"},
		{"strategy", "production", "unknown strategy missing"},
		{"strategy", "broken", "largest 12"},
		{"decorator", "minimal", "deadline true"},
		{"decorator", "production", "deadline preserved context deadline exceeded"},
		{"decorator", "broken", "caller received <nil> deadline false"},
		{"select-timeout", "minimal", "slow timed out"},
		{"select-timeout", "production", "slow timed out: context deadline exceeded"},
		{"select-timeout", "broken", "goroutines still alive: 2"},
	}
	for _, tc := range cases {
		t.Run(tc.id+"/"+tc.variant, func(t *testing.T) {
			source, err := Source(tc.id, tc.variant, nil)
			if err != nil {
				t.Fatal(err)
			}
			report, err := experiment.Run(t.Context(), experiment.Request{Source: source, Mode: "run", TimeoutMS: 60000})
			if err != nil {
				t.Fatal(err)
			}
			if report.Error != "" || !strings.Contains(report.Output, tc.want) {
				t.Fatalf("error=%s output=%s; want %s", report.Error, report.Output, tc.want)
			}
			if tc.id == "circuit-breaker" {
				want := 2
				if tc.variant == "broken" {
					want = 3
				}
				if got := strings.Count(report.Output, "downstream called"); got != want {
					t.Fatalf("downstream calls=%d want %d", got, want)
				}
			}
		})
	}
}
