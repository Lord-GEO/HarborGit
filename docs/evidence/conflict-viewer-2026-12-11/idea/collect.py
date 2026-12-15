from pathlib import Path
import json,zipfile,hashlib,subprocess,shutil,re
OUT=Path(__file__).resolve().parent
ROOT=Path(r'D:\Program Files\JetBrains\IntelliJ IDEA 2026.1.3')
JAR=ROOT/'lib/intellij.platform.diff.impl.jar'
API=ROOT/'lib/intellij.platform.diff.jar'
def sha(b): return hashlib.sha256(b).hexdigest()
assert sha(JAR.read_bytes())=='637e677cbeb1eb77e11dfacd7450e1cd71730aa308b28c7a63ada00dbffad5a6'
assert sha(API.read_bytes())=='d95aa9122d6a56a429c0200a9dbe081e1345de394c955c114ed3a45f3d9ef3a9'
CLASSES=['TextMergeViewer','MergeThreesideViewer','ThreesideMergeHighlighters','ThreesideMergeHighlighters$Companion','TextMergeChange','MergeConflictModel','ApplySelectedChangesActionBase','ApplySelectedChangesAction','IgnoreSelectedChangesSideAction','NavigateToChangeMarkerAction','MergeModelBase','MergeDiffBuilder']
CLASSES+=['TextMergeViewer$Companion','com.intellij.diff.tools.simple.DiffViewerHighlighters','com.intellij.diff.tools.simple.ThreesideTextDiffViewerEx','com.intellij.diff.tools.simple.ThreesideTextDiffViewerEx$MyPrevNextDifferenceIterable','com.intellij.diff.tools.simple.ThreesideTextDiffViewerEx$MyPrevNextConflictIterable','com.intellij.diff.tools.simple.ThreesideTextDiffViewerEx$NextConflictAction','com.intellij.diff.tools.simple.ThreesideTextDiffViewerEx$PrevConflictAction']
OUT.mkdir(parents=True,exist_ok=True)
(OUT/'javap').mkdir(exist_ok=True)
index=OUT/'javap-provenance.json'
prior={r['member']:r for r in json.loads(index.read_text(encoding='utf-8'))} if index.exists() else {}
rows=[]
tool=shutil.which('javap');assert tool
with zipfile.ZipFile(JAR) as z:
 for n in CLASSES:
  clazz=n if '.' in n else 'com.intellij.diff.merge.'+n;member=clazz.replace('.','/')+'.class'
  mh=sha(z.read(member));old=prior.get(member)
  if old and old['member_sha256']==mh and (OUT/old['output']).exists() and sha((OUT/old['output']).read_bytes())==old['output_sha256']:
   rows.append(old);continue
  cmd=[tool,'-J-Duser.language=en','-J-Duser.country=US','-p','-c','-classpath',str(JAR),clazz]
  p=subprocess.run(cmd,stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True)
  dest=OUT/'javap'/(clazz+'.txt');dest.write_bytes(p.stdout)
  rows.append({'output':str(dest.relative_to(OUT)).replace('\\','/'),'output_sha256':sha(p.stdout),'source_jar':str(JAR),'member':member,'member_sha256':mh,'arguments':cmd[1:],'stderr':p.stderr.decode('ascii',errors='backslashreplace')})
index.write_text(json.dumps(rows,indent=2),encoding='utf-8')
with zipfile.ZipFile(API) as z:
 data=z.read('messages/DiffBundle.properties');lines=data.decode('utf-8').splitlines()
 excerpt={'jar':str(API),'member':'messages/DiffBundle.properties','sha256':sha(data),'lines':[{'line':i+1,'text':l} for i,l in enumerate(lines) if re.search(r'merge|conflict|previous|next|apply|ignore|accept|resolve',l,re.I)]}
 (OUT/'resource-excerpts.json').write_text(json.dumps(excerpt,ensure_ascii=False,indent=2),encoding='utf-8')
identities=[{'path':str(p),'bytes':p.stat().st_size,'sha256':sha(p.read_bytes())} for p in [JAR,API,ROOT/'product-info.json']]
(OUT/'source-identities.json').write_text(json.dumps(identities,indent=2),encoding='utf-8')
identity={'javap':tool,'version':subprocess.run([tool,'-version'],stdout=subprocess.PIPE,stderr=subprocess.PIPE).stdout.decode('ascii',errors='backslashreplace').strip(),'executable_sha256':sha(Path(tool).read_bytes())}
(OUT/'tool-identity.json').write_text(json.dumps(identity,indent=2),encoding='utf-8')
print(json.dumps({'classes':len(rows),'out':str(OUT),**identity}))
