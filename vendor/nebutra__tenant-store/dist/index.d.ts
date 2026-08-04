/**
 * Per-(tenant, resource) serialization.
 *
 * A process-global lock keyed only by resource id would be correct for a
 * single-user desktop app but wrong for a multi-tenant server (one tenant's
 * lock could be observed by another, and ids may collide). Here the key is
 * `tenantId:resourceId`, so isolation holds.
 *
 * Scope is in-process: it serializes concurrent mutations of one resource
 * within a single server instance. Cross-instance correctness comes from a
 * persist-then-broadcast ordering at the call site (last write wins on the
 * row), not from this lock. Swapping to a distributed lock (Redis/etcd) is a
 * documented future change that does NOT alter any call site — replace the
 * body of `withTenantLock` here only.
 */
/**
 * Run `fn` with exclusive access to a single (tenant, resource). Calls for the
 * same resource run strictly in submission order; different resources (or the
 * same resource under different tenants) run freely in parallel.
 */
declare function withTenantLock<T>(tenantId: string, resourceId: string, fn: () => Promise<T>): Promise<T>;
/** Test helper — clears all lock chains. */
declare function _resetTenantLocks(): void;

/**
 * Tenant-scoped persistence primitives.
 *
 * Two artifacts that were independently re-implemented per feature
 * (atelier-canvas scenes, reel graphs, knowledge-rag chunks) and are now
 * shared:
 *
 *  - `TenantScopedStore<T>` — the minimal honest read contract every
 *    tenant-scoped store exposes. It deliberately does NOT prescribe
 *    `create` / `save`, because domain write signatures legitimately differ
 *    (a scene vs. nodes+edges vs. a chunk batch). Over-unifying those would be
 *    a leaky abstraction; the shared part is *reads* + isolation.
 *
 *  - `InMemoryTenantStore<T>` — the storage MECHANICS (a Map keyed by
 *    `tenantId:id`, never returning rows across tenants, tenant-filtered
 *    listing). Concrete in-memory stores compose this and add their own
 *    typed `create` / `save` on top, instead of copying the Map+key+filter
 *    boilerplate.
 *
 * The same tenant-isolation property a Prisma adapter gets from RLS is
 * enforced here structurally by the composite key.
 */
/** Records carry their owning tenant so listing can be verified, not trusted. */
interface TenantOwned {
    readonly tenantId: string;
}
/** Minimal read contract shared by every tenant-scoped store. */
interface TenantScopedStore<TRecord extends TenantOwned> {
    read(tenantId: string, id: string): Promise<TRecord | null>;
    listByTenant(tenantId: string): Promise<readonly TRecord[]>;
}
/**
 * Reusable in-memory storage core. Default for tests and flag-gated demos;
 * production features wrap a Prisma/RLS adapter behind the same read contract.
 */
declare class InMemoryTenantStore<TRecord extends TenantOwned> implements TenantScopedStore<TRecord> {
    private readonly rows;
    read(tenantId: string, id: string): Promise<TRecord | null>;
    write(tenantId: string, id: string, record: TRecord): Promise<TRecord>;
    listByTenant(tenantId: string): Promise<readonly TRecord[]>;
    /** Delete one record. Returns true if it existed (and belonged to tenant). */
    delete(tenantId: string, id: string): Promise<boolean>;
    /** Total record count across all tenants (diagnostics/health only). */
    size(): number;
    /** Test helper. */
    clear(): void;
}

export { InMemoryTenantStore, type TenantOwned, type TenantScopedStore, _resetTenantLocks, withTenantLock };
