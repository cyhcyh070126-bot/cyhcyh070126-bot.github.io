// Run before publishing changed scripts or styles. No timestamps or media copies.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n');
const digest=text=>crypto.createHash('sha256').update(text).digest('hex').slice(0,16);
function versions(){
 const result={};
 for(const name of ['main.min','site-speed','command-palette','page-navigation','project-figures','section-images','research-files'])
  result[name+'.js']=digest(read('assets/js/'+name+'.js'));
 for(const name of ['figure-copy','motion','reader','segments'])
  result[name+'.js']=digest(read('research-viewer/'+name+'.js'));
 result['site-ui.js']=digest(read('site-ui.js').replace(/{% include_relative (\S+) %}/g,(_,file)=>read(file)));
 const styles=fs.readdirSync(path.join(root,'_sass'),{recursive:true})
  .filter(f=>/\.s[ac]ss$/.test(f)).map(f=>f.replaceAll('\\','/')).sort();
 const config=read('_config.yml').match(/^site_theme\s*:.*|^sass:\n(?:[ \t]+.*\n)*/gm);
 result['main.css']=digest([read('assets/css/main.scss'),...(config||[]),...styles.map(f=>f+'\n'+read('_sass/'+f))].join('\0'));
 return result;
}
module.exports=versions;
if(require.main===module)fs.writeFileSync(path.join(root,'_data/asset_versions.json'),JSON.stringify(versions(),null,2)+'\n');
