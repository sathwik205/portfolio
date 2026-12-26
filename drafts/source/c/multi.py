"""multi.py "bake.py wide diff out W spp" "..." : several short renders in one turn of the queue"""
import sys,runpy,os,time
H=os.path.dirname(os.path.abspath(__file__)); os.chdir(H); sys.path.insert(0,H); T=time.time()
for j in sys.argv[1:]:
    a=j.split(); sys.argv=[H+'/'+a[0]]+[x.replace('@',H+'/r/') for x in a[1:]]
    try: runpy.run_path(H+'/'+a[0],run_name='__main__')
    except Exception as e: print('Error',j,e)
print('RENDER turn',round(time.time()-T))
