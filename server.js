
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/phone", (req, res) => {
  res.sendFile(path.join(__dirname, "phone.html"));
});

app.use(express.static(__dirname));

const questions = [
  { clue: "☀️^^^^ 🎀^^ 🐗^^^", answer: "собака" },
  { clue: "🍋^^^ 🥗^^^", answer: "лиса" },
  { clue: "🥥^^^ 🏰^^^", answer: "коза" },
  { clue: "🌊^^ 🔑^^^", answer: "волк" },
  { clue: "🥥^^^ 🎂^^^", answer: "кот" },
  { clue: "🐟^ 🐗^^^", answer: "рыбка" },
  { clue: "🧼^^ 🧣^^^ 🐗^^^", answer: "мышка" },
  { clue: "🐗^^^ 🎀^^ 👃^^", answer: "кабан" },
  { clue: "🎀^^ 🚀^^^^ 👃^^", answer: "баран" },
  { clue: "☀️^^^^ 🏺^^", answer: "сова" }
];

const rooms = {};

function makeCode() {
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}

io.on("connection", (socket) => {
  socket.on("createRoom", () => {
    let code = makeCode();

    while (rooms[code]) {
      code = makeCode();
    }

    rooms[code] = {
      host: socket.id,
      players: {},
      questionIndex: -1,
      started: false,
      finished: false
    };

    socket.join(code);
    socket.emit("roomCreated", code);
  });

  socket.on("joinRoom", ({ code, name }) => {
    code = String(code || "").trim().toUpperCase();
    name = String(name || "").trim().slice(0, 20);

    const room = rooms[code];

    if (!room) {
      socket.emit("joinError", "Комната не найдена");
      return;
    }

    if (room.started) {
      socket.emit("joinError", "Игра уже началась");
      return;
    }

    if (!name) {
      socket.emit("joinError", "Введи имя");
      return;
    }

    room.players[socket.id] = {
      name,
      score: 0
    };

    socket.join(code);

    socket.emit("joinedRoom", {
      code,
      name
    });

    io.to(code).emit("playersUpdate", getPlayers(room));
  });

  socket.on("startGame", (code) => {
    const room = rooms[code];

    if (!room || room.host !== socket.id || room.started) {
      return;
    }

    room.started = true;
    room.questionIndex = 0;

    sendQuestion(code, room);
  });

  socket.on("submitAnswer", ({ code, answer }) => {
    const room = rooms[code];

    if (!room || !room.started || room.finished) {
      return;
    }

    const player = room.players[socket.id];

    if (!player) {
      return;
    }

    const question = questions[room.questionIndex];

    if (!question || player.answered === room.questionIndex) {
      return;
    }

    const normalized = String(answer || "")
      .trim()
      .toLowerCase()
      .replace(/ё/g, "е");

    const correct = question.answer
      .toLowerCase()
      .replace(/ё/g, "е");

    if (normalized === correct) {
      player.score += 100;
      player.answered = room.questionIndex;

      socket.emit("answerResult", {
        correct: true,
        message: "Правильно! +100 очков"
      });

      io.to(code).emit("playersUpdate", getPlayers(room));
    } else {
      socket.emit("answerResult", {
        correct: false,
        message: "Неправильно, попробуй ещё"
      });
    }
  });

  socket.on("nextQuestion", (code) => {
    const room = rooms[code];

    if (!room || room.host !== socket.id || !room.started) {
      return;
    }

    room.questionIndex++;

    if (room.questionIndex >= questions.length) {
      room.finished = true;

      io.to(code).emit("gameFinished", getPlayers(room));
      return;
    }

    sendQuestion(code, room);
  });

  socket.on("disconnect", () => {
    for (const code of Object.keys(rooms)) {
      const room = rooms[code];

      if (room.host === socket.id) {
        io.to(code).emit("roomClosed");
        delete rooms[code];
        continue;
      }

      if (room.players[socket.id]) {
        delete room.players[socket.id];
        io.to(code).emit("playersUpdate", getPlayers(room));
      }
    }
  });
});

function getPlayers(room) {
  return Object.values(room.players)
    .map(player => ({
      name: player.name,
      score: player.score
    }))
    .sort((a, b) => b.score - a.score);
}

function sendQuestion(code, room) {
  const question = questions[room.questionIndex];

  for (const player of Object.values(room.players)) {
    player.answered = -1;
  }

  io.to(code).emit("newQuestion", {
    number: room.questionIndex + 1,
    total: questions.length,
    clue: question.clue
  });
}

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log("Server started on port " + PORT);
});
