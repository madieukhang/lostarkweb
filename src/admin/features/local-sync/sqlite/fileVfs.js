// Read-only async VFS for wa-sqlite that streams from a browser File object
// via file.slice() instead of loading the entire encounters.db into memory.
// Adapted from lostark-manage-raid-bot/web/js/sync/file/file-vfs.js.

import { FacadeVFS } from '@journeyapps/wa-sqlite/src/FacadeVFS.js';
import * as VFS from '@journeyapps/wa-sqlite/src/VFS.js';

const DEFAULT_VFS_BLOCK_SIZE = 256 * 1024;
const DEFAULT_VFS_MAX_CACHED_BLOCKS = 64;

export class FileBackedVFS extends FacadeVFS {
  mapNameToFile = new Map();
  mapIdToFile = new Map();

  constructor(name, module, options = {}) {
    super(name, module);
    this.blockSize = Math.max(4096, Math.trunc(Number(options.blockSize) || DEFAULT_VFS_BLOCK_SIZE));
    this.maxCachedBlocks = Math.max(
      0,
      Math.trunc(options.maxCachedBlocks ?? DEFAULT_VFS_MAX_CACHED_BLOCKS),
    );
  }

  static async create(name, module, registeredFiles = {}, options = {}) {
    const vfs = new FileBackedVFS(name, module, options);
    for (const [pathname, file] of Object.entries(registeredFiles)) {
      vfs.mapNameToFile.set(pathname, file);
    }
    await vfs.isReady();
    return vfs;
  }

  setFile(pathname, file) {
    if (this.mapIdToFile.size > 0) {
      throw new Error('cannot replace a VFS file while SQLite has it open');
    }
    this.mapNameToFile.set(String(pathname || ''), file);
  }

  close() {
    for (const fileId of [...this.mapIdToFile.keys()]) {
      this.jClose(fileId);
    }
  }

  jOpen(filename, fileId, flags, pOutFlags) {
    const url = new URL(filename || '', 'file:///');
    const pathname = url.pathname.replace(/^\/+/, '');
    const file = this.mapNameToFile.get(pathname);
    if (!file) {
      return VFS.SQLITE_CANTOPEN;
    }
    this.mapIdToFile.set(fileId, {
      file,
      pathname,
      flags,
      blockCache: new Map(),
    });
    pOutFlags.setInt32(0, flags, true);
    return VFS.SQLITE_OK;
  }

  jClose(fileId) {
    const entry = this.mapIdToFile.get(fileId);
    if (entry?.blockCache) entry.blockCache.clear();
    this.mapIdToFile.delete(fileId);
    return VFS.SQLITE_OK;
  }

  async #readAlignedBlock(entry, blockIndex, fileSize) {
    const cache = entry.blockCache;
    if (this.maxCachedBlocks > 0 && cache.has(blockIndex)) {
      const cached = cache.get(blockIndex);
      cache.delete(blockIndex);
      cache.set(blockIndex, cached);
      return cached;
    }
    const blockStart = blockIndex * this.blockSize;
    const blockEnd = Math.min(blockStart + this.blockSize, fileSize);
    const buffer = await entry.file.slice(blockStart, blockEnd).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (this.maxCachedBlocks > 0) {
      if (cache.size >= this.maxCachedBlocks) {
        const oldestKey = cache.keys().next().value;
        if (oldestKey !== undefined) cache.delete(oldestKey);
      }
      cache.set(blockIndex, bytes);
    }
    return bytes;
  }

  async jRead(fileId, pData, iOffset) {
    const entry = this.mapIdToFile.get(fileId);
    if (!entry) return VFS.SQLITE_IOERR;
    const fileSize = entry.file.size;
    const bgn = Math.min(iOffset, fileSize);
    const end = Math.min(iOffset + pData.byteLength, fileSize);
    const nBytes = end - bgn;
    let bytesRead = 0;

    if (nBytes > 0) {
      if (this.maxCachedBlocks <= 0) {
        const buffer = await entry.file.slice(bgn, end).arrayBuffer();
        const bytes = new Uint8Array(buffer);
        pData.set(bytes, 0);
        bytesRead = bytes.byteLength;
      } else {
        let cursor = bgn;
        while (cursor < end) {
          const blockIndex = Math.floor(cursor / this.blockSize);
          const blockStart = blockIndex * this.blockSize;
          const blockBytes = await this.#readAlignedBlock(entry, blockIndex, fileSize);
          const offsetInBlock = cursor - blockStart;
          const take = Math.min(end - cursor, blockBytes.byteLength - offsetInBlock);
          if (take <= 0) break;
          pData.set(blockBytes.subarray(offsetInBlock, offsetInBlock + take), bytesRead);
          cursor += take;
          bytesRead += take;
        }
      }
    }

    if (bytesRead < pData.byteLength) {
      pData.fill(0, bytesRead);
      return VFS.SQLITE_IOERR_SHORT_READ;
    }
    return VFS.SQLITE_OK;
  }

  jWrite() {
    return VFS.SQLITE_READONLY;
  }

  jTruncate() {
    return VFS.SQLITE_READONLY;
  }

  jSync() {
    return VFS.SQLITE_OK;
  }

  jFileSize(fileId, pSize64) {
    const entry = this.mapIdToFile.get(fileId);
    if (!entry) return VFS.SQLITE_IOERR;
    pSize64.setBigInt64(0, BigInt(entry.file.size), true);
    return VFS.SQLITE_OK;
  }

  jLock() {
    return VFS.SQLITE_OK;
  }

  jUnlock() {
    return VFS.SQLITE_OK;
  }

  jCheckReservedLock(_fileId, pResOut) {
    pResOut.setInt32(0, 0, true);
    return VFS.SQLITE_OK;
  }

  jFileControl() {
    return VFS.SQLITE_NOTFOUND;
  }

  jSectorSize() {
    return 0;
  }

  jDeviceCharacteristics() {
    // SQLITE_IOCAP_IMMUTABLE
    return 0x00002000;
  }

  jDelete() {
    return VFS.SQLITE_READONLY;
  }

  jAccess(name, _flags, pResOut) {
    const url = new URL(name || '', 'file:///');
    const pathname = url.pathname.replace(/^\/+/, '');
    pResOut.setInt32(0, this.mapNameToFile.has(pathname) ? 1 : 0, true);
    return VFS.SQLITE_OK;
  }

  jFullPathname(name, pOut) {
    const { read, written } = new TextEncoder().encodeInto(name, pOut);
    if (read < name.length || written >= pOut.length) return VFS.SQLITE_IOERR;
    pOut[written] = 0;
    return VFS.SQLITE_OK;
  }
}
