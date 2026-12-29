# Packs the WAVs cook.py wrote into js/gunshots.js. Usage: python3 pack.py <cooked folder> <js file>
import sys,json,base64,subprocess,re
D,O=sys.argv[1:]; M=json.load(open(D+'/meta.json')); STEREO={'pistol','rifle','shotgun'}
CRED="""// Recordings of real guns and their parts, all released by their authors as CC0: free for any use, no credit needed. Layered and shaped by tools/gun-sounds/cook.py, packed by pack.py.
// Shots: The Free Firearm Sound Library (Ben Jaszczak, Brian Nelson, Kevin Heras, Matthew Nanney; opengameart.org/content/the-free-firearm-sound-library).
// Handling, Freesound author (number): jackthemurray (393732, 393734), ceremonialchapstick (142893), Benthran (880542), nikkolaus (442560), TotallyPhilip (755495), Pjkasinski3 (171630), shelbyshark (508245),
// ManniHW (884979), Dentrabert (673317), MrGungus (773860), rammbostein (436070), GrayJoy (210102), Stoniac (842738), Nox_Sound (555307), mosszaaa (736383), j1987 (237047), craigsmith (486075).
// Each take: [when the parts meet, in seconds, the MP3]. GUNSHOTS_CLICK: a single click .05 s in, to measure how much silence the browser's decoder leaves at the start.
"""
def mp3(src,rate): return base64.b64encode(subprocess.run(['ffmpeg','-v','error',*src,'-c:a','libmp3lame','-b:a',rate,'-ar','48000','-map_metadata','-1','-id3v2_version','0','-f','mp3','-'],capture_output=True,check=True).stdout).decode()
out=[CRED,"const GUNSHOTS_CLICK = '%s', GUNSHOTS = {\n"%mp3(['-f','lavfi','-i','aevalsrc=if(eq(n\\,2400)\\,0.9\\,0):s=48000:d=0.1'],'96k')]
for k,L in M.items():
    T=[]
    for i,m in enumerate(L):
        T.append("[%.4f, '%s']"%(m['hit'],mp3(['-i',f'{D}/{k}{i}.wav'],'160k' if k in STEREO else '96k')))
    out.append(f"  {k}: [{', '.join(T)}],\n")
open(O,'w').write(''.join(out)[:-2]+'\n};\n')
