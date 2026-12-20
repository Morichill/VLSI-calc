"""Decode the Win386 runtime message groups and length-prefixed dictionary."""
from struct import unpack_from

def messages(data):
    def ptr(offset):
        return unpack_from('<I',data,offset)[0]
    groups,words,labels=map(ptr,(0x6471c,0x64720,0x64cc8))
    result={}
    for group in range(39):
        name=labels+3*group
        pos=ptr(groups+4*group)
        for i in range(data[name+2]):
            parts=[]
            length=data[pos]&63
            pos+=1
            for index in data[pos:pos+length]:
                assert index!=255
                w=words
                for _ in range(index):
                    w+=1+data[w]
                parts.append(data[w+1:w+1+data[w]].decode('ascii'))
            pos+=length
            label=data[name:name+2].decode('ascii')
            if not parts:continue
            result[group*256+i]=f'{label}-{i+1:02d} ' + ' '.join(parts)
    return result
