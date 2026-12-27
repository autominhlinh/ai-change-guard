"""Windows current-user note protection. No keys or passwords in project settings."""
import base64
import ctypes
import json
import sys
from ctypes import wintypes

class Blob(ctypes.Structure):
    _fields_=[('size',wintypes.DWORD),('data',ctypes.POINTER(ctypes.c_ubyte))]

def protect(raw,opening=False):
    if sys.platform!='win32':
        raise ValueError('Requires Windows')
    source=(ctypes.c_ubyte*len(raw)).from_buffer_copy(raw)
    data=Blob(len(raw),source)
    output=Blob()
    dll=ctypes.windll.crypt32
    func=dll.CryptUnprotectData if opening else dll.CryptProtectData
    if not func(ctypes.byref(data),None,None,None,None,1,ctypes.byref(output)):
        raise ValueError('Note protection failed')
    try:
        return ctypes.string_at(output.data,output.size)
    finally:
        ctypes.windll.kernel32.LocalFree(ctypes.cast(output.data,ctypes.c_void_p))

def lock(identity,done,next_step):
    if not next_step.strip() or max(len(done),len(next_step))>600:
        raise ValueError('Enter a next step and limit each field to 600 characters.')
    raw=json.dumps([identity,done,next_step],ensure_ascii=False).encode()
    return base64.b64encode(protect(raw)).decode('ascii')

def unlock(identity,text):
    raw=base64.b64decode(text,validate=True)
    key,done,next_step=json.loads(protect(raw,True))
    if key!=identity:raise ValueError('Wrong task')
    return done,next_step
