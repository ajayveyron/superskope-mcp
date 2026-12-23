/** Server-side SDK. Keep customer API keys outside browser applications. No retries. */
const stableKey=value=>{if(typeof value!=='string'||!/^[A-Za-z0-9_-]{8,128}$/.test(value))throw Error('An explicit idempotency key is required.');return value;};
const messagePath=(chatId,messageId)=>{if(typeof chatId!=='string'||chatId.length>100||!/^(?:[0-9][0-9-]*@g\.us|[0-9]{5,20}@(c\.us|lid))$/.test(chatId)||typeof messageId!=='string'||messageId.length>512||!(/^(true|false)_[\w.@-]+_[\w.@:-]+$/.test(messageId)||/^[A-Za-z0-9_-]{1,200}$/.test(messageId)))throw Error('Use a message ID in a selected conversation.');if(/^(true|false)_/.test(messageId)){const source=messageId.split('_')[1].replace(/@s\.whatsapp\.net$/,'@c.us'),alias=/^\d{5,20}@(c\.us|lid)$/.test(source)&&/^\d{5,20}@(c\.us|lid)$/.test(chatId)&&source.endsWith('@lid')!==chatId.endsWith('@lid');if(source!==chatId&&!alias)throw Error('Use a message from this conversation.');}return '/chats/'+encodeURIComponent(chatId)+'/messages/'+encodeURIComponent(messageId);};
const emojiValue=value=>{if(typeof value!=='string'||value.length>32||(value!==''&&([...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(value)].length!==1||!/^[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f\ufe0e\u20e3#*0-9\u{E0020}-\u{E007F}]+$/u.test(value)||!/[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(value))))throw Error('Choose one emoji, or an empty string to remove your reaction.');return value;};
export class SuperSkopeError extends Error {
 constructor(message,{status,details=null,uncertain=false}={}){super(message);this.name='SuperSkopeError';this.status=status;this.details=details;this.uncertain=uncertain;}
}
export class SuperSkope {
 constructor({origin,apiKey,fetch:transport=globalThis.fetch,allowLocalhost=false}){const u=new URL(origin);if(u.pathname!=='/'||u.search||u.hash||u.username||u.password||u.protocol!=='https:'&&!(allowLocalhost&&u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))throw Error('Use an exact HTTPS installation origin.');if(typeof apiKey!=='string'||!apiKey.startsWith('ss_api_'))throw Error('A customer API key is required.');this.origin=u.origin;this.apiKey=apiKey;this.fetch=transport;}
 async request(path,{method='GET',body,idempotencyKey}={}){
  let r;try{r=await this.fetch(this.origin+'/api/v1'+path,{method,redirect:'error',signal:AbortSignal.timeout(40000),headers:{Authorization:'Bearer '+this.apiKey,Accept:'application/json',...(method!=='GET'?{'Content-Type':'application/json'}:{}),...(idempotencyKey?{'Idempotency-Key':idempotencyKey}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});}
  catch{throw new SuperSkopeError(method==='GET'?'Read unavailable. Retry deliberately when appropriate.':'Request outcome unavailable. Inspect the original request before any retry.',{uncertain:method!=='GET'});}
  let v;try{v=await r.json();}catch{throw new SuperSkopeError('Response unavailable. For writes, inspect request state before any retry.',{status:r.status,uncertain:method!=='GET'});}
  if(!r.ok)throw new SuperSkopeError(v.error||'Request failed.',{status:r.status,details:v,uncertain:method!=='GET'});return v;
 }
 status(){return this.request('/status');}
 key(){return this.request('/key');}
 capabilities(){return this.request('/capabilities');}
 updates(after){return this.request('/updates'+(after?'?after='+encodeURIComponent(after):''));}
 access(chatId){return this.request('/chats/'+encodeURIComponent(chatId)+'/access');}
 message(chatId,messageId){return this.request(messagePath(chatId,messageId));}
 chatAction(chatId,action,{idempotencyKey}={}){if(!['read','unread','archive','unarchive'].includes(action))throw Error('Choose read, unread, archive or unarchive.');return this.effect('/chats/'+encodeURIComponent(chatId)+'/actions','POST',{action},idempotencyKey);}
 history(){return this.request('/history');}
 groupHistory(chatId,{since,until,after,limit}={}){const p=new URLSearchParams();for(const [name,value]of Object.entries({since,until,after,limit}))if(value!==undefined)p.set(name,value);return this.request('/groups/'+encodeURIComponent(chatId)+'/history'+(p.size?'?'+p:''));}
 createAgent({name,personality,enabled},{idempotencyKey}={}){return this.effect('/agents','POST',{name,...(personality!==undefined?{personality}:{}),...(enabled!==undefined?{enabled}:{})},idempotencyKey);}
 updateAgent(agentId,{name,personality,enabled,expectedVersion},{idempotencyKey}={}){return this.effect('/agents/'+encodeURIComponent(agentId),'PUT',{expectedVersion,...(name!==undefined?{name}:{}),...(personality!==undefined?{personality}:{}),...(enabled!==undefined?{enabled}:{})},idempotencyKey);}
 setAgentChat(agentId,chatId,enabled,expectedVersion,{idempotencyKey}={}){if(typeof enabled!=='boolean'||!Number.isInteger(expectedVersion))throw Error('Use enabled and the latest agent version.');return this.effect('/agents/'+encodeURIComponent(agentId)+'/chats/'+encodeURIComponent(chatId),'PUT',{enabled,expectedVersion},idempotencyKey);}
 agents(){return this.request('/agents');}
 agent(agentId){return this.request('/agents/'+encodeURIComponent(agentId));}
 agentAccess(agentId,chatId){return this.request('/agents/'+encodeURIComponent(agentId)+'/access?'+new URLSearchParams({chatId}));}
 agentEvents(agentId){return this.request('/agents/'+encodeURIComponent(agentId)+'/events');}
 agentEvent(agentId,eventId){return this.request('/agents/'+encodeURIComponent(agentId)+'/events/'+encodeURIComponent(eventId));}
 presence(chatId,agentId,on){if(typeof on!=='boolean')throw Error('Use a boolean presence state.');return this.request('/chats/'+encodeURIComponent(chatId)+'/presence',{method:'PUT',body:{agentId,on}});}
 connection(){return this.request('/connection');}
 connectionQr(){return this.request('/connection/qr');}
 startConnection({idempotencyKey}={}){return this.effect('/connection/start','POST',{},idempotencyKey);}
 confirmConnection(accountId,{idempotencyKey}={}){if(typeof accountId!=='string'||!/^\d{5,20}@c\.us$/.test(accountId))throw Error('Use the exact WhatsApp account ID to confirm.');return this.effect('/connection/confirm','POST',{accountId},idempotencyKey);}
 disconnectConnection(accountId,expectedVersion,{idempotencyKey,confirm=false}={}){if(confirm!==true||accountId!==null&&(typeof accountId!=='string'||!/^\d{5,20}@c\.us$/.test(accountId))||!Number.isInteger(expectedVersion))throw Error('Confirm the exact account and current connection version before disconnecting.');return this.effect('/connection/disconnect','POST',{accountId,expectedVersion,confirm:true},idempotencyKey);}
 startChat(phoneNumber,text,{idempotencyKey}={}){return this.effect('/chats','POST',{phoneNumber,text},idempotencyKey);}
 checkNumber(phoneNumber){return this.request('/contacts/check?'+new URLSearchParams({phoneNumber}));}
 profile(){return this.request('/profile');}
 updateProfile(action,{idempotencyKey}={}){return this.effect('/profile','POST',action,idempotencyKey);}
 contacts({limit=50,offset=0}={}){return this.request('/contacts?'+new URLSearchParams({limit,offset}));}
 contact(contactId){return this.request('/contacts/'+encodeURIComponent(contactId));}
 saveContact(contactId,{firstName,lastName=''},{idempotencyKey}={}){return this.effect('/contacts/'+encodeURIComponent(contactId),'PUT',{firstName,lastName},idempotencyKey);}
 groupInvite(groupId){return this.request('/groups/'+encodeURIComponent(groupId)+'/invite');}
 resetGroupInvite(groupId,expectedCode,{idempotencyKey}={}){return this.effect('/groups/'+encodeURIComponent(groupId)+'/invite/reset','POST',{expectedCode},idempotencyKey);}
 groupJoinRequests(groupId){return this.request('/groups/'+encodeURIComponent(groupId)+'/join-requests');}
 decideGroupJoinRequests(groupId,action,participants,expectedVersion,{idempotencyKey}={}){return this.effect('/groups/'+encodeURIComponent(groupId)+'/join-requests','POST',{action,participants,expectedVersion},idempotencyKey);}
 setGroupApproval(groupId,required,expectedRequired,{idempotencyKey}={}){return this.effect('/groups/'+encodeURIComponent(groupId)+'/join-requests/settings','PUT',{required,expectedRequired},idempotencyKey);}
 chats({limit=50,offset=0,search,kind}={}){const p=new URLSearchParams({limit,offset});if(search!==undefined)p.set('search',search);if(kind!==undefined)p.set('kind',kind);return this.request('/chats?'+p);}
searchMessages(q,{chatId,limit,cursor}={}){const p=new URLSearchParams({q});if(chatId!==undefined)p.set('chatId',chatId);if(limit!==undefined)p.set('limit',limit);if(cursor!==undefined&&cursor!==null)p.set('cursor',cursor);return this.request('/search/messages?'+p);}
reactions(chatId,{since,limit}={}){const p=new URLSearchParams();if(since!==undefined)p.set('since',since);if(limit!==undefined)p.set('limit',limit);return this.request('/chats/'+encodeURIComponent(chatId)+'/reactions'+(p.size?'?'+p:''));}
findMessage(messageId){return this.request('/messages/'+encodeURIComponent(messageId));}
 messages(chatId,{limit=50,offset=0,before}={}){const p=new URLSearchParams({limit,offset});if(before!==undefined)p.set('before',before);return this.request('/chats/'+encodeURIComponent(chatId)+'/messages?'+p);}
 events(after){return this.request('/events'+(after?'?after='+encodeURIComponent(after):''));}
 logs({limit=50,before}={}){const p=new URLSearchParams({limit});if(before!==undefined)p.set('before',before);return this.request('/logs?'+p);}
 requestState(key){if(!/^[A-Za-z0-9_-]{8,128}$/.test(key))throw Error('Use the original 8–128 character request key.');return this.request('/requests/'+key);}
 sendText(chatId,text,{idempotencyKey,replyTo,agent,mentions}={}){if(!/^[A-Za-z0-9_-]{8,128}$/.test(idempotencyKey||''))throw Error('An explicit idempotency key is required.');return this.request('/chats/'+encodeURIComponent(chatId)+'/messages',{method:'POST',idempotencyKey,body:{type:'text',text,...(replyTo?{replyTo}:{}),...(agent?{agent}:{}),...(mentions!==undefined?{mentions}:{})}});}
 replyText(chatId,messageId,text,{idempotencyKey,agent,mentions}={}){messagePath(chatId,messageId);return this.sendText(chatId,text,{idempotencyKey,replyTo:messageId,...(agent?{agent}:{}),...(mentions!==undefined?{mentions}:{})});}
 sendAttachment(chatId,{type,data,filename,caption,replyTo},{idempotencyKey,agent}={}){stableKey(idempotencyKey);if(!['pdf','image','document','audio','video'].includes(type)||typeof data!=='string'||data.length>7000000||!/^[A-Za-z0-9+/]+={0,2}$/.test(data)||data.length%4===1)throw Error('Use a supported base64 attachment up to 5 MiB.');const size=Math.floor(data.length*3/4)-(data.endsWith('==')?2:data.endsWith('=')?1:0);if(size<1||size>5*1024*1024)throw Error('Use an attachment up to 5 MiB.');if(typeof filename!=='string'||!filename.trim()||filename.length>120||! /^[\p{L}\p{M}\p{N} _().-]+$/u.test(filename)||filename.startsWith('.'))throw Error('Use a filename without folders or special characters.');if(caption!==undefined&&(typeof caption!=='string'||caption.length>1000))throw Error('Use a caption up to 1,000 characters.');if(replyTo!==undefined)messagePath(chatId,replyTo);return this.effect('/chats/'+encodeURIComponent(chatId)+'/messages','POST',{type,data,filename,...(caption!==undefined?{caption}:{}),...(replyTo!==undefined?{replyTo}:{}),...(agent?{agent}:{})},idempotencyKey);}
 messageAction(chatId,messageId,body,{idempotencyKey}={}){const path=messagePath(chatId,messageId);if(!body||typeof body!=='object'||Array.isArray(body)||!['edit','delete','forward','pin','unpin'].includes(body.action))throw Error('Choose edit, delete, forward, pin or unpin.');return this.effect(path+'/actions','POST',body,idempotencyKey);}
 react(chatId,messageId,emoji,{idempotencyKey}={}){return this.effect(messagePath(chatId,messageId)+'/reaction','POST',{emoji:emojiValue(emoji)},idempotencyKey);}
 downloadMedia(chatId,messageId,{range}={}){return this.binary(messagePath(chatId,messageId)+'/media',{range,maximum:32*1024*1024});}
 downloadPicture(chatId){return this.binary('/chats/'+encodeURIComponent(chatId)+'/picture',{maximum:1024*1024});}
 async binary(path,{range,maximum}){
  if(range!==undefined&&(typeof range!=='string'||!/^bytes=(?:[0-9]+-[0-9]*|-[0-9]+)$/.test(range)))throw Error('Use a single byte range.');
  let r;try{r=await this.fetch(this.origin+'/api/v1'+path,{method:'GET',redirect:'error',signal:AbortSignal.timeout(40000),headers:{Authorization:'Bearer '+this.apiKey,...(range?{Range:range}:{})}});}catch{throw new SuperSkopeError('Attachment unavailable. Retry the read deliberately.');}
  if(!r.ok){let v;try{v=await r.json();}catch{}throw new SuperSkopeError(v?.error||'Attachment unavailable.',{status:r.status,details:v||null});}
  const declared=r.headers.get('content-length');if(declared!==null&&(!/^[0-9]+$/.test(declared)||Number(declared)>maximum)){await r.body?.cancel();throw Error('Attachment exceeds the '+(maximum===32*1024*1024?'32 MiB':'1 MiB')+' download limit.');}
  const chunks=[];let size=0;if(r.body){const reader=r.body.getReader();try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maximum){await reader.cancel();throw Error('Attachment exceeds the '+(maximum===32*1024*1024?'32 MiB':'1 MiB')+' download limit.');}chunks.push(value);}}finally{reader.releaseLock();}}
  const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length;}
  return {bytes,status:r.status,contentType:r.headers.get('content-type'),contentRange:r.headers.get('content-range'),contentDisposition:r.headers.get('content-disposition')};
 }
 automation(chatId){return this.request('/chats/'+encodeURIComponent(chatId)+'/automation');}
 setPaused(chatId,paused,expectedVersion){if(typeof paused!=='boolean'||!Number.isInteger(expectedVersion))throw Error('Use paused and the current expectedVersion.');return this.request('/chats/'+encodeURIComponent(chatId)+'/automation',{method:'PUT',body:{paused,expectedVersion}});}
 // Draft mode: agent replies wait for review. Keys can switch to drafts, never to automatic replies.
 useDrafts(chatId,expectedVersion,{paused=false}={}){if(!Number.isInteger(expectedVersion))throw Error('Use the current expectedVersion.');return this.request('/chats/'+encodeURIComponent(chatId)+'/automation',{method:'PUT',body:{paused,expectedVersion,mode:'draft'}});}
 agentDrafts(chatId){return this.request('/chats/'+encodeURIComponent(chatId)+'/agent-drafts');}
 // Sent at most once; an uncertain result stays 'unknown' and is never retried.
 sendAgentDraft(chatId,draftId,{text}={}){return this.request('/chats/'+encodeURIComponent(chatId)+'/agent-drafts/'+encodeURIComponent(draftId)+'/send',{method:'POST',body:text===undefined?{}:{text}});}
 discardAgentDraft(chatId,draftId){return this.request('/chats/'+encodeURIComponent(chatId)+'/agent-drafts/'+encodeURIComponent(draftId),{method:'DELETE',body:{}});}
 notes(chatId){return this.request('/chats/'+encodeURIComponent(chatId)+'/notes');}
 previewAgent(chatId,text,{instructions,shareNotes}={}){return this.request('/chats/'+encodeURIComponent(chatId)+'/automation/preview',{method:'POST',body:{text,...(instructions!==undefined?{instructions}:{}),...(shareNotes!==undefined?{shareNotes}:{})}});}
 effect(path,method,body,idempotencyKey){if(!/^[A-Za-z0-9_-]{8,128}$/.test(idempotencyKey||''))throw Error('An explicit idempotency key is required.');return this.request(path,{method,body,idempotencyKey});}
 groups(){return this.request('/groups');}
 group(chatId){return this.request('/groups/'+encodeURIComponent(chatId));}
 createGroup(subject,participants=[],{idempotencyKey,description,picture}={}){return this.effect('/groups','POST',{subject,participants,...(description!==undefined?{description}:{}),...(picture!==undefined?{picture:{data:picture}}:{})},idempotencyKey);}
 leaveGroup(chatId,{idempotencyKey}={}){return this.groupAction(chatId,{action:'leave'},{idempotencyKey});}
 groupAction(chatId,action,{idempotencyKey}={}){return this.effect('/groups/'+encodeURIComponent(chatId)+'/actions','POST',action,idempotencyKey);}
 schedules(){return this.request('/schedules');}
 schedule(id){return this.request('/schedules/'+encodeURIComponent(id));}
 createSchedule(schedule,{idempotencyKey}={}){return this.effect('/schedules','POST',schedule,idempotencyKey);}
 updateSchedule(id,schedule,{idempotencyKey}={}){return this.effect('/schedules/'+encodeURIComponent(id),'PUT',schedule,idempotencyKey);}
 setScheduleEnabled(id,enabled,expectedUpdatedAt,{idempotencyKey}={}){return this.effect('/schedules/'+encodeURIComponent(id)+'/enabled','PATCH',{enabled,expectedUpdatedAt},idempotencyKey);}
 skipSchedule(id,expectedNextRun,expectedUpdatedAt,{idempotencyKey}={}){return this.effect('/schedules/'+encodeURIComponent(id)+'/skip','POST',{expectedNextRun,expectedUpdatedAt},idempotencyKey);}
 removeSchedule(id,expectedUpdatedAt,{idempotencyKey}={}){return this.effect('/schedules/'+encodeURIComponent(id),'DELETE',{expectedUpdatedAt},idempotencyKey);}
 workPath(kind,id){if(!['ticket','task'].includes(kind))throw Error('Choose ticket or task.');return '/work/'+(kind==='ticket'?'tickets':'tasks')+(id?'/'+encodeURIComponent(id):'');}
 workItems(kind,filters={}){const p=new URLSearchParams();for(const k of ['chatId','status','owner','overdue'])if(filters[k]!==undefined)p.set(k,filters[k]);return this.request(this.workPath(kind)+(p.size?'?'+p:''));}
 workItem(kind,id){return this.request(this.workPath(kind,id));}
 saveWork(kind,body,{id,idempotencyKey}={}){return this.effect(this.workPath(kind,id),id?'PUT':'POST',body,idempotencyKey);}
 removeWork(kind,id,expectedVersion,{idempotencyKey}={}){return this.effect(this.workPath(kind,id),'DELETE',{expectedVersion},idempotencyKey);}
 chatWork(chatId){return this.request('/work/chats/'+encodeURIComponent(chatId));}
 updateChatWork(chatId,body,{idempotencyKey}={}){return this.effect('/work/chats/'+encodeURIComponent(chatId),'PUT',body,idempotencyKey);}
 library(){return this.request('/library');}
 reports({from,to,chatId}={}){const p=new URLSearchParams();if(chatId!==undefined)p.set('chatId',chatId);if(from!==undefined)p.set('from',from);if(to!==undefined)p.set('to',to);return this.request('/reports'+(p.size?'?'+p:''));}

}
