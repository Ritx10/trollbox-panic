const PRESENCE_INTERVAL_MS = 150;
const TOKEN_STORAGE_KEY = 'trollbox-panic.spacetimedb.token';

export async function createSpacetimeBridge(callbacks = {}) {
  const host = import.meta.env?.VITE_SPACETIME_HOST ?? '';
  const databaseName = import.meta.env?.VITE_SPACETIME_DATABASE ?? '';

  if (!host || !databaseName) {
    callbacks.onStatus?.('LOCAL ONLY');
    return createNoopBridge('Missing SpacetimeDB config');
  }

  try {
    const bindingsPath = './generated/module_bindings/index.js';
    const moduleBindings = await import(/* @vite-ignore */ bindingsPath);
    const { DbConnection, tables } = moduleBindings;
    let connection = null;
    let lastPresenceAt = 0;

    let builder = DbConnection.builder().withUri(host);
    if (typeof builder.withDatabaseName === 'function') {
      builder = builder.withDatabaseName(databaseName);
    } else if (typeof builder.withModuleName === 'function') {
      builder = builder.withModuleName(databaseName);
    }

    connection = builder
      .withToken(localStorage.getItem(TOKEN_STORAGE_KEY) ?? undefined)
      .onConnect((conn, identity, token) => {
        callbacks.onStatus?.('LIVE');
        if (token) {
          localStorage.setItem(TOKEN_STORAGE_KEY, token);
        }

        const queries = [];
        if (tables?.leaderboardEntry) queries.push(tables.leaderboardEntry);
        if (tables?.playerPresence) queries.push(tables.playerPresence);
        if (queries.length > 0) {
          conn.subscriptionBuilder().subscribe(queries);
        }

        if (conn.db?.playerPresence?.onInsert && conn.db?.playerPresence?.onUpdate) {
          const emit = () => {
            const ghosts = Array.from(conn.db.playerPresence.iter()).map((row) => ({
              id: row.identity?.toHexString?.() ?? String(row.identity ?? row.playerId ?? row.id),
              displayName: row.displayName ?? 'Ghost',
              x: Number(row.x ?? 0),
              y: Number(row.y ?? 0),
              isAlive: Boolean(row.isAlive ?? true),
            }));
            callbacks.onGhosts?.(ghosts);
          };

          conn.db.playerPresence.onInsert(emit);
          conn.db.playerPresence.onUpdate(emit);
          conn.db.playerPresence.onDelete?.(emit);
          emit();
        }

        callbacks.onIdentity?.(identity?.toHexString?.() ?? 'anonymous');
      })
      .onDisconnect(() => callbacks.onStatus?.('DISCONNECTED'))
      .onConnectError((_ctx, error) => {
        callbacks.onStatus?.('LOCAL ONLY');
        console.warn('SpacetimeDB connection error:', error);
      })
      .build();

    return {
      mode: 'live',
      publishPresence(payload) {
        if (!connection) return;
        const now = performance.now();
        if (now - lastPresenceAt < PRESENCE_INTERVAL_MS) return;
        lastPresenceAt = now;
        connection.reducers?.updatePresence?.(payload);
      },
      submitRun(payload) {
        connection?.reducers?.submitRun?.(payload);
      },
      disconnect() {
        connection?.disconnect?.();
      },
    };
  } catch (error) {
    callbacks.onStatus?.('LOCAL ONLY');
    console.info('SpacetimeDB bindings not generated yet, using local fallback.', error);
    return createNoopBridge('Bindings not generated');
  }
}

function createNoopBridge(reason) {
  return {
    mode: 'local',
    reason,
    publishPresence() {},
    submitRun() {},
    disconnect() {},
  };
}
