import OpenEXR,numpy as np
def rd(p):
    with OpenEXR.File(p) as f:
        C=f.parts[0].channels if len(f.parts)==1 else {f'{q.header.get("name","")}.{k}':v for q in f.parts for k,v in q.channels.items()}
        return {k:v.pixels for k,v in C.items()}
if __name__=='__main__':
    import sys;[print(k,v.shape) for k,v in rd(sys.argv[1]).items()]
