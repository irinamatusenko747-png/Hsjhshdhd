const socket=io(); const $=id=>document.getElementById(id); let joined=false, latestScore=0, answered=false;
$("joinBtn").onclick=()=>{ $("joinError").textContent=""; socket.emit("player:join",{code:$("room").value,name:$("name").value}); };
socket.on("join:error",msg=>$("joinError").textContent=msg);
socket.on("join:success",()=>{joined=true;$("join").classList.add("hidden");$("waiting").classList.remove("hidden");});
socket.on("room:update",room=>{
 if(!joined)return;
 const me=room.players.find(p=>p.name===$("name").value.trim()); if(me){latestScore=me.score;$("score").textContent=`Твои очки: ${latestScore}`;}
 if(room.state==="playing"){
  $("waiting").classList.add("hidden");$("done").classList.add("hidden");$("answerPanel").classList.remove("hidden");
  $("phoneProgress").textContent=`Вопрос ${room.index+1} / ${room.total}`;$("phoneClue").textContent=room.clue;
  if(window.lastIndex!==room.index){window.lastIndex=room.index;answered=false;$("answer").disabled=false;$("send").disabled=false;$("answer").value="";$("result").textContent="";}
 }else if(room.state==="finished"){
  $("answerPanel").classList.add("hidden");$("waiting").classList.add("hidden");$("done").classList.remove("hidden");$("doneScore").textContent=`Твои очки: ${latestScore}`;
 }else{$("waitingStatus").textContent=`В комнате игроков: ${room.players.length}`;}
});
$("send").onclick=()=>{if(answered)return;const val=$("answer").value.trim();if(!val)return;socket.emit("player:answer",{answer:val});$("answer").disabled=true;$("send").disabled=true;};
socket.on("answer:result",r=>{answered=true;$("result").textContent=r.message;});
socket.on("room:closed",()=>{$("result").textContent="Ведущий закрыл комнату.";});
