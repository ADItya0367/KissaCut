const http=require('http'),fs=require('fs');
const KEY=process.env.GEMINI_API_KEY,CODE=process.env.ACCESS_CODE,LIMIT=+process.env.DAILY_LIMIT||50,MODEL=process.env.IMAGE_MODEL||'gemini-nano-banana-2.1';
global.window={};require('./config.js');
const FILES={'titles.html':'text/html','index.html':'text/html','studio.html':'text/html','shorts.html':'text/html','thumbnail.html':'text/html','config.js':'text/javascript','logo.svg':'image/svg+xml','app.html':'text/html','outliers.html':'text/html'};
let day='',used=0;
http.createServer(async(q,r)=>{
const send=(s,o)=>{r.writeHead(s,{'content-type':'application/json'});r.end(JSON.stringify(o))};
if(q.method==='POST'&&q.url==='/api/titles'){try{
if(!KEY)return send(500,{error:'Set GEMINI_API_KEY on the server.'});
let body='';for await(const c of q){body+=c;if(body.length>5000)return send(413,{error:'Text is too long.'})}
const topic=String(JSON.parse(body).topic||'').trim().slice(0,500);if(!topic)return send(400,{error:'Enter a topic.'});
const pay=await fetch(window.KC.url+'/rest/v1/rpc/spend_credits',{method:'POST',headers:{apikey:window.KC.key,authorization:q.headers.authorization||'','content-type':'application/json'},body:'{"act":"titles"}'});
const left=await pay.json();if(!pay.ok)return send(pay.status,{error:pay.status===401?'Sign in on the Dashboard first.':left.message});
const a=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.TEXT_MODEL||'gemini-3.5-flash-lite'}:generateContent`,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':KEY},body:JSON.stringify({contents:[{parts:[{text:'Write 5 honest, clickable YouTube titles and 3 opening hooks, in the language of the topic. Plain text. Topic: '+topic}]}]})});
const j=await a.json(),text=j.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('');
if(!text)return send(502,{error:j.error?.message||'No text came back.'});
return send(200,{text,left})}catch(e){console.error(e);return send(500,{error:'Generation failed.'})}}
if(q.method==='POST'&&q.url==='/api/thumbnail'){try{
if(!KEY||!CODE)return send(500,{error:'Set GEMINI_API_KEY and ACCESS_CODE on the server.'});
const chunks=[];let n=0;for await(const c of q){n+=c.length;if(n>12e6)return send(413,{error:'Photos are too large.'});chunks.push(c)}
const b=JSON.parse(Buffer.concat(chunks));if(b.code!==CODE)return send(401,{error:'Wrong access code.'});
const today=new Date().toISOString().slice(0,10);if(today!==day){day=today;used=0}if(used>=LIMIT)return send(429,{error:'Daily limit reached.'});used++;
const parts=[{text:String(b.prompt).slice(0,3000)},...(b.images||[]).slice(0,6).map(d=>({inline_data:{mime_type:'image/jpeg',data:d}}))];
const a=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':KEY},body:JSON.stringify({contents:[{parts}],generationConfig:{responseModalities:['IMAGE'],imageConfig:{aspectRatio:b.tall?'9:16':'16:9'}}})});
const j=await a.json(),img=j.candidates?.[0]?.content?.parts?.find(p=>p.inlineData);
if(!img)return send(502,{error:j.error?.message||'No image came back. Try different words.'});
return send(200,{image:`data:${img.inlineData.mimeType};base64,${img.inlineData.data}`})}catch(e){console.error(e);return send(500,{error:'Generation failed.'})}}
const f=q.url.split('?')[0].slice(1)||'index.html';
if(!Object.hasOwn(FILES,f))return send(404,{error:'Not found'});
r.writeHead(200,{'content-type':FILES[f]+'; charset=utf-8'});fs.createReadStream(__dirname+'/'+f).pipe(r)
}).listen(process.env.PORT||3000);
