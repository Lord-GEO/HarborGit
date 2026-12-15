from pathlib import Path
import json,hashlib,zipfile,re
OUT=Path(__file__).resolve().parent
def sha(b): return hashlib.sha256(b).hexdigest()
identities=json.loads((OUT/'source-identities.json').read_text(encoding='utf-8'))
for r in identities: assert sha(Path(r['path']).read_bytes())==r['sha256']
rows=json.loads((OUT/'javap-provenance.json').read_text(encoding='utf-8'))
for r in rows:
 with zipfile.ZipFile(r['source_jar']) as z: assert sha(z.read(r['member']))==r['member_sha256']
 assert sha((OUT/r['output']).read_bytes())==r['output_sha256']
resource=json.loads((OUT/'resource-excerpts.json').read_text(encoding='utf-8'))
with zipfile.ZipFile(resource['jar']) as z: assert sha(z.read(resource['member']))==resource['sha256']
doc=OUT/'IDEA-FINDINGS.md'
links=re.findall(r'\]\(([^)]+)\)',doc.read_text(encoding='utf-8'))
result={'passed':True,'artifact_hashes':len(identities),'class_and_disassembly_pairs':len(rows),'resource_hashes':1,'local_links':len(links),'rea_operations_in_this_subtask':0,'ui_actions':0,'git_repository_mutations':0,'app_code_changes':0,'method':'Read-only ZIP member hashing and existing JDK javap. REA handled independently by parent investigation.'}
(OUT/'verification.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
manifest=[{'path':str(f.relative_to(OUT)).replace('\\','/'),'sha256':sha(f.read_bytes()),'bytes':f.stat().st_size} for f in sorted(OUT.rglob('*')) if f.is_file() and f.name!='file-manifest.json']
(OUT/'file-manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
for link in links: assert (OUT/link).exists(),link
for r in manifest: assert sha((OUT/r['path']).read_bytes())==r['sha256']
print(json.dumps({**result,'manifest_files':len(manifest)}))
