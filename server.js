
const express = require("express");
const http = require("http");
const path = require("path");
const crypto = require("crypto");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  pingInterval: 25000,
  pingTimeout: 20000
});

const PORT = process.env.PORT || 10000;
const MAX_PLAYERS = 8;
const TOTAL_SHARDS = 80;
const MAX_LEVELS = 10;
const WORLD_WIDTH = 10000;

const LEVEL_NAMES = [
  "BROKEN CIRCUIT",
  "NEON OVERLOAD",
  "DATA CATACOMBS",
  "STATIC SKYLINE",
  "GLITCH HIGHWAY",
  "PIXEL GRAVEYARD",
  "CYBER RUINS",
  "ERROR FIELDS",
  "CORE REACTOR",
  "THE FINAL CACHE"
];

app.use(express.static(path.join(__dirname, "public")));

app.get("/healthz", (req, res) => {
  res.json({
    ok: true,
    service: "glitch-guy-online",
    version: "0.6.0"
  });
});

const rooms = new Map();

const PLAYER_COLORS = [
  "#e200ff",
  "#36f4ff",
  "#ffcf4a",
  "#74ff8b",
  "#ff6ea8",
  "#9b87ff",
  "#ff8e45",
  "#f2f2ff"
];

function makeRoomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code;

  do {
    code = "";

    for (let i = 0; i < 5; i++) {
      code += alphabet[crypto.randomInt(0, alphabet.length)];
    }

  } while (rooms.has(code));

  return code;
}

function cleanName(value) {
  const name = String(value || "Glitch Guy")
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, 16);

  return name || "Glitch Guy";
}

function getRoom(socket) {
  const code = socket.data.roomCode;
  return code ? rooms.get(code) || null : null;
}


// =====================================================
// SHARD POSITION VALIDATION
// =====================================================

function getShardPosition(shardId) {
  const mainX = [130, 490, 750, 900];
  const mainY = [416, 362, 342, 377];

  const skyX = [65, 275, 430, 475];
  const skyY = [252, 207, 252, 252];

  if (shardId < 40) {
    const zone = Math.floor(shardId / 4);
    const index = shardId % 4;

    return {
      x: zone * 1000 + mainX[index],
      y: mainY[index]
    };
  }

  const altId = shardId - 40;

  const zone = Math.floor(altId / 4);
  const index = altId % 4;

  return {
    x: 5000 + zone * 500 + skyX[index],
    y: skyY[index]
  };
}


// =====================================================
// ROOM DATA
// =====================================================

function getPlayerList(room) {
  return Array.from(room.players.values());
}

function snapshot(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    level: room.level,
    levelName: LEVEL_NAMES[room.level - 1],
    players: getPlayerList(room),
    collected: Array.from(room.collected),
    startedAt: room.startedAt,
    finishedAt: room.finishedAt,
    serverNow: Date.now()
  };
}

function broadcastPlayers(room) {
  io.to(room.code).emit("room:players", snapshot(room));
}


// =====================================================
// PLAYER MANAGEMENT
// =====================================================

function addPlayer(room, socket, name) {
  const index = room.players.size;

  const player = {
    id: socket.id,
    name: cleanName(name),
    color: PLAYER_COLORS[index % PLAYER_COLORS.length],
    hue: (index * 67) % 360,
    x: 70 + index * 38,
    y: 379,
    facing: 1,
    grounded: true
  };

  room.players.set(socket.id, player);

  socket.join(room.code);
  socket.data.roomCode = room.code;

  return player;
}


// =====================================================
// START OR RESTART A LEVEL
// =====================================================

function startRoomRun(room) {
  room.collected = new Set();
  room.finishedAt = null;
  room.startedAt = Date.now();

  let index = 0;

  for (const player of room.players.values()) {
    player.x = 70 + index * 38;
    player.y = 379;
    player.facing = 1;
    player.grounded = true;

    index++;
  }

  io.to(room.code).emit("run:started", {
    level: room.level,
    levelName: LEVEL_NAMES[room.level - 1],
    startedAt: room.startedAt,
    serverNow: Date.now(),
    players: getPlayerList(room),
    collected: []
  });
}


// =====================================================
// LEAVE ROOM
// =====================================================

function leaveRoom(socket) {
  const code = socket.data.roomCode;

  if (!code) return;

  const room = rooms.get(code);

  socket.data.roomCode = null;
  socket.leave(code);

  if (!room) return;

  room.players.delete(socket.id);

  if (room.players.size === 0) {
    rooms.delete(code);
    console.log("Room closed:", code);
    return;
  }

  // Transfer host privileges if necessary.
  if (room.hostId === socket.id) {
    room.hostId = room.players.keys().next().value;
  }

  broadcastPlayers(room);
}


// =====================================================
// SOCKET CONNECTIONS
// =====================================================

io.on("connection", (socket) => {

  console.log("Player connected:", socket.id);


  // ---------------------------------------------------
  // CREATE ROOM
  // ---------------------------------------------------

  socket.on("room:create", (data, callback) => {

    if (socket.data.roomCode) {
      return callback?.({
        ok: false,
        message: "You are already in a room."
      });
    }

    const code = makeRoomCode();

    const room = {
      code,
      hostId: socket.id,
      players: new Map(),
      collected: new Set(),
      level: 1,
      startedAt: null,
      finishedAt: null
    };

    rooms.set(code, room);

    addPlayer(room, socket, data?.name);

    console.log("Room created:", code);

    callback?.({
      ok: true,
      ...snapshot(room)
    });

  });


  // ---------------------------------------------------
  // JOIN ROOM
  // ---------------------------------------------------

  socket.on("room:join", (data, callback) => {

    if (socket.data.roomCode) {
      return callback?.({
        ok: false,
        message: "Leave your current room first."
      });
    }

    const code = String(data?.code || "")
      .trim()
      .toUpperCase();

    const room = rooms.get(code);

    if (!room) {
      return callback?.({
        ok: false,
        message: "Room not found."
      });
    }

    if (room.startedAt !== null) {
      return callback?.({
        ok: false,
        message: "This room has already started."
      });
    }

    if (room.players.size >= MAX_PLAYERS) {
      return callback?.({
        ok: false,
        message: "This room is full."
      });
    }

    addPlayer(room, socket, data?.name);

    broadcastPlayers(room);

    console.log("Player joined:", code, socket.id);

    callback?.({
      ok: true,
      ...snapshot(room)
    });

  });


  // ---------------------------------------------------
  // LEAVE ROOM
  // ---------------------------------------------------

  socket.on("room:leave", (data, callback) => {

    leaveRoom(socket);

    callback?.({
      ok: true
    });

  });


  // ---------------------------------------------------
  // START OR RESTART CURRENT LEVEL
  // ---------------------------------------------------

  socket.on("run:start", (data, callback) => {

    const room = getRoom(socket);

    if (!room) {
      return callback?.({
        ok: false,
        message: "You are not in a room."
      });
    }

    if (room.hostId !== socket.id) {
      return callback?.({
        ok: false,
        message: "Only the room host can start the run."
      });
    }

    // The host can restart the current level at any time.

    startRoomRun(room);

    callback?.({
      ok: true
    });

    console.log(`Level ${room.level} started:`, room.code);

  });


  // ---------------------------------------------------
  // ADVANCE TO NEXT LEVEL
  // ---------------------------------------------------

  socket.on("level:next", (data, callback) => {

    const room = getRoom(socket);

    if (!room) {
      return callback?.({
        ok: false,
        message: "You are not in a room."
      });
    }

    if (room.hostId !== socket.id) {
      return callback?.({
        ok: false,
        message: "Only the room host can advance the level."
      });
    }

    if (room.finishedAt === null) {
      return callback?.({
        ok: false,
        message: "Finish the current level first."
      });
    }

    if (room.level >= MAX_LEVELS) {
      return callback?.({
        ok: false,
        message: "The campaign is already complete."
      });
    }

    room.level++;

    // This resets the shared collection and starts
    // the next level for every player in the room.

    startRoomRun(room);

    callback?.({
      ok: true,
      level: room.level
    });

    console.log(
      `Room ${room.code} advanced to level ${room.level}`
    );

  });


  // ---------------------------------------------------
  // PLAYER MOVEMENT
  // ---------------------------------------------------

  socket.on("player:move", (data) => {

    const room = getRoom(socket);

    if (!room || room.startedAt === null || room.finishedAt !== null) {
      return;
    }

    const player = room.players.get(socket.id);

    if (!player) return;

    const x = Number(data?.x);
    const y = Number(data?.y);

    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return;
    }

    player.x = Math.max(
      0,
      Math.min(WORLD_WIDTH, x)
    );

    player.y = Math.max(
      -300,
      Math.min(1000, y)
    );

    player.facing = data.facing === -1 ? -1 : 1;
    player.grounded = Boolean(data.grounded);

    socket.to(room.code).volatile.emit("player:moved", {
      id: socket.id,
      x: player.x,
      y: player.y,
      facing: player.facing,
      grounded: player.grounded
    });

  });


  // ---------------------------------------------------
  // SHARD COLLECTION
  // ---------------------------------------------------

  socket.on("shard:collect", (data, callback) => {

    const room = getRoom(socket);

    if (!room) {
      return callback?.({
        ok: false,
        message: "Room not found."
      });
    }

    if (room.startedAt === null || room.finishedAt !== null) {
      return callback?.({
        ok: false,
        message: "The run is not active."
      });
    }

    const shardId = Number(data?.shardId);

    if (
      !Number.isInteger(shardId) ||
      shardId < 0 ||
      shardId >= TOTAL_SHARDS
    ) {
      return callback?.({
        ok: false,
        message: "Invalid shard."
      });
    }

    if (room.collected.has(shardId)) {
      return callback?.({
        ok: true,
        alreadyCollected: true
      });
    }

    // Basic proximity validation.

    const player = room.players.get(socket.id);

    if (!player) {
      return callback?.({
        ok: false,
        message: "Player not found."
      });
    }

    const shard = getShardPosition(shardId);

    const dx = player.x + 17 - shard.x;
    const dy = player.y + 38 - shard.y;

    if (Math.hypot(dx, dy) > 75) {
      return callback?.({
        ok: false,
        message: "Too far away from that shard."
      });
    }

    room.collected.add(shardId);

    const count = room.collected.size;

    io.to(room.code).emit("shard:collected", {
      shardId,
      count,
      playerId: socket.id
    });

    callback?.({
      ok: true,
      count
    });

    // Finish the level at 80/80.

    if (count >= TOTAL_SHARDS) {

      room.finishedAt = Date.now();

      const elapsed =
        (room.finishedAt - room.startedAt) / 1000;

      io.to(room.code).emit("run:finished", {
        level: room.level,
        levelName: LEVEL_NAMES[room.level - 1],
        finalLevel: room.level === MAX_LEVELS,
        elapsed,
        finishedAt: room.finishedAt,
        serverNow: Date.now()
      });

      console.log(
        `Level ${room.level} finished:`,
        room.code,
        elapsed.toFixed(2) + " seconds"
      );

    }

  });


  // ---------------------------------------------------
  // DISCONNECT
  // ---------------------------------------------------

  socket.on("disconnect", () => {

    console.log("Player disconnected:", socket.id);

    leaveRoom(socket);

  });

});


// =====================================================
// START SERVER
// =====================================================

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Glitch Guy Online v0.6.0 running on port ${PORT}`);
});
