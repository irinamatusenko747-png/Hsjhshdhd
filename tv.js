const socket = io();
const $ = id => document.getElementById(id);
let code = "";
$("create").onclick = () => socket.emit("host:create");
socket.on("host:created", data => { code=data.code; $("code").textContent=code; $("codebox").classList.remove("hidden"); $("start").classList.remove("hidden"); $("create").disabled=true; });
$("start").onclick = () => socket.emit("host:start",{code});
$("next").onclick = () => socket.emit("host:next",{code});
socket.on("room:update", room => {
  $("count").textContent=room.players.length;
  $("players").innerHTML=room.players.map(p=>`<li>${escapeHtml(p.name)} — ${p.score}</li>`).join("");
  if(room.state==="playing"){
    $("lobby").classList.add("hidden"); $("game").classList.remove("hidden");
    $("progress").textContent=`Вопрос ${room.index+1} / ${room.total}`;
    $("clue").textContent=room.clue;
    $("scores").innerHTML=room.leaderboard.map(p=>`<li>${escapeHtml(p.name)} — ${p.score}</li>`).join("");
    $("next").textContent=room.index===room.total-1?"ПОКАЗАТЬ РЕЗУЛЬТАТЫ":"СЛЕДУЮЩИЙ ВОПРОС";
  } else if(room.state==="finished"){
    $("game").classList.add("hidden"); $("finish").classList.remove("hidden");
    $("final").innerHTML=room.leaderboard.map(p=>`<li>${escapeHtml(p.name)} — ${p.score}</li>`).join("");
  }
});
socket.on("room:closed",()=>alert("Комната закрыта."));
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}