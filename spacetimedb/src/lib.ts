import { schema, table, t } from 'spacetimedb/server';

const spacetimedb = schema({
  playerProfile: table(
    { public: true },
    {
      identity: t.identity().primaryKey(),
      displayName: t.string(),
      loadoutId: t.string(),
      bestScore: t.u64().index('btree'),
      updatedAtMs: t.u64(),
    }
  ),
  playerPresence: table(
    { public: true },
    {
      identity: t.identity().primaryKey(),
      displayName: t.string(),
      loadoutId: t.string(),
      worldVersion: t.u32().index('btree'),
      segmentIndex: t.i32().index('btree'),
      x: t.f32(),
      y: t.f32(),
      isAlive: t.bool(),
      updatedAtMs: t.u64(),
    }
  ),
  runResult: table(
    { public: true },
    {
      id: t.u64().primaryKey().autoInc(),
      identity: t.identity().index('btree'),
      displayName: t.string(),
      worldVersion: t.u32().index('btree'),
      score: t.u64().index('btree'),
      distance: t.u64(),
      deaths: t.u32(),
      createdAtMs: t.u64(),
    }
  ),
  leaderboardEntry: table(
    { public: true },
    {
      identity: t.identity().primaryKey(),
      displayName: t.string(),
      loadoutId: t.string(),
      worldVersion: t.u32().index('btree'),
      bestScore: t.u64().index('btree'),
      bestDistance: t.u64(),
      updatedAtMs: t.u64(),
    }
  ),
});

export default spacetimedb;

export const setDisplayName = spacetimedb.reducer(
  { displayName: t.string() },
  (ctx, { displayName }) => {
    const existing = ctx.db.playerProfile.identity.find(ctx.sender);
    if (existing) {
      ctx.db.playerProfile.identity.update({
        ...existing,
        displayName,
        updatedAtMs: ctx.timestamp,
      });
      return;
    }

    ctx.db.playerProfile.insert({
      identity: ctx.sender,
      displayName,
      loadoutId: 'starter',
      bestScore: 0n,
      updatedAtMs: ctx.timestamp,
    });
  }
);

export const setLoadout = spacetimedb.reducer(
  { loadoutId: t.string() },
  (ctx, { loadoutId }) => {
    const profile = ctx.db.playerProfile.identity.find(ctx.sender);
    if (!profile) return;

    ctx.db.playerProfile.identity.update({
      ...profile,
      loadoutId,
      updatedAtMs: ctx.timestamp,
    });
  }
);

export const updatePresence = spacetimedb.reducer(
  {
    displayName: t.string(),
    worldVersion: t.u32(),
    segmentIndex: t.i32(),
    x: t.f32(),
    y: t.f32(),
    isAlive: t.bool(),
  },
  (ctx, args) => {
    const profile = ctx.db.playerProfile.identity.find(ctx.sender);
    const existing = ctx.db.playerPresence.identity.find(ctx.sender);
    const payload = {
      identity: ctx.sender,
      displayName: args.displayName || profile?.displayName || 'Ghost',
      loadoutId: profile?.loadoutId || 'starter',
      worldVersion: args.worldVersion,
      segmentIndex: args.segmentIndex,
      x: args.x,
      y: args.y,
      isAlive: args.isAlive,
      updatedAtMs: ctx.timestamp,
    };

    if (existing) {
      ctx.db.playerPresence.identity.update(payload);
      return;
    }

    ctx.db.playerPresence.insert(payload);
  }
);

export const submitRun = spacetimedb.reducer(
  {
    worldVersion: t.u32(),
    score: t.u64(),
    distance: t.u64(),
    deaths: t.u32(),
  },
  (ctx, args) => {
    const profile = ctx.db.playerProfile.identity.find(ctx.sender);
    const displayName = profile?.displayName || 'Anonymous Panic';
    const loadoutId = profile?.loadoutId || 'starter';

    ctx.db.runResult.insert({
      id: 0n,
      identity: ctx.sender,
      displayName,
      worldVersion: args.worldVersion,
      score: args.score,
      distance: args.distance,
      deaths: args.deaths,
      createdAtMs: ctx.timestamp,
    });

    const leaderboard = ctx.db.leaderboardEntry.identity.find(ctx.sender);
    if (!leaderboard || args.score > leaderboard.bestScore) {
      const nextEntry = {
        identity: ctx.sender,
        displayName,
        loadoutId,
        worldVersion: args.worldVersion,
        bestScore: args.score,
        bestDistance: args.distance,
        updatedAtMs: ctx.timestamp,
      };

      if (leaderboard) {
        ctx.db.leaderboardEntry.identity.update(nextEntry);
      } else {
        ctx.db.leaderboardEntry.insert(nextEntry);
      }

      if (profile) {
        ctx.db.playerProfile.identity.update({
          ...profile,
          bestScore: args.score,
          updatedAtMs: ctx.timestamp,
        });
      }
    }
  }
);

export const onConnect = spacetimedb.clientConnected((ctx) => {
  const profile = ctx.db.playerProfile.identity.find(ctx.sender);
  if (profile) return;

  ctx.db.playerProfile.insert({
    identity: ctx.sender,
    displayName: 'Anonymous Panic',
    loadoutId: 'starter',
    bestScore: 0n,
    updatedAtMs: ctx.timestamp,
  });
});

export const onDisconnect = spacetimedb.clientDisconnected((ctx) => {
  const presence = ctx.db.playerPresence.identity.find(ctx.sender);
  if (!presence) return;

  ctx.db.playerPresence.identity.delete(ctx.sender);
});
