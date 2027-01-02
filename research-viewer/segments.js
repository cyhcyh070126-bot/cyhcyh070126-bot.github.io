// Keep decoded ranges in one MediaSource for the lifetime of the open figure.
// An unresponsive HTTP request can then be cancelled without resetting the
// video element (which also throws away previously buffered ranges).
// The combined cards are stream copies. Only the MP4 headers differ.
// [file, shift from standalone byte offsets, total file size], checked by tests.
const chapters={
 'convlstm_concentration_comsol_workflow':['convlstm',77960,71296770],
 'convlstm_stress_workflow_web':['convlstm',32114119,71296770],
 'burgers_standard_pinn_prediction':['pinn',40440,31037694],
 'burgers_artificial_viscosity_pinn_prediction':['pinn',15337901,31037694]
};
// A continuous timeline over two original files. Never issue a byte range
// across the seam. The second file's decode timestamps restart at zero.
function joinChapters(a,b){
 if(a.mime!==b.mime||b.segments[0][0]!==0)throw new Error('Incompatible chapters');
 const delta=a.end-b.segments[0][1];
 return {...a,duration:a.duration+b.duration,opening:0,end:b.end+delta,
  split:a.segments.length,delta,secondSize:b.size,secondTime:a.duration,
  segments:a.segments.concat(b.segments.map(([t,o,h])=>[t+a.duration,o+delta,h]))};
}
export function startStream(movie,url,indexUrl,onFallback,onBuffered,card=false,pair=null){
 let recent;
 try{recent=JSON.parse(sessionStorage.getItem('played:'+url));}catch{}
 if(!recent||!(recent.at<=Date.now()&&Date.now()-recent.at<600000))recent=null;
 const chapter=recent?.combined && chapters[url.split('/').pop().replace(/\.seek\.mp4$/,'')];
 const shared=chapter && recent.combined==='/images/research/projects-'+chapter[0]+'.mp4';
 const media=shared?recent.combined:url;
 const shift=shared?chapter[1]:0;
 const source=new MediaSource(),lifetime=new AbortController();
 const {signal}=lifetime;
 const objectUrl=URL.createObjectURL(source);
 let track,index,active,initTimer,opening,resumePrefetch=0;
 // One encoded copy per complete GOP for this open figure only. The browser
 // may evict old SourceBuffer ranges independently of the HTTP cache.
 const saved=new Map();
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const offset=i=>index.segments[i]?.[1]??index.end;
 const time=i=>index.segments[i]?.[0]??index.duration;
 function buffered(i){
  const ranges=track.buffered,mid=(time(i)+time(i+1))/2;
  for(let n=0;n<ranges.length;n++){
   if(ranges.start(n)<=mid&&mid<ranges.end(n))return true;
  }
  return false;
 }
 // Appending an earlier range reopens a previously ended MediaSource.
 // Re-signal the end even when the last frame came from a previous seek.
 function closeIfComplete(){
  if(source.readyState==='open'&&!track.updating&&buffered(index.segments.length-1)){
   source.endOfStream();
  }
 }
 function cancel(){
  active?.controller.abort();
  active=null;
 }
 function stop(){
  clearTimeout(initTimer);
  lifetime.abort();
  cancel();
  saved.clear();
  URL.revokeObjectURL(objectUrl);
 }
 function fallback(){
  if(signal.aborted)return;
  stop();
  onFallback();
 }
 function update(action){
  return new Promise((resolve,reject)=>{
   track.addEventListener('updateend',resolve,{once:true,signal});
   try{action?.();}catch(e){
    track.removeEventListener('updateend',resolve);
    reject(e);
   }
  });
 }
 async function append(job,data){
  // A cancelled request may have submitted its last fragment already.
  while(active===job&&track.updating)await update();
  if(active!==job)return;
  if(pair){
   const base=job.next>=index.split?index.secondTime:0;
   if(track.timestampOffset!==base)track.timestampOffset=base;
  }
  try{await update(()=>track.appendBuffer(data));}
  catch(e){
   if(active!==job||e.name!=='QuotaExceededError')throw e;
   // On small devices free distant decoder ranges, keeping both the playhead
   // and the incoming keyframe. All removed fragments are still in saved.
   const before=Math.min(movie.currentTime,time(job.next))-6;
   const after=Math.max(movie.currentTime,time(job.next+1))+6;
   if(before>0)await update(()=>track.remove(0,before));
   if(active!==job)return;
   if(after<index.duration)await update(()=>track.remove(after,index.duration));
   if(active!==job)return;
   await update(()=>track.appendBuffer(data));
  }
  job.next++;
 }
 async function fill(job){
  const {last}=job;
  if(saved.has(job.next)){
   while(active===job&&job.next<last){
    const data=await saved.get(job.next).arrayBuffer();
    await append(job,new Uint8Array(data));
   }
   return;
  }
  const second=pair&&job.next>=index.split;
  const adjust=second?-index.delta:shift;
  const start=offset(job.next)+adjust,end=offset(last)+adjust-1;
  const size=second?index.secondSize:shared?chapter[2]:index.size;
  const response=job.opening?await fetch(indexUrl.replace(/\.json(?=\?|$)/,'.m4s'),{
   signal:job.controller.signal,priority:'high'
  }):await fetch(pair?pair.urls[second?1:0]:media,{
   headers:{Range:'bytes='+start+'-'+end},signal:job.controller.signal,
   priority:job.urgent?'high':'auto'
  });
  if(active!==job)return;
  if(job.opening){
   if(!response.ok)throw new Error('Unavailable opening');
  }else if(response.status!==206||
           response.headers.get('content-range')!=='bytes '+start+'-'+end+'/'+size){
   fallback();return;
  }
  const reader=response.body.getReader();
  let fragment,used;
  while(active===job&&job.next<last){
   const {done,value}=await reader.read();
   if(active!==job)return;
   if(done)throw new Error('Incomplete video range');
   let cursor=0;
   while(active===job&&cursor<value.length&&job.next<last){
    if(!fragment){
     // Only the fragment headers are new. Every encoded frame is taken
     // byte for byte from the original MP4 at its original quality.
     const prefix=bytes(index.segments[job.next][2]);
     fragment=new Uint8Array(prefix.length+offset(job.next+1)-offset(job.next));
     // The small opening already includes these same moof/mdat headers.
     used=job.opening?0:prefix.length;
     if(!job.opening)fragment.set(prefix);
    }
    const count=Math.min(value.length-cursor,fragment.length-used);
    fragment.set(value.subarray(cursor,cursor+count),used);
    used+=count;cursor+=count;
    if(used===fragment.length){
     if(!card)saved.set(job.next,new Blob([fragment]));
     await append(job,fragment);
     fragment=null;
    }
   }
  }
 }
 function seek(at,force=false,background=false){
  if(!track||signal.aborted||source.readyState==='closed')return;
  const count=index.segments.length;
  let i=0;
  while(i+1<count&&time(i+1)<=at)i++;
  // Never wait on a network response before seeking within retained data.
  // A small amount of read-ahead avoids a stall at a range boundary.
  const target=i;
  while(i<count&&buffered(i))i++;
  // A small jump just beyond the buffered edge often lies in the next
  // few packets already in flight. Keep those bytes and the intervening
  // frames for rewind instead of starting a second overlapping request.
  if(active&&!force&&i===target&&active.next<=i&&i<active.last&&
     offset(i)-offset(active.next)<=128*1024)return;
  if(active&&(force||active.next!==i))cancel();
  if(i===count){closeIfComplete();return;}
  if(active||time(i)>at+12)return;
  if(i>target&&!force){
   // Give a rapid series of cached seeks time to settle before reading
   // further ahead. Never defer the data needed for the current frame.
   if(!background)resumePrefetch=performance.now()+500;
   if(time(i)-at>1&&(movie.paused||performance.now()<resumePrefetch))return;
  }
  // Fetch the keyframe at a new position first. Large ranges can have a
  // slow first byte on Pages. Never split a GOP or fetch across cached data.
  const urgent=i===target,local=saved.has(i);
  const budget=urgent?320*1024:3*1024*1024;
  let last=i+1;
  while(last<count&&last!==index.split&&time(last)<time(i)+32&&!buffered(last)&&
        saved.has(last)===local&&(local||offset(last+1)-offset(i)<=budget))last++;
  const useOpening=i===0&&opening>0;
  if(useOpening){
   last=opening;
   opening=0;
  }
  const job=active={next:i,last,urgent,opening:useOpening,controller:new AbortController()};
  fill(job).then(()=>{
   if(active!==job)return;
   active=null;
   closeIfComplete();
   // Near a GOP boundary the next frame can be essential for canplay.
   // Do not wait for timeupdate while the player is still paused there.
   if(last<count&&buffered(i)&&time(last)-at<=1)seek(at,false,true);
  }).catch(error=>{
   if(active!==job)return;
   cancel();
   if(job.opening){
    // A missing or interrupted opening must not prevent original MP4 playback.
    seek(movie.currentTime,true);
    return;
   }
   // Exhausted SourceBuffer quota or invalid media can use native playback.
   // A temporary network failure must leave the existing buffer intact.
   if(error.name==='QuotaExceededError'||error.name==='InvalidStateError'||movie.readyState<2)fallback();
  });
 }
 async function loadIndex(path){
  const response=await fetch(path,{signal});
  if(!response.ok)throw new Error('Missing movie index');
  return response.json();
 }
 async function open(){
  index=pair?joinChapters(...await Promise.all([loadIndex(indexUrl),loadIndex(pair.second)])):await loadIndex(indexUrl);
  if(signal.aborted)return;
  if(!MediaSource.isTypeSupported(index.mime))return fallback();
  // A recent preview already requested the opening bytes of the MP4.
  // Keep the standalone fast-start fragment for cold visits.
  opening=recent?0:index.opening;
  const opened=new Promise(resolve=>source.addEventListener('sourceopen',resolve,{once:true,signal}));
  movie.src=objectUrl;
  await opened;
  if(signal.aborted)return;
  track=source.addSourceBuffer(index.mime);
  track.addEventListener('error',fallback,{signal});
  track.addEventListener('updateend',()=>{
   onBuffered?.();
   if(!active)closeIfComplete();
  },{signal});
  source.duration=index.duration;
  await update(()=>track.appendBuffer(bytes(index.init)));
  if(signal.aborted)return;
  clearTimeout(initTimer);
  movie.addEventListener('timeupdate',()=>{
   if(!active&&!movie.paused&&!movie.seeking)seek(movie.currentTime,false,true);
  },{signal});
  movie.addEventListener('waiting',()=>seek(movie.currentTime),{signal});
  movie.addEventListener('seeking',()=>seek(movie.currentTime),{signal});
  seek(0);
 }
 initTimer=setTimeout(fallback,6000);
 open().catch(fallback);
 return {seek,stop,fallback};
}
