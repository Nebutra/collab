// src/lock.ts
var _tails = /* @__PURE__ */ new Map();
function key(tenantId, resourceId) {
  return `${tenantId}:${resourceId}`;
}
async function withTenantLock(tenantId, resourceId, fn) {
  const k = key(tenantId, resourceId);
  const prev = _tails.get(k) ?? Promise.resolve();
  const run = prev.then(fn, fn);
  const tail = run.then(
    () => void 0,
    () => void 0
  );
  _tails.set(k, tail);
  try {
    return await run;
  } finally {
    if (_tails.get(k) === tail) _tails.delete(k);
  }
}
function _resetTenantLocks() {
  _tails.clear();
}

// src/store.ts
function key2(tenantId, id) {
  return `${tenantId}:${id}`;
}
var InMemoryTenantStore = class {
  rows = /* @__PURE__ */ new Map();
  async read(tenantId, id) {
    const row = this.rows.get(key2(tenantId, id));
    return row && row.tenantId === tenantId ? row : null;
  }
  async write(tenantId, id, record) {
    if (record.tenantId !== tenantId) {
      throw new Error(
        `tenant-store: record.tenantId "${record.tenantId}" does not match write tenant "${tenantId}". Fix: pass a record whose tenantId equals the tenant you are writing for.`
      );
    }
    this.rows.set(key2(tenantId, id), record);
    return record;
  }
  async listByTenant(tenantId) {
    return [...this.rows.values()].filter((r) => r.tenantId === tenantId);
  }
  /** Delete one record. Returns true if it existed (and belonged to tenant). */
  async delete(tenantId, id) {
    const k = key2(tenantId, id);
    const row = this.rows.get(k);
    if (!row || row.tenantId !== tenantId) return false;
    return this.rows.delete(k);
  }
  /** Total record count across all tenants (diagnostics/health only). */
  size() {
    return this.rows.size;
  }
  /** Test helper. */
  clear() {
    this.rows.clear();
  }
};
export {
  InMemoryTenantStore,
  _resetTenantLocks,
  withTenantLock
};
//# sourceMappingURL=index.js.map