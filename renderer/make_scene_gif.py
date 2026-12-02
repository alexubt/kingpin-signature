"""Cut rendered frames along the slanted edge (transparent left side) and encode the email GIF.
Usage: python make_scene_gif.py frames/<name> out.gif   (frames rendered with --scale 2 and cut=1)
"""
import sys, glob, subprocess, os
from PIL import Image, ImageDraw
src,out=sys.argv[1],sys.argv[2]; S=2.0; X0=266   # crop start (css px)
import shutil
HERE=os.path.dirname(os.path.abspath(__file__))
G=shutil.which('gifsicle') or os.path.join(HERE,'node_modules','gifsicle','vendor','gifsicle')
fr=[Image.open(f).convert('RGB') for f in sorted(glob.glob(f'{src}/*.png'))]
W,H=fr[0].size
# opaque region: right of the slanted outline (x = 300 - 32*y/230), keeping the full 2.5px stroke
mask=Image.new('L',(W,H),0); d=ImageDraw.Draw(mask)
d.polygon([((300-0.75)*S,0),(W,0),(W,H),((268-0.75)*S,H)],fill=255)
box=(int(X0*S),0,W,H)
fr=[f.crop(box) for f in fr]; mask=mask.crop(box); w,h=fr[0].size
pick=sorted({0,len(fr)//3,2*len(fr)//3}); mont=Image.new('RGB',(w,h*len(pick))); [mont.paste(fr[i],(0,h*k)) for k,i in enumerate(pick)]
pal=mont.quantize(colors=255,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE)
palette=pal.getpalette()[:255*3]+[0,0,0]
outs=[]
for f in fr:
    q=f.quantize(palette=pal,dither=Image.Dither.NONE); q.putpalette(palette)
    t=Image.new('P',(w,h),255); t.putpalette(palette); t.paste(q,mask=mask); outs.append(t)
outs[0].save('raw_cut.gif',save_all=True,append_images=outs[1:],duration=70,loop=0,transparency=255,disposal=1,optimize=False)
subprocess.run([G,'-O3','--lossy=20','--no-warnings','-o',out,'raw_cut.gif'],check=True)
print(out,w,h,round(os.path.getsize(out)/1024),'KB')
