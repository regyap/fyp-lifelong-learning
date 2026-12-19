"use strict";
const $ = id => document.getElementById(id);
let history = [], stream = null, poseTimer = null, generation = 0, busy = false;
let recognition = null, lastAnswer = "", capabilities = {};
const elements = ["mode","engine","role","evidence","message","send","reset","mic","cameraBtn","poseBtn"];
const initialQuestion = "Tell me about a relevant project and your personal contribution. What problem did you solve?";
function setText(id,text){$(id).textContent=text}
function append(speaker,text){
 const wrapper=document.createElement("div"); wrapper.className="message "+speaker;
 const avatar=document.createElement("span"); avatar.className="avatar"; avatar.textContent=speaker==="ai"?"AI":"ME";
 const inner=document.createElement("div");inner.className="message-inner";
 const label=document.createElement("p");label.className="message-label";
 label.textContent=speaker==="user"?"You":$("mode").value==="candidate"?"AI interviewer":"AI candidate (fictional)";
 const bubble=document.createElement("div");bubble.className="bubble";bubble.textContent=text;
 inner.append(label,bubble);wrapper.append(avatar,inner);$("messages").append(wrapper);
 $("messages").scrollTop=$("messages").scrollHeight;
}
function resetSession(){
 if(busy)return;
 history=[];lastAnswer="";$("messages").replaceChildren();$("message").value="";$("visualCaption").value="";
 setText("captionResult","");setText("error","");setText("coach","Practice giving clear, specific answers.");
 const empty=document.createElement("p");empty.className="empty";empty.textContent="Send a response to review its claims.";$("review").replaceChildren(empty);
 const mode=$("mode").value;
 setText("roleLabel",mode==="candidate"?"AI interviewer ↔ you":"You ↔ fictional AI candidate");
 $("message").placeholder=mode==="candidate"?"Type your answer…":"Ask your fictional candidate a question…";
 if(mode==="candidate"){history.push({speaker:"ai",text:initialQuestion});append("ai",initialQuestion);}
 else append("ai","Ready for your interview. I am a fictional candidate. Supply a fictional profile or use the built-in example.");
}
function renderReview(review){
 $("review").replaceChildren();
 const names={text_match:"Exact source match",source_excerpt:"Related source excerpt",needs_clarification:"Needs clarification",not_checked:"Not checked"};
 for(const item of review){
  const card=document.createElement("div");card.className="review-card";
  const badge=document.createElement("span");badge.className="pill";badge.textContent=names[item.status]||"Source review";card.append(badge);
  if(item.claim){const p=document.createElement("p");p.textContent="Statement: "+item.claim;card.append(p);}
  if(item.source_quote){const q=document.createElement("blockquote");q.textContent=item.source_quote;card.append(q);}
  const p=document.createElement("p");p.textContent=item.question;card.append(p);$("review").append(card);
 }
}
async function request(path, options){
 const res=await fetch(path,options); const data=await res.json();
 if(!res.ok)throw new Error(data.error||"Request failed");return data;
}
function speak(text){
 if($("readAloud").checked && "speechSynthesis" in window){
  window.speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(text);u.lang="en-SG";window.speechSynthesis.speak(u);
 }
}
function setBusy(value){
 busy=value;for(const id of ["mode","engine","role","evidence","message","send","reset","mic"]) $(id).disabled=value || (id==="mic" && !recognitionSupported());
 setText("send",value?"Working…":"Send ↗");
}
$("composer").addEventListener("submit",async e=>{
 e.preventDefault();if(busy)return;
 const message=$("message").value.trim();if(!message)return;
 const engine=$("engine").value;
 const mode=$("mode").value;
 if(engine==="astra"&&!$("consent").checked){setText("error","Confirm consent before sending to Astra.");return;}
 setText("error","");setBusy(true);
 try{
  const result=await request("/api/turn",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
   message,history,mode,engine,role:$("role").value,evidence:$("evidence").value,consent:$("consent").checked
  })});
  history.push({speaker:"user",text:message},{speaker:"ai",text:result.reply});
  history=history.slice(-16);append("user",message);append("ai",result.reply);
  lastAnswer=mode==="candidate"?message:result.reply;
  $("message").value="";setText("coach",result.coach);renderReview(result.review);speak(result.reply);
 }catch(err){setText("error",err.message);}
 finally{setBusy(false);}
});
$("mode").addEventListener("change",resetSession);
$("reset").addEventListener("click",()=>{resetSession();stopCamera();$("evidence").value="";$("consent").checked=false;if("speechSynthesis" in window)window.speechSynthesis.cancel()});
$("engine").addEventListener("change",()=>{
 $("consentWrap").hidden=$("engine").value!=="astra";
 setText("engineLabel",$("engine").value==="astra"?"GPT Astra":"Local demo");
});
function recognitionSupported(){return Boolean(window.SpeechRecognition||window.webkitSpeechRecognition)}
$("mic").addEventListener("click",()=>{
 if(recognition){recognition.stop();return;}
 if(!recognitionSupported())return;
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition; const rec=new Speech();
 recognition=rec;rec.lang="en-SG";rec.interimResults=false;rec.continuous=false;
 rec.onstart=()=>setText("mic","Stop microphone");
 rec.onresult=e=>{const words=Array.from(e.results).map(r=>r[0].transcript).join(" ");$("message").value=($("message").value+" "+words).trim().slice(0,3000)};
 rec.onerror=()=>setText("error","Microphone unavailable. You can type instead.");
 rec.onend=()=>{recognition=null;setText("mic","Use microphone")};
 try{rec.start()}catch(e){recognition=null;setText("error","Microphone unavailable.")}
});
function stopPose(){
 generation++;clearTimeout(poseTimer);poseTimer=null;
 setText("poseBtn","Start YOLO pose");setText("keypoints","—");setText("angle","—");
 const overlay=$("overlay");overlay.getContext("2d").clearRect(0,0,overlay.width,overlay.height);
}
function stopCamera(){
 stopPose();if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;
 $("video").srcObject=null;$("stage").classList.remove("active");$("cameraEmpty").hidden=false;
 setText("cameraStatus","Camera off");setText("cameraBtn","Enable camera");$("poseBtn").disabled=true;
 setText("poseText","Camera-frame geometry only. No face reading or assessment of the person.");
}
$("cameraBtn").addEventListener("click",async ()=>{
 if(stream){stopCamera();return;}
 if(!navigator.mediaDevices?.getUserMedia){setText("poseText","Webcam unavailable. Use a secure local origin.");return;}
 $("cameraBtn").disabled=true;
 const requestGeneration=++generation;
 try{
  const next=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480}},audio:false});
  if(requestGeneration!==generation){next.getTracks().forEach(t=>t.stop());return}
  stream=next;
  $("video").srcObject=stream;await $("video").play();
  $("stage").classList.add("active");$("cameraEmpty").hidden=true;setText("cameraStatus","Camera on");
  setText("cameraBtn","Stop camera");$("poseBtn").disabled=!capabilities.pose;
  stream.getVideoTracks().forEach(t=>t.addEventListener("ended",stopCamera));
  setText("poseText",capabilities.pose?"Start the optional local YOLO model.":"Install the optional YOLO dependencies to enable pose analysis.");
 }catch(e){stopCamera();setText("poseText","Camera access denied or unavailable.");}
 finally{$("cameraBtn").disabled=false;}
});
const edges=[[5,6],[5,7],[7,9],[6,8],[8,10],[5,11],[6,12],[11,12],[11,13],[13,15],[12,14],[14,16]];
function drawPose(points,w,h){
 const c=$("overlay");c.width=w;c.height=h;const ctx=c.getContext("2d");
 const byIndex=new Map(points.map(p=>[p.index,p]));
 ctx.strokeStyle="#69ead2";ctx.lineWidth=3;
 for(const [a,b] of edges){const x=byIndex.get(a),y=byIndex.get(b);if(!x||!y)continue;ctx.beginPath();ctx.moveTo(x.x*w,x.y*h);ctx.lineTo(y.x*w,y.y*h);ctx.stroke();}
 ctx.fillStyle="#ebfff7";for(const p of points){if(p.index<5)continue;ctx.beginPath();ctx.arc(p.x*w,p.y*h,4,0,2*Math.PI);ctx.fill();}
}
async function samplePose(token){
 if(token!==generation||!stream)return;
 const v=$("video");
 try{
  if(v.videoWidth){
   const c=document.createElement("canvas");c.width=Math.min(v.videoWidth,640);c.height=Math.round(c.width*v.videoHeight/v.videoWidth);
   c.getContext("2d").drawImage(v,0,0,c.width,c.height);
   const blob=await new Promise(r=>c.toBlob(r,"image/jpeg",.8));
   if(!blob||token!==generation)return;
   const result=await request("/api/pose",{method:"POST",headers:{"Content-Type":"image/jpeg","X-Studio-Consent":"camera-frame"},body:blob});
   if(token!==generation)return;
   drawPose(result.keypoints||[],c.width,c.height);
   setText("keypoints",result.visible_points??"—");setText("angle",result.shoulder_angle_deg===undefined?"—":result.shoulder_angle_deg+"°");setText("poseText",result.message);
  }
 }catch(e){if(token===generation){stopPose();setText("poseText",e.message)}return;}
 if(token===generation)poseTimer=setTimeout(()=>samplePose(token),1000);
}
$("poseBtn").addEventListener("click",()=>{
 if($("poseBtn").textContent==="Stop YOLO pose"){stopPose();setText("poseText","Pose analysis stopped.");return;}
 if(!stream)return;
 const token=++generation;setText("poseBtn","Stop YOLO pose");setText("poseText","Loading local model. First run may download weights…");samplePose(token);
});
$("compare").addEventListener("click",()=>{
 const audio=$("message").value.trim()||lastAnswer;const visual=$("visualCaption").value.trim();
 if(!audio||!visual){setText("captionResult","Enter both captions first.");return;}
 const normalize=t=>t.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,"").replace(/\s+/g," ").trim();
 setText("captionResult",normalize(audio)===normalize(visual)?"The normalized caption texts match. This does not verify the claim.":"The caption texts differ. Review both manually; this does not establish deception.");
});
window.addEventListener("pagehide",()=>{stopCamera();if(recognition)recognition.abort();if("speechSynthesis" in window)window.speechSynthesis.cancel()});
async function startup(){
 $("mic").disabled=!recognitionSupported(); if(!recognitionSupported())setText("speechNotice","Browser speech recognition is unavailable; type your answer instead.");
 try{capabilities=await request("/api/status");$("astraOption").disabled=!capabilities.astra;
 $("astraOption").textContent=capabilities.astra?capabilities.model+" · external API":"GPT Astra · not configured";}
 catch(e){setText("error","Local service is unavailable.");}
 resetSession();
}
startup();
