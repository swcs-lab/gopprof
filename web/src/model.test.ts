import { expect, test } from 'bun:test';
import { importJSON, ns, waitingTime } from './model';

test('malformed imports fail loudly', () => {
  expect(() => importJSON({ schema: 1 })).toThrow();
  expect(() => importJSON({ events: [], goroutines: [], duration: -1 })).toThrow();
});
test('durations keep units', () => {
  expect(ns(1000000)).toBe('1.00 ms');
  expect(waitingTime()).toBe(0);
});

import { profileTree } from './flamegraph';

test('flamegraph combines root-first sample paths without double counting', () => {
  const root = profileTree(
    {
      types: ['cpu'],
      units: ['ns'],
      total: [10],
      functions: [],
      samples: [
        { stack: ['leaf', 'main'], values: [4] },
        { stack: ['other', 'main'], values: [6] },
      ],
    },
    0,
  );
  expect(root.value).toBe(10);
  expect(root.children.get('main')?.value).toBe(10);
  expect(root.children.get('main')?.children.get('leaf')?.value).toBe(4);
});
test('malformed profile reports are rejected before rendering', () => {
  expect(() =>
    importJSON({
      schema: 1,
      mode: 'profile',
      command: [],
      output: '',
      warnings: [],
      durationMs: 0,
      exitCode: 0,
      profiles: { cpu: { samples: [null] } },
    }),
  ).toThrow();
});

import challengesData from './challenges.json';
import { invitedRunnerUnreachable, runErrorMessage, runnerUnreachable } from './model';
import { type Challenge, challengeMeta, challengeSlug, challengeTestCommand } from './route-meta';

const challenges: Challenge[] = challengesData;

test('an unreachable runner gets a clear message, not "Failed to fetch"', () => {
  expect(runErrorMessage(new TypeError('Failed to fetch'))).toBe(runnerUnreachable);
  expect(runErrorMessage(new TypeError('Failed to fetch'), false)).toBe(invitedRunnerUnreachable);
  expect(runErrorMessage(new DOMException('aborted', 'AbortError'))).toBe('Experiment canceled.');
  expect(runErrorMessage(new Error('exit status 1'))).toBe('Error: exit status 1');
});

test('challenge catalog keeps MedUnes and Fly.io intact alongside built-in go-kata exercises', () => {
  const ids = new Set(challenges.map((c) => c.id));
  const slugs = new Set(challenges.map((c) => challengeSlug(c)));
  expect(ids.size).toBe(challenges.length);
  expect(slugs.size).toBe(challenges.length);

  const tracks = [...new Set(challenges.map((c) => c.track))];
  expect(tracks).toEqual(['Fly.io', 'go-kata']);

  const upstreamKatas = challenges.filter((c) => c.track === 'go-kata' && c.url);
  expect(upstreamKatas.length).toBeGreaterThanOrEqual(20);
  for (const kata of upstreamKatas) {
    expect(kata.url.startsWith('https://github.com/MedUnes/go-kata/')).toBe(true);
    expect(challengeSlug(kata).startsWith('go-kata-')).toBe(true);
  }

  const rateLimiter = challenges.find((c) => c.id === 'kata-21');
  expect(rateLimiter).toBeDefined();
  expect(rateLimiter?.track).toBe('go-kata');
  expect(rateLimiter?.why?.length).toBeGreaterThan(20);
  expect(rateLimiter?.scenario?.length).toBeGreaterThan(20);
  expect(rateLimiter?.challenges?.length).toBeGreaterThan(0);
  expect(rateLimiter?.requirements?.length).toBeGreaterThan(0);
  expect(rateLimiter?.constraints?.length).toBeGreaterThan(0);
  expect(rateLimiter?.selfCorrection?.length).toBeGreaterThan(0);
  expect(rateLimiter?.testCommand).toBe('go test -race ./...');
  expect(challengeSlug(rateLimiter!)).toBe('go-kata-rate-limiter-with-time-ticker');
  expect(challengeMeta(rateLimiter!).url).toBe(
    'https://gofunc.xyz/challenges/go-kata-rate-limiter-with-time-ticker',
  );
});

test('challengeTestCommand builds race and trace commands for both kata types', () => {
  const medunes = challenges.find((c) => c.id === 'kata-01')!;
  expect(challengeTestCommand(medunes, false)).toEqual([
    'go',
    'test',
    '-race',
    `./${medunes.path}`,
  ]);
  expect(challengeTestCommand(medunes, true)).toEqual(['go', 'test', `./${medunes.path}`]);

  const inline = challenges.find((c) => c.id === 'kata-21')!;
  expect(challengeTestCommand(inline, false)).toEqual(['go', 'test', '-race', './...']);
  expect(challengeTestCommand(inline, true)).toEqual(['go', 'test', './...']);
});
