package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/atharvamhaske/gofunc/internal/analysis"
	"github.com/atharvamhaske/gofunc/internal/experiment"
)

func writeCapture(t *testing.T, report *experiment.Report) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "capture.json")
	data, err := json.Marshal(report)
	if err != nil {
		t.Fatalf("marshal report: %v", err)
	}
	if err := os.WriteFile(path, data, 0o644); err != nil {
		t.Fatalf("write capture: %v", err)
	}
	return path
}

func reportWithTrace(trace *analysis.Trace) *experiment.Report {
	return &experiment.Report{
		Schema:   1,
		Mode:     "trace",
		ExitCode: 0,
		Trace:    trace,
	}
}

func traceWith(duration int64, events []analysis.Event, segments ...analysis.Segment) *analysis.Trace {
	return &analysis.Trace{
		Duration:   duration,
		Events:     events,
		Goroutines: []*analysis.Goroutine{{ID: 1, Name: "goroutine 1", Segments: segments}},
	}
}

func TestReadCaptureRejectsNonSchemaOneReport(t *testing.T) {
	trace := traceWith(1000, []analysis.Event{{ID: 0, Reason: "chan receive"}},
		analysis.Segment{Start: 0, End: 100, State: "Waiting", Event: 0})
	tests := []struct {
		name   string
		report *experiment.Report
	}{
		{
			name:   "wrong schema",
			report: &experiment.Report{Schema: 2, Mode: "trace", ExitCode: 0, Trace: trace},
		},
		{
			name:   "missing mode",
			report: &experiment.Report{Schema: 1, ExitCode: 0, Trace: trace},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if _, err := readCapture(writeCapture(t, tt.report)); err == nil {
				t.Fatal("readCapture accepted a report that is not schema 1 with a mode")
			}
		})
	}
}

func TestSummarizeRejectsFailedOrIncompleteTrace(t *testing.T) {
	trace := traceWith(1000, []analysis.Event{{ID: 0, Reason: "chan receive"}},
		analysis.Segment{Start: 0, End: 100, State: "Waiting", Event: 0})
	tests := []struct {
		name   string
		report *experiment.Report
	}{
		{
			name:   "non-zero exit code",
			report: func() *experiment.Report { r := reportWithTrace(trace); r.ExitCode = 1; return r }(),
		},
		{
			name:   "error field",
			report: func() *experiment.Report { r := reportWithTrace(trace); r.Error = "boom"; return r }(),
		},
		{
			name: "incomplete trace",
			report: func() *experiment.Report {
				r := reportWithTrace(trace)
				r.Trace.Incomplete = true
				return r
			}(),
		},
		{
			name:   "empty trace",
			report: reportWithTrace(&analysis.Trace{Duration: 1000}),
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if _, err := summarize(tt.report); err == nil {
				t.Fatal("summarize accepted a failed or incomplete trace")
			}
		})
	}
}

func TestSummarizeSumsWaitsByReason(t *testing.T) {
	trace := traceWith(1_000_000_000, []analysis.Event{
		{ID: 0, Reason: "chan receive"},
		{ID: 1, Reason: "sync.Mutex"},
		{ID: 2},
	},
		analysis.Segment{Start: 0, End: 200_000_000, State: "Waiting", Event: 0},
		analysis.Segment{Start: 200_000_000, End: 350_000_000, State: "Waiting", Event: 1},
		analysis.Segment{Start: 350_000_000, End: 450_000_000, State: "Waiting", Event: 2},
		analysis.Segment{Start: 450_000_000, End: 1_000_000_000, State: "Running"},
	)
	w, err := summarize(reportWithTrace(trace))
	if err != nil {
		t.Fatalf("summarize: %v", err)
	}
	if w.total != 450*time.Millisecond {
		t.Errorf("total wait = %s, want %s", w.total, 450*time.Millisecond)
	}
	for reason, want := range map[string]time.Duration{
		"chan receive": 200 * time.Millisecond,
		"sync.Mutex":   150 * time.Millisecond,
		"unspecified":  100 * time.Millisecond,
	} {
		if got := w.reasons[reason]; got != want {
			t.Errorf("waits[%q] = %s, want %s", reason, got, want)
		}
	}
}

func TestSummarizeRejectsInvalidWaitInterval(t *testing.T) {
	events := []analysis.Event{{ID: 0, Reason: "chan receive"}}
	tests := []struct {
		name    string
		segment analysis.Segment
	}{
		{
			name:    "end beyond trace duration",
			segment: analysis.Segment{Start: 900_000_000, End: 1_100_000_000, State: "Waiting", Event: 0},
		},
		{
			name:    "end before start",
			segment: analysis.Segment{Start: 500_000_000, End: 400_000_000, State: "Waiting", Event: 0},
		},
		{
			name:    "event index out of range",
			segment: analysis.Segment{Start: 0, End: 100_000_000, State: "Waiting", Event: 3},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			trace := traceWith(1_000_000_000, events, tt.segment)
			if _, err := summarize(reportWithTrace(trace)); err == nil {
				t.Fatal("summarize accepted an invalid wait interval")
			}
		})
	}
}
