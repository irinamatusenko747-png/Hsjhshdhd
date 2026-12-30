const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static("public"));

const questions = [
  { clue: "☀️⁴ + БА + 🐗³", answer: "собака" },
  { clue: "🐟¹ + КА", answer: "рыбка" },
  { clue: "🐭¹ + КА", answer: "мышка" },
  { clue: "🦊¹ + А", answer: "лиса" },
  { clue: "🐱 + ЁНОК", answer: "котёнок" },
  { clue: "🐻 + ОНОК", answer: "медвежонок" },
  { clue: "🐰¹ + ЧИК", answer: "зайчик" },
  { clue: "🐷¹ + ОРОСЁНОК", answer: "поросёнок" },
  { clue: "🐑² + ЦА", answer: "овца" },
  { clue: "🐐² + ЁЛ", answer: "козёл" },
  { clue: "🐝¹ + ЛА", answer: "пчела" },
  { clue: "🦆¹ + КА", answer: "утка" },
  { clue: "🐘² + ОН", answer: "слон" },
  { clue: "🦒² + АФ", answer: "жираф" },
  { clue: "🐧³ + ВИН", answer: "пингвин" },
  { clue: "🦁² + ЕВ", answer: "лев" },
  { clue: "🐊⁴ + КОДИЛ", answer: "крокодил" },
  { clue: "🐴² + АДЬ", answer: "лошадь" },
  { clue: "🐺² + ЛК", answer: "волк" },
  { clue: "🐔¹ + ИЦА", answer: "курица" }
];

const rooms = new Map();
const norm = s => String(s || "").toLocaleLowerCase("ru").replace(/ё/g, "е").replace(/[^а-яa-z0-9]/g, "");

function publicRoom(room) {
  return {
    code: room.code,
    players: [...room.players.values()].map(p => ({ name: p.name, score: p.score })),
    state: room.state,
    index: room.index,
    total: questions.length,
    clue: room.state === "playing" ? questions[room.index].clue : "",
    leaderboard: [...room.players.values()].map(p => ({name:p.name, score:p.score})).sort((a,b)=>b.score-a.score)
  };
}
function broadcast(room) { io.to(room.code).emit("room:update", publicRoom(room)); }

io.on("connection", socket => {
  socket.on("host:create", () => {
    let code;
    do { code = String(crypto.randomInt(100000, 999999)); } while (rooms.has(code));
    const room = { code, host: socket.id, players: new Map(), state: "lobby", index: 0, answered: new Set() };
    rooms.set(code, room);
    socket.join(code);
    socket.emit("host:created", {code});
    broadcast(room);
  });

  socket.on("host:start", ({code}) => {
    const room = rooms.get(String(code));
    if (!room || room.host !== socket.id || room.state !== "lobby") return;
    room.state = "playing"; room.index = 0; room.answered.clear();
    broadcast(room);
  });

  socket.on("host:next", ({code}) => {
    const room = rooms.get(String(code));
    if (!room || room.host !== socket.id || room.state !== "playing") return;
    if (room.index < questions.length - 1) {
      room.index++; room.answered.clear(); broadcast(room);
    } else {
      room.state = "finished"; broadcast(room);
    }
  });

  socket.on("player:join", ({code, name}) => {
    code = String(code || "").trim();
    name = String(name || "").trim().slice(0, 18);
    const room = rooms.get(code);
    if (!room || !name || room.state === "finished") {
      socket.emit("join:error", "Комната не найдена или игра уже закончилась.");
      return;
    }
    room.players.set(socket.id, {name, score: 0});
    socket.join(code);
    socket.data.room = code;
    socket.emit("join:success", {code, name});
    broadcast(room);
  });

  socket.on("player:answer", ({answer}) => {
    const room = rooms.get(socket.data.room);
    if (!room || room.state !== "playing" || room.answered.has(socket.id)) return;
    const player = room.players.get(socket.id);
    if (!player) return;
    room.answered.add(socket.id);
    if (norm(answer) === norm(questions[room.index].answer)) {
      player.score += 100;
      socket.emit("answer:result", {correct:true, message:"Верно! +100 очков"});
    } else {
      socket.emit("answer:result", {correct:false, message:"Не совсем! Попробуй в следующем вопросе."});
    }
    broadcast(room);
  });

  socket.on("disconnect", () => {
    for (const room of rooms.values()) {
      if (room.players.delete(socket.id)) broadcast(room);
      if (room.host === socket.id) {
        io.to(room.code).emit("room:closed");
        rooms.delete(room.code);
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Quiz server running on port ${PORT}`));
