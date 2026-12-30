// Near-realtime change detection for a persisted encounters.db FileSystemFileHandle.
// Adapted from lostark-manage-raid-bot/web/js/sync/file/file-change-monitor.js.

export const DEFAULT_VISIBLE_POLL_MS = 500;
export const DEFAULT_OBSERVER_VISIBLE_POLL_MS = 12_000;
const DEFAULT_HIDDEN_POLL_MS = 15_000;
export const DEFAULT_SETTLE_MS = 1_500;
const DEFAULT_RETRY_MS = 900;

const SQLITE_HEADER_BYTES = 100;
const SQLITE_MAGIC = [
  0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66,
  0x6f, 0x72, 0x6d, 0x61, 0x74, 0x20, 0x33, 0x00,
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function finiteNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function hasSqliteMagic(bytes) {
  if (bytes.length < SQLITE_MAGIC.length) return false;
  return SQLITE_MAGIC.every((value, index) => bytes[index] === value);
}

export async function readFileRevision(file) {
  if (!file || typeof file.slice !== 'function') {
    throw new TypeError('file with slice() required');
  }

  const size = Math.max(0, finiteNumber(file.size));
  const lastModified = Math.max(0, finiteNumber(file.lastModified));
  const revision = {
    size,
    lastModified,
    sqlite: false,
    writeVersion: null,
    changeCounter: null,
    versionValidFor: null,
  };
  if (size < SQLITE_MAGIC.length) return Object.freeze(revision);

  const end = Math.min(size, SQLITE_HEADER_BYTES);
  const buffer = await file.slice(0, end).arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (!hasSqliteMagic(bytes)) return Object.freeze(revision);

  revision.sqlite = true;
  if (bytes.length > 18) revision.writeVersion = bytes[18];
  if (bytes.length >= 28) {
    revision.changeCounter = new DataView(
      bytes.buffer,
      bytes.byteOffset,
      bytes.byteLength,
    ).getUint32(24, false);
  }
  if (bytes.length >= 96) {
    revision.versionValidFor = new DataView(
      bytes.buffer,
      bytes.byteOffset,
      bytes.byteLength,
    ).getUint32(92, false);
  }
  return Object.freeze(revision);
}

export function fileRevisionKey(revision) {
  if (!revision) return '';
  return [
    finiteNumber(revision.size),
    finiteNumber(revision.lastModified),
    revision.sqlite ? 1 : 0,
    revision.writeVersion ?? '-',
    revision.changeCounter ?? '-',
    revision.versionValidFor ?? '-',
  ].join(':');
}

export function sameFileRevision(left, right) {
  return fileRevisionKey(left) === fileRevisionKey(right);
}

export async function readFileHandleSnapshot(handle) {
  if (!handle || typeof handle.getFile !== 'function') {
    throw new TypeError('FileSystemFileHandle with getFile() required');
  }
  const file = await handle.getFile();
  const revision = await readFileRevision(file);
  return { file, revision };
}

export async function readStableFileHandleSnapshot(
  handle,
  { settleMs = DEFAULT_SETTLE_MS, maxAttempts = 4, wait = sleep, initialSnapshot = null } = {},
) {
  let previous = initialSnapshot || (await readFileHandleSnapshot(handle));
  const attempts = Math.max(1, Math.trunc(finiteNumber(maxAttempts, 1)));
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    await wait(Math.max(0, finiteNumber(settleMs)));
    const current = await readFileHandleSnapshot(handle);
    if (sameFileRevision(previous.revision, current.revision)) return current;
    previous = current;
  }
  return null;
}

export function createLatestOnlyRunner(run) {
  if (typeof run !== 'function') throw new TypeError('run function required');

  let sequence = 0;
  let pending = null;
  let draining = null;
  let activeController = null;
  let idleWaiters = [];

  function resolveIdleWaiters() {
    const waiters = idleWaiters;
    idleWaiters = [];
    for (const resolve of waiters) resolve();
  }

  async function drain() {
    while (pending) {
      const item = pending;
      pending = null;
      activeController = typeof AbortController === 'function' ? new AbortController() : null;
      const context = {
        id: item.id,
        signal: activeController?.signal,
        isCurrent: () => item.id === sequence,
      };
      try {
        const result = await run(item.value, context);
        item.resolve({
          status: context.isCurrent() ? 'completed' : 'superseded',
          result,
        });
      } catch (error) {
        if (!context.isCurrent() || error?.name === 'AbortError') {
          item.resolve({ status: 'superseded', result: null });
        } else {
          item.reject(error);
        }
      } finally {
        activeController = null;
      }
    }
    draining = null;
    resolveIdleWaiters();
    if (pending && !draining) draining = drain();
  }

  function request(value) {
    const id = ++sequence;
    activeController?.abort();
    if (pending) {
      pending.resolve({ status: 'superseded', result: null });
    }
    const promise = new Promise((resolve, reject) => {
      pending = { id, value, resolve, reject };
    });
    if (!draining) draining = drain();
    return promise;
  }

  function invalidate() {
    sequence += 1;
    activeController?.abort();
    if (pending) {
      pending.resolve({ status: 'superseded', result: null });
      pending = null;
    }
  }

  function whenIdle() {
    if (!draining && !pending) return Promise.resolve();
    return new Promise((resolve) => idleWaiters.push(resolve));
  }

  return {
    request,
    invalidate,
    whenIdle,
    isIdle: () => !draining && !pending,
  };
}

export function createFileChangeMonitor({
  handle,
  onChange,
  onStatus = () => {},
  documentRef = typeof document !== 'undefined' ? document : null,
  windowRef = typeof window !== 'undefined' ? window : null,
  observerCtor = typeof globalThis !== 'undefined' ? globalThis.FileSystemObserver : undefined,
  readSnapshot = readFileHandleSnapshot,
  setTimeoutFn = (...args) => setTimeout(...args),
  clearTimeoutFn = (id) => clearTimeout(id),
  visiblePollMs = DEFAULT_VISIBLE_POLL_MS,
  observerVisiblePollMs = DEFAULT_OBSERVER_VISIBLE_POLL_MS,
  hiddenPollMs = DEFAULT_HIDDEN_POLL_MS,
  settleMs = DEFAULT_SETTLE_MS,
  retryMs = DEFAULT_RETRY_MS,
} = {}) {
  let running = false;
  let pollTimer = null;
  let settleTimer = null;
  let observer = null;
  let observerActive = false;
  let probePromise = null;
  let probeAgain = false;
  let lastRevisionKey = '';
  let candidate = null;
  let candidateSerial = 0;
  let emissionSerial = 0;
  const detachListeners = [];

  function report(type, details = {}) {
    try {
      onStatus({ type, ...details });
    } catch {
      // Advisory only
    }
  }

  function clearTimer(timer) {
    if (timer != null) clearTimeoutFn(timer);
  }

  function nextPollDelay() {
    if (documentRef?.visibilityState === 'hidden') return hiddenPollMs;
    return observerActive ? observerVisiblePollMs : visiblePollMs;
  }

  function schedulePoll(delay = nextPollDelay()) {
    clearTimer(pollTimer);
    if (!running) return;
    pollTimer = setTimeoutFn(async () => {
      pollTimer = null;
      await probe('poll');
      if (running) schedulePoll();
    }, Math.max(0, finiteNumber(delay)));
  }

  function stageCandidate(snapshot, reason) {
    const key = fileRevisionKey(snapshot?.revision);
    if (!key || key === lastRevisionKey) {
      candidate = null;
      clearTimer(settleTimer);
      settleTimer = null;
      return;
    }
    if (candidate?.key === key) {
      candidate.snapshot = snapshot;
      if (settleTimer == null) {
        const serial = ++candidateSerial;
        settleTimer = setTimeoutFn(() => {
          settleTimer = null;
          void confirmCandidate(serial);
        }, Math.max(0, finiteNumber(settleMs)));
      }
      return;
    }
    candidate = { key, snapshot, reason };
    const serial = ++candidateSerial;
    clearTimer(settleTimer);
    report('detected', { snapshot, reason });
    settleTimer = setTimeoutFn(() => {
      settleTimer = null;
      void confirmCandidate(serial);
    }, Math.max(0, finiteNumber(settleMs)));
  }

  async function confirmCandidate(serial) {
    if (!running || serial !== candidateSerial || !candidate) return;
    let fresh;
    try {
      fresh = await readSnapshot(handle);
    } catch (error) {
      report('error', { error, reason: 'settle' });
      schedulePoll(retryMs);
      return;
    }
    if (!running || serial !== candidateSerial || !candidate) return;
    const freshKey = fileRevisionKey(fresh.revision);
    if (freshKey !== candidate.key) {
      stageCandidate(fresh, 'settle');
      return;
    }

    const stable = candidate;
    candidate = null;
    const previousKey = lastRevisionKey;
    lastRevisionKey = freshKey;
    const emission = ++emissionSerial;
    report('stable', { snapshot: fresh, reason: stable.reason });
    Promise.resolve(onChange(fresh, { reason: stable.reason, previousRevisionKey: previousKey })).catch(
      (error) => {
        if (running && emission === emissionSerial && lastRevisionKey === freshKey) {
          lastRevisionKey = previousKey;
          report('error', { error, reason: 'refresh' });
          schedulePoll(retryMs);
        }
      },
    );
  }

  async function performProbe(reason) {
    do {
      probeAgain = false;
      const snapshot = await readSnapshot(handle);
      const key = fileRevisionKey(snapshot.revision);
      if (!lastRevisionKey) {
        lastRevisionKey = key;
        report('baseline', { snapshot, reason });
      } else if (key !== lastRevisionKey || candidate) {
        stageCandidate(snapshot, reason);
      }
    } while (running && probeAgain);
  }

  async function probe(reason = 'manual') {
    if (!running) return;
    if (probePromise) {
      probeAgain = true;
      return probePromise;
    }
    probePromise = performProbe(reason)
      .catch((error) => {
        report('error', { error, reason });
        schedulePoll(retryMs);
      })
      .finally(() => {
        probePromise = null;
      });
    return probePromise;
  }

  function listen(target, type, handler) {
    if (!target?.addEventListener) return;
    target.addEventListener(type, handler);
    detachListeners.push(() => target.removeEventListener(type, handler));
  }

  function start({ baselineRevision = null } = {}) {
    if (running) return;
    running = true;
    lastRevisionKey = fileRevisionKey(baselineRevision);

    listen(documentRef, 'visibilitychange', () => {
      if (documentRef?.visibilityState !== 'hidden') void probe('visibility');
      schedulePoll();
    });
    for (const type of ['focus', 'pageshow', 'online']) {
      listen(windowRef, type, () => void probe(type));
    }

    if (typeof observerCtor === 'function') {
      try {
        observer = new observerCtor(() => void probe('observer'));
        Promise.resolve(observer.observe(handle))
          .then(() => {
            if (!running) return;
            observerActive = true;
            schedulePoll();
            report('observer', { active: true });
          })
          .catch((error) => {
            observerActive = false;
            observer?.disconnect?.();
            observer = null;
            report('observer', { active: false, error });
          });
      } catch (error) {
        observer = null;
        report('observer', { active: false, error });
      }
    } else {
      report('observer', { active: false });
    }

    schedulePoll();
  }

  function stop() {
    if (!running) return;
    running = false;
    candidateSerial += 1;
    emissionSerial += 1;
    clearTimer(pollTimer);
    clearTimer(settleTimer);
    pollTimer = null;
    settleTimer = null;
    candidate = null;
    observerActive = false;
    observer?.disconnect?.();
    observer = null;
    while (detachListeners.length) detachListeners.pop()();
  }

  return {
    start,
    stop,
    checkNow: probe,
    setBaseline(revision) {
      lastRevisionKey = fileRevisionKey(revision);
      candidate = null;
      candidateSerial += 1;
      emissionSerial += 1;
      clearTimer(settleTimer);
      settleTimer = null;
    },
  };
}
