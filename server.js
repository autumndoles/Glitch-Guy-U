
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
const WORLD_WIDTH = 10000;

app.use(express.static(path.join(__dirname, "public")));

app.get("/healthz", (req, res) => {
  res.json({
    ok: true,
    service: "glitch-guy-online"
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
      const index = crypto.randomInt(0, alphabet.length);
      code += alphabet[index];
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

  if (!code) return null;

  return rooms.get(code) || null;
}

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

function getPlayerList(room) {
  return Array.from(room.players.values());
}

function snapshot(room) {
  return {
    code: room.code,
    hostId: room.hostId,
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
    return;
  }

  // Transfer host privileges if the host leaves.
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
  // START SHARED RUN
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

    if (
      room.startedAt !== null &&
      room.finishedAt === null
    ) {
      return callback?.({
        ok: false,
        message: "The run is already in progress."
      });
    }

    room.collected = new Set();

    room.finishedAt = null;
    room.startedAt = Date.now();

    // Put players together at the starting area.
    let index = 0;

    for (const player of room.players.values()) {

      player.x = 70 + index * 38;
      player.y = 379;
      player.facing = 1;
      player.grounded = true;

      index++;

    }

    const startedAt = room.startedAt;

    io.to(room.code).emit("run:started", {
      startedAt,
      serverNow: Date.now(),
      players: getPlayerList(room),
      collected: []
    });

    callback?.({
      ok: true
    });

    console.log("Run started:", room.code);

  });


  // ---------------------------------------------------
  // PLAYER MOVEMENT
  // ---------------------------------------------------

  socket.on("player:move", (data) => {

    const room = getRoom(socket);

    if (!room) return;

    if (
      room.startedAt === null ||
      room.finishedAt !== null
    ) {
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

    // Do not send a movement update back to its sender.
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

    if (
      room.startedAt === null ||
      room.finishedAt !== null
    ) {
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

    // Finish the shared speedrun when all 80 are collected.
    if (count >= TOTAL_SHARDS) {

      room.finishedAt = Date.now();

      const elapsed =
        (room.finishedAt - room.startedAt) / 1000;

      io.to(room.code).emit("run:finished", {
        elapsed,
        finishedAt: room.finishedAt,
        serverNow: Date.now(),
        deaths: null
      });

      console.log(
        "Run finished:",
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
// SERVER STARTUP
// =====================================================

server.listen(PORT, "0.0.0.0", () => {

  console.log(`Glitch Guy Online running on port ${PORT}`);

});
