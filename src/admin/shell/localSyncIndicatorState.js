// Pure status derivation for the global Admin Topbar Local Sync indicator.
// Free of JSX, DOM globals, and `@/` aliases so Node unit tests import it directly.

export function deriveLocalSyncIndicatorState({
  hasFile = false,
  hasHandle = false,
  isWatching = false,
  isScanning = false,
  autoApplyEnabled = false,
  autoScheduled = false,
  isApplying = false,
  scanError = '',
  newCount = 0,
  conflictCount = 0,
} = {}) {
  if (!hasFile) {
    return {
      visible: false,
      mode: 'idle',
      label: '',
      tone: 'neutral',
      pulse: false,
      attentionCount: 0,
      hasConflict: false,
    };
  }

  const safeNew = Math.max(0, Number(newCount) || 0);
  const safeConflict = Math.max(0, Number(conflictCount) || 0);
  const attentionCount = safeNew + safeConflict;
  const hasConflict = safeConflict > 0;
  const activeWatch = !hasHandle || isWatching;

  if (scanError) {
    return {
      visible: true,
      mode: 'error',
      label: 'Local Sync lỗi',
      tone: 'error',
      pulse: false,
      attentionCount,
      hasConflict,
    };
  }

  if (isApplying || autoScheduled) {
    return {
      visible: true,
      mode: 'applying',
      label: autoApplyEnabled ? 'Đang auto-ghi...' : 'Đang ghi...',
      tone: 'violet',
      pulse: true,
      attentionCount,
      hasConflict,
    };
  }

  if (isScanning) {
    return {
      visible: true,
      mode: 'scanning',
      label: 'Đang quét...',
      tone: 'violet',
      pulse: true,
      attentionCount,
      hasConflict,
    };
  }

  if (autoApplyEnabled && activeWatch) {
    return {
      visible: true,
      mode: 'auto_active',
      label: 'Auto-Sync',
      tone: hasConflict ? 'amber' : 'emerald',
      pulse: true,
      attentionCount,
      hasConflict,
    };
  }

  if (autoApplyEnabled && !activeWatch) {
    return {
      visible: true,
      mode: 'auto_paused',
      label: 'Auto (Tạm dừng)',
      tone: 'amber',
      pulse: false,
      attentionCount,
      hasConflict,
    };
  }

  if (hasHandle && isWatching) {
    return {
      visible: true,
      mode: 'watching',
      label: 'Live Watch',
      tone: attentionCount > 0 ? 'amber' : 'sky',
      pulse: true,
      attentionCount,
      hasConflict,
    };
  }

  return {
    visible: true,
    mode: 'paused',
    label: 'Local Sync',
    tone: attentionCount > 0 ? 'amber' : 'neutral',
    pulse: false,
    attentionCount,
    hasConflict,
  };
}
